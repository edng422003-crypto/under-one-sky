const crypto = require('node:crypto');
const GROUPS = new Set(['DN1','DN2','DN3','DNBNM']);
const API_VERSION = '2026-12-17-v3';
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
async function getUser(c,req){const token=req.headers.authorization;if(!/^Bearer \S+$/.test(token||''))return null;const r=await fetch(c.url+'/auth/v1/user',{headers:{apikey:c.key,Authorization:token}});if(!r.ok){if(r.status===401||r.status===403)return null;const e=new Error('Authentication service failed: '+r.status);e.upstream=r.status;throw e}const user=await r.json();if(!user.id)return null;if(user.email===eventEmail)return user;const admin=await db(c,'/rest/v1/admin_users?select=user_id&user_id=eq.'+encodeURIComponent(user.id)+'&limit=1');return admin.length?user:null}
async function listPosts(c,table,full){const result=[];const select=full?'*':'name';for(let offset=0;;offset+=200){const rows=await db(c,'/rest/v1/'+table+'?select='+select+'&hidden=not.is.true&order=created_at.desc,id.desc&offset='+offset+'&limit=200');result.push(...rows);if(rows.length<200)break;}return result}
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
   const [memories,wishes]=await Promise.all([listPosts(c,'memories',full),listPosts(c,'wishes',full)]);
   return res.status(200).json({ok:true,nhvc:full,memories,wishes});
  }
  if(action==='legacy_rpc'){
   if(!nhvc)return res.status(403).json({ok:false,error:'Cần xác thực NHVC'});
   const a=body.args||{},rpc=body.rpc;
   const validKey=k=>typeof k==='string'&&/^(memories|wishes):[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(k);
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
  if(action==='send'){
   const name=typeof body.name==='string'?body.name.trim():'',group=body.group,text=typeof body.text==='string'?body.text.trim():'',template=body.template;
   if(!name||name.length>150||!GROUPS.has(group)||!text||text.length>12000||!Number.isInteger(template)||template<0||template>4||(/-NHVC$/i.test(name)&&!nhvc))return res.status(400).json({ok:false,error:'Thông tin thư không hợp lệ'});
   await db(c,'/rest/v1/uos_nhvc_letters',{method:'POST',headers:{Prefer:'return=minimal'},body:JSON.stringify({sender_name:name,group_code:group,body:text,template})});
   return res.status(200).json({ok:true});
  }
  if(action==='inbox'){
   if(!nhvc)return res.status(403).json({ok:false,error:'Chỉ NHVC đã xác thực được đọc thư'});
   const offset=Number.isInteger(body.offset)&&body.offset>=0&&body.offset<=100000?body.offset:0;
   const letters=await db(c,'/rest/v1/uos_nhvc_letters?select=id,sender_name,group_code,body,template,created_at&order=created_at.desc,id.desc&offset='+offset+'&limit=40');
   return res.status(200).json({ok:true,letters,more:letters.length===40});
  }
  return res.status(400).json({ok:false});
 }catch(e){console.error('UOS API v3: stage='+stage+' upstream='+(e.upstream||'network'));const status=e.upstream?'HTTP '+e.upstream:'lỗi kết nối';const area={auth:'xác thực Supabase',pin:'kiểm tra PIN',feed:'tải thông báo',send:'gửi thư',inbox:'đọc thư',legacy_rpc:'tương tác'}[stage]||'xử lý';return res.status(503).json({ok:false,error:'Máy chủ gặp lỗi khi '+area+' ('+status+'). Kiểm tra cấu hình Supabase/Vercel.'})}
};
