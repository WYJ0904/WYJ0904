import downloads from './direct-upload-worker.mjs';
import {retiredWorker} from './aeris-transition.mjs';
import {privacyHTML} from './extension-policy.mjs';
import {legacyRoute,nativeView} from './legacy.mjs';

const apex='https://thewyj.uk', www='https://www.thewyj.uk', lab='https://lab.thewyj.uk', delivery='https://download.thewyj.uk';
const labPath=/^\/lab\/(?:reaction|illusions|archives|physics|evolab|fractal|traffic|chain|timefall|ants|cosmic)(?:\/(?:game-[12]\.js|index\.html)?)?$/;
const endpoints=new Set(['/api/littoral-config','/api/littoral-download','/api/littoral-world-download']);
const invalid=(status=404)=>new Response(null,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
function isolated(request,env,path,csp){
  const resource=new URL(request.url);
  resource.pathname=path;
  resource.search='';
  // Never let brand, lab or download assets receive login headers or the original query.
  const headers=new Headers();
  for(const h of ['Range','If-Range']) if(request.headers.has(h)) headers.set(h,request.headers.get(h));
  return env.ASSETS.fetch(new Request(resource,{method:request.method,headers,redirect:'manual'})).then(response=>{
    if(response.status>=300 && response.status!==304) return invalid();
    const h=new Headers(response.headers);
    for(const name of ['set-cookie','access-control-allow-origin','access-control-allow-credentials','location','link']) h.delete(name);
    h.set('Content-Security-Policy',csp);
    h.set('X-Content-Type-Options','nosniff');
    h.set('X-Frame-Options','DENY');
    h.set('Referrer-Policy','no-referrer');
    h.set('Permissions-Policy','camera=(), microphone=(), geolocation=(), payment=(), usb=()');
    h.set('Cache-Control','public, max-age=0, must-revalidate, no-transform');
    return new Response(response.body,{status:response.status,headers:h});
  });
}
const locked="default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'; worker-src 'none'";
const brandCsp=locked+"; sandbox allow-scripts; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self'; connect-src 'none'";
const labCsp=locked+"; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'none'";
const deliveryCsp=locked+"; script-src 'self' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://challenges.cloudflare.com; connect-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com";
function policy(request){
  return new Response(request.method==='HEAD'?null:privacyHTML,{headers:{
    'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store, no-transform',
    'Content-Security-Policy':locked+"; sandbox; style-src 'self'; img-src 'self'",
    'X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff',
  }});
}
export default {
 async fetch(request,env,ctx){
  const url=new URL(request.url), {origin,pathname:path}=url, read=['GET','HEAD'].includes(request.method);
  const preview=/^https:\/\/(?:[a-z0-9-]+\.)?thewyj-home\.pages\.dev$/.test(origin);
  if(![www,apex,delivery,lab].includes(origin)&&!preview)return invalid(421);
  if(path==='/assets/favicon.svg'&&read&&(origin===lab||origin===delivery))return isolated(request,env,path,locked);
  if(endpoints.has(path.replace(/\/$/,''))){
    if(origin!==delivery && origin!==www)return invalid(403);
    return downloads.fetch(request,env,ctx);
  }
  if(origin===lab){
    if(!read)return invalid(405);
    if(path==='/'||path==='/lab/'||path==='/lab')return isolated(request,env,'/experiments',labCsp);
    if(path==='/styles.css'||/^\/assets\/(?:lab-(?:[1-9]|10|11)\.webp|placeholder\.svg)$/.test(path))return isolated(request,env,path,labCsp);
    if(!labPath.test(path))return invalid();
    if(!path.endsWith('/')&&!path.endsWith('.js')){
      url.pathname=path.endsWith('/index.html')?path.slice(0,-10):path+'/';
      return Response.redirect(url.href,302);
    }
    return isolated(request,env,path,labCsp);
  }
  if(origin===delivery){
    if(!read)return invalid(405);
    if(['/', '/littoral','/littoral-world'].includes(path))return isolated(request,env,'/delivery'+path,deliveryCsp);
    if(['/styles.css','/verify.js','/download.js'].includes(path))return isolated(request,env,path,deliveryCsp);
    return invalid();
  }
  if(path==='/lab'||path==='/lab/'||labPath.test(path)){
    if(!read)return invalid(405);
    url.hostname='lab.thewyj.uk';
    if(path==='/lab'||path==='/lab/')url.pathname='/';
    return Response.redirect(url.href,302);
  }
  // The www cutover is a separate exact-host redirect rule, initially disabled.
  if(origin===www){
    if(!read||path.startsWith('/api/'))return invalid();
    return env.ASSETS.fetch(request);
  }
  if(path==='/'&&origin===apex&&nativeView(request))return legacyRoute(request,env);
  if(path==='/favicon.ico')return new Response(null,{status:204});
  if(path==='/sw.js')return retiredWorker(request)??invalid();
  if(path==='/extension-privacy'||path==='/extension-privacy/')return read?policy(request):invalid(405);
  if(path==='/'||path==='/index.html'||path.startsWith('/brand/')||path==='/sitemap.xml'||path==='/robots.txt'){
    if(!read)return invalid(405);
    if(path==='/'||path==='/index.html')return isolated(request,env,'/brand/',brandCsp);
    if(path==='/sitemap.xml'||path==='/robots.txt'||path==='/brand/ui.js')return isolated(request,env,path,brandCsp);
    if(path==='/brand/styles.css'||/^\/brand\/assets\/[a-zA-Z0-9_.-]+\.(?:webp|svg|jpg|mp4)$/.test(path))return isolated(request,env,path.slice(6),brandCsp);
    return invalid();
  }
  if(origin===apex)return legacyRoute(request,env);
  return invalid();
 }
};
