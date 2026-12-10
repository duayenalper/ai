import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomBytes, timingSafeEqual, createHash } from 'node:crypto';
const page = await readFile(new URL('./index.html', import.meta.url));
const sessions = new Map(), attempts = new Map();
const ttl = 8 * 60 * 60 * 1000;
const defaultModel = process.env.NVIDIA_MODEL || 'meta/llama-3.3-70b-instruct';
const password = process.env.SITE_PASSWORD || 'şifre';
const secure = process.env.SECURE_COOKIE !== 'false';
const hash = s => createHash('sha256').update(s).digest();
function reply(res,status,data,headers={}) {res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...headers});res.end(JSON.stringify(data));}
function cookie(id,age){return 'studio='+id+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+age+(secure?'; Secure':'');}
async function body(req){let raw='';for await(const chunk of req){raw+=chunk;if(Buffer.byteLength(raw)>200000)throw Error('İstek çok büyük.')}return JSON.parse(raw||'{}');}
function info(s){return {connected:!!s.key,model:s.model};}
setInterval(()=>{const now=Date.now();for(const [id,s] of sessions)if(s.expires<now)sessions.delete(id);for(const [id,a] of attempts)if(a.until<now)attempts.delete(id)},60000).unref();
http.createServer(async(req,res)=>{
 try{
 const url=new URL(req.url,'http://localhost'), path=url.pathname;
 if(req.method==='GET'&&path==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"});return res.end(page);}
 if(!path.startsWith('/api/'))return reply(res,404,{error:'Bulunamadı'});
 if(req.method==='POST'&&(req.headers['sec-fetch-site']==='cross-site'||!req.headers['content-type']?.startsWith('application/json')))return reply(res,403,{error:'Geçersiz istek'});
 const id=req.headers.cookie?.match(/(?:^|;\s*)studio=([a-f0-9]{64})(?:;|$)/)?.[1];
 const s=sessions.get(id);
 if(path==='/api/login'&&req.method==='POST'){
 const ip=req.socket.remoteAddress||'unknown', now=Date.now();let a=attempts.get(ip);if(!a||a.until<now)a={count:0,until:now+60000};if(a.count>=10)return reply(res,429,{error:'Çok fazla deneme. Bir dakika bekleyin.'});
 const b=await body(req);if(typeof b.password!=='string'||!timingSafeEqual(hash(b.password),hash(password))){a.count++;attempts.set(ip,a);return reply(res,401,{error:'Şifre yanlış.'});}
 attempts.delete(ip);if(id)sessions.delete(id);const token=randomBytes(32).toString('hex'),session={key:process.env.NVIDIA_API_KEY||'',model:defaultModel,expires:now+ttl,busy:false,last:0};sessions.set(token,session);return reply(res,200,info(session),{'Set-Cookie':cookie(token,ttl/1000)});
 }
 if(!s||s.expires<Date.now())return reply(res,401,{error:'Oturum açmanız gerekiyor.'});
 if(path==='/api/session'&&req.method==='GET')return reply(res,200,info(s));
 if(req.method!=='POST')return reply(res,405,{error:'Geçersiz yöntem'});
 if(path==='/api/logout'){sessions.delete(id);return reply(res,200,{}, {'Set-Cookie':cookie('',0)});}
 const b=await body(req);
 if(path==='/api/config'){if(typeof b.model!=='string'||!/^[a-zA-Z0-9_.\/-]{1,160}$/.test(b.model))return reply(res,400,{error:'Geçersiz model kimliği.'});if(b.key){if(typeof b.key!=='string'||b.key.length>300||/\s/.test(b.key))return reply(res,400,{error:'Geçersiz API anahtarı.'});s.key=b.key;}s.model=b.model;return reply(res,200,info(s));}
 if(path==='/api/chat'){
 if(!s.key)return reply(res,400,{error:'Önce API ayarlarından NVIDIA anahtarını gir.'});
 if(s.busy||Date.now()-s.last<1000)return reply(res,429,{error:'Biraz bekleyip tekrar dene.'});
 if(!Array.isArray(b.messages)||!b.messages.length||b.messages.length>30||b.messages.some(m=>!m||!['user','assistant'].includes(m.role)||typeof m.content!=='string'||m.content.length>30000))return reply(res,400,{error:'Geçersiz mesaj.'});
 s.busy=true;s.last=Date.now();try{
 const upstream=await fetch('https://integrate.api.nvidia.com/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+s.key,'Content-Type':'application/json'},body:JSON.stringify({model:s.model,messages:b.messages.map(({role,content})=>({role,content})),max_tokens:2048,temperature:0.5,stream:false}),signal:AbortSignal.timeout(90000)});
 if(!upstream.ok)return reply(res,502,{error:'NVIDIA isteği başarısız ('+upstream.status+'). API anahtarını, kotayı ve model kimliğini kontrol et.'});
 const result=await upstream.json();const answer=result.choices?.[0]?.message?.content;if(typeof answer!=='string')return reply(res,502,{error:'NVIDIA boş yanıt döndürdü.'});return reply(res,200,{answer});
 }catch{return reply(res,502,{error:'NVIDIA bağlantısı başarısız veya zaman aşımına uğradı.'});}finally{s.busy=false;}
 }
 return reply(res,404,{error:'Bulunamadı'});
 }catch{return reply(res,400,{error:'İstek işlenemedi.'});}
}).listen(Number(process.env.PORT||3000),'0.0.0.0',()=>console.log('AI Studio ready'));
