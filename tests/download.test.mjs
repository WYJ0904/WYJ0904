import {test} from 'node:test';
import assert from 'node:assert/strict';
import {onRequest} from '../functions/api/littoral-download.js';
import {onRequest as config} from '../functions/api/littoral-config.js';
const origin='https://www.thewyj.uk';
const filename='Littoral-4.0.zip';
const bytes=Uint8Array.from([80,75,3,4,7,8,9]);
function mockEnv({missingFile=false}={}){
 const rate=new Map(), claims=new Set();
 const db={prepare(sql){let args=[];return {bind(...x){args=x;return this},async first(){
  if(sql.startsWith('INSERT INTO download_rate')) { const [ip,win,limit]=args,k=ip+':'+win,n=rate.get(k)||0;if(n>=limit)return null;rate.set(k,n+1);return {count:n+1};}
  if(sql.startsWith('INSERT INTO redeemed_token')){if(claims.has(args[0]))return null;claims.add(args[0]);return {token_hash:args[0]};}
  throw new Error('unknown SQL');
 }}} ,async batch(){return []}};
 return {SITE_ORIGIN:origin,TURNSTILE_SITE_KEY:'test-widget',TURNSTILE_SECRET_KEY:'mock-secret',IP_HASH_SECRET:'mock-long-hash-secret',DOWNLOAD_DB:db,DOWNLOAD_BUCKET:{async get(key){assert.equal(key,filename);return missingFile?null:{size:bytes.length,body:bytes}}}};
}
function req(token,opts={}){
 const {method='POST',requestOrigin=origin,host=origin,contentType='application/json',body, ip='203.0.113.1'}=opts;
 return new Request(host+'/api/littoral-download',{method,headers:{Origin:requestOrigin,'Content-Type':contentType,'CF-Connecting-IP':ip},...((method==='POST')?{body:body??JSON.stringify({token})}:{})});
}
function mockVerification(verdict){const original=globalThis.fetch;globalThis.fetch=async(url,opts)=>{assert.equal(url,'https://challenges.cloudflare.com/turnstile/v0/siteverify');assert.ok(opts.body.get('secret'));return new Response(JSON.stringify(verdict),{status:200});};return()=>globalThis.fetch=original;}
test('API: direct GET, invalid source, JSON type, oversized token, missing config blocked',async()=>{
 const env=mockEnv();
 assert.equal((await onRequest({request:req('token',{method:'GET'}),env})).status,405);
 assert.equal((await onRequest({request:req('token',{requestOrigin:'https://bad.example'}),env})).status,403);
 assert.equal((await onRequest({request:req('token',{host:'https://untrusted.example.invalid'}),env})).status,403);
 assert.equal((await onRequest({request:req('token',{contentType:'text/plain'}),env})).status,415);
 assert.equal((await onRequest({request:req('x'.repeat(2049)),env})).status,400);
 assert.equal((await onRequest({request:req('token'),env:{}})).status,503);
});
test('API: rejects false success, wrong hostname, wrong action',async()=>{
 for(const verdict of [{success:false},{success:true,hostname:'bad.example',action:'littoral_download'},{success:true,hostname:'www.thewyj.uk',action:'other'}]){
  const restore=mockVerification(verdict);
  try{assert.equal((await onRequest({request:req('valid'),env:mockEnv()})).status,403)}finally{restore();}
 }
});
test('API: success returns private ZIP and same token cannot be redeemed again',async()=>{
 const restore=mockVerification({success:true,hostname:'www.thewyj.uk',action:'littoral_download'});const env=mockEnv();
 try{
  const out=await onRequest({request:req('valid-one'),env});
  assert.equal(out.status,200);assert.equal(out.headers.get('Content-Type'),'application/zip');assert.match(out.headers.get('Content-Disposition'),/Littoral-4.0.zip/);assert.match(out.headers.get('Cache-Control'),/no-store/);assert.deepEqual(new Uint8Array(await out.arrayBuffer()),bytes);
  assert.equal((await onRequest({request:req('valid-one'),env})).status,409);
 }finally{restore();}
});
test('API: rate limit at 12 requests in same window and missing R2 object fails closed',async()=>{
 const restore=mockVerification({success:true,hostname:'www.thewyj.uk',action:'littoral_download'});const env=mockEnv({missingFile:true});
 try{
  for(let i=0;i<12;i++)assert.equal((await onRequest({request:req('token-'+i),env})).status,503);
  const res=await onRequest({request:req('overflow'),env});assert.equal(res.status,429);assert.ok(Number(res.headers.get('Retry-After'))>0);
 }finally{restore();}
});
test('config: exposes public sitekey only',async()=>{const res=config({request:new Request(origin+'/api/littoral-config'),env:mockEnv()});assert.deepEqual(await res.json(),{sitekey:'test-widget'});assert.equal(res.headers.get('Cache-Control'),'no-store');});
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
test('world release: verified, reconstructed ZIP, correct name, cross-release token reuse denied',async()=>{
 const archive=readFileSync(process.env.LW_RELEASE_ZIP);
 const restore=mockVerification({success:true,hostname:'www.thewyj.uk',action:'littoral_download'});
 const env=mockEnv();
 const oldGet=env.DOWNLOAD_BUCKET.get;
 env.DOWNLOAD_BUCKET.get=async key=>{
  if(key===filename)return oldGet(key);
  const i=Number(key.split('chunk-')[1]);assert.equal(key,'releases/littoral-world/3.0/chunk-'+i);
  const part=archive.subarray(i*2730000,(i+1)*2730000);
  return {size:part.length,etag:createHash('md5').update(part).digest('hex'),body:new Response(part).body};
 };
 const worldReq=token=>new Request(origin+'/api/littoral-world-download',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'203.0.113.1'},body:JSON.stringify({token})});
 try{
  const out=await onRequest({request:worldReq('world-test'),env});
  assert.equal(out.status,200);
  assert.equal(out.headers.get('Content-Disposition'),'attachment; filename="Littoral-World-3.0-Full.zip"');
  assert.equal(out.headers.get('Content-Length'),String(archive.length));
  assert.match(out.headers.get('Cache-Control'),/no-store/);
  assert.equal(createHash('sha256').update(Buffer.from(await out.arrayBuffer())).digest('hex'),createHash('sha256').update(archive).digest('hex'));
  assert.equal((await onRequest({request:req('world-test'),env})).status,409);
  const get=env.DOWNLOAD_BUCKET.get;
  env.DOWNLOAD_BUCKET.get=key=>key.endsWith('chunk-3')?null:get(key);
  assert.equal((await onRequest({request:worldReq('missing-world-chunk'),env})).status,503);
 }finally{restore();}
});
