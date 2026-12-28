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
  assert.equal(repos.size, 20);
  for (const item of items) {
    const path = item.repo === 'game1' ? 'game1/tree/' + item.tag : item.repo;
    assert.ok(html.includes('href="' + github + '/' + path + '"'));
  }
  for (const p of Object.values(projects)) {
    for (const key of ['description', 'action', 'status']) assert.ok(p.en[key]);
  }
  assert.ok(html.includes('id="language"'));
  assert.ok(html.includes('https://chromewebstore.google.com/detail/ljcnnhekgbiceoaakhfgiejnkcifjkfo'));
  for (const item of items) {
    const repository = item.repo.split('/')[0];
    assert.ok(html.includes(github + '/' + repository + '/releases/tag/' + item.tag), item.repo);
  }
  assert.ok(html.includes('https://game.thewyj.uk/after-the-bell/'));
  assert.ok(html.includes('https://game.thewyj.uk/fracture-files/'));
  assert.ok(html.includes('AGPL-3.0-only'));
});

test('Preserve the eleven play routes and both protected downloads', () => {
  const paths = projects.lab.items.map(item => new URL(item.url, 'https://thewyj.uk').pathname);
  assert.deepEqual(paths, ['reaction','illusions','archives','physics','evolab','fractal','traffic','chain','timefall','ants','cosmic'].map(name => '/lab/' + name + '/'));
  for (const slug of ['littoral', 'littoral-world']) {
    assert.ok(html.includes(`data-endpoint="/api/${slug}-download"`));
  }
  assert.doesNotMatch(html, /href="[^"]*(?:\.zip|\/api\/littoral[^"]*-download)"/i);
  const version = createHash('sha256').update(read('public/download.js').replaceAll('\r\n','\n')).digest('hex').slice(0,12);
  assert.ok(read('public/app.js').includes('download.js?v=' + version));
});
