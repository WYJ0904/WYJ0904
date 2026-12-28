import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker from '../direct-upload-worker.mjs';
const read = name => readFileSync(new URL('../'+name, import.meta.url), 'utf8');
const origin = 'https://thewyj.uk';

test('The brand and Aeris point to distinct HTTPS origins', () => {
  const page = read('public/index.html');
  assert.match(page, /rel="canonical" href="https:\/\/thewyj\.uk\/"/);
  assert.match(page, /property="og:url" content="https:\/\/thewyj\.uk\/"/);
  assert.ok(page.includes('href="https://aeris.thewyj.uk"'));
  assert.equal(page.split('https://www.thewyj.uk').length - 1, 2);
  assert.ok(page.includes('Original software by WYJ0904 — <a href="https://www.thewyj.uk">https://www.thewyj.uk</a>'));
  assert.equal(JSON.parse(read('content.json')).projects.aeris.url,'https://aeris.thewyj.uk');
  assert.ok(read('public/robots.txt').includes('Sitemap: '+origin+'/sitemap.xml'));
  assert.ok(read('public/sitemap.xml').includes('<loc>'+origin+'/</loc>'));
});

test('Pending www rule matches exactly one host and keeps path and query', () => {
  const rule = JSON.parse(read('ops/www-redirect.json'));
  assert.equal(rule.enabled, false);
  assert.equal(rule.expression, '(http.host eq "www.thewyj.uk")');
  assert.equal(rule.action, 'redirect');
  assert.deepEqual(rule.action_parameters.from_value, {
    status_code:301, target_url:{expression:'concat("https://thewyj.uk", http.request.uri.path)'}, preserve_query_string:true
  });
});

test('The download worker only handles its six explicit routes and rejects other origins before use', async () => {
  const expected = ['config','download','world-download'].flatMap(part =>
    ['/api/littoral-'+part,'/api/littoral-'+part+'/']);
  assert.deepEqual(JSON.parse(read('direct-upload-routes.json')), {version:1,include:expected,exclude:[]});
  const env = {SITE_ORIGIN:origin, DOWNLOAD_DB:{}, DOWNLOAD_BUCKET:{}, IP_HASH_SECRET:'test',TURNSTILE_SECRET_KEY:'test'};
  for (const path of expected.filter(item=>item.includes('download'))) {
    for (const other of ['null','https://www.thewyj.uk','https://aeris.thewyj.uk','https://ds.thewyj.uk']) {
      const req = new Request(origin+path,{method:'POST',headers:{origin:other,'content-type':'application/json'},body:'{}'});
      const res = await worker.fetch(req,env,{waitUntil(){}});
      assert.equal(res.status,403);
      assert.equal(res.headers.has('access-control-allow-origin'),false);
    }
  }
});
