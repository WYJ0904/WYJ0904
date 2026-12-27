import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const { projects, catalog, github } = JSON.parse(read('content.json'));
const html = read('public/index.html');

test('The bilingual directory includes every project and its public source', () => {
  const items = catalog.flatMap(group => group.items);
  const repos = new Set(items.map(item => item.repo));
  assert.equal(repos.size, items.length);
  assert.equal(repos.size, 17);
  for (const repo of repos) assert.ok(html.includes(`href="${github}/${repo}"`));
  for (const p of Object.values(projects)) {
    for (const key of ['description', 'action', 'status']) assert.ok(p.en[key]);
  }
  assert.ok(html.includes('id="language"'));
  assert.doesNotMatch(html, /chromewebstore\.google\.com|chrome\.google\.com\/webstore|microsoftedge\.microsoft\.com/);
});

test('Preserve the eleven play routes and both protected downloads', () => {
  const paths = projects.lab.items.map(item => new URL(item.url, 'https://www.thewyj.uk').pathname);
  assert.deepEqual(paths, ['reaction','illusions','archives','physics','evolab','fractal','traffic','chain','timefall','ants','cosmic'].map(name => '/lab/' + name + '/'));
  for (const slug of ['littoral', 'littoral-world']) {
    assert.ok(html.includes(`data-endpoint="/api/${slug}-download"`));
  }
  assert.doesNotMatch(html, /href="[^"]*(?:\.zip|\/api\/littoral[^"]*-download)"/i);
  const version = createHash('sha256').update(read('public/download.js').replaceAll('\r\n','\n')).digest('hex').slice(0,12);
  assert.ok(read('public/app.js').includes('download.js?v=' + version));
});
