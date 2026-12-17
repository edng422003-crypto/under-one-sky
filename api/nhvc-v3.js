const crypto = require('node:crypto');
const GROUPS = new Set(['DN1','DN2','DN3','DNBNM']);
const API_VERSION = '2026-12-18-v7';
const COOKIE = 'uos_nhvc_session_v3';
const eventEmail = 'event-access@under-one-sky.example';
const sessionSeconds = 6*60*60;
const env = () => ({url:(process.env.SUPABASE_URL||'').trim().replace(/\/+$/,''),key:(process.env.SUPABASE_SERVICE_ROLE_KEY||'').trim(),pin:(process.env.NHVC_PIN||'').trim()});
const safeEqual = (a,b) => typeof a==='string'&&typeof b==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&crypto.timingSafeEqual(Buffer.from(a),Buffer.from(b));
function signature(payload,key){return crypto.createHmac('sha256',key).update('uos-nhvc-v3:'+payload).digest('base64url')}
function cookieToken(uid,key){const p=Buffer.from(JSON.stringify({uid,exp:Math.floor(Date.now()/1000)+sessionSeconds})).toString('base64url');return p+'.'+signature(p,key)}
function isNhvc(req,uid,key){try{const token=(req.headers.cookie||'').split(';').map(v=>v.trim()).find(v=>v.startsWith(COOKIE+'='))?.slice(COOKIE.length+1);const [p,s]=String(token||'').split('.');if(!p||!safeEqual(s,signature(p,key)))return false;const x=JSON.parse(Buffer.from(p,'base64url'));return x.uid===uid&&x.exp>Math.floor(Date.now()/1000)}catch{return false}}
function setCookie(res,value,seconds){res.setHeader('Set-Cookie',[COOKIE+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+seconds,'uos_nhvc_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0'])}
function configurationIssue(c){
 if(!c.url)return 'Thiếu SUPABASE_URL trên Vercel.';
 try{const u=new URL(c.url);if(u.protocol!=='https:'||u.pathname!=='/'||u.username||u.password||u.search||u.hash)return 'SUPABASE_URL phải là Project URL HTTPS, không kèm đường dẫn.'}catch{return 'SUPABASE_URL chưa đúng định dạng.'}
 if(!c.key)return 'Thiếu SUPABASE_SERVICE_ROLE_KEY trên Vercel.';
 try{const parts=c.key.split('.');if(parts.length!==3||JSON.parse(Buffer.from(parts[1],'base64url')).role!=='service_role')return 'SUPABASE_SERVICE_ROLE_KEY cần là khóa legacy service_role.'}catch{return 'SUPABASE_SERVICE_ROLE_KEY cần là khóa legacy service_role.'}
 if(!/^\d{4}$/.test(c.pin))return 'NHVC_PIN phải là 4 chữ số.';
 return null;
}
async function db(c,path,opts={}){const r=await fetch(c.url+path,{...opts,headers:{apikey:c.key,Authorization:'Bearer '+c.key,'Content-Type':'application/json',...opts.headers}});if(!r.ok){const e=new Error('Database request failed: '+r.status);e.upstream=r.status;throw e;}if(r.status===204)return null;const text=await r.text();return text?JSON.parse(text):null}
async function getUser(c,req){const token=req.headers.authorization;if(!/^Bearer \S+$/.test(token||''))return null;const r=await fetch(c.url+'/auth/v1/user',{headers:{apikey:c.key,Authorization:token}});if(!r.ok){if(r.status===401||r.status===403)return null;const e=new Error('Authentication service failed: '+r.status);e.upstream=r.status;throw e}const user=await r.json();if(!user.id)return null;if(user.email===eventEmail)return {...user,isAdmin:false};const admin=await db(c,'/rest/v1/admin_users?select=user_id&user_id=eq.'+encodeURIComponent(user.id)+'&limit=1');return admin.length?{...user,isAdmin:true}:null}
async function listPosts(c,table,full){const result=[];const select=full?'*':'name';for(let offset=0;;offset+=200){const rows=await db(c,'/rest/v1/'+table+'?select='+select+'&hidden=not.is.true&order=created_at.desc,id.desc&offset='+offset+'&limit=200');result.push(...rows);if(rows.length<200)break;}return result}
const visionBucket='uos-vision-private';
function privateVisionPath(url,c){
 try{const u=new URL(url),base=new URL(c.url),prefix='/storage/v1/object/public/'+visionBucket+'/';if(u.origin!==base.origin||!u.pathname.startsWith(prefix)||u.search||u.hash)return null;const p=u.pathname.slice(prefix.length);return /^vision-board-[0-9a-f-]{36}\.jpg$/i.test(p)?p:null}catch{return null}
}
async function signVisionRows(c,rows){
 // Only authenticated NHVC or BTC code paths call this function.
 return Promise.all(rows.map(async row=>{
  const path=privateVisionPath(row.image_url,c);if(!path)return row;
  try{
   const data=await db(c,'/storage/v1/object/sign/'+visionBucket+'/'+encodeURIComponent(path),{method:'POST',body:JSON.stringify({expiresIn:600})});
   const signed=data?.signedURL||data?.signedUrl;if(typeof signed!=='string')throw Error('Missing URL');
   const full=signed.startsWith('/object/')?c.url+'/storage/v1'+signed:new URL(signed,c.url).href;
   if(new URL(full).origin!==new URL(c.url).origin)throw Error('Invalid signed URL');
   return {...row,image_url:full};
  }catch(e){console.warn('UOS Vision Board signing failed:',e.upstream||'network');return {...row,image_url:null};}
 }));
}
async function listVisions(c,full,admin=false){
 const rows=[];const select=full?'*':'name';for(let offset=0;;offset+=200){
 const batch=await db(c,'/rest/v1/visions?select='+select+(admin?'':'&shared=eq.true')+'&order=created_at.desc,id.desc&offset='+offset+'&limit=200');
 rows.push(...batch);if(batch.length<200)break;
 }
 return full?signVisionRows(c,rows):rows.map(x=>({name:x.name}));
}
async function listWishNotices(c){
 const result=[];for(let offset=0;;offset+=200){const rows=await db(c,'/rest/v1/uos_letter_notices?select=id,name&order=created_at.desc,id.desc&offset='+offset+'&limit=200');result.push(...rows);if(rows.length<200)break}return result;
}
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
function photoObjectPath(url,projectUrl){
 try{
  const u=new URL(url),base=new URL(projectUrl);
  if(u.origin!==base.origin||u.search||u.hash)return null;
  const prefix='/storage/v1/object/public/uos-photos/';
  if(!u.pathname.startsWith(prefix))return null;
  const path=decodeURIComponent(u.pathname.slice(prefix.length));
  // Recognize only this app's Photo Booth filenames, never Vision Board or arbitrary files.
  return /^(?:[0-9]+-[a-z0-9]+\.jpg|photo-booth-[0-9a-f-]{36}\.(?:jpg|webp))$/i.test(path)?path:null;
 }catch{return null;}
}
async function cleanupPhotos(c,body,res){
 const cfg=await db(c,'/rest/v1/uos_photo_cleanup_settings?select=token&singleton=eq.true&limit=1');
 if(!safeEqual(body.token,cfg[0]?.token))return res.status(403).json({ok:false});
 const rows=await db(c,'/rest/v1/rpc/uos_photo_cleanup_batch',{method:'POST',body:'{}'});
 const valid=[],skipped=[];
 for(const row of rows||[]){const path=photoObjectPath(row.image_url,c.url);(path?valid:skipped).push({url:row.image_url,path});}
 if(valid.length){
  await db(c,'/storage/v1/object/uos-photos',{method:'DELETE',body:JSON.stringify({prefixes:[...new Set(valid.map(x=>x.path))]})});
 }
 // An unrecognized or external image is never deleted by this worker.
 // Remove only processed queue rows; failed Storage requests remain queued for retry.
 if(valid.length||skipped.length)await db(c,'/rest/v1/rpc/uos_complete_photo_cleanup',{method:'POST',body:JSON.stringify({p_urls:[...valid,...skipped].map(row=>row.url)})});
 if(skipped.length)console.warn('UOS photo cleanup: skipped unrecognized URL count='+skipped.length);
 return res.status(200).json({ok:true,deleted:valid.length,skipped:skipped.length});
}
module.exports=async function(req,res){
 res.setHeader('Cache-Control','no-store, private');res.setHeader('Vary','Cookie, Authorization');res.setHeader('X-UOS-API-Version',API_VERSION);
 if(req.method==='GET')return res.status(200).json({ok:true,version:API_VERSION});
 if(req.method!=='POST')return res.status(405).json({ok:false});
 let body=req.body;if(typeof body==='string'){try{body=JSON.parse(body)}catch{return res.status(400).json({ok:false})}}
 if(!body||typeof body!=='object')return res.status(400).json({ok:false});
 const action=body.action||'login';
 if(action==='logout'){setCookie(res,'',0);return res.status(200).json({ok:true})}
 const c=env(),issue=configurationIssue(c);if(issue)return res.status(503).json({ok:false,error:issue});
 let stage='auth';
 try{
  if(action==='cleanup_photos'){stage='cleanup_photos';return await cleanupPhotos(c,body,res);}
  const user=await getUser(c,req);if(!user)return res.status(401).json({ok:false,error:'Không xác thực được phiên sự kiện trên Supabase. Hãy đăng xuất và đăng nhập lại; nếu vẫn lỗi, kiểm tra Project URL và khóa service_role cùng dự án.'});
  if(action==='login'){
   stage='pin';
   const pin=body.pin;if(typeof pin!=='string'||!/^\d{4}$/.test(pin))return res.status(400).json({ok:false});
   const ip=String(req.headers['x-vercel-forwarded-for']||req.headers['x-real-ip']||req.socket?.remoteAddress||'unknown').split(',')[0].trim();
   const key=crypto.createHmac('sha256',c.key).update('uos-attempt:'+ip).digest('hex');
   const allowed=await db(c,'/rest/v1/rpc/uos_nhvc_attempt',{method:'POST',body:JSON.stringify({p_key:key})});
   if(allowed!==true)return res.status(429).json({ok:false,error:'Quá nhiều lần thử. Hãy đợi 10 phút.'});
   if(!safeEqual(pin,c.pin))return res.status(401).json({ok:false,error:'Mật khẩu NHVC không đúng.'});
   await db(c,'/rest/v1/uos_nhvc_limits?attempt_key=eq.'+key,{method:'DELETE',headers:{Prefer:'return=minimal'}});
   setCookie(res,cookieToken(user.id,c.key),sessionSeconds);return res.status(200).json({ok:true,nhvc:true});
  }
  const nhvc=isNhvc(req,user.id,c.key);
  if(action==='session')return res.status(200).json({ok:true,nhvc});
  stage=action;
  if(action==='feed'){
   const full=nhvc&&body.wantNhvc===true;
   const [memories,wishes,visions]=await Promise.all([listPosts(c,'memories',full),listWishNotices(c),listVisions(c,full)]);
   return res.status(200).json({ok:true,nhvc:full,memories,wishes,visions});
  }
  if(action==='admin_visions'){if(!user.isAdmin)return res.status(403).json({ok:false,error:'Cần xác thực BTC'});return res.status(200).json({ok:true,visions:await listVisions(c,true,true)});}
  if(action==='wish_notices')return res.status(200).json({ok:true,wishes:await listWishNotices(c)});
  if(action==='letter_notice'){
   // Only the notice UUID and display name are accepted; no text, recipient or password.
   if(!uuid(body.id)||typeof body.name!=='string'||body.name.trim()!==body.name||body.name.length<1||body.name.length>120)return res.status(400).json({ok:false,error:'Thông báo thư không hợp lệ.'});
   if(/-NHVC$/i.test(body.name)&&!nhvc)return res.status(403).json({ok:false,error:'Cần xác thực lại NHVC để gửi thông báo thư.'});
   const registered=await db(c,'/rest/v1/members?select=id&name=eq.'+encodeURIComponent(body.name)+'&limit=1');
   if(!registered.length)return res.status(400).json({ok:false,error:'Tên người tham gia chưa được đăng ký.'});
   await db(c,'/rest/v1/uos_letter_notices?on_conflict=id',{method:'POST',headers:{Prefer:'resolution=ignore-duplicates,return=minimal'},body:JSON.stringify({id:body.id,name:body.name})});
   return res.status(200).json({ok:true});
  }
  if(action==='legacy_rpc'){
   if(!nhvc)return res.status(403).json({ok:false,error:'Cần xác thực NHVC'});
   const a=body.args||{},rpc=body.rpc;
   const validKey=k=>typeof k==='string'&&/^(?:memories|visions):[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(k);
   const uuid=k=>typeof k==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(k);
   const batch=n=>Array.isArray(a.p_keys)&&a.p_keys.length>0&&a.p_keys.length<=n&&a.p_keys.every(validKey);
   let args;
   if(rpc==='uos_read_comments'&&batch(50)&&Number.isInteger(a.p_offset)&&a.p_offset>=0&&a.p_offset<=100000)args={p_keys:a.p_keys,p_offset:a.p_offset};
   if(rpc==='uos_reaction_counts'&&batch(100)&&uuid(a.p_token))args={p_keys:a.p_keys,p_token:a.p_token};
   if(rpc==='uos_toggle_reaction'&&validKey(a.p_key)&&uuid(a.p_token)&&Number.isInteger(a.p_index)&&a.p_index>=0&&a.p_index<=10)args={p_key:a.p_key,p_token:a.p_token,p_index:a.p_index};
   if(rpc==='uos_add_comment'&&validKey(a.p_key)&&typeof a.p_name==='string'&&a.p_name.trim().length>0&&a.p_name.length<=120&&typeof a.p_body==='string'&&a.p_body.trim().length>0&&a.p_body.length<=4000)args={p_key:a.p_key,p_name:a.p_name,p_body:a.p_body};
   if(!args)return res.status(400).json({ok:false,error:'Thao tác không hợp lệ'});
   const result=await db(c,'/rest/v1/rpc/'+rpc,{method:'POST',body:JSON.stringify(args)});
   return res.status(200).json({ok:true,data:result});
  }
  if(action==='send'||action==='inbox')return res.status(410).json({ok:false,error:'Letter to Myself hiện là chế độ cá nhân. Không lưu hoặc đọc thư qua máy chủ.'});
  return res.status(400).json({ok:false});
 }catch(e){console.error('UOS API BTC: stage='+stage+' upstream='+(e.upstream||'network'));const status=e.upstream?'HTTP '+e.upstream:'lỗi kết nối';const area={auth:'xác thực Supabase',pin:'kiểm tra PIN',feed:'tải thông báo',send:'gửi thư',inbox:'đọc thư',legacy_rpc:'tương tác',letter_notice:'gửi thông báo thư',cleanup_photos:'dọn ảnh hết hạn'}[stage]||'xử lý';return res.status(503).json({ok:false,error:'Máy chủ gặp lỗi khi '+area+' ('+status+'). Kiểm tra cấu hình Supabase/Vercel.'})}
};
