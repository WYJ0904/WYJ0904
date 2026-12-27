import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const { projects, featured, updates, works, github } = JSON.parse(readFileSync('content.json', 'utf8'));
const esc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
const asset = (file) => {
  if (!/^[\w.-]+$/.test(file) || !existsSync('public/assets/' + file)) throw Error('素材缺失 ' + file);
  return 'assets/' + file;
};
const srcset = (list) =>
  list
    .split(',')
    .map((part) => {
      const [file, width] = part.trim().split(' ');
      return [asset(file), width].filter(Boolean).join(' ');
    })
    .join(', ');
const safeURL = (value) => {
  if (/^\/lab\/[a-z0-9-]+\/$/.test(value)) return esc(value);
  if (new URL(value).protocol !== 'https:') throw Error('请检查外链 ' + value);
  return esc(value);
};
const pad = (n) => String(n).padStart(2, '0');
const title = (p) => esc([p.name, p.version].filter(Boolean).join(' '));
const date = (p) => `<time datetime="${p.date}">${p.date.replaceAll('-', '.')}</time>`;
const paths = {
  out: 'M5 19 19 5M6 5h13v13',
  arrow: 'M3 12h18m-7-7 7 7-7 7',
  prev: 'm15 5-7 7 7 7',
  next: 'm9 5 7 7-7 7',
  close: 'M5 5l14 14M5 19 19 5',
  moon: 'M20.8 14A9.1 9.1 0 0 1 10 3.2 9.1 9.1 0 1 0 20.8 14Z',
  sun: 'M16.25 12a4.25 4.25 0 1 1-8.5 0 4.25 4.25 0 1 1 8.5 0M12 1v2m0 18v2M1 12h2m18 0h2M4.2 4.2l1.5 1.5m12.6 12.6 1.5 1.5M4.2 19.8l1.5-1.5M18.3 5.7l1.5-1.5',
  play: 'M7 4v16l13-8Z',
  pause: 'M7 5h3v14H7zm7 0h3v14h-3Z',
  down: 'M12 3v13m-6-6 6 6 6-6M4 20h16',
};
const icon = (name) =>
  `<svg class="i-${name}" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[name]}"/></svg>`;
const link = (url, label) => `<a href="${safeURL(url)}">${esc(label)} ${icon('out')}</a>`;
const colors = (p) => `style="--light:${p.colors[0]};--dark:${p.colors[1]}"`;
function action(p, cls, content) {
  return p.url
    ? `<a class="${cls}" href="${safeURL(p.url)}">${content}</a>`
    : `<button class="${cls}" type="button" data-open="${p.dialog}" aria-haspopup="dialog" aria-controls="${p.dialog}">${content}</button>`;
}
const arrow = (p) => icon(p.url ? 'out' : p.download ? 'down' : 'arrow');
function picture(p, hero = false, first = false) {
  const loading = first ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"';
  if (p.showcase) {
    const covers = hero ? p.showcase : p.showcase.slice(-3);
    return `<span class="covers">${covers
      .map((i) => {
        const item = p.items[i - 1];
        if (hero && i === p.showcase[2] && p.portrait)
          return `<picture><source media="(max-width:660px) and (orientation:portrait)" srcset="${srcset(p.portrait)}"><img ${loading} src="${asset(item.image)}" alt="${esc(item.name)}"></picture>`;
        return `<img ${loading} src="${asset(item.image)}" alt="${esc(item.name)}">`;
      })
      .join('')}</span>`;
  }
  return `<picture>
    ${hero && p.portrait ? `<source media="(max-width: 660px) and (orientation: portrait)" srcset="${srcset(p.portrait)}">` : ''}
    <img ${loading} src="${asset(p.image)}" ${hero && p.desktop ? 'srcset="' + srcset(p.desktop) + '"' : ''} alt="${esc(p.alt)}">
  </picture>`;
}
function slide(id, i) {
  const p = projects[id];
  const media = picture(p, true, !i);
  return `<article class="slide ${id}" role="group" aria-roledescription="幻灯片" aria-label="${i + 1} / ${featured.length} · ${title(p)}" ${i ? 'inert' : 'data-active'}>
    ${i ? `<template>${media}</template>` : media}
    <div class="caption">
      <div class="metadata">${date(p)}<span>${esc(p.status)}</span></div>
      <h2 ${p.titleInImage ? 'class="sr"' : ''}>${title(p)}</h2>
      <p>${esc(p.description)}</p>
      ${action(p, 'primary', p.video ? `<span class="play">${icon('play')}</span>${esc(p.action)}<small>${esc(p.duration)}</small>` : esc(p.action) + arrow(p))}
    </div>
    ${p.credit ? `<span class="credit">${esc(p.credit)}</span>` : ''}
  </article>`;
}
function update(id) {
  const p = projects[id];
  return `<li ${colors(p)}>${action(p, 'update', `${date(p)}<strong>${title(p)}</strong><span class="news">${esc(p.news)}</span><span class="status">${esc(p.status)}</span>${arrow(p)}`)}</li>`;
}
function work(id) {
  const p = projects[id];
  return `<article id="work-${id}" class="project ${id}" ${colors(p)}>
    ${action(p, 'visual', `<template>${picture(p)}</template>${p.credit ? `<span class="credit">${esc(p.credit)}</span>` : ''}<span class="sr">${esc(p.action)} · ${title(p)}</span>`)}
    <div class="details"><div><h3>${title(p)}</h3><p>${esc(p.category)}<span>${esc(p.description)}</span></p></div>
    ${action(p, 'go', esc(p.action) + arrow(p))}</div>
  </article>`;
}
function dialog(p) {
  let body;
  if (p.video)
    body = `<video playsinline controls preload="none" data-src="${asset(p.video)}" aria-label="${title(p)} 成片"></video>
    <p>${esc(p.description)} · ${p.duration}</p>`;
  if (p.detail)
    body = `<p>${esc(p.detail)}</p><img loading="lazy" src="${asset(p.detailImage)}" alt="${esc(p.detailCaption)}"><p>${esc(p.detailCaption)}</p>`;
  if (p.items)
    body = `<p>${p.items.length} 款原创互动作品已全部开放试玩。</p>
    <ul class="collection">${p.items.map((item) => `<li><img loading="lazy" width="450" height="800" src="${asset(item.image)}" alt=""><strong>${esc(item.name)}</strong>${item.url ? link(item.url, '试玩') : '<span>已完成 · 暂未开放试玩</span>'}</li>`).join('')}</ul>`;
  if (p.download) {
    const d = p.download;
    const prefix = p.dialog === 'download' ? '' : p.dialog + '-';
    body = (body || '') + `<p>ZIP · ${esc(d.size)}</p><div id="${prefix}verification" data-config="${esc(d.config)}" data-endpoint="${esc(d.endpoint)}" data-file="${esc(d.file)}"></div>
    <p id="${prefix}download-status" data-download-status role="status"></p><button id="${prefix}retry" data-retry hidden>重新验证</button>
    <div id="${prefix}local" data-local hidden><p>本地预览请前往现有官网，选择下载并完成人机验证。</p>${link(d.official, '前往官网下载')}</div>`;
  }
  if (!body) throw Error('缺少详情 ' + p.name);
  return `<dialog id="${p.dialog}" aria-labelledby="${p.dialog}-title">
    <div class="dialog-head"><h2 id="${p.dialog}-title">${title(p)}</h2><button autofocus aria-label="关闭" data-close>${icon('close')}</button></div>
    ${body}</dialog>`;
}
if (!featured.length || !featured.every((id) => projects[id]?.date && projects[id].status))
  throw Error('请检查轮播配置');
if (!updates.every((id) => projects[id]?.date && projects[id].news)) throw Error('请检查动态配置');
const seo = 'TheWYJ · 游戏、软件与数字影像';
const desc =
  '探索 WYJ0904 的原创作品与开发动态，观看 WUHAN，浏览互动实验室、裂痕档案和 Littoral 系列，访问 Aeris 与 DS。';
const html = `<!doctype html>
<html lang="zh-CN" data-theme="auto">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${seo}</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="https://www.thewyj.uk/">
<meta property="og:type" content="website">
<meta property="og:locale" content="zh_CN">
<meta property="og:site_name" content="TheWYJ">
<meta property="og:url" content="https://www.thewyj.uk/">
<meta property="og:title" content="${seo}">
<meta property="og:description" content="${desc}">
<meta property="og:image" content="https://www.thewyj.uk/${asset('placeholder.svg')}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="WUHAN · 武汉三维 CG 宣传片">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="assets/placeholder.svg" type="image/svg+xml">
<script src="theme.js"></script>
<link rel="stylesheet" href="styles.css">
<script src="app.js" type="module"></script>
</head>
<body id="top">
<a class="skip" href="#updates">跳至近期动态</a>
<header class="wrap"><a class="brand" href="#top" aria-label="TheWYJ 首页"><b aria-hidden="true">W</b>TheWYJ</a>
<nav aria-label="主导航"><a href="#updates">最新动态</a><a href="#works">成果展示</a>${link(github, 'GitHub')}
<button id="theme" aria-label="切换深浅色模式">${icon('moon')}${icon('sun')}</button></nav></header>
<main>
<h1 class="sr">${seo}</h1>
<section id="featured" aria-label="最新进展" aria-roledescription="轮播" tabindex="0">
  ${featured.map(slide).join('\n')}
  <div class="controls" ${featured.length === 1 ? 'hidden' : ''}>
    <button id="toggle" aria-label="暂停自动轮播">${icon('pause')}${icon('play')}</button>
    <div class="markers">${featured.map((id, i) => `<button aria-label="显示${title(projects[id])}" aria-current="${!i}"><span></span></button>`).join('')}</div>
    <button id="prev" aria-label="上一项">${icon('prev')}</button>
    <button id="next" aria-label="下一项">${icon('next')}</button>
  </div>
  <span class="sr" role="status" id="announcement"></span>
</section>
<section class="wrap" id="updates"><h2>近期动态</h2><ul>${updates.map(update).join('\n')}</ul></section>
<section class="wrap" id="works"><h2>成果展示</h2><div class="projects">${works.map(work).join('\n')}</div></section>
</main>
<footer class="wrap"><span>© 2026 WYJ0904</span><button data-open="license" aria-haspopup="dialog">开源与许可</button>${link(github, 'GitHub')}</footer>
${Object.values(projects)
  .filter((p) => p.dialog)
  .map(dialog)
  .join('\n')}
<dialog id="license" aria-labelledby="license-title"><div class="dialog-head"><h2 id="license-title">开源与许可</h2><button autofocus data-close aria-label="关闭">${icon('close')}</button></div>
<div class="oss-list">
<section><h3>应用</h3><a href="https://github.com/WYJ0904/thewyj.uk">Aeris ↗</a><a href="https://github.com/WYJ0904/DS">DS ↗</a><a href="https://github.com/WYJ0904/thewyj.uk/tree/main/extensions/aeris-ds">Aeris × DS ↗</a><a href="https://github.com/WYJ0904/steam-helper">Steam 选购助手 ↗</a></section>
<section><h3>游戏与互动</h3><a href="https://github.com/WYJ0904/game1">裂痕档案 ↗</a><a href="https://github.com/WYJ0904/after-the-bell-engine">下课见 · 引擎 ↗</a><a href="https://github.com/WYJ0904/interactive-lab">互动实验室 ↗</a></section>
<section><h3>Minecraft</h3><a href="https://github.com/WYJ0904/littoral">Littoral ↗</a><a href="https://github.com/WYJ0904/littoral-world">Littoral World ↗</a><a href="https://github.com/WYJ0904/aerolith">Aerolith ↗</a><a href="https://github.com/WYJ0904/dynamics">Dynamics ↗</a><a href="https://github.com/WYJ0904/tempest">Tempest ↗</a><a href="https://github.com/WYJ0904/terra">Terra ↗</a><a href="https://github.com/WYJ0904/surface">Surface ↗</a></section>
<section><h3>工具与网站</h3><a href="https://github.com/WYJ0904/code-clock">Code Clock ↗</a><a href="https://github.com/WYJ0904/base64-tools">Base64 Tools ↗</a><a href="https://github.com/WYJ0904/WYJ0904">TheWYJ ↗</a></section>
</div>
<p>作品与素材的版权归各自权利人所有。开源项目的使用条件以各仓库的 LICENSE 文件为准。公开展示不代表授权转载或分发。</p>
<p>Littoral 系列是 Minecraft 非官方作品，与 Mojang 或 Microsoft 无关联，未经两者认可。</p>${link(github, '在 GitHub 查看项目')}</dialog>
</body>
</html>\n`;
// V2 已缓存同名入口文件。保留公开路径，同时让新版本请求新内容。
function versionAssets(page) {
  for (const file of ['app.js', 'styles.css', 'assets/placeholder.svg']) {
    const version = createHash('sha256').update(readFileSync('public/' + file)).digest('hex').slice(0, 12);
    page = page.replaceAll(file + '"', file + '?v=' + version + '"');
  }
  return page;
}
writeFileSync('public/index.html', versionAssets(html));
writeFileSync('public/404.html', versionAssets(readFileSync('404.template.html', 'utf8')));
console.log('已生成 public/index.html', featured.length, '项轮播，', works.length, '项成果');
