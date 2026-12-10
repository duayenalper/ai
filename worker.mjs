export default {
 async fetch(request, env) {
  const url=new URL(request.url);
  if(url.pathname!=='/api/chat')return env.ASSETS.fetch(request);
  const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
  if(request.method!=='POST')return json({error:'Geçersiz yöntem.'},405);
  if(request.headers.get('Origin')!==url.origin)return json({error:'Yalnızca aynı siteden istek kabul edilir.'},403);
  if(!request.headers.get('Content-Type')?.startsWith('application/json'))return json({error:'Geçersiz istek.'},415);
  const auth=request.headers.get('Authorization')||'';
  if(!/^Bearer nvapi-[^\s]{1,250}$/.test(auth))return json({error:'Kendi NVIDIA API anahtarınızı girin.'},401);
  try{
   const raw=await request.text();if(raw.length>150000)return json({error:'Mesaj çok uzun.'},413);
   const b=JSON.parse(raw);
   if(typeof b.model!=='string'||!/^[a-zA-Z0-9_.\/-]{1,160}$/.test(b.model)||!Array.isArray(b.messages)||!b.messages.length||b.messages.length>30||b.messages.some(m=>!m||!['assistant','user'].includes(m.role)||typeof m.content!=='string'||m.content.length>30000))return json({error:'Geçersiz mesaj veya model.'},400);
   const upstream=await fetch('https://integrate.api.nvidia.com/v1/chat/completions',{method:'POST',headers:{Authorization:auth,'Content-Type':'application/json'},body:JSON.stringify({model:b.model,messages:b.messages.map(({role,content})=>({role,content})),max_tokens:2048,temperature:0.5,stream:false}),signal:AbortSignal.timeout(90000)});
   if(!upstream.ok)return json({error:'NVIDIA isteği başarısız ('+upstream.status+').'},upstream.status>=400&&upstream.status<500?upstream.status:502);
   const result=await upstream.json();return json(result);
  }catch{return json({error:'NVIDIA bağlantısı başarısız.'},502)}
 }
};
