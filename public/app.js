import { setupDownload } from './download.js?v=f9119ae253e5';

const $ = (selector) => document.querySelector(selector);
const root = document.documentElement;
const language = $('#language');
const localize = (zh, en) => root.lang === 'en' ? en : zh;
function setLanguage(lang) {
  root.lang = lang;
  language.textContent = localize('EN', '中文');
  language.lang = localize('en', 'zh-CN');
  language.ariaLabel = localize('Switch to English', '切换至中文');
  // Translate both mounted elements and covers waiting for lazy loading.
  const scopes = [document, ...Array.from(document.querySelectorAll('template'), el => el.content)];
  for (const scope of scopes) {
    for (const el of scope.querySelectorAll('[data-en]')) {
      el.dataset.zh ??= el.textContent;
      el.textContent = localize(el.dataset.zh, el.dataset.en);
    }
    for (const key of ['alt', 'aria-label', 'aria-roledescription']) {
      for (const el of scope.querySelectorAll(`[data-en-${key}]`)) {
        const original = 'data-zh-' + key;
        if (!el.hasAttribute(original)) el.setAttribute(original, el.getAttribute(key));
        el.setAttribute(key, localize(el.getAttribute(original), el.getAttribute('data-en-' + key)));
      }
    }
  }
  document.title = $('h1').textContent;
  $('#announcement').textContent = '';
}
let savedLanguage;
try {
  savedLanguage = localStorage.getItem('thewyj-language');
} catch {
  // Storage is optional.
}
if (savedLanguage === 'en') setLanguage('en');
language.onclick = () => {
  setLanguage(localize('en', 'zh-CN'));
  updateTheme();
  schedule();
  try {
    localStorage.setItem('thewyj-language', root.lang);
  } catch {
    // Keep the current language in memory.
  }
};
const filters = document.querySelectorAll('[data-filter]');
for (const button of filters) {
  button.onclick = () => {
    for (const other of filters) other.setAttribute('aria-pressed', String(other === button));
    const category = button.dataset.filter;
    for (const list of document.querySelectorAll('[data-group]')) {
      list.hidden = category !== 'all' && list.dataset.group !== category;
    }
  };
}

const system = matchMedia('(prefers-color-scheme: dark)');
function dark() {
  return root.dataset.theme === 'dark' || (root.dataset.theme === 'auto' && system.matches);
}
function updateTheme() {
  $('#theme').ariaLabel = dark() ? localize('切换到浅色模式', 'Use light mode') : localize('切换到深色模式', 'Use dark mode');
}
updateTheme();
system.onchange = updateTheme;
$('#theme').onclick = () => {
  root.dataset.theme = dark() ? 'light' : 'dark';
  updateTheme();
  try {
    localStorage.setItem('thewyj-theme', root.dataset.theme);
  } catch {
    /* 隐私模式下仍允许本次切换。 */
  }
};

function reveal(el) {
  const template = el.querySelector('template');
  if (template) template.replaceWith(template.content.cloneNode(true));
}
const gallery = new IntersectionObserver(
  (entries) => {
    for (const entry of entries)
      if (entry.isIntersecting) {
        reveal(entry.target);
        gallery.unobserve(entry.target);
      }
  },
  { rootMargin: '220px' },
);
document.querySelectorAll('.visual').forEach((el) => gallery.observe(el));

const hero = $('#featured');
const slides = [...hero.querySelectorAll('.slide')];
const markers = [...hero.querySelectorAll('.markers button')];
const toggle = $('#toggle');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
let current = 0,
  timer,
  paused = reduce.matches,
  hovering = false,
  inView = false;
function schedule() {
  clearTimeout(timer);
  toggle.classList.toggle('paused', paused);
  toggle.ariaLabel = paused ? localize('开启自动轮播', 'Start slideshow') : localize('暂停自动轮播', 'Pause slideshow');
  if (
    slides.length < 2 ||
    paused ||
    hovering ||
    !inView ||
    document.hidden ||
    hero.contains(document.activeElement) ||
    document.querySelector('dialog[open]')
  )
    return;
  timer = setTimeout(() => select(current + 1, false), 7000);
}
function select(index, manual = true) {
  if (manual) paused = true;
  const next = (index + slides.length) % slides.length;
  reveal(slides[next]);
  slides.forEach((slide, i) => {
    slide.inert = i !== next;
    slide.toggleAttribute('data-active', i === next);
    markers[i].setAttribute('aria-current', i === next ? 'true' : 'false');
  });
  current = next;
  if (manual) $('#announcement').textContent = slides[next].ariaLabel;
  schedule();
}
markers.forEach((el, i) => (el.onclick = () => select(i)));
$('#prev').onclick = () => select(current - 1);
$('#next').onclick = () => select(current + 1);
toggle.onclick = (event) => {
  paused = !paused;
  if (!paused && event.detail > 0) toggle.blur();
  schedule();
};
hero.onkeydown = (e) => {
  const target = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: slides.length - 1 }[
    e.key
  ];
  if (typeof target !== 'number' || e.altKey || e.ctrlKey || e.metaKey) return;
  e.preventDefault();
  if (e.target.closest('.slide')) hero.focus({ preventScroll: true });
  select(target);
};
hero.onpointerenter = (e) => {
  if (e.pointerType === 'mouse') {
    hovering = true;
    schedule();
  }
};
hero.onpointerleave = (e) => {
  if (e.pointerType === 'mouse') {
    hovering = false;
    schedule();
  }
};
hero.addEventListener('focusin', schedule);
hero.addEventListener('focusout', () => queueMicrotask(schedule));
hero.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('#toggle')) {
    paused = true;
    schedule();
  }
});
let touch;
hero.addEventListener(
  'touchstart',
  (e) => {
    touch = e.touches.length === 1 ? e.touches[0] : null;
  },
  { passive: true },
);
hero.addEventListener(
  'touchend',
  (e) => {
    if (!touch) return;
    const dx = e.changedTouches[0].clientX - touch.clientX;
    const dy = e.changedTouches[0].clientY - touch.clientY;
    touch = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > 1.5 * Math.abs(dy)) {
      if (e.cancelable) e.preventDefault();
      select(current + (dx < 0 ? 1 : -1));
      return;
    }
    // 滑动后部分浏览器会抑制合成 click。仅对原地轻触的轮播按钮分派一次。
    const control = e.target.closest('.controls button');
    if (control && e.cancelable && Math.hypot(dx, dy) < 10) {
      e.preventDefault();
      control.click();
      control.blur();
    }
  },
  { passive: false },
);
hero.addEventListener('touchcancel', () => {
  touch = null;
});
document.onvisibilitychange = schedule;
reduce.onchange = () => {
  paused = reduce.matches;
  schedule();
};
new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting;
  schedule();
}).observe(hero);
schedule();

for (const panel of document.querySelectorAll('dialog')) {
  if (panel.querySelector('[data-config][data-endpoint]')) setupDownload(panel);
}
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.querySelector('[data-close]').onclick = () => dialog.close();
  dialog.addEventListener('click', (e) => {
    if (e.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
      dialog.close();
  });
  dialog.addEventListener('close', () => {
    const video = dialog.querySelector('video');
    if (video) {
      video.pause();
      video.removeAttribute('src');
      video.load();
    }
    schedule();
  });
}
document.addEventListener('click', (e) => {
  const button = e.target.closest('[data-open]');
  if (!button) return;
  const dialog = document.getElementById(button.dataset.open);
  dialog.showModal();
  dialog.scrollTop = 0;
  dialog.dispatchEvent(new Event('opened'));
  schedule();
  const video = dialog.querySelector('video');
  if (video) {
    video.src = video.dataset.src;
    video.play().catch(() => {
      /* 浏览器禁止时可使用原生播放控件。 */
    });
  }
});
