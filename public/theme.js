// 在页面首次绘制前恢复旧站主题偏好。
try {
  const saved = localStorage.getItem('thewyj-theme');
  if (['light', 'dark'].includes(saved)) document.documentElement.dataset.theme = saved;
} catch {
  /* 禁用存储时保留系统偏好。 */
}
