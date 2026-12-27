// Build with the checked out Aeris source as a read-only input. No secrets or local configuration go to assets.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
const root=path.resolve(process.argv[2]),output=path.resolve(process.argv[3]);
const require=createRequire(root+'/package.json');
const {build}=require('esbuild');
const files=fs.readdirSync(path.join(root,'.wrangler/pages-output'),{recursive:true}).map(p=>p.replaceAll('\\','/'))
  .filter(p=>!p.startsWith('functions/')&&p!=='sw.js'&&/^[\w./-]+\.(?:js|mjs|css|png|ico|svg|webp|woff2?|json)$/.test(p)).map(p=>'/'+p);
if(!files.includes('/app.js')||!files.includes('/styles.css'))throw Error('Missing audited Aeris staging tree');
const policy=await import(pathToFileURL(path.join(root,'functions/extension-privacy.js')));
const html=(await policy.onRequestGet().text()).replace(/<link rel="icon"[^>]+>|<link rel="stylesheet"[^>]+>/g,'').replace('</head>','<link rel="stylesheet" href="/brand/styles.css"></head>').replace('href="/"','href="https://aeris.thewyj.uk/"').replace('href="/privacy"','href="https://aeris.thewyj.uk/privacy"');
if(!html.includes('Chrome')||!html.includes('Edge')||!html.includes('1.0.1')||html.includes('<script'))throw Error('Policy validation failed');
execFileSync(process.execPath,['isolated-build.mjs',output],{stdio:'inherit'});
await build({entryPoints:['domain-worker.mjs'],format:'esm',platform:'browser',bundle:true,outfile:output+'/_worker.js',plugins:[{name:'verified-inputs',setup(b){
  b.onResolve({filter:/^\.\/aeris-transition\.mjs$/},()=>({path:path.join(root,'functions/_lib/domain-transition.mjs')}));
  b.onResolve({filter:/^\.\/domain-gateway\.mjs$/},()=>({path:path.join(root,'functions/_lib/domain-gateway.mjs')}));
  b.onResolve({filter:/^\.\/legacy-assets\.mjs$/},args=>({path:args.path,namespace:'files'}));
  b.onLoad({filter:/.*/,namespace:'files'},()=>({contents:'export const assets='+JSON.stringify(files)}));
  b.onResolve({filter:/^\.\/extension-policy\.mjs$/},args=>({path:args.path,namespace:'policy'}));
  b.onLoad({filter:/.*/,namespace:'policy'},()=>({contents:'export const privacyHTML='+JSON.stringify(html)}));
}}]});
const list=fs.readdirSync(output,{recursive:true});
if(list.some(p=>p.split(/[\\/]/).some(segment=>segment.startsWith('.')||['node_modules','functions','secret','docs','src'].includes(segment))||!/(?:^_headers$|^_worker\.js$|^_routes\.json$|\.(?:js|css|html|txt|xml|webp|svg|jpg|mp4)$)/.test(p)&&fs.statSync(path.join(output,p)).isFile()))throw Error('Unexpected release content');
console.log('Audited files',list.filter(p=>fs.statSync(path.join(output,p)).isFile()).length);
