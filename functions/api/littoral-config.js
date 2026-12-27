export function onRequest({request,env}) {
 const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
 if(request.method!=='GET') return new Response(JSON.stringify({message:'Method not allowed'}),{status:405,headers:{...headers,Allow:'GET'}});
 if (!env.TURNSTILE_SITE_KEY) return new Response(JSON.stringify({message:'验证暂未配置'}),{status:503,headers});
 return new Response(JSON.stringify({sitekey:env.TURNSTILE_SITE_KEY}),{headers});
}
