const crypto = require('node:crypto');
module.exports = function(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST') return res.status(405).json({ok:false});
 const expected=process.env.NHVC_PIN;
 if(!/^\d{4}$/.test(expected||'')) return res.status(503).json({ok:false});
 let body=req.body; if(typeof body==='string'){try{body=JSON.parse(body)}catch{return res.status(400).json({ok:false})}}
 const pin=body?.pin;
 if(typeof pin!=='string'||!/^\d{4}$/.test(pin)||!crypto.timingSafeEqual(Buffer.from(pin),Buffer.from(expected))) return res.status(401).json({ok:false});
 return res.status(200).json({ok:true});
};
