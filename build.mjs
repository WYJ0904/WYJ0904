import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const { projects, featured, updates, works, github, catalog } = JSON.parse(readFileSync('content.json', 'utf8'));
// Self-hosters can supply a licensed film without changing the player or its controls.
if (projects.wuhan.video && !existsSync('public/assets/' + projects.wuhan.video)) {
  const film = projects.wuhan;
  delete film.video;
  delete film.dialog;
  film.url = 'https://thewyj.uk/#work-wuhan';
  film.action = '前往官网观看';
  film.en.action = 'Watch on site';
}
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
const text = (zh, en = zh) => zh === en ? esc(zh) : `<span data-en="${esc(en)}">${esc(zh)}</span>`;
const attr = (key, zh, en) => `${key}="${esc(zh)}" data-en-${key}="${esc(en)}"`;
const field = (p, key) => text(p[key], p.en[key]);
const name = (p, en = false) => [en ? p.en.name ?? p.name : p.name, p.version].filter(Boolean).join(' ');
const title = (p) => text(name(p), name(p, true));
const entries = catalog.flatMap(group => group.items);
const source = item => github + '/' + item.repo + (item.repo === 'game1' ? '/tree/' + item.tag : '');
const projectName = item => item.project ? title(projects[item.project]) : text(...item.name);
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
const link = (url, label, en) => `<a href="${safeURL(url)}">${text(label, en)} ${icon('out')}</a>`;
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
          return `<picture><source media="(max-width:660px) and (orientation:portrait)" srcset="${srcset(p.portrait)}"><img ${loading} src="${asset(item.image)}" ${attr('alt', item.name, item.en.name)}></picture>`;
        return `<img ${loading} src="${asset(item.image)}" ${attr('alt', item.name, item.en.name)}>`;
      })
      .join('')}</span>`;
  }
  return `<picture>
    ${hero && p.portrait ? `<source media="(max-width: 660px) and (orientation: portrait)" srcset="${srcset(p.portrait)}">` : ''}
    <img ${loading} src="${asset(p.image)}" ${hero && p.desktop ? 'srcset="' + srcset(p.desktop) + '"' : ''} ${attr('alt', p.alt, p.en.alt)}>
  </picture>`;
}
function slide(id, i) {
  const p = projects[id];
  const media = picture(p, true, !i);
  return `<article class="slide ${id}" role="group" ${attr('aria-roledescription','幻灯片','Slide')} ${attr('aria-label', `${i + 1} / ${featured.length} · ${name(p)}`, `${i + 1} / ${featured.length} · ${name(p, true)}`)} ${i ? 'inert' : 'data-active'}>
    ${i ? `<template>${media}</template>` : media}
    <div class="caption">
      <div class="metadata">${date(p)}<span>${field(p, 'status')}</span></div>
      <h2 ${p.titleInImage ? 'class="sr"' : ''}>${title(p)}</h2>
      <p>${field(p, 'description')}</p>
      ${action(p, 'primary', p.video ? `<span class="play">${icon('play')}</span>${field(p, 'action')}<small>${esc(p.duration)}</small>` : field(p, 'action') + arrow(p))}
    </div>
    ${p.credit ? `<span class="credit">${field(p, 'credit')}</span>` : ''}
  </article>`;
}
function update(id) {
  const p = projects[id];
  return `<li ${colors(p)}>${action(p, 'update', `${date(p)}<strong>${title(p)}</strong><span class="news">${field(p, 'news')}</span><span class="status">${field(p, 'status')}</span>${arrow(p)}`)}</li>`;
}
function work(id) {
  const p = projects[id];
  const entry = entries.find(item => item.project === id);
  return `<article id="work-${id}" class="project ${id}" ${colors(p)}>
    ${action(p, 'visual', `<template>${picture(p)}</template>${p.credit ? `<span class="credit">${field(p, 'credit')}</span>` : ''}<span class="sr">${field(p, 'action')} · ${title(p)}</span>`)}
    <div class="details"><div><h3>${title(p)}</h3><p>${field(p, 'category')}<span class="summary">${field(p, 'description')}</span></p></div>
    <div class="work-links">${action(p, 'go', field(p, 'action') + arrow(p))}${entry ? link(source(entry), 'GitHub') : ''}</div></div>
  </article>`;
}
function release(item) {
  const p = projects[item.project];
  const version = item.version;
  const actions = [];
  if (p) actions.push(action(p, 'go', field(p, 'action') + arrow(p)));
  if (item.url) actions.push(link(item.url, item.urlLabel?.[0] ?? '打开官网', item.urlLabel?.[1] ?? 'Website'));
  if (item.tag) {
    const tag = `${github}/${item.repo.split('/')[0]}/releases/tag/${item.tag}`;
    actions.push(item.android ? link(tag, 'Android APK') : link(tag, item.repo.includes('/tree/') ? '解压包' : '下载', item.repo.includes('/tree/') ? 'ZIP' : 'Download'));
  }
  actions.push(link(source(item), 'GitHub'));
  return `<li ${p ? colors(p) : ''}>
    <div><h3>${projectName(item)}${version ? ` <small>${item.android ? 'Android ' : ''}v${esc(version)}</small>` : ''}</h3>
    <p>${p ? field(p, 'description') : text(...item.description)}</p></div>
    <div class="state">${item.status ? text(...item.status) : p ? field(p, 'status') : text('源码公开', 'Source available')}</div>
    <div class="release-links">${actions.join('')}</div>
  </li>`;
}
function dialog(p) {
  let body;
  if (p.video)
    body = `<video playsinline controls preload="none" data-src="${asset(p.video)}" ${attr('aria-label', name(p)+' 成片', name(p,true)+' film')}></video>
    <p>${field(p, 'description')} · ${p.duration}</p>`;
  if (p.detail)
    body = `<p>${field(p, 'detail')}</p><img loading="lazy" src="${asset(p.detailImage)}" ${attr('alt', p.detailCaption, p.en.detailCaption)}><p>${field(p, 'detailCaption')}</p>`;
  if (p.items)
    body = `<p>${text(`${p.items.length} 款原创互动作品已全部开放试玩。`, `Play all ${p.items.length} experiments in your browser.`)}</p>
    <ul class="collection">${p.items.map((item) => `<li><img loading="lazy" width="450" height="800" src="${asset(item.image)}" alt=""><strong>${field(item, 'name')}</strong>${item.url ? link(item.url, '试玩', 'Play') : '<span>已完成 · 暂未开放试玩</span>'}</li>`).join('')}</ul>`;
  if (p.download) {
    const d = p.download;
    const prefix = p.dialog === 'download' ? '' : p.dialog + '-';
    body = (body || '') + `<p>ZIP · ${esc(d.size)}</p><div id="${prefix}verification" data-config="${esc(d.config)}" data-endpoint="${esc(d.endpoint)}" data-file="${esc(d.file)}"></div>
    <p id="${prefix}download-status" data-download-status role="status"></p><button id="${prefix}retry" data-retry hidden>${text('重新验证','Retry verification')}</button>
    <div id="${prefix}local" data-local hidden><p>${text('本地预览请前往现有官网，选择下载并完成人机验证。','For downloads, visit the official site and complete verification.')}</p>${link(d.official, '前往官网下载', 'Go to the official site')}</div>`;
  }
  if (!body) throw Error('缺少详情 ' + p.name);
  return `<dialog id="${p.dialog}" aria-labelledby="${p.dialog}-title">
    <div class="dialog-head"><h2 id="${p.dialog}-title">${title(p)}</h2><button autofocus ${attr('aria-label','关闭','Close')} data-close>${icon('close')}</button></div>
    ${body}</dialog>`;
}
if (!featured.length || !featured.every((id) => projects[id]?.date && projects[id].status))
  throw Error('请检查轮播配置');
if (!updates.every((id) => projects[id]?.date && projects[id].news)) throw Error('请检查动态配置');
const seo = 'TheWYJ · 作品集、开源项目与软件下载';
const desc =
  '浏览 TheWYJ 开源项目与软件发行版，下载 Aeris、Littoral 和 Littoral World，游玩下课见、裂痕档案和 11 款互动作品，观看 WUHAN。';
const html = `<!doctype html>
<html lang="zh-CN" data-theme="auto">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${seo}</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="https://thewyj.uk/">
<meta property="og:type" content="website">
<meta property="og:locale" content="zh_CN">
<meta property="og:site_name" content="TheWYJ">
<meta property="og:url" content="https://thewyj.uk/">
<meta property="og:title" content="${seo}">
<meta property="og:description" content="${desc}">
<meta property="og:image" content="https://thewyj.uk/${asset('placeholder.svg')}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="TheWYJ">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
<script src="theme.js"></script>
<link rel="stylesheet" href="styles.css">
<script src="app.js" type="module"></script>
</head>
<body id="top">
<a class="skip" href="#updates">${text('跳至近期动态','Skip to news')}</a>
<header class="wrap"><a class="brand" href="#top" ${attr('aria-label','TheWYJ 首页','TheWYJ home')}><b aria-hidden="true">W</b>TheWYJ</a>
<nav ${attr('aria-label','主导航','Main navigation')}><a href="#updates">${text('动态','News')}</a><a href="#works">${text('作品','Work')}</a><a href="#releases">${text('开源与下载','Releases')}</a>${link(github, 'GitHub')}
<button id="language" lang="en" aria-label="Switch to English">EN</button>
<button id="theme" aria-label="切换深浅色模式">${icon('moon')}${icon('sun')}</button></nav></header>
<main>
<h1 class="sr">${text(seo, 'TheWYJ · Portfolio, open source and downloads')}</h1>
<section id="featured" ${attr('aria-label','最新进展','Highlights')} ${attr('aria-roledescription','轮播','Carousel')} tabindex="0">
  ${featured.map(slide).join('\n')}
  <div class="controls" ${featured.length === 1 ? 'hidden' : ''}>
    <button id="toggle" aria-label="暂停自动轮播">${icon('pause')}${icon('play')}</button>
    <div class="markers">${featured.map((id, i) => `<button ${attr('aria-label', '显示'+name(projects[id]), 'Show '+name(projects[id], true))} aria-current="${!i}"><span></span></button>`).join('')}</div>
    <button id="prev" ${attr('aria-label','上一项','Previous slide')}>${icon('prev')}</button>
    <button id="next" ${attr('aria-label','下一项','Next slide')}>${icon('next')}</button>
  </div>
  <span class="sr" role="status" id="announcement"></span>
</section>
<section class="wrap" id="updates"><h2>${text('近期动态','Latest news')}</h2><ul>
  <li><a class="update" href="#releases"><time datetime="2026-12-29">2026.12.29</time><strong>TheWYJ V4.1</strong><span class="news">${text('新增游戏、模组与浏览器扩展下载','New games, mods and browser extension downloads')}</span><span class="status">${text('已发布','Released')}</span>${icon('arrow')}</a></li>
  ${updates.map(update).join('\n')}</ul></section>
<section class="wrap" id="works"><h2>${text('成果展示','Selected work')}</h2><div class="projects">${works.map(work).join('\n')}</div></section>
<section class="wrap" id="releases">
  <h2>${text('开源与下载','Open source & downloads')}</h2>
  <p>${text('公开源码按需维护。发行页提供下载、校验值和构建说明。','Source is maintained as needed. See each repository for build and run instructions.')}</p>
  <div class="filters" role="group" ${attr('aria-label','项目分类','Project categories')}>
    <button aria-pressed="true" data-filter="all">${text('全部','All')} <small>${entries.length}</small></button>
    ${catalog.map(({label, items}, i) => `<button aria-pressed="false" data-filter="${i}">${text(...label)} <small>${items.length}</small></button>`).join('\n')}
  </div>
  ${catalog.map(({label, items}, i) => `<ul data-group="${i}" ${attr('aria-label', ...label)}>${items.map(release).join('\n')}</ul>`).join('\n')}
</section>
</main>
<footer class="wrap"><span>© 2026 WYJ0904 · V4.1</span><button data-open="license" aria-haspopup="dialog">${text('开源与许可','Source & licenses')}</button>${link(github, 'GitHub')}</footer>
${Object.values(projects)
  .filter((p) => p.dialog)
  .map(dialog)
  .join('\n')}
<dialog id="license" aria-labelledby="license-title"><div class="dialog-head"><h2 id="license-title">${text('开源与许可','Source & licenses')}</h2><button autofocus data-close ${attr('aria-label','关闭','Close')}>${icon('close')}</button></div>
<div class="oss-list">${catalog.map(group => `<section><h3>${text(...group.label)}</h3>${group.items.map(item => `<a href="${safeURL(source(item))}">${projectName(item)} ${icon('out')}</a>`).join('')}</section>`).join('')}</div>
<p>Original software by WYJ0904 — <a href="https://www.thewyj.uk">https://www.thewyj.uk</a></p>
<p>${text('原创软件采用 AGPL-3.0-only。允许商用、修改和分发，须保留署名及真实来源，并按协议提供对应源码。原有授权继续有效。','Original software is licensed under AGPL-3.0-only. Commercial use, changes and redistribution are permitted. Retain attribution, identify the source and provide corresponding source as required. Prior grants remain valid.')}</p>
<p>${text('两款游戏中有权授权的原创内容采用 CC BY 4.0。感谢各项目的开源贡献者与素材作者。具体范围及第三方条款见各仓库。','Original game content is available under CC BY 4.0 where the author holds the rights. Thanks to the contributors and artists. See each repository for scope and third-party terms.')}</p>
${link(github + '/WYJ0904/blob/main/ATTRIBUTION.md','署名与来源','Attribution')} ${link(github + '/WYJ0904/blob/main/THIRD_PARTY_NOTICES.md','第三方致谢','Third-party credits')}
<p>${text('Littoral 系列是 Minecraft 非官方作品，与 Mojang 或 Microsoft 无关联，未经两者认可。','These are unofficial Minecraft projects, unaffiliated with and not endorsed by Mojang or Microsoft.')}</p>${link(github, '在 GitHub 查看项目', 'View projects on GitHub')}</dialog>
</body>
</html>\n`;
// V2 已缓存同名入口文件。保留公开路径，同时让新版本请求新内容。
function versionAssets(page) {
  for (const file of ['app.js', 'styles.css', 'assets/favicon.svg']) {
    const version = createHash('sha256').update(readFileSync('public/' + file)).digest('hex').slice(0, 12);
    page = page.replaceAll(file + '"', file + '?v=' + version + '"');
  }
  return page.replace(/^[ \t]+$/gm, '');
}
writeFileSync('public/index.html', versionAssets(html));
writeFileSync('public/404.html', versionAssets(readFileSync('404.template.html', 'utf8')));
console.log('已生成 public/index.html', featured.length, '项轮播，', works.length, '项成果');
