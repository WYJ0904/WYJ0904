// Retained Functions with direct-upload routing adapter.
const configHandler = (() => {
function onRequest({request,env}) {
 const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
 if(request.method!=='GET') return new Response(JSON.stringify({message:'Method not allowed'}),{status:405,headers:{...headers,Allow:'GET'}});
 if (!env.TURNSTILE_SITE_KEY) return new Response(JSON.stringify({message:'验证暂未配置'}),{status:503,headers});
 return new Response(JSON.stringify({sitekey:env.TURNSTILE_SITE_KEY}),{headers});
}

return onRequest;
})();
const downloadHandler = (() => {
const VERIFY_URL='https://challenges.cloudflare.com/turnstile/v0/siteverify';
const KEY='Littoral-4.0.zip';
const WORLD_FILE='Littoral-World-3.0-Full.zip';
const WORLD_PARTS=[
 [2730000,'f23ade9fb747fcb1ce63acb6646d4894'],
 [2730000,'d4ad9a92de0d9095264c58a6a433fec1'],
 [2730000,'86a9a37f43840e2c07466229abadac3a'],
 [2730000,'986c3985b2d4f74e72b43fced1ef9857'],
 [2715083,'f45d82b49bca319846f911a5dbe72cb3']
];
async function worldArchive(bucket){
 const objects=await Promise.all(WORLD_PARTS.map((_,i)=>bucket.get('releases/littoral-world/3.0/chunk-'+i)));
 if(objects.some((o,i)=>!o||o.size!==WORLD_PARTS[i][0]||o.etag!==WORLD_PARTS[i][1]||!o.body)){
  await Promise.allSettled(objects.map(o=>o?.body?.cancel()));
  return null;
 }
 let index=0,reader;
 const body=new ReadableStream({
  async pull(controller){
   try{
    while(index<objects.length){
     reader ||= objects[index].body.getReader();
     const {value,done}=await reader.read();
     if(!done){controller.enqueue(value);return;}
     reader.releaseLock();reader=undefined;index++;
    }
    controller.close();
   }catch(e){
    if(reader) await reader.cancel(e).catch(()=>{});
    await Promise.allSettled(objects.slice(index+1).map(o=>o.body.cancel(e)));
    controller.error(e);
   }
  },
  async cancel(reason){
   if(reader)await reader.cancel(reason).catch(()=>{});
   await Promise.allSettled(objects.slice(index+(reader?1:0)).map(o=>o.body.cancel(reason)));
  }
 });
 return {body,size:WORLD_PARTS.reduce((n,[len])=>n+len,0)};
}
const ACTION='littoral_download';
const LIMIT=12;
const WINDOW_MS=10*60*1000;
const encoder=new TextEncoder();
const noStore={'Cache-Control':'private, no-store, max-age=0','X-Content-Type-Options':'nosniff'};
function json(message,status,extra={}){return new Response(JSON.stringify({message}),{status,headers:{...noStore,'Content-Type':'application/json; charset=utf-8',...extra}});}
async function digest(value){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(value))),b=>b.toString(16).padStart(2,'0')).join('');}
async function anonymize(ip, secret){
 const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,encoder.encode(ip))),b=>b.toString(16).padStart(2,'0')).join('');
}
async function limitedBody(request, cap=4096){
 if(Number(request.headers.get('content-length'))>cap) throw new Error('too large');
 if(!request.body) throw new Error('missing body');
 const reader=request.body.getReader(); const chunks=[]; let size=0;
 for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>cap){await reader.cancel();throw new Error('too large');}chunks.push(value);}
 const out=new Uint8Array(size);let off=0;for(const chunk of chunks){out.set(chunk,off);off+=chunk.length;}
 return JSON.parse(new TextDecoder().decode(out));
}
async function onRequest(context){
 const {request,env}=context;
 if(request.method!=='POST') return json('仅允许验证后下载。',405,{Allow:'POST'});
 if(!env.SITE_ORIGIN || !env.TURNSTILE_SECRET_KEY || !env.IP_HASH_SECRET || !env.DOWNLOAD_DB || !env.DOWNLOAD_BUCKET) return json('下载服务暂未配置。',503);
 const allowed=new URL(request.url);
 const source = request.headers.get('origin');
 const hosts=env.SITE_ORIGIN==='https://www.thewyj.uk' ? ['https://www.thewyj.uk','https://download.thewyj.uk'] : [env.SITE_ORIGIN];
 if(!hosts.includes(allowed.origin) || source!==allowed.origin) return json('无效的请求来源。',403);
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||'')) return json('无效的请求格式。',415);
 let token;try{({token}=await limitedBody(request));}catch{return json('无效的验证令牌。',400);}
 if(typeof token!=='string'||token.length<1||token.length>2048) return json('无效的验证令牌。',400);
 const ip=request.headers.get('CF-Connecting-IP');
 if(!ip) return json('无法识别请求来源。',403);
 try{
  const now=Date.now(), window=Math.floor(now/WINDOW_MS), ipKey=await anonymize(ip,env.IP_HASH_SECRET);
  const rate=await env.DOWNLOAD_DB.prepare('INSERT INTO download_rate (ip_key, window_id, count) VALUES (?, ?, 1) ON CONFLICT(ip_key, window_id) DO UPDATE SET count=count+1 WHERE count < ? RETURNING count').bind(ipKey,window,LIMIT).first();
  if(!rate) return json('下载请求过于频繁，请稍后重试。',429,{'Retry-After':String(Math.ceil(((window+1)*WINDOW_MS-now)/1000))});
  const payload=new URLSearchParams({secret:env.TURNSTILE_SECRET_KEY,response:token,remoteip:ip});
  const check=await fetch(VERIFY_URL,{method:'POST',body:payload,signal:AbortSignal.timeout(8000)});
  if(!check.ok) return json('暂时无法完成验证，请重试。',502);
  const verdict=await check.json();
  if(!verdict.success || verdict.hostname!==allowed.hostname || verdict.action!==ACTION) return json('人机验证未通过或已失效，请重新验证。',403);
  // Use a second atomic one-time check independently of Turnstile's
  // eventually-consistent token-redeeming behavior.
  const hash=await digest(token);
  const claim=await env.DOWNLOAD_DB.prepare('INSERT INTO redeemed_token (token_hash, expires_at) VALUES (?, ?) ON CONFLICT(token_hash) DO NOTHING RETURNING token_hash').bind(hash,now+10*60*1000).first();
  if(!claim) return json('该验证已使用，请重新验证。',409);
  const world=new URL(request.url).pathname.replace(/\/$/,'')==='/api/littoral-world-download';
  const object=world?await worldArchive(env.DOWNLOAD_BUCKET):await env.DOWNLOAD_BUCKET.get(KEY);
  if(!object) return json('下载文件暂未提供。',503);
  const cleanup=env.DOWNLOAD_DB.batch([
   env.DOWNLOAD_DB.prepare('DELETE FROM redeemed_token WHERE expires_at < ?').bind(now),
   env.DOWNLOAD_DB.prepare('DELETE FROM download_rate WHERE window_id < ?').bind(window-1)
  ]).catch(()=>{});
  if(typeof context.waitUntil==='function') context.waitUntil(cleanup); else void cleanup;
  const headers=new Headers({...noStore,'Content-Type':'application/zip','Content-Disposition':'attachment; filename="'+(world?WORLD_FILE:KEY)+'"'});
  if(Number.isSafeInteger(object.size)) headers.set('Content-Length',String(object.size));
  return new Response(object.body,{status:200,headers});
 }catch{return json('下载服务繁忙，请稍后重试。',503);}
}

return onRequest;
})();
export default {
 async fetch(request, env, ctx) {
 const path = new URL(request.url).pathname.replace(/\/$/, "");
 const handler = path === "/api/littoral-config" ? configHandler : (path === "/api/littoral-download" || path === "/api/littoral-world-download") ? downloadHandler : null;
 return handler ? handler({request,env,waitUntil:ctx.waitUntil.bind(ctx)}) : env.ASSETS.fetch(request);
 }
};
