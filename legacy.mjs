import {forwardLegacy,legacyKind} from './domain-gateway.mjs';
import {assets} from './legacy-assets.mjs';
const old='https://thewyj.uk', app='https://aeris.thewyj.uk';
const files=new Set(assets);
const read=new Set(['GET','HEAD']);
// A presentation hint only. Authentication and entitlement checks always run at Aeris.
export const nativeView=request=>/(?:^|\s)thewyj-android\/[A-Za-z0-9._+()-]+(?:\s|$)/i.test(request.headers.get('User-Agent')||'');
export async function legacyRoute(request,env){
  const url=new URL(request.url),path=url.pathname;
  if(url.origin!==old)return new Response(null,{status:404});
  if(read.has(request.method)&&files.has(path)){
    const asset=new URL(url);
    asset.hostname='thewyj-uk.pages.dev';
    const result=await fetch(asset,{method:request.method,redirect:'manual'});
    if(result.status!==200||result.headers.get('Content-Type')?.includes('text/html'))return new Response(null,{status:404});
    return result;
  }
  if(path==='/clip-target'&&request.method==='POST'){
    // Do not forward an old PWA share or put its private content into a URL.
    return new Response(null,{status:303,headers:{Location:old+'/knowledge?clip83=error','Referrer-Policy':'no-referrer','Cache-Control':'no-store'}});
  }
  const kind=legacyKind(request.method,path);
  if(!kind)return new Response(null,{status:404,headers:{'Cache-Control':'no-store'}});
  if(kind==='page'&&!nativeView(request)&&!['/login','/register','/forgot-password','/knowledge','/clip-manifest','/manifest.webmanifest','/select'].includes(path)
      && !path.startsWith('/share/room/') && path!=='/tools/temporary-room'){
    const dest=new URL(app);
    dest.pathname=path; dest.search=url.search;
    return new Response(null,{status:302,headers:{Location:dest.href,'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
  }
  return forwardLegacy(request,env);
}
