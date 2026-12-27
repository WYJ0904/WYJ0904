/* 延用 www 现有 Turnstile action、同源接口、响应类型检查与一次性下载流程。 */
const english = {
  '正在加载人机验证…': 'Loading verification…',
  '验证加载失败，请重试。': 'Verification failed to load. Try again.',
  '验证已过期，请重新验证。': 'Verification expired. Please verify again.',
  '验证超时，请重试。': 'Verification timed out. Try again.',
  '请完成人机验证，验证成功后将自动下载。': 'Complete verification to start the download automatically.',
  '暂时无法开始验证，请稍后重试。': 'Verification is unavailable. Please try again later.',
  '验证完成，正在准备下载…': 'Verified. Preparing your download…',
  '下载响应异常，请重试。': 'Unexpected file type. Please try again.',
  '已发起下载。如需再次下载，请重新验证。': 'Download started. Verify again to download another copy.',
  '下载请求过于频繁，请稍后重试。': 'Too many requests. Please try again later.',
  '该验证已使用，请重新验证。': 'This verification has already been used. Please verify again.',
  '下载文件暂未提供。': 'The file is temporarily unavailable.',
  '下载服务繁忙，请稍后重试。': 'The download service is busy. Please try again later.',
  '人机验证未通过或已失效，请重新验证。': 'Verification failed or expired. Please verify again.',
  '暂时无法完成验证，请重试。': 'Verification unavailable. Try again.',
};
export function setupDownload(panel) {
  const root = document.documentElement;
  const container = panel.querySelector('[data-config][data-endpoint]');
  const status = panel.querySelector('[data-download-status]');
  const retry = panel.querySelector('[data-retry]');
  let widget,
    scriptPromise,
    requestInFlight = false,
    verificationRun = 0;
  const say = (message, canRetry = false) => {
    status.textContent = root.lang === 'en'
      ? english[message] || 'Download failed. Please verify again.'
      : message;
    retry.hidden = !canRetry;
  };
  function loadScript() {
    if (window.turnstile) return Promise.resolve();
    if (!scriptPromise)
      scriptPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        const timer = setTimeout(() => {
          script.remove();
          scriptPromise = null;
          reject(new Error('timeout'));
        }, 15000);
        script.onload = () => {
          clearTimeout(timer);
          resolve();
        };
        script.onerror = () => {
          clearTimeout(timer);
          script.remove();
          scriptPromise = null;
          reject(new Error('load error'));
        };
        document.head.append(script);
      });
    return scriptPromise;
  }
  async function begin() {
    const run = ++verificationRun;

    say('正在加载人机验证…');
    retry.hidden = true;
    try {
      const config = await fetch(container.dataset.config, {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!config.ok) throw new Error('config');
      const { sitekey } = await config.json();
      if (!sitekey || typeof sitekey !== 'string') throw new Error('config');
      await loadScript();
      if (!panel.open || run !== verificationRun) return;
      if (widget !== undefined) window.turnstile.remove(widget);
      container.textContent = '';
      widget = window.turnstile.render(container, {
        sitekey,
        language: root.lang === 'en' ? 'en' : 'zh-cn',
        action: 'littoral_download',
        size: container.getBoundingClientRect().width < 300 ? 'compact' : 'flexible',
        theme: root.dataset.theme === 'auto' ? 'auto' : root.dataset.theme,
        callback: (token) => run === verificationRun && download(token, run),
        'error-callback': () => say('验证加载失败，请重试。', true),
        'expired-callback': () => say('验证已过期，请重新验证。', true),
        'timeout-callback': () => say('验证超时，请重试。', true),
      });
      say('请完成人机验证，验证成功后将自动下载。');
    } catch {
      if (panel.open && run === verificationRun) say('暂时无法开始验证，请稍后重试。', true);
    }
  }
  async function download(token, run) {
    if (requestInFlight || !panel.open) return;
    requestInFlight = true;
    say('验证完成，正在准备下载…');
    try {
      const res = await fetch(container.dataset.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/zip' },
        body: JSON.stringify({ token }),
        cache: 'no-store',
      });
      if (!res.ok) {
        const error = await res.json().catch(() => ({}));
        throw new Error(error.message || '下载失败，请重新验证。');
      }
      if (!res.headers.get('content-type')?.includes('application/zip'))
        throw new Error('下载响应异常，请重试。');
      const blob = await res.blob();
      if (!panel.open || run !== verificationRun) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = container.dataset.file;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      say('已发起下载。如需再次下载，请重新验证。', true);
    } catch (e) {
      if (panel.open && run === verificationRun) say(e.message || '下载失败，请重试。', true);
    } finally {
      requestInFlight = false;
    }
  }
  panel.addEventListener('opened', () => {
    if (['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname)) {
      panel.querySelector('[data-local]').hidden = false;
      return;
    }
    begin();
  });
  panel.addEventListener('close', () => {
    verificationRun++;
    if (widget !== undefined && window.turnstile) {
      window.turnstile.remove(widget);
      widget = undefined;
    }
  });
  retry.addEventListener('click', () => {
    if (!requestInFlight) begin();
  });
}
