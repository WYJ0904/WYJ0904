// Build only into a fresh, local upload directory. Keep the full and public media sets separate.
import {readFileSync as read, writeFileSync, mkdirSync, cpSync, existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
const out=resolve(process.argv[2]);
if (existsSync(out)) throw Error('Use a new staging directory');
const get=name=>read(name,'utf8').replaceAll('\r\n','\n');
const put=(name,data)=>writeFileSync(resolve(out,name),data);
const {projects}=JSON.parse(get('content.json'));
const html=get('public/index.html');
const controls=get('public/app.js');
cpSync('public',out,{recursive:true});
mkdirSync(out+'/brand');
mkdirSync(out+'/delivery');
const hash=text=>createHash('sha256').update(text).digest('hex').slice(0,12);
const ui=controls.slice(controls.indexOf('const $ ='))
 .replace(/let savedLanguage;[\s\S]+?const filters =/,[
   "const options = new URLSearchParams(location.search);",
   "if (options.get('lang') === 'en') setLanguage('en');",
   "if (['light','dark'].includes(options.get('theme'))) root.dataset.theme=options.get('theme');",
   "function rememberView() {",
   "  const prefs=new URLSearchParams({lang: root.lang, theme: root.dataset.theme});",
   "  try { history.replaceState(null,'','?'+prefs+location.hash); } catch (error) { if (error.name!=='SecurityError') throw error; }",
   "}",
   "language.onclick = () => {setLanguage(localize('en','zh-CN'));updateTheme();schedule();rememberView()};",
   "const filters ="
 ].join('\n'))
 .replace(/  try \{\s*localStorage\.setItem\('thewyj-theme'[\s\S]*?\n};/,'  rememberView();\n};')
 .replace(/for \(const panel of document.querySelectorAll\('dialog'\)\) \{[^}]+\}/,'')
 .replace('dialog.showModal();', "for (const a of dialog.querySelectorAll('[data-delivery]')) { const url=new URL(a.href);url.searchParams.set('lang',root.lang);url.searchParams.set('theme',root.dataset.theme);a.href=url.href; }\n  dialog.showModal();");
if(/localStorage|sessionStorage|indexedDB|document\.cookie|serviceWorker|setupDownload|fetch\(|XMLHttpRequest|postMessage|\bimport\b/.test(ui)) throw Error('Unexpected capability in the brand script');
const isolated=html.replaceAll('href="/lab/','href="https://lab.thewyj.uk/lab/').replace('https://thewyj.uk/assets/','https://thewyj.uk/brand/assets/').replace('<script src="theme.js"></script>','')
 .replace('</head>', '<style>.installed-aeris{display:none}@media(display-mode:standalone){.installed-aeris{display:block;padding-block:16px;line-height:1.6}.installed-aeris a{text-decoration:underline}}</style></head>')
 .replace('<body id="top">','<body id="top"><aside class="wrap installed-aeris"><a href="https://aeris.thewyj.uk/login"><span data-en="Sign in to Aeris at its new address">前往 Aeris 新地址重新登录</span> ↗</a> <span data-en="Unsynced content stays on this device. Keep the old site data.">未同步内容仍在本机，请保留旧站数据。</span></aside>')
 .replace(/<script src="app\.js[^"]*" type="module"><\/script>/,'<script defer src="/brand/ui.js?v='+hash(ui)+'"></script>')
 .replace('href="styles.css','href="/brand/styles.css')
 .replace(/([" ,])assets\//g,'$1/brand/assets/')
 .replace(/<div id="[^"]*verification" data-config="[^"]+" data-endpoint="\/api\/(littoral(?:-world)?)-download"[\s\S]*?<\/a><\/div>/g,
  '<a class="go" data-delivery href="https://download.thewyj.uk/$1"><span data-en="Verify and download">验证并下载</span> ↗</a>');
if((isolated.match(/data-delivery/g)||[]).length!==2||/data-endpoint=|src="(?:theme|app)\.js/.test(isolated)) throw Error('Brand isolation failed');
put('brand/index.html',isolated);
put('brand/ui.js',ui);
const doc=(title,body,script='')=>'<!doctype html><html lang="zh-CN" data-theme="auto"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title><link rel="icon" href="data:,"><link rel="stylesheet" href="/styles.css"><style>main.wrap{max-width:960px;padding:clamp(24px,6vw,84px) 20px}.intro h1{font-size:clamp(32px,5vw,56px);letter-spacing:-.04em;margin:44px 0 24px}.intro p{margin:18px 0}.intro a{text-decoration:underline;text-underline-offset:4px}.intro button{padding:10px 18px;border:1px solid currentColor;border-radius:22px}.collection{margin-top:36px;grid-template-columns:repeat(auto-fill,minmax(175px,1fr));gap:28px}.collection li{display:grid;gap:10px;align-content:start}.collection img{width:100%;height:auto;border-radius:12px}@media(max-width:520px){.collection{grid-template-columns:repeat(2,minmax(0,1fr));gap:22px 14px}}</style></head><body><main class="wrap"><section class="intro"><a href="https://thewyj.uk/" rel="noreferrer">TheWYJ ↗</a><h1>'+title+'</h1>'+body+'</section></main>'+script+'</body></html>';
for(const p of Object.values(projects).filter(p=>p.download)){
 const d=p.download,key=d.endpoint.slice(5,-9);
 if(!['littoral','littoral-world'].includes(key))throw Error('Unexpected release');
 put('delivery/'+key+'.html',doc([p.name,p.version].filter(Boolean).join(' '),
 '<p>ZIP · '+d.size+'</p><p><button id="language">English</button></p><section id="check" aria-live="polite"><div data-config="'+d.config+'" data-endpoint="'+d.endpoint+'" data-file="'+d.file+'"></div><p data-download-status></p><button data-retry hidden>重试 / Retry</button></section>',
 '<script type="module" src="/verify.js"></script>'));
}
put('verify.js',[
 "import {setupDownload} from '/download.js?v="+hash(get('public/download.js'))+"';",
 "const options=new URLSearchParams(location.search),root=document.documentElement;",
 "if(['light','dark'].includes(options.get('theme')))root.dataset.theme=options.get('theme');",
 "const button=document.getElementById('language'),panel=document.getElementById('check');",
 "const english=options.get('lang')==='en';root.lang=english?'en':'zh-CN';button.textContent=english?'中文':'English';",
 "button.onclick=()=>{options.set('lang',english?'zh-CN':'en');location.search=options.toString()};",
 "panel.open=true;setupDownload(panel);panel.dispatchEvent(new Event('opened'));"
].join('\n'));
put('delivery/index.html',doc('Littoral','<p><a href="/littoral">Littoral 4.0 ↗</a></p><p><a href="/littoral-world">Littoral World 3.0 ↗</a></p>'));
put('experiments.html',doc('互动实验室 · Interactive Lab','<ul class="collection">'+projects.lab.items.map(({url,name,en,image})=>'<li><img width="450" height="800" src="/assets/'+image+'" alt=""><strong>'+name+' · '+en.name+'</strong><a href="'+url+'">试玩 / Play ↗</a></li>').join('')+'</ul>'));
put('_routes.json',JSON.stringify({version:1,include:['/*'],exclude:[]}));
