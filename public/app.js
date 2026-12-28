/* app.js — 灵汐大陆（孩子端 + 家长端） */
'use strict';

const $ = s => document.querySelector(s);

// —— v13.3: 内联 Lucide 风格统一线性 SVG 图标（零外部依赖、零请求膨胀、全平台一致）——
const ICONS = {
  paw: '<circle cx="11" cy="4" r="2"/><circle cx="18" cy="8" r="2"/><circle cx="20" cy="16" r="2"/><path d="M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z"/>',
  fileText: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
  swords: '<polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5"/><line x1="13" x2="19" y1="19" y2="13"/><line x1="16" x2="20" y1="16" y2="20"/><line x1="19" x2="21" y1="21" y2="19"/><polyline points="14.5 6.5 18 3 21 3 21 6 17.5 9.5"/><line x1="5" x2="9" y1="14" y2="18"/><line x1="7" x2="4" y1="17" y2="20"/><line x1="3" x2="5" y1="19" y2="21"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
  bookOpen: '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
  volume2: '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>',
  volumeX: '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/>',
  mic: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/>',
  micOff: '<line x1="2" x2="22" y1="2" y2="22"/><path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2"/><path d="M5 10v2a7 7 0 0 0 12 5"/><path d="M15 9.34V5a3 3 0 0 0-5.68-1.33"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12"/><line x1="12" x2="12" y1="19" y2="22"/>',
  barChart: '<line x1="12" x2="12" y1="20" y2="10"/><line x1="18" x2="18" y1="20" y2="4"/><line x1="6" x2="6" y1="20" y2="16"/>',
  helpCircle: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  logOut: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/>',
  sparkles: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/>',
  heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  map: '<path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z"/><path d="M15 5.764v15"/><path d="M9 3.236v15"/>',
  compass: '<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  chevronRight: '<path d="m9 18 6-6-6-6"/>',
  rotateCcw: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
  layoutGrid: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
  inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  sliders: '<line x1="4" x2="4" y1="21" y2="14"/><line x1="4" x2="4" y1="10" y2="3"/><line x1="12" x2="12" y1="21" y2="12"/><line x1="12" x2="12" y1="8" y2="3"/><line x1="20" x2="20" y1="21" y2="16"/><line x1="20" x2="20" y1="12" y2="3"/><line x1="2" x2="6" y1="14" y2="14"/><line x1="10" x2="14" y1="8" y2="8"/><line x1="18" x2="22" y1="16" y2="16"/>',
  wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  alertCircle: '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  award: '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>',
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  smartphone: '<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/>',
  pause: '<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  waves: '<path d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/>',
  leaf: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',
  mountain: '<path d="m8 3 4 8 5-5 5 15H2L8 3z"/>',
  gem: '<path d="M6 3h12l4 6-10 13L2 9Z"/><path d="M11 3 8 9l4 13 4-13-3-6"/><path d="M2 9h20"/>',
  moreHorizontal: '<circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/><circle cx="5" cy="12" r="1.5"/>'
};
// 星图节点统一线性星象图标（彻底告别系统原生 Emoji 混拼）
function adventureNodeIconHtml(n) {
  const id = String((n && n.id) || '');
  const icon = String((n && n.icon) || '');
  if (id.includes('ember') || icon.includes('🔥')) return ic('flame', 'sm');
  if (id.includes('moon') || id.includes('tide') || icon.includes('🌙')) return ic('moon', 'sm');
  if (id.includes('bridge') || id.includes('shadow') || icon.includes('🌉') || icon.includes('🌊')) return ic('waves', 'sm');
  if (id.includes('rain') || id.includes('green') || id.includes('forest') || icon.includes('🌿')) return ic('leaf', 'sm');
  if (id.includes('stone') || id.includes('pass') || id.includes('mount') || icon.includes('⛰')) return ic('mountain', 'sm');
  if (id.includes('crystal') || icon.includes('💎') || icon.includes('🔮')) return ic('gem', 'sm');
  if (id.includes('sanctum') || id.includes('star') || icon.includes('💫') || icon.includes('✦')) return ic('sparkles', 'sm');
  return ic('compass', 'sm');
}
function scrollTopInstant() {
  try { window.scrollTo({ top: 0, behavior: 'instant' }); } catch (_) { window.scrollTo(0, 0); }
}
function bossCountersText(defEl) {
  const sm = window.SpeciesMod;
  if (!sm || !sm.CHART || !sm.ELEMENT_NAMES || !defEl) return '';
  const list = [];
  for (const [atkEl, map] of Object.entries(sm.CHART)) {
    if (map && map[defEl] > 1 && sm.ELEMENT_NAMES[atkEl]) list.push(sm.ELEMENT_NAMES[atkEl]);
  }
  return list.join(' / ');
}
function aTitleFallback(s) { return s === '记录今天的闪光点' ? '星图冒险' : (s || '今日星途'); }
function ic(name, cls) {
  const d = ICONS[name];
  if (!d) return '';
  return `<svg class="ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
}
// 轻量 Tilt Card 光标/触控微倾交互（尊重 prefers-reduced-motion，无额外依赖）
function initTiltCards() {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelectorAll('[data-tilt="1"]').forEach(el => {
    if (el.dataset.tiltBound) return;
    el.dataset.tiltBound = '1';
    el.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch' && !e.pressure) return;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      el.style.setProperty('--mx', Math.round(px * 100) + '%');
      el.style.setProperty('--my', Math.round(py * 100) + '%');
      const rx = (0.5 - py) * 5;
      const ry = (px - 0.5) * 6;
      el.style.transform = `perspective(720px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    });
    const reset = () => { el.style.transform = ''; el.style.setProperty('--mx', '50%'); el.style.setProperty('--my', '28%'); };
    el.addEventListener('pointerleave', reset);
    el.addEventListener('pointerup', reset);
    el.addEventListener('pointercancel', reset);
  });
}
let token = localStorage.getItem('hp_token') || '';
let role = localStorage.getItem('hp_role') || '';
let me = null;        // 孩子端状态
let fam = null;       // 家长端状态
let curTab = 'pet';
let curBattle = null, battleTimer = null;
let lastPetLevel = null;
let pinCache = '', pinCacheAt = 0;                // 敏感操作 PIN 内存缓存（5 分钟）

// —— PWA 安装引导：安卓一键安装 / iOS 图文引导 ——
let installEvt = null;                            // 浏览器暂存的安装事件（安卓）
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; });
window.addEventListener('appinstalled', () => {
  installEvt = null;
  localStorage.setItem('hp_installed', '1');
  toast('📲 安装成功，桌面见！');
});
function isStandalone() { return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true; }
function installLink() {
  if (isStandalone() || localStorage.getItem('hp_installed') || localStorage.getItem('hp_install_skip')) return '';
  if (!/android|iphone|ipad|ipod/i.test(navigator.userAgent)) return '';
  return '<a href="#" onclick="doInstall();return false">📲 装App</a> · ';
}
async function doInstall() {
  if (installEvt) {                               // 安卓：系统原生安装框
    installEvt.prompt();
    try { const r = await installEvt.userChoice; if (r && r.outcome === 'accepted') localStorage.setItem('hp_installed', '1'); } catch (_) {}
    installEvt = null;
    return;
  }
  if (/iphone|ipad|ipod/i.test(navigator.userAgent)) return openIosGuide();
  toast('当前浏览器不支持一键安装，可用浏览器菜单里的「添加到主屏幕」');
}
function openIosGuide() {                         // iOS：系统不允许自动安装，图文引导手动添加
  openModal(`<h3>📲 把小灵伴装到桌面</h3>
    <div class="warnbox">三步搞定，装好后点桌面图标就能全屏玩～</div>
    <div class="item"><div class="t"><div class="n">① 点浏览器底部中间的「分享」按钮</div><div class="s">一个方框加向上箭头 ⬆️ 的图标</div></div></div>
    <div class="item"><div class="t"><div class="n">② 往下滑，找到「添加到主屏幕」</div><div class="s">认准灰色小图标 ➕</div></div></div>
    <div class="item"><div class="t"><div class="n">③ 点右上角「添加」</div><div class="s">桌面上就会出现金色愿望球图标啦</div></div></div>
    <button class="btn" onclick="localStorage.setItem('hp_installed','1');closeModal();toast('装好后桌面见！ 🌟')">我装好了</button>
    <button class="btn ghost" onclick="localStorage.setItem('hp_install_skip','1');closeModal()">下次再说，不再提醒</button>`);
}

// ============================================================
// v5 灵汐大陆：立绘 / 事件演出 / 随机彩蛋（配 audio.js 使用）
// ============================================================
const ART_BY_SPECIES = { firam:'firam.webp', volt:'volt.webp', tidal:'tidal.webp', night:'night.webp', luna:'luna.webp', mount:'mount.webp', thorn:'thorn.webp', rime:'rime.webp', kirin:'kirin.webp', dragon:'dragon.webp' };
const ART_BY_EMOJI = { '🐺':'firam.webp', '🦅':'volt.webp', '🐢':'tidal.webp', '🐆':'night.webp', '🦊':'luna.webp', '🐻':'mount.webp', '🦎':'thorn.webp', '🐧':'rime.webp', '🦌':'kirin.webp', '🐉':'dragon.webp' };
const LORE_BY_SPECIES = {
  firam: { region: '赤曜荒原', role: '把勇气点成火光', tone: '勇敢' },
  volt: { region: '鸣雷高空', role: '把行动化作闪电', tone: '行动' },
  tidal: { region: '潮岩湾', role: '用耐心守住潮汐', tone: '坚持' },
  night: { region: '暮影森林', role: '在安静里找到专注', tone: '专注' },
  luna: { region: '月见原', role: '用想象照亮心念', tone: '想象' },
  mount: { region: '磐岳山脊', role: '一步一步扛过难关', tone: '稳重' },
  thorn: { region: '苍棘雨林', role: '把成长织成新叶', tone: '成长' },
  rime: { region: '凛冬云海', role: '把清醒带到每一天', tone: '自律' },
  kirin: { region: '星鹿秘境', role: '聆听星海的愿望', tone: '灵感' },
  dragon: { region: '曜天圣域', role: '守护所有人的心光', tone: '守护' }
};
const STAGE_POS = { juvenile: 0, adult: 1, awaken: 2 };   // 兼容旧版三段图
// v13.0: 全部 10 只灵伴 × 3 形态（幼体/成体/觉醒）共 30 张独立 512×512 无水印透明底 RGBA WebP 全部收官！
const V13_ART = { firam:1, volt:1, tidal:1, night:1, luna:1, mount:1, thorn:1, rime:1, kirin:1, dragon:1 };
const V13_BABY = { firam:1, volt:1, tidal:1, night:1, luna:1, mount:1, thorn:1, rime:1, kirin:1, dragon:1 };
const V13_AWAKEN = { firam:1, volt:1, tidal:1, night:1, luna:1, mount:1, thorn:1, rime:1, kirin:1, dragon:1 };
function speciesImgPath(sid, stageKey) {
  if (stageKey === 'juvenile' && V13_BABY[sid]) return `img/species/${sid}/baby.webp`;
  if (stageKey === 'awaken' && V13_AWAKEN[sid]) return `img/species/${sid}/awaken.webp`;
  if (V13_ART[sid]) return `img/species/${sid}/adult.webp`;
  return `img/species/firam/adult.webp`;
}
// v13 阶段视觉区分（10 只专属 baby 直接原尺寸展示；awaken 统一保留金色旋转星环仪式感）
function v13StageClass(stageKey, sid) {
  if (stageKey === 'juvenile') return V13_BABY[sid] ? '' : 'v13-baby';
  if (stageKey === 'awaken') return 'v13-awaken';
  return '';
}
// stageKey='orb' 用愿望球；其余物种优先展示 v13 独立透明底 WebP（彻底废弃 300% 硬切穿帮）
function petArtById(sid, stageKey, cls, idle) {
  if (!ART_BY_SPECIES[sid]) return `<div class="pet-art ${cls || ''}"><div class="p-art-fallback">❔</div></div>`;
  if (stageKey === 'orb') return `<div class="pet-art v13-wrap ${cls || ''}${idle ? ' idle' : ''}"><img class="v13-art" src="img/wishball.webp" alt=""></div>`;
  const sc = v13StageClass(stageKey, sid);
  return `<div class="pet-art v13-wrap ${cls || ''} ${sc}${idle ? ' idle' : ''}"><img class="v13-art" src="${speciesImgPath(sid, stageKey)}" alt=""></div>`;
}
function petArt(emoji, stageKey, cls, idle) {
  const file = ART_BY_EMOJI[emoji];
  if (!file) return `<div class="pet-art ${cls || ''}"><div class="p-art-fallback">${emoji || '⚪'}</div></div>`;
  return petArtById(Object.keys(ART_BY_SPECIES).find(k => ART_BY_SPECIES[k] === file), stageKey, cls, idle);
}
// 主视觉 hero：默认展示 v13 无水印透明底 512×512 立绘 + 精致 CSS 呼吸浮动与觉醒星环；
// 仅当显式设置 window.HABITPET_USE_LEGACY_SPRITE = true 时才挂载旧版逐帧动画
function petArtHero(p, fainted) {
  const file = ART_BY_EMOJI[p.emoji] || 'firam.webp';
  const sid = Object.keys(ART_BY_SPECIES).find(k => ART_BY_SPECIES[k] === file) || 'firam';
  if (p.stageKey === 'orb') {
    return `<div class="pet-art v13-wrap hero-stage idle ${fainted ? 'fainted' : ''}" data-anim="hero" data-species="${esc(sid)}" data-stage="orb">
    <img class="v13-art" src="img/wishball.webp" alt="">
  </div>`;
  }
  const useLegacy = window.HABITPET_USE_LEGACY_SPRITE === true;
  if (V13_ART[sid] && !useLegacy) {
    const sc = v13StageClass(p.stageKey, sid);
    return `<div class="pet-art v13-wrap hero-stage idle ${sc} ${fainted ? 'fainted' : ''}" data-species="${esc(sid)}" data-stage="${esc(p.stageKey || '')}">
    <img class="v13-art" src="${speciesImgPath(sid, p.stageKey)}" alt="">
  </div>`;
  }
  const scLegacy = v13StageClass(p.stageKey, sid);
  return `<div class="pet-art v13-wrap hero-stage idle ${scLegacy} ${fainted ? 'fainted' : ''}" data-anim="hero" data-species="${esc(sid)}" data-stage="${esc(p.stageKey || '')}" data-emoji="${esc(p.emoji || '')}">
    <img class="v13-art" src="${speciesImgPath(sid, p.stageKey)}" alt="">
  </div>`;
}
// 纯 CSS 轻星光纸屑爆发（零外部依赖，自动尊重 prefers-reduced-motion）
function burstStars(count) {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const layer = document.createElement('div');
  layer.className = 'star-burst';
  const colors = ['#f5c86b', '#ffd98a', '#7c8cff', '#7ee8fa', '#c4b5fd', '#6ee7b7'];
  const n = count || 18;
  for (let i = 0; i < n; i++) {
    const sp = document.createElement('i');
    const angle = (Math.PI * 2 * i / n) + (Math.random() - 0.5) * 0.4;
    const dist = 70 + Math.random() * 120;
    sp.style.setProperty('--dx', `${Math.round(Math.cos(angle) * dist)}px`);
    sp.style.setProperty('--dy', `${Math.round(Math.sin(angle) * dist - 30)}px`);
    sp.style.setProperty('--rot', `${Math.round(Math.random() * 360)}deg`);
    sp.style.background = colors[i % colors.length];
    layer.appendChild(sp);
  }
  document.body.appendChild(layer);
  setTimeout(() => { try { layer.remove(); } catch (e) {} }, 1050);
}

function petLore(sid) {
  return LORE_BY_SPECIES[sid] || { region: '灵汐大陆', role: '陪你收集每一束心光', tone: '心光' };
}
// 战斗立绘：v13.0 优先展示独立透明底立绘（赛季 Boss 也拥有对应物种专属立绘 + 紫金光环）
function battleArt(f) {
  if (f.side === 'boss') {
    if (f.speciesId && V13_ART[f.speciesId]) {
      return `<div class="pet-art v13-wrap sm v13-awaken"><img class="v13-art" src="${speciesImgPath(f.speciesId)}" alt=""></div>`;
    }
    return `<div class="pet-art v13-wrap sm"><img class="v13-art" src="img/boss.webp" alt=""></div>`;
  }
  if (f.speciesId && V13_ART[f.speciesId]) return petArtById(f.speciesId, f.stageKey, 'sm', true);
  return petArt(f.emoji, f.stageKey, 'sm', true);
}

// —— 重大事件全屏演出（进化/觉醒/毕业/奖励 + 随机奇遇）——
function showFx(opt) {
  closeFx();
  const d = document.createElement('div');
  d.id = 'fx';
  d.innerHTML = `<div class="fx-card">
    ${opt.img ? `<img class="fx-img" src="${opt.img}" alt="">` : ''}
    <div class="fx-title">${esc(opt.title || '')}</div>
    ${opt.sub ? `<div class="fx-sub">${opt.sub}</div>` : ''}
    <button class="btn fx-btn" onclick="closeFx()">${esc(opt.btn || '太棒了！')}</button>
  </div>`;
  d.addEventListener('click', e => { if (e.target.id === 'fx') closeFx(); });
  document.body.appendChild(d);
  if (opt.sound && Sfx[opt.sound]) Sfx[opt.sound]();
  if (opt.speak) Sfx.speak(opt.speak);
  if (opt.auto) setTimeout(() => closeFx(), opt.auto);
}
function closeFx() { const d = document.getElementById('fx'); if (d) d.remove(); }
function lvlBurst(text) {
  const d = document.createElement('div');
  d.className = 'lvl-burst'; d.textContent = text;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 1800);
}
// 主视觉通用反馈：愿望球/幼体等未挂精灵动画的阶段，投喂等事件给一个 CSS 弹跳
// （成体精灵播放时静态 img 处于隐藏态，加此类无副作用；精灵被禁用时它是唯一反馈）
function petReact() {
  const el = document.querySelector('[data-anim="hero"]');
  if (!el) return;
  const img = el.querySelector('img');
  if (!img) return;
  img.classList.remove('pet-react');
  void img.offsetWidth; // 重置动画
  img.classList.add('pet-react');
  setTimeout(() => img.classList.remove('pet-react'), 950);
}

// —— 首次启动序章：把“灵汐大陆”从背景词变成玩家亲眼经历的故事 ——
const PROLOGUE_SCENES = [
  { image: 'img/evo.webp', title: '浊气正在侵蚀灵汐大陆', body: '大陆的星图一颗颗暗下去，只有孩子每天坚持做的小事，还能留下微弱的心光。' },
  { image: 'img/reward.webp', title: '每一个好习惯，都会留下心光', body: '整理书桌、读几页书、认真完成作业，都会让星海重新亮起来。这里不追求完美，只记录你向前的一小步。' },
  { image: 'img/wishball.webp', title: '愿望球正在等待你', body: '心光聚成愿望球，里面沉睡着一位灵伴。它会把你的坚持变成勇气、专注、耐心或想象力。' },
  { image: 'img/awaken.webp', title: '冒险，从今天的一小步开始', body: '选一位伙伴，点亮第一块星图。你的好习惯，就是灵汐大陆重新发光的方式。' }
];
let prologueIndex = 0;
let prologueScheduled = false;
function openPrologue() {
  prologueIndex = 0;
  renderPrologueScene();
}
function renderPrologueScene() {
  const s = PROLOGUE_SCENES[prologueIndex];
  const last = prologueIndex === PROLOGUE_SCENES.length - 1;
  openModal(`<div class="prologue-card">
    <img class="prologue-img" src="${s.image}" alt="">
    <div class="prologue-kicker">灵汐大陆 · 序章 ${prologueIndex + 1}/${PROLOGUE_SCENES.length}</div>
    <h3>${s.title}</h3>
    <div class="lead">${s.body}</div>
    <div class="prologue-actions">
      <button class="btn ghost" onclick="skipPrologue()">跳过序章</button>
      <button class="btn" onclick="nextPrologue()">${last ? '开始冒险' : '继续'}</button>
    </div>
  </div>`);
}
function nextPrologue() {
  if (prologueIndex >= PROLOGUE_SCENES.length - 1) return skipPrologue();
  prologueIndex += 1;
  renderPrologueScene();
}
function skipPrologue() {
  localStorage.setItem('hp_prologue_seen:' + (me && me.id || 'guest'), '1');
  closeModal();
}
function maybeShowPrologue() {
  const key = 'hp_prologue_seen:' + (me && me.id || 'guest');
  if (!me || role !== 'child' || localStorage.getItem(key) || prologueScheduled) return;
  prologueScheduled = true;
  setTimeout(() => {
    prologueScheduled = false;
    if (!localStorage.getItem(key)) openPrologue();
  }, 120);
}
// 动画演示面板（仅 ?demo=1 出现入口）：不用练到成体即可预览全部五套动作
const ANIM_DEMO = /[?&]demo=1/.test(location.search);
function openAnimDemo() {
  const old = document.getElementById('anim-demo');
  if (old) { old.remove(); PetAnim && PetAnim.scan && PetAnim.scan(document); }
  const d = document.createElement('div');
  d.id = 'anim-demo';
  const btns = [['daily_idle', '待机'], ['feed_success', '投喂'], ['level_up', '升级'], ['return', '回归']]
    .map(([ev, label]) => `<button class="btn ghost demo-btn" onclick="PetAnim.queueEvent('hero','${ev}')">${label}</button>`).join('');
  d.innerHTML = `<div class="fx-card">
    <div class="fx-title">🎬 焰狼动画演示（成体）</div>
    <div class="pet-art v13-wrap idle" data-anim="hero" data-species="firam" data-stage="adult" style="margin:0 auto">
      <img class="v13-art" src="img/species/firam/adult.webp" alt="">
    </div>
    <div class="demo-row">${btns}</div>
    <button class="btn fx-btn" onclick="closeAnimDemo()">关闭演示</button>
  </div>`;
  document.body.appendChild(d);
  if (window.PetAnim && PetAnim.scan) PetAnim.scan(d);
}
function closeAnimDemo() {
  const d = document.getElementById('anim-demo');
  if (d) d.remove();
  if (window.PetAnim && PetAnim.scan) PetAnim.scan(document); // 还原真实主视觉
}
function toggleMute() {
  const m = Sfx.toggle();
  document.querySelectorAll('.mute-btn').forEach(b => {
    b.innerHTML = ic(m ? 'volumeX' : 'volume2', 'sm');
    b.classList.toggle('is-muted', !!m);
    b.title = m ? '全部声音已静音（点击开启）' : '切换全部声音';
  });
}
function toggleTtsMute() {
  if (!Sfx.toggleTts) return;
  const m = Sfx.toggleTts();
  document.querySelectorAll('.tts-btn').forEach(b => {
    b.innerHTML = ic(m ? 'micOff' : 'mic', 'sm');
    b.classList.toggle('is-muted', !!m);
    b.title = m ? '语音朗读已关闭（点击开启）' : '语音朗读已开启（点击关闭）';
  });
  toast(m ? '已关闭语音朗读（保留音效）' : '已开启语音朗读');
}

// —— 随机彩蛋：流星 / 每日星运 / 灵汐风闻 ——
setInterval(() => {
  if (document.hidden || Math.random() > 0.4) return;
  const s = document.createElement('div');
  s.className = 'shooting-star';
  s.style.top = (4 + Math.random() * 18) + 'vh';
  document.body.appendChild(s);
  setTimeout(() => s.remove(), 1700);
}, 22000);
const FORTUNES = ['今日心光充盈，适合大干一场！', '星象说：认真投喂的立愿者运气不会差', '月神今天心情很好，也许会有奇遇……', '今日宜申报：考试的好消息会被星辰听见', '流星今日频繁，留意屏幕上划过的光芒', '大陆风闻：有立愿者连续打卡七天，月神赏了心光', '今日忌懒散：灵伴会偷偷模仿你的样子', '星海潮汐平稳，适合挑战一下 Boss', '愿望球微微发烫，它在期待今晚的投喂', '你的灵伴在星海图鉴里偷偷练习招式'];
const WHISPERS = ['灵伴说：今天的作业香味它闻到了', '月神在月牙上打盹，可没看见你摸鱼哦', '灵汐大陆今日晴，适合努力', '听说连续投喂 7 天，月神会发额外心光', '毕业的灵伴正在星海里为你加油', '浊气最怕的，就是按时完成作业的你', '灵伴其实听得懂你念的书哦', '愿望球今晚发光了，是个好兆头', '有人在对战大厅议论你的对战码', '星星今天眨得很勤，好事将近'];
function pickDaily(list, seed) {
  const d = new Date();
  const k = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate() + ':' + (seed || '');
  let h = 0;
  for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return list[h % list.length];
}

// —— 基础工具 ————————————————————————————————
// v10.1：spinner 延迟 250ms 才出现——快请求（<250ms）完全不闪全屏遮罩，消除"每点一下卡一下"的观感
let loadingCount = 0, loadingTimer = null;
function setLoading(on) {
  const el = $('#loading');
  if (!el) return;
  loadingCount += on ? 1 : -1;
  if (loadingCount > 0) {
    if (loadingTimer) return;
    loadingTimer = setTimeout(() => { loadingTimer = null; if (loadingCount > 0) el.classList.remove('hidden'); }, 250);
  } else {
    clearTimeout(loadingTimer); loadingTimer = null;
    el.classList.add('hidden');
  }
}
// v12.5 发布链接改为分享码访问（网关对不带码的请求直接 403，返回的是 HTML 而不是 JSON）。
// APK 从 runtime-config 读固定码；浏览器从当前地址栏读（家长用带码链接打开页面）。
// 所有出站请求统一过这里，避免漏一处就整站不可用。
function apiShareCode() {
  if (typeof window.HABITPET_SHARE_CODE === 'string' && window.HABITPET_SHARE_CODE) return window.HABITPET_SHARE_CODE;
  try { return new URLSearchParams(location.search).get('sharecode') || ''; } catch (_) { return ''; }
}
function withCode(url) {
  const code = apiShareCode();
  if (!code) return url;
  return url + (url.indexOf('?') >= 0 ? '&' : '?') + 'sharecode=' + encodeURIComponent(code);
}

async function api(path, body) {
  // v10 本地优先：孩子端单人操作（投喂/灵伴/兑换/单机对战）由本地引擎即时执行，oplog 异步同步云端
  const local = (window.LocalRT && LocalRT.API_BASE !== undefined) ? LocalRT.dispatch(path, body || {}) : null;
  if (local) return local;
  const BASE = window.LocalRT ? LocalRT.API_BASE : '';
  setLoading(true);
  try {
    // token 同时放头和请求体：部分反向代理会剥离 Authorization 头
    const res = await fetch(withCode(BASE + path), { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token }, body: JSON.stringify({ ...(body || {}), token }) });
    const d = await res.json().catch(() => ({}));
    if (res.status === 401 && !['/api/login', '/api/register', '/api/bind'].includes(path)) doLogout();
    if (window.LocalRT && d && d.state) LocalRT.updateFromState(d.state);
    // v10.1：家长端任何一次拉到家庭数据都更新本地快照（下次启动秒开）
    if (path === '/api/family' && d && d.id && window.LSDB) { try { await LSDB.kvSet('family_snapshot', d); } catch (e) {} }
    return d;
  } catch (e) { return { error: '网络异常，请重试' }; }
  finally { setLoading(false); }
}
async function getJSON(path) {
  const BASE = window.LocalRT ? LocalRT.API_BASE : '';
  try { const r = await fetch(withCode(BASE + path)); return await r.json(); } catch (e) { return { error: '网络异常' }; }
}
// 证据图片必须通过 Authorization 请求取得；绝不把会话令牌放进图片 URL、
// DOM 属性、历史记录或第三方图片请求的 Referer 中。
async function loadEvidencePhoto(img) {
  const id = img && img.dataset.photoId;
  if (!id) return;
  const BASE = window.LocalRT ? LocalRT.API_BASE : '';
  try {
    const res = await fetch(withCode(`${BASE}/api/photo?id=${encodeURIComponent(id)}`), {
      headers: { 'Authorization': 'Bearer ' + token }
    });
    if (!res.ok) throw new Error('photo unavailable');
    const objectUrl = URL.createObjectURL(await res.blob());
    img.src = objectUrl;
    img.dataset.objectUrl = objectUrl;
    img.addEventListener('load', () => URL.revokeObjectURL(objectUrl), { once: true });
  } catch (_) {
    img.alt = '照片暂不可读取';
    img.classList.add('photo-unavailable');
  }
}
function hydrateEvidencePhotos() {
  document.querySelectorAll('img[data-photo-id]').forEach(loadEvidencePhoto);
}
let toastTimer = null;
function toast(msg, isErr, long) {
  let stack = $('#toast-stack');
  if (!stack) {
    stack = document.createElement('div');
    stack.id = 'toast-stack';
    stack.setAttribute('aria-live', 'polite');
    document.body.appendChild(stack);
  }
  const el = document.createElement('div');
  el.className = 'toast-item' + (isErr ? ' err' : '');
  const iconWrap = document.createElement('span');
  iconWrap.innerHTML = ic(isErr ? 'alertCircle' : 'sparkles', 'sm');
  const txt = document.createElement('span');
  txt.textContent = String(msg || '');
  el.appendChild(iconWrap.firstChild);
  el.appendChild(txt);
  const dismiss = () => {
    if (el.dataset.gone) return;
    el.dataset.gone = '1';
    el.classList.add('out');
    setTimeout(() => { try { el.remove(); } catch (_) {} }, 230);
  };
  el.addEventListener('click', dismiss);
  stack.appendChild(el);
  while (stack.children.length > 3) {
    const oldest = stack.firstElementChild;
    if (oldest) oldest.remove(); else break;
  }
  clearTimeout(toastTimer);
  setTimeout(dismiss, long ? 4200 : 2800);
}
function openModal(html) { $('#sheet').innerHTML = html; $('#modal').classList.remove('hidden'); }
function closeModal() { $('#modal').classList.add('hidden'); }
$('#modal') && $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
function doLogout() {
  token = ''; role = ''; me = null; fam = null; curBattle = null; pinCache = ''; pinCacheAt = 0;
  curTab = 'pet'; pTab = null;
  if (typeof lastReturnNudgeKey !== 'undefined') lastReturnNudgeKey = '';
  if (typeof _returnChecked !== 'undefined') _returnChecked = false;
  if (typeof rulesChildId !== 'undefined') rulesChildId = null;
  parentDangerAction = null;
  if (typeof parentRiskAcknowledged !== 'undefined' && parentRiskAcknowledged.clear) parentRiskAcknowledged.clear();
  window._askOk = null;
  if (window._pinResolve) pinCancel();
  if (battleTimer) { clearInterval(battleTimer); battleTimer = null; }
  closeModal();
  const fx = $('#fx'); if (fx) fx.remove();
  localStorage.removeItem('hp_token'); localStorage.removeItem('hp_role');
  if (window.LSDB) { try { LSDB.kvDel('family_snapshot'); } catch (e) {} }
  if (window.LocalRT) LocalRT.reset();
  renderAuth();
}
// 供 Android 壳返回键协商：优先关演出层/弹窗（含取消挂起 PIN/确认），再切回首页（停战斗轮询），最后交原生退出
window.__handleBack = function () {
  const fx = $('#fx');
  if (fx) { fx.remove(); return true; }
  const modal = $('#modal');
  if (modal && !modal.classList.contains('hidden')) {
    if (window._pinResolve) { pinCancel(); return true; }
    parentDangerAction = null;
    window._askOk = null;
    closeModal();
    return true;
  }
  if (role === 'child' && curTab && curTab !== 'pet') { switchChildTab('pet'); return true; }
  if (role === 'parent' && pTab && pTab !== 'overview') { pTab = 'overview'; renderParent(); return true; }
  return false;
};
function fmt(ts) { return new Date(ts).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

// 拍照/选图 → 压缩 base64（3Mbps 带宽友好）
function pickPhoto() {
  return new Promise(resolve => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = () => {
      const file = inp.files[0]; if (!file) return resolve(null);
      const img = new Image(); const url = URL.createObjectURL(file);
      img.onload = () => {
        const scale = Math.min(1, 800 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', 0.6));
      };
      img.onerror = () => resolve(null);
      img.src = url;
    };
    inp.click();
  });
}

// —— 五维雷达图 ————————————————————————————————
function radarSVG(stats) {
  const keys = [['atk', '攻'], ['wis', '慧'], ['spd', '敏'], ['def', '防'], ['hp', '体']];
  const max = 45, cx = 90, cy = 88, R = 66;
  const pt = (i, v) => { const a = -Math.PI / 2 + i * 2 * Math.PI / 5; const r = R * Math.min(1, v / max); return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
  let grid = '';
  for (const f of [0.33, 0.66, 1]) { let pts = ''; for (let i = 0; i < 5; i++) { const [x, y] = pt(i, max * f); pts += x + ',' + y + ' '; } grid += `<polygon points="${pts}" fill="none" stroke="rgba(255,255,255,.15)" stroke-width="1"/>`; }
  let axis = '', labels = '';
  keys.forEach(([k, name], i) => {
    const [x, y] = pt(i, max); axis += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="rgba(255,255,255,.14)"/>`;
    const [lx, ly] = pt(i, max * 1.24);
    labels += `<text x="${lx}" y="${ly}" font-size="12" fill="#b4bfe6" text-anchor="middle" dominant-baseline="central">${name} ${stats[k]}</text>`;
  });
  let val = ''; keys.forEach(([k], i) => { const [x, y] = pt(i, stats[k]); val += x + ',' + y + ' '; });
  return `<svg width="188" height="184" viewBox="0 0 180 176">${grid}${axis}<polygon points="${val}" fill="rgba(240,202,123,.26)" stroke="#f0ca7b" stroke-width="2"/>${labels}</svg>`;
}

// 敏感操作 PIN 二次确认：结算 / 改规则 / 撤销账本 / 删投诉。
// 前端缓存 5 分钟免重复输入；服务端每次独立校验，安全不降级。
// 用 App 内弹窗而非 prompt()——手机部分浏览器/内置网页禁用 prompt，会"点了没反应"。
function withPin() {
  if (pinCache && Date.now() - pinCacheAt < 5 * 60 * 1000) return Promise.resolve(pinCache);
  return new Promise(resolve => {
    window._pinResolve = resolve;
    openModal(`<h3>🔐 家长 PIN 确认</h3>
      <div class="lead">此操作较敏感，请输入家长 PIN</div>
      <input id="pin_v" type="password" inputmode="numeric" placeholder="家长 PIN" onkeydown="if(event.key==='Enter')pinOk()">
      <div class="row"><button class="btn" style="margin-top:0" onclick="pinOk()">确认</button><button class="btn ghost" style="margin-top:0" onclick="pinCancel()">取消</button></div>`);
    setTimeout(() => { const el = $('#pin_v'); el && el.focus(); }, 60);
  });
}
function pinOk() {
  const v = $('#pin_v').value;
  if (!v) return toast('要填 PIN', true);
  pinCache = v; pinCacheAt = Date.now();
  closeModal();
  const f = window._pinResolve; window._pinResolve = null; f && f(v);
}
function pinCancel() {
  closeModal();
  const f = window._pinResolve; window._pinResolve = null; f && f(null);
}
// 通用确认/输入弹窗（替代 confirm/prompt，同理）
function askConfirm(msg, onOk, title) {
  window._askOk = onOk;
  openModal(`<h3>${esc(title || '⚠️ 确认操作')}</h3><div class="warnbox">${esc(msg)}</div>
    <div class="row"><button class="btn" style="margin-top:0" onclick="askOk()">确定</button><button class="btn ghost" style="margin-top:0" onclick="closeModal()">取消</button></div>`);
}
function askOk() { const f = window._askOk; window._askOk = null; closeModal(); f && f(); }
function askText(title, placeholder, onOk, opt) {
  opt = opt || {};
  window._askOk = onOk;
  openModal(`<h3>${esc(title)}</h3>
    ${opt.tip ? `<div class="lead">${esc(opt.tip)}</div>` : ''}
    <input id="ask_v" value="${opt.value != null ? esc(opt.value) : ''}" placeholder="${esc(placeholder || '')}" maxlength="${opt.max || 100}" onkeydown="if(event.key==='Enter')askTextOk()">
    <div class="row"><button class="btn" style="margin-top:0" onclick="askTextOk()">确定</button><button class="btn ghost" style="margin-top:0" onclick="closeModal()">取消</button></div>`);
  setTimeout(() => { const el = $('#ask_v'); el && el.focus(); }, 60);
}
function askTextOk() {
  const v = $('#ask_v').value;
  const f = window._askOk; window._askOk = null;
  closeModal(); f && f(v);
}
async function pinApi(path, body) {
  const pin = await withPin();
  if (pin === null) return null;
  const r = await api(path, { ...(body || {}), pin });
  if (r.error && /PIN/.test(r.error)) { pinCache = ''; pinCacheAt = 0; }
  return r;
}

// —— 启动 ————————————————————————————————————
async function boot() {
  if (window.PetAnim) PetAnim.ready();
  if (!token) return renderAuth();
  if (role === 'child') {
    // v10 本地优先：先用本地快照秒开，再云端校验会话并刷新
    let cached = null;
    if (window.LocalRT) { cached = await LocalRT.bootChild(token); if (cached) { me = cached; renderChild(); } }
    const r = await api('/api/me');
    if (r.id) { me = r; if (window.LocalRT) { LocalRT.setCurrentChild(r.id); LocalRT.updateFromState(r); } renderChild(); maybeShowReturnNudge(); }
    else if (!cached) renderAuth();
  } else if (role === 'parent') {
    // v10.1：家长端先渲 IndexedDB 缓存的 family 快照秒开，再云端刷新
    let cachedFam = null;
    if (window.LSDB) { try { cachedFam = await LSDB.kvGet('family_snapshot'); } catch (e) {} }
    if (cachedFam && cachedFam.id) { fam = cachedFam; renderParent(); }
    const r = await api('/api/family');
    if (r.id) { fam = r; if (window.LSDB) { try { await LSDB.kvSet('family_snapshot', r); } catch (e) {} } renderParent(); }
    else if (!cachedFam) renderAuth();
  } else renderAuth();
  checkAppUpdate();   // v7: APK 壳内检查新版本（非壳环境静默跳过）
}

function allowanceFmtRate(rate) {
  const r = Number(rate) || 1;
  return r === 1 ? '' : ` ×${r}`;
}
function allowanceMonthLabel(cur) {
  if (!cur) return '本月零花钱';
  if (cur.isPrevMonth !== false) return '本月零花钱';
  const m = String(cur.monthKey || '').split('-')[1];
  return m ? `${Number(m)}月结算` : '上期结算';
}
function cashRewardInfo(r, rate) {
  const cost = Number(r && r.cost) || 0;
  const ptRate = Math.max(0.1, Number(rate) || 1);
  const settleYuan = Math.round(cost * ptRate * 100) / 100;
  const cashYuan = (r && typeof r.cashAmount === 'number' && r.cashAmount > 0) ? Math.min(settleYuan, Math.round(r.cashAmount * 100) / 100) : settleYuan;
  const fee = Math.round(Math.max(0, settleYuan - cashYuan) * 100) / 100;
  return { cost, rate: ptRate, settleYuan, cashYuan, fee };
}
function formatAllowanceLine(av) {
  if (!av || !av.next) return { cur: '', next: '' };
  const n = av.next;
  const nRate = allowanceFmtRate(n.pointsToYuan);
  const nBonus = n.complained ? '本月有投诉无加成' : `无投诉 +${n.noComplaintBonus}`;
  const next = `下月预计 ¥${n.allowanceYuan}（基础 ¥${n.baseAllowance} + ${nRate ? `(羁绊 ${n.intimacy} + ${nBonus})${nRate}` : `羁绊 ${n.intimacy} + ${nBonus}`}）`;
  const c = av.current;
  const cRate = c ? allowanceFmtRate(c.pointsToYuan) : '';
  const cCore = c ? `羁绊 ${c.endIntimacy}${c.complained ? ' · 有投诉无加成' : ` + 无投诉 +${c.noComplaintBonus}`}` : '';
  const cur = c
    ? `${esc(c.monthKey)} 结算：基础 ¥${c.baseAllowance} + ${cRate ? `(${cCore})${cRate}` : cCore}`
    : '本月零花钱：待下月首次结算';
  return { cur, next };
}
// —— v7: 历史月报（跨月自动结算存档；孩子端查自己、家长端查全家）——
async function openMonthly() {
  openModal('<div class="card"><h3>📊 历史月报</h3><div class="muted-line">加载中…</div></div>');
  const r = await api('/api/monthly', {});
  if (r.error) { openModal(`<div class="card"><h3>📊 历史月报</h3><div class="muted-line">${esc(r.error)}</div><button class="btn ghost" style="margin-top:10px" onclick="closeModal()">关闭</button></div>`); return; }
  const html = `<div class="card">
    <h3>📊 历史月报</h3>
    <div class="muted-line">每月跨月时自动结算上月零花钱（基础 + (月末羁绊 + 无投诉奖) × 汇率），翻月后即作为「本月零花钱」展示。</div>
    ${(r.children || []).map(k => {
      const av = k.allowanceSummary;
      return `
      <div style="margin-top:10px"><b>${esc(k.childName)}</b> <span class="s">${esc(k.currentMonth)} 当前羁绊 ${k.currentIntimacy}${av && av.next ? ` · 下月预计 ¥${av.next.allowanceYuan}` : ''}</span></div>
      ${(k.reports || []).map(rp => {
        const repYuan = typeof rp.allowanceYuan === 'number' ? rp.allowanceYuan : rp.finalIntimacy;
        const repBase = typeof rp.baseAllowance === 'number' ? rp.baseAllowance : 0;
        const repRate = allowanceFmtRate(rp.pointsToYuan);
        return `
        <div class="item">
          <div class="t">
            <div class="n">📅 ${esc(rp.monthKey)} · 零花钱 ¥${repYuan}</div>
            <div class="s">基础 ¥${repBase} + (结余 ${rp.endIntimacy}${rp.noComplaintBonus ? ' + 无投诉奖 ' + rp.noComplaintBonus : ''} → ${rp.finalIntimacy})${repRate} · Lv${rp.level} · 连击 ${rp.feedStreak} 天${rp.complained ? ' · ⚠️ 上月有投诉' : ''}</div>
            ${rp.summary ? `<div class="s">收支：羁绊 ${rp.summary.intimacyDelta >= 0 ? '+' : ''}${rp.summary.intimacyDelta}，心光 ${rp.summary.xpDelta >= 0 ? '+' : ''}${rp.summary.xpDelta}（${rp.summary.entries} 笔）</div>` : ''}
          </div>
        </div>`;
      }).join('') || '<div class="muted-line">还没有历史月报（从下个自然月首次进入时生成）</div>'}`;
    }).join('') || '<div class="muted-line">还没有数据</div>'}
    <button class="btn ghost" style="margin-top:10px" onclick="closeModal()">关闭</button>
  </div>`;
  openModal(html);
}

// —— v7: APK 壳内检测升级（Android 桥由壳层提供；浏览器/PWA 环境无 Android 对象自动跳过）——
async function checkAppUpdate() {
  try {
    if (!(window.Android && typeof Android.appInfo === 'function')) return;
    let cur; try { cur = JSON.parse(Android.appInfo()); } catch (e) { return; }
    const r = await getJSON('/api/appversion');
    if (!r || !r.ok || !r.versionCode || r.versionCode <= (cur.versionCode || 0)) return;
    if ($('#upd-bar')) return;
    const bar = document.createElement('div');
    bar.id = 'upd-bar';
    bar.style.cssText = 'position:fixed;left:10px;right:10px;bottom:14px;z-index:999;display:flex;gap:10px;align-items:center;border-radius:12px;padding:10px 12px;font-size:14px;background:rgba(15,22,46,.96);color:#fff;border:1px solid rgba(255,255,255,.15);box-shadow:0 6px 20px rgba(0,0,0,.35)';
    bar.innerHTML = `<div style="flex:1">🔄 发现新版本 ${esc(String(r.versionName || ''))}，快去更新吧</div>
      <button class="btn sm" id="upd-go">更新</button><button class="btn sm ghost" id="upd-no">稍后</button>`;
    document.body.appendChild(bar);
    $('#upd-no').onclick = () => bar.remove();
    $('#upd-go').onclick = () => {
      const base = (window.LocalRT && LocalRT.API_BASE) ? LocalRT.API_BASE : location.origin;
      toast('开始下载新版本，完成后会弹出安装提示…', false, true);
      try { Android.downloadAndInstall(withCode(base + r.apkUrl)); }
      catch (e) { toast('下载失败：' + e.message, true); }
    };
  } catch (e) { /* 更新检查失败不影响使用 */ }
}

// ============================================================
// 认证视图（v13.8 深海星夜绘本欢迎页）
// ============================================================
let authTab = 'login', authIdentity = 'parent';
function setAuthErr(msg) {
  const el = $('#auth_err');
  if (!el) { if (msg) toast(msg, true); return; }
  if (!msg) { el.textContent = ''; el.classList.add('hidden'); }
  else { el.textContent = msg; el.classList.remove('hidden'); }
}
function renderAuth() {
  $('#app').innerHTML = `
    <div class="auth-shell">
      <div class="auth-hero">
        <div class="auth-orb-wrap"><img src="img/wishball.webp" alt=""></div>
        <div class="auth-title">灵汐大陆</div>
        <div class="auth-sub">孩子的每一个好习惯，都会在另一个世界化作光</div>
      </div>
      <div class="tabs">
        <div class="tab ${authTab === 'login' ? 'on' : ''}" onclick="authTab='login';renderAuth()">登录</div>
        <div class="tab ${authTab === 'reg' ? 'on' : ''}" onclick="authTab='reg';renderAuth()">注册家庭</div>
      </div>
      ${authTab === 'login' ? `
        <div class="tabs">
          <div class="tab ${authIdentity === 'parent' ? 'on' : ''}" onclick="authIdentity='parent';renderAuth()">${ic('shield', 'sm')}<span>我是家长</span></div>
          <div class="tab ${authIdentity === 'child' ? 'on' : ''}" onclick="authIdentity='child';renderAuth()">${ic('sparkles', 'sm')}<span>我是孩子</span></div>
        </div>
        ${authIdentity === 'parent' ? `
        <div class="card">
          <label>账号名</label><input id="lg_u" placeholder="家长账号">
          <label>密码</label><input id="lg_p" type="password" placeholder="密码">
          <div id="auth_err" class="auth-inline-err hidden" role="alert"></div>
          <button class="btn" onclick="doLogin()">进入星海</button>
          <div style="text-align:center"><a class="auth-forgot-link" href="#" onclick="forgotFlow();return false">忘记密码或 PIN？</a></div>
        </div>` : `
        <div class="card">
          <div class="okbox">输入家长给的 8 位绑定码即可绑定（30 分钟内有效，绑定后本机长期免登录）</div>
          <label>绑定码</label><input id="bd_c" inputmode="numeric" maxlength="8" placeholder="请输入 8 位数字绑定码">
          <div id="auth_err" class="auth-inline-err hidden" role="alert"></div>
          <button class="btn" onclick="doBind()">绑定灵伴</button>
        </div>`}` : `
        <div class="card">
          <label>账号名（3-32位字母/数字/下划线）</label><input id="rg_u" placeholder="字母/数字/下划线，3-32 位">
          <label>密码（至少6位）</label><input id="rg_p" type="password">
          <label>家庭名称</label><input id="rg_n" placeholder="例如 星海之家">
          <label>密保问题（忘记密码/PIN 时用于找回）</label><input id="rg_sq" placeholder="例如 我的小学叫什么">
          <label>密保答案</label><input id="rg_sa" placeholder="答案（不分大小写）">
          <div id="auth_err" class="auth-inline-err hidden" role="alert"></div>
          <button class="btn" onclick="doRegister()">创建家庭</button>
          <div class="muted-line">注册后你就是本家庭的守护人；密保问题务必填写，忘记密码只能靠它找回</div>
        </div>`}
    </div>
  `;
}
// 找回流程：App 内弹窗分步进行（不用 prompt/confirm，手机部分浏览器会禁用它们导致"点了没反应"）
async function forgotFlow() {
  openModal(`<h3>🔑 找回密码或 PIN</h3>
    <div class="lead">第一步：输入你的家长账号名</div>
    <input id="fg_u" placeholder="家长账号">
    <button class="btn" onclick="forgotStep2()">下一步</button>`);
}
async function forgotStep2() {
  const u = $('#fg_u').value.trim();
  if (!u) return toast('先填账号名', true);
  const r = await api('/api/forgot/question', { username: u });
  if (r.error) return toast(r.error, true);
  forgotUser = u;
  openModal(`<h3>🔑 找回密码或 PIN</h3>
    <div class="okbox">密保问题：${esc(r.question)}</div>
    <label>密保答案</label><input id="fg_a" placeholder="答案（不分大小写）">
    <label>重置为</label>
    <div class="row" style="margin-top:0">
      <input id="fg_v" placeholder="新密码（≥6位）或新 PIN（4-8位数字）" style="margin-top:0">
    </div>
    <div class="row">
      <button class="btn" style="margin-top:0" onclick="forgotSubmit('password')">重置登录密码</button>
      <button class="btn ghost" style="margin-top:0" onclick="forgotSubmit('pin')">重置 PIN</button>
    </div>`);
}
let forgotUser = '';
async function forgotSubmit(mode) {
  const a = $('#fg_a').value.trim(), v = $('#fg_v').value;
  if (!a || !v) return toast('答案和新密码/PIN 都要填', true);
  const rr = await api('/api/forgot/reset', { username: forgotUser, answer: a, mode, value: v });
  if (rr.error) return toast(rr.error, true);
  closeModal();
  toast('重置成功，去登录吧');
}
async function doLogin() {
  setAuthErr('');
  const r = await api('/api/login', { username: $('#lg_u').value, password: $('#lg_p').value });
  if (r.error) return setAuthErr(r.error);
  token = r.token; role = 'parent'; fam = r.family;
  localStorage.setItem('hp_token', token); localStorage.setItem('hp_role', role);
  if (window.LSDB && r.family) { try { await LSDB.kvSet('family_snapshot', r.family); } catch (e) {} }
  if (window.LocalRT) LocalRT.onAuth(token, 'parent');
  renderParent();
}
async function doRegister() {
  setAuthErr('');
  const r = await api('/api/register', { username: $('#rg_u').value, password: $('#rg_p').value, familyName: $('#rg_n').value, securityQ: $('#rg_sq').value, securityA: $('#rg_sa').value });
  if (r.error) return setAuthErr(r.error);
  token = r.token; role = 'parent'; fam = r.family;
  localStorage.setItem('hp_token', token); localStorage.setItem('hp_role', role);
  if (window.LocalRT) LocalRT.onAuth(token, 'parent');
  toast('家庭创建成功！先添加孩子吧');
  renderParent();
}
async function doBind() {
  setAuthErr('');
  const code = String($('#bd_c') ? $('#bd_c').value : '').trim();
  if (!code) return setAuthErr('请先输入家长给的 8 位绑定码');
  const r = await api('/api/bind', { code });
  if (r.error) return setAuthErr(r.error);
  token = r.token; role = 'child';
  localStorage.setItem('hp_token', token); localStorage.setItem('hp_role', role);
  if (window.LocalRT) await LocalRT.onAuth(token, 'child');
  await refreshMe(); renderChild();
}

// ============================================================
// 孩子端
// ============================================================
async function refreshMe() {
  const r = await api('/api/me');
  if (r.id) {
    celebratePet(me?.pet, r.pet); me = r;
    if (window.LocalRT) { LocalRT.setCurrentChild(r.id); LocalRT.updateFromState(r); }
    maybeShowReturnNudge();
  }
}
// v5: 升级/进化/觉醒/毕业 全事件演出（插画+音乐+台词）
function celebratePet(oldPet, newPet) {
  if (!oldPet || !newPet) {
    if (oldPet && !newPet) showFx({
      img: 'img/graduate.webp', title: '🎓 毕业巡礼',
      sub: `${esc(oldPet.nickname)} 化作流星回归星海。别难过——它的形态已刻进图鉴，永不磨灭。下学期，再结一段新的缘分吧！`,
      btn: '再见了，伙伴', sound: 'heal', speak: '毕业巡礼，灵伴回归星海'
    });
    return;
  }
  if (newPet.level <= oldPet.level) return;
  const stageChanged = oldPet.stageKey !== newPet.stageKey;
  if (stageChanged && newPet.stageKey === 'awaken') {
    showFx({ img: 'img/awaken.webp', title: '✦ 觉醒时刻 ✦', sub: `${esc(newPet.nickname)} 突破凡躯，觉醒为 <b>${esc(newPet.stage)}</b>！羁绊获取 +3%，并解锁「学期大奖」申请权！`, btn: '吾王降临', sound: 'evolve', speak: `${newPet.nickname}，觉醒！` });
  } else if (stageChanged) {
    showFx({ img: 'img/evo.webp', title: '⚡ 进化！', sub: `${esc(oldPet.stage)} → <b>${esc(newPet.stage)}</b>！星辰之力涌入了 ${esc(newPet.nickname)} 的身体`, btn: '华丽蜕变！', sound: 'evolve', speak: `哇，${newPet.nickname} 进化成 ${newPet.stage} 了！` });
  } else {
    const sid = Object.keys(ART_BY_SPECIES).find(k => ART_BY_SPECIES[k] === ART_BY_EMOJI[newPet.emoji]);
    if (window.PetAnim && PetAnim.isEnabled() && PetAnim.canAnimate(sid, newPet.stageKey)) PetAnim.queueEvent('hero', 'level_up');
    else { lvlBurst(`⬆️ Lv${newPet.level}！`); petReact(); }
    Sfx.levelup();
  }
}

// 回归提示：本次打开距上次超过 1 天且灵伴在线，则让主视觉播放 tired 3 秒再回 idle（不阻塞任何确认）
let _returnChecked = false;
function checkReturnEvent() {
  if (_returnChecked) return;
  _returnChecked = true;
  if (!me || !me.pet || me.fainted) { try { localStorage.setItem('hp_last_visit', String(Date.now())); } catch (_) {} return; }
  let last = 0;
  try { last = parseInt(localStorage.getItem('hp_last_visit') || '0', 10) || 0; } catch (_) {}
  try { localStorage.setItem('hp_last_visit', String(Date.now())); } catch (_) {}
  if (!last) return;
  if (Date.now() - last > 24 * 3600 * 1000) {
    if (window.PetAnim) PetAnim.queueEvent('hero', 'return');
    petReact();
  }
}
function renderChild() {
  if (!me) return;
  if (!me.pet) return renderSpeciesPicker();
  const paused = me.paused;
  const prologueSeen = !!localStorage.getItem('hp_prologue_seen:' + (me && me.id || 'guest'));
  if (!localStorage.getItem('hp_guide_seen')) {
    localStorage.setItem('hp_guide_seen', '1');
    if (prologueSeen) openGuide();
  }
  const fk = 'hp_fortune_' + new Date().toDateString();
  if (prologueSeen && !localStorage.getItem(fk)) { localStorage.setItem(fk, '1'); setTimeout(() => toast('🔭 今日星运：' + pickDaily(FORTUNES, me.id), false, true), 900); }
  $('#app').innerHTML = `
    <div class="topbar">
      <div class="topbar-left">
        <div class="title">${esc(me.name)}${me.holidayMode ? ` <span class="top-chip holiday">${ic('sun', 'sm')}假期</span>` : ''}</div>
        <div class="topbar-chips">
          ${paused ? `<span class="top-chip">暂停计分中</span>` : `<span class="top-chip heart">${ic('heart', 'sm')}羁绊 ${me.intimacy}</span>`}
          <span class="top-chip gold" title="${me.currentAllowance ? `下月预计 ¥${me.nextAllowance}` : '按本月当前羁绊与无投诉奖估算'}">${me.currentAllowance ? `${me.currentAllowance.isPrevMonth === false ? Number(String(me.currentAllowance.monthKey || '').split('-')[1]) + '月' : '本月'} ¥${me.currentAllowance.allowanceYuan}` : `预计 ¥${me.nextAllowance}`}</span>
        </div>
      </div>
      <div class="topbar-tools">
        <button class="icon-btn" title="历史月报" onclick="openMonthly()">${ic('barChart', 'sm')}</button>
        <button class="icon-btn" title="更多工具" onclick="openChildTools()">${ic('moreHorizontal', 'sm')}</button>
      </div>
    </div>
    ${installLink() ? `<div class="muted-line" style="text-align:right;margin:-4px 2px 6px">${installLink().replace(' · ', '')}</div>` : ''}
    ${paused ? `<div class="warnbox">暂停计分期间：不重置、不计连击、不扣分，好好休息</div>` : ''}
    ${me.fainted ? `<div class="warnbox">灵伴在休眠茧里休息，去「灵伴」页免费唤醒它就能继续对战和领心光</div>` : ''}
    <div class="bottom-dock-veil" aria-hidden="true"></div>
    <div class="tabs child-tabs" role="tablist">
      ${[['pet', 'paw', '灵伴'], ['report', 'fileText', '申报'], ['battle', 'swords', '对战'], ['shop', 'gift', '兑换'], ['book', 'bookOpen', '图鉴']].map(([k, ico, n]) =>
        `<button class="tab ${curTab === k ? 'on' : ''}" role="tab" aria-selected="${curTab === k}" onclick="switchChildTab('${k}')">${ic(ico)}<span>${n}</span></button>`).join('')}
    </div>
    <div id="tabbody"></div>
  `;
  const b = $('#tabbody');
  if (curTab === 'pet') b.innerHTML = childPetTab();
  else if (curTab === 'report') b.innerHTML = childReportTab();
  else if (curTab === 'battle') renderChildBattleTab(b);
  else if (curTab === 'shop') b.innerHTML = childShopTab();
  else b.innerHTML = childBookTab();
  initTiltCards();
  maybeShowPrologue();
  if (window.PetAnim) { checkReturnEvent(); PetAnim.scan(document.getElementById('tabbody')); }
}

// 孩子端精简顶栏「更多工具」抽屉
function openChildTools() {
  openModal(`<h3 class="h3-ic">${ic('sparkles')}星海工具箱</h3>
    <div class="muted-line">声音、朗读、玩法说明与账号操作都在这里。</div>
    <div class="tool-drawer-grid">
      <button class="tool-drawer-btn ${Sfx.muted ? 'is-off' : ''}" onclick="toggleMute();openChildTools()">${ic(Sfx.muted ? 'volumeX' : 'volume2', 'sm')}<span>${Sfx.muted ? '声音已静音' : '音效已开启'}</span></button>
      <button class="tool-drawer-btn ${Sfx.ttsMuted ? 'is-off' : ''}" onclick="toggleTtsMute();openChildTools()">${ic(Sfx.ttsMuted ? 'micOff' : 'mic', 'sm')}<span>${Sfx.ttsMuted ? '朗读已关闭' : '语音已开启'}</span></button>
      <button class="tool-drawer-btn" onclick="closeModal();openMonthly()">${ic('barChart', 'sm')}<span>历史月报</span></button>
      <button class="tool-drawer-btn" onclick="closeModal();openGuide()">${ic('helpCircle', 'sm')}<span>玩法说明</span></button>
      <button class="tool-drawer-btn" onclick="closeModal();refreshMe().then(()=>{renderChild();toast('已同步最新星光')})">${ic('refresh', 'sm')}<span>同步刷新</span></button>
      <button class="tool-drawer-btn is-danger" onclick="closeModal();doLogout()">${ic('logOut', 'sm')}<span>退出登录</span></button>
    </div>
    <button class="btn ghost" onclick="closeModal()">关闭</button>`);
}

// 切换孩子端 Tab：离开对战时清轮询，且自动回顶避免顶栏滚出视野
function switchChildTab(k) {
  if (curTab === 'battle' && k !== 'battle') { stopPoll(); curBattle = null; resetArenaAnim(); }
  curTab = k;
  scrollTopInstant();
  renderChild();
}

// Keep the child home screen focused on one clear next step.
function openTodayAdventure() {
  if (!me.fedToday && !me.paused && !me.fainted) return doFeed();
  switchChildTab('report');
}

// —— 新手说明（首次进入自动弹，之后点「📖 玩法」回看）——
function openGuide() {
  const r = me ? me.rules : {};
  openModal(`<h3>📖 灵汐大陆玩法</h3>
    <div class="okbox">在这里，你的每一个好习惯都会变成心光，帮助灵伴穿越大陆、点亮星图。想重看序章，可以在这里重新打开。</div>
    <button class="btn sm ghost" onclick="openPrologue()">重看灵汐大陆序章</button>
    <div class="lead">你的灵伴靠「心光」长大（升级→进化→觉醒），家里的「羁绊」会在月底按规则结成下月零花钱${me && me.pointsToYuan && me.pointsToYuan !== 1 ? `（1分=${me.pointsToYuan}元）` : '（1分=1元）'}。两个值都只来自真实的好习惯！</div>
    <div class="item"><div class="t"><div class="n">🐾 灵伴页</div><div class="s">每天 ${r.feed !== undefined ? r.feed : 1} 分投喂（作业完成才算喂饭）、看五维属性、自由加点、改名字</div></div></div>
    <div class="item"><div class="t"><div class="n">📝 申报页</div><div class="s">考试≥${me.rules.examMin ?? 80} +${r.exam !== undefined ? r.exam : 50} · 默写/出门测≥${me.rules.quizMin ?? 80}% +${r.quiz !== undefined ? r.quiz : 10} · 自豪的事每周1次 +${r.pride !== undefined ? r.pride : 10}（家长审核后到账）</div></div></div>
    <div class="item"><div class="t"><div class="n">⚔️ 对战页</div><div class="s">打 Boss / 兄妹切磋 / 好友对战，赢心光不花羁绊（每天限 ${me ? me.battleDailyLimit : 5} 场）；输了对战也不扣羁绊</div></div></div>
    <div class="item"><div class="t"><div class="n">🎁 兑换页</div><div class="s">用羁绊换奖励；急用现金可本月提前支取（有折损），所有奖励均由家长发放核销</div></div></div>
    <div class="item"><div class="t"><div class="n">📖 图鉴页</div><div class="s">兄弟姐妹榜 + 历届毕业灵伴</div></div></div>
    <div class="warnbox">⚠️ 每月 1 号羁绊重置为初始值（上月浊气未侵扰，守护人会给你清风奖 +${r.noComplaint !== undefined ? r.noComplaint : 100}）；若被浊气侵扰，羁绊会暂时减弱 −${r.complaint !== undefined ? r.complaint : 50}（守护人可撤销退分）。默认温和模式：3 天不投喂只提醒，不扣分也不休眠；守护人开启严格模式后才会有休眠茧，唤醒一律免费、不扣羁绊也不降级。</div>
    <div class="muted-line">学期结束时灵伴毕业进图鉴，下学期重挑新伙伴。连续觉醒还能解锁隐藏神宠 S/SS！</div>
    <button class="btn" onclick="closeModal()">开始冒险！</button>`);
}

// —— 选灵伴（学期初）————————————————————————
async function renderSpeciesPicker() {
  const r = await getJSON('/api/species');
  const el = me.eligibility || { s: false, ss: false };
  const normal = r.species.filter(s => !s.hidden);
  const hidden = r.species.filter(s => s.hidden);
  $('#app').innerHTML = `
    <div class="topbar"><div class="title">挑选你的灵伴</div><div class="who"><a href="#" onclick="doLogout();return false">退出</a></div></div>
    <div class="card">
      <div class="pet-art v13-wrap idle" style="width:96px;height:96px;margin-bottom:8px"><img class="v13-art" src="img/wishball.webp" alt=""></div>
      <div class="lead">愿望球从你的心光里醒来。选一位来自不同星域的灵伴，一起把今天的小事变成大陆的光。</div>
      <div class="species-grid mt8">
        ${normal.map(s => `
          <div class="species" onclick="pickSpecies('${s.id}')">
            ${petArtById(s.id, null, 'tri')}
            <div class="nm">${esc(s.name)}</div>
            <div class="el">${s.elementName}系 · ${s.evo.join('→')}</div>
            <div class="muted-line">${esc(petLore(s.id).region)} · ${esc(petLore(s.id).tone)}</div>
          </div>`).join('')}
      </div>
      <h3 class="mt8">🔒 隐藏神宠（解锁后可选）</h3>
      <div class="muted-line">S 级：任一学期觉醒（Lv20）解锁；SS 级：连续两个学期觉醒解锁。羁绊获取 +5%！</div>
      <div class="species-grid mt8">
        ${hidden.map(s => {
          const ok = s.tier === 'S' ? el.s : el.ss;
          return `
          <div class="species ${ok ? '' : 'locked'}" ${ok ? `onclick="pickSpecies('${s.id}')"` : ''}>
            ${petArtById(s.id, null, 'tri')}${ok ? '' : '<div class="lockmask">🔒</div>'}
            <div class="nm">${esc(s.name)} <span class="badge ${ok ? 'g' : ''}">${s.tier}</span></div>
            <div class="el">${ok ? s.elementName + '系 · ' + s.evo.join('→') : s.tier === 'S' ? '需任一学期觉醒' : '需连续两学期觉醒'}</div>
            <div class="muted-line">${esc(petLore(s.id).region)} · ${esc(petLore(s.id).tone)}</div>
          </div>`;
        }).join('')}
      </div>
    </div>`;
  maybeShowPrologue();
}
async function pickSpecies(id) {
  const r = await api('/api/pet/select', { speciesId: id });
  if (r.error) return toast(r.error, true);
  me = r.state; curTab = 'pet';
  Sfx.evolve(); Sfx.speak('愿望球打开了，新伙伴加入！');
  renderChild();
  showFx({ img: 'img/wishball.webp', title: '✦ 愿望球开启 ✦', sub: `<b>${esc(me.pet.nickname)}</b> 加入了你的冒险！完成作业投喂它，它会一路进化`, btn: '一起加油！', sound: 'levelup', speak: '愿望球打开了，新伙伴加入！' });
}

// —— 灵伴 Tab ————————————————————————————————
// ============================================================
// P1：7 天微习惯计划（引导层：不发分、不加心光、不替代投喂）+ 温和回归
// ============================================================
const ONBOARDING_PLANS = {
  homework: { emoji: '📚', title: '写完作业后整理书桌 2 分钟' },
  reading:  { emoji: '📖', title: '读 5 分钟' },
  prepare:  { emoji: '🎒', title: '明天要用的东西放进书包' }
};
function obDayDiff(a, b) {   // YYYY-MM-DD 自然日差（b - a），只用于展示进度格
  const pa = String(a).split('-').map(Number), pb = String(b).split('-').map(Number);
  return Math.round((new Date(pb[0], pb[1] - 1, pb[2]) - new Date(pa[0], pa[1] - 1, pa[2])) / 86400000);
}
function onboardingCard() {
  const ob = me && me.onboarding;
  if (!ob) return '';   // 旧缓存没有该字段：不渲染、不报错
  if (ob.status === 'not_started') {
    if (!ob.showStartPrompt) return '';   // 今天已"稍后再说"，不再打扰
    return `<div class="onboarding-card" role="region" aria-label="七天小目标">
      <div class="onboarding-title">🌱 用 30 秒选一个 7 天小目标</div>
      <div class="lead">每天一小步，不加分也不扣分，只是帮自己开个头。</div>
      <div class="row mt8">
        <button class="btn sm ghost" onclick="openOnboardingPicker()">选一个 7 天小目标</button>
        <button class="btn sm ghost" onclick="dismissOnboarding()">稍后再说</button>
      </div>
    </div>`;
  }
  if (ob.status === 'active') {
    const plan = ONBOARDING_PLANS[ob.planId];
    if (!plan || !ob.startedOn) return '';
    const doneDays = new Set((ob.completedOn || []).map(d => Math.max(1, Math.min(7, obDayDiff(ob.startedOn, d) + 1))));
    const cells = [];
    for (let n = 1; n <= 7; n++) {
      const done = doneDays.has(n);
      cells.push(`<span class="onboarding-day ${done ? 'done' : (ob.dayIndex === n ? 'today' : '')}" aria-hidden="true">${done ? '✓' : ''}</span>`);
    }
    const action = ob.todayComplete
      ? '<div class="lead">今天已经记下啦，明天见 👋</div>'
      : ob.canCompleteToday
        ? '<div class="row mt8"><button class="btn sm ghost" onclick="completeOnboarding()">完成这一小步</button></div>'
        : `<div class="lead">今天不在计划窗口内${ob.dayIndex ? '' : ''}，明天再来。</div>`;
    return `<div class="onboarding-card" role="region" aria-label="七天小目标">
      <div class="onboarding-title">${plan.emoji} ${plan.title} · 第 ${ob.dayIndex || '?'}/7 天</div>
      <div class="onboarding-days" role="img" aria-label="这期已完成 ${doneDays.size} 天">${cells.join('')}</div>
      ${action}
    </div>`;
  }
  if (ob.status === 'completed') {
    return `<div class="onboarding-card" role="region" aria-label="七天小目标">
      <div class="onboarding-title">🎉 你完成了 7 天小目标！</div>
      <div class="lead">想继续，就从今天再选一个。</div>
      <div class="row mt8"><button class="btn sm ghost" onclick="openOnboardingPicker()">从今天重新开始</button></div>
    </div>`;
  }
  if (ob.status === 'expired') {
    return `<div class="onboarding-card" role="region" aria-label="七天小目标">
      <div class="onboarding-title">🌱 7 天小目标</div>
      <div class="lead">这周已经走过，不用补；想从今天重新开始吗？</div>
      <div class="row mt8"><button class="btn sm ghost" onclick="openOnboardingPicker()">从今天重新开始</button></div>
    </div>`;
  }
  return '';
}
let obPickPlanId = null;
function openOnboardingPicker() {
  obPickPlanId = null;
  const items = Object.keys(ONBOARDING_PLANS).map(id =>
    `<button class="btn sm ghost ob-plan" id="ob_${id}" onclick="obPick('${id}')">${ONBOARDING_PLANS[id].emoji} ${ONBOARDING_PLANS[id].title}</button>`).join('');
  openModal(`<div class="card">
    <h3>🌱 选一个 7 天小目标</h3>
    <div class="lead">每天一小步，不加分不扣分，只帮你把事情做起来。</div>
    <div class="ob-plans">${items}</div>
    <div class="row mt8">
      <button class="btn" id="ob_start" disabled onclick="startOnboarding()">开始这 7 天</button>
      <button class="btn ghost" onclick="closeModal()">先不选</button>
    </div>
  </div>`);
}
function obPick(id) {
  obPickPlanId = id;
  document.querySelectorAll('.ob-plan').forEach(b => b.classList.remove('picked'));
  const el = document.getElementById('ob_' + id);
  if (el) el.classList.add('picked');
  const s = document.getElementById('ob_start');
  if (s) s.disabled = false;
}
async function startOnboarding() {
  if (!obPickPlanId) return;
  const r = await api('/api/onboarding/start', { planId: obPickPlanId });
  if (r.ok) { me = r.state; closeModal(); renderChild(); }
  else toast(r.error || '没开始成功，再试一次', true);
}
async function completeOnboarding() {
  const r = await api('/api/onboarding/complete', {});
  if (r.ok) { me = r.state; renderChild(); toast('今天已经记下啦 ✓'); }
  else { if (r.state) { me = r.state; renderChild(); } toast(r.error || '稍后再试', true); }
}
async function dismissOnboarding() {
  const r = await api('/api/onboarding/dismiss', {});
  if (r.ok) { me = r.state; renderChild(); }
  else toast(r.error || '稍后再试', true);
}

// —— 星图冒险：三章 21 日主线、灵伴签名事件与不改数值的随机奇遇 ————————————————
function adventureCard() {
  const a = me.adventure;
  if (!a || !Array.isArray(a.nodes) || !a.nodes.length) return '';
  const result = a.lastResult;
  const storyState = a.story || {};
  const ending = storyState.chapterEnding;
  const campaign = a.campaign || {};
  const nextChapter = campaign.nextChapter;
  const campaignLine = campaign.totalChapters ? `<div class="adventure-campaign"><span>主线</span><b>${campaign.currentIndex}/${campaign.totalChapters} 章</b><small>${(campaign.chapters || []).map(c => c.status === 'completed' || c.status === 'completed-current' ? '●' : c.status === 'current' ? '◉' : c.status === 'unlocked' ? '○' : '·').join(' ')}</small></div>` : '';
  const status = a.completedToday
    ? (a.chapterCompleted ? '本章已完成；明天可回访，或点亮下一章。' : `第 ${a.chapterDay}/${a.totalDays} 日已点亮，明天继续沿星光前进。`)
    : a.available
      ? (a.chapterCompleted ? '本章已完成，今天可以回访任意已走过的节点。' : `完成投喂后，前往第 ${a.chapterDay}/${a.totalDays} 日节点。`)
      : '今天先照顾灵伴；章节进度会保留，明天从原来的地方继续。';
  const nodes = a.nodes.map((n, i) => {
    const label = n.status === 'completed' ? '已完成' : n.status === 'current' ? `第 ${n.day} 日` : n.status === 'revisit' ? '可回访' : '未解锁';
    const mark = n.status === 'completed' ? ic('check', 'sm') : n.status === 'locked' ? ic('lock', 'sm') : n.status === 'revisit' ? ic('rotateCcw', 'sm') : ic('chevronRight', 'sm');
    return `<div class="adventure-map-row">
    <button class="adventure-node ${n.status} ${n.visited ? 'visited' : ''}" ${n.available ? '' : 'disabled'} onclick="openAdventureChoice('${esc(n.id)}')">
      <span class="adventure-node-day">D${n.day}</span>
      <span class="adventure-node-icon">${adventureNodeIconHtml(n)}</span>
      <span class="adventure-node-copy"><b>${esc(n.name)} <em>${label}</em></b><small>${esc(n.region)} · ${esc(n.desc)}</small></span>
      <span class="adventure-node-mark">${mark}</span>
    </button>${i < a.nodes.length - 1 ? '<span class="adventure-line" aria-hidden="true"></span>' : ''}</div>`;
  }).join('');
  const extra = result && a.completedToday ? `${result.choice ? `<div class="story-choice-result">你的选择：<b>${esc(result.choice.label)}</b><br>${esc(result.choice.outcome)}</div>` : ''}${result.lorePage ? `<div>📜 ${esc(result.lorePage.title)}：${esc(result.lorePage.story)}</div>` : ''}${result.companionBeat ? `<div>💌 ${esc(result.companionBeat.title)}：${esc(result.companionBeat.story)}</div>` : ''}${result.signature ? `<div>✨ ${esc(result.signature.title)}：${esc(result.signature.story)}</div>` : ''}${result.randomEvent ? `<div>🎲 ${esc(result.randomEvent.title)}：${esc(result.randomEvent.story)}</div>` : ''}${result.chapterEnding ? `<div class="story-ending-mini">✦ ${esc(result.chapterEnding.title)}：${esc(result.chapterEnding.story)}</div>` : ''}` : '';
  const q = a.weeklyQuest;
  const quest = q ? `<div class="adventure-quests"><div class="quest-head"><b>📌 ${esc(q.title)}</b><span>${q.completed}/${q.total}</span></div>${q.tasks.map(t => `<div class="quest-item ${t.done ? 'done' : ''}"><span>${t.icon}</span><span>${esc(t.title)}<small>${esc(t.desc)}</small></span><b>${t.progress}/${t.target}${t.done ? ' ✓' : ''}</b></div>`).join('')}</div>` : '';
  return `<div class="adventure-card">
    <div class="adventure-head"><div><div class="onboarding-title h3-ic">${ic('map', 'sm')}${esc(a.chapter && a.chapter.title || '首章·星光启程')}</div><div class="lead">${status}</div></div><span class="badge ${a.completedToday ? 'g' : a.available ? 'a' : ''}">${a.chapterCompleted ? '可回访' : a.completedToday ? '已完成' : a.available ? '可出发' : '待解锁'}</span></div>
    ${campaignLine}
    <div class="adventure-progress"><span>章节进度</span><b>${a.completedDays.length}/${a.totalDays} 日</b><span>${a.chapterCompleted ? '毕业印记已保存' : `当前第 ${a.chapterDay} 日`}</span></div>
    ${result && a.completedToday ? `<div class="adventure-result"><span>${result.icon}</span><div><b>D${result.day} · ${esc(result.nodeName)}</b><div>${esc(result.story)}</div>${extra}</div></div>` : ''}
    ${ending && !a.completedToday ? `<div class="story-ending-mini">✦ 章节结语·${esc(ending.title)}：${esc(ending.story)}</div>` : ''}
    ${quest}
      <div class="adventure-nodes">${nodes}</div>
      <div class="row adventure-actions">${nextChapter ? `<button class="btn sm" ${a.completedToday ? 'disabled' : ''} onclick="advanceAdventureChapter()">${ic('sparkles', 'sm')}<span>点亮下一章</span></button>` : ''}<button class="btn sm ghost" onclick="showAdventureAlbum()">${ic('bookOpen', 'sm')}<span>星光相册（${a.discoveries.length}）</span></button><span class="muted-line">纯剧情，不改数值</span></div>
    </div>`;
}
function showAdventureAlbum() {
  const a = me && me.adventure;
  if (!a) return;
  const s = a.story || {};
  const rows = (a.discoveries || []).slice().reverse().map(x => `<div class="item"><span style="font-size:20px">${x.icon || '✦'}</span><div class="t"><div class="n">${x.chapterTitle ? `${esc(x.chapterTitle)} · ` : ''}D${x.day || '·'} · ${esc(x.nodeName || '星图发现')}</div><div class="s">${esc(x.story || '')}${x.choice ? `<br>选择：${esc(x.choice.label)}` : ''}${x.signature ? `<br>✨ ${esc(x.signature.title)}` : ''}${x.randomEvent ? `<br>🎲 ${esc(x.randomEvent.title)}` : ''}</div></div></div>`).join('');
  const lore = (s.lorePages || []).map(x => `<div class="story-album-row"><b>📜 ${esc(x.title)}</b><span>${esc(x.story)}</span></div>`).join('');
  const letters = (s.companionBeats || []).map(x => `<div class="story-album-row"><b>${esc(x.icon || '💌')} ${esc(x.title)}</b><span>${esc(x.story)}</span></div>`).join('');
  const endings = (s.chapterEndings || (s.chapterEnding ? [s.chapterEnding] : [])).map(x => `<div class="story-ending-mini">✦ ${esc(x.chapterTitle || '章节结语')} · ${esc(x.title)}：${esc(x.story)}</div>`).join('');
  const totalCh = (a.campaign && a.campaign.totalChapters) || 6;
  openModal(`<h3>📚 星光相册</h3><div class="lead">共 ${totalCh} 章故事、星历和灵伴写给你的信</div>${endings}${lore ? `<h4>📜 星历档案</h4>${lore}` : ''}${letters ? `<h4>💌 灵伴来信</h4>${letters}` : ''}<h4>🗺️ 冒险记录</h4>${rows || '<div class="muted-line">还没有发现，完成今天的投喂后出发吧。</div>'}<button class="btn ghost" onclick="closeModal()">关闭</button>`);
}
function openAdventureChoice(nodeId) {
  const a = me && me.adventure;
  const node = a && (a.nodes || []).find(n => n.id === nodeId);
  if (!node || !node.available) return;
  const choices = Array.isArray(node.choices) ? node.choices : [];
  if (!choices.length) return exploreAdventure(nodeId);
  const options = choices.map(c => `<button class="story-choice" onclick="exploreAdventure('${esc(nodeId)}','${esc(c.id)}')"><b>${esc(c.label)}</b><span>${esc(c.desc || '')}</span></button>`).join('');
  openModal(`<div class="story-modal"><div class="story-kicker">第 ${node.day} 日 · ${esc(node.region)}</div><h3>${node.icon} ${esc(node.name)}</h3><p>${esc(node.intro || node.desc)}</p>${node.clue ? `<div class="story-clue">📜 ${esc(node.clue)}</div>` : ''}<div class="lead">你想怎样前进？</div><div class="story-choice-list">${options}</div><button class="btn ghost" onclick="closeModal()">再想想</button></div>`);
}
async function exploreAdventure(nodeId, choiceId) {
  const r = await api('/api/adventure/explore', { nodeId, choiceId });
  if (r.error) { if (r.state) me = r.state; return toast(r.error, true); }
  closeModal();
  me = r.state;
  if (r.result) {
    const bits = [r.result.story, r.result.choice && `你的选择：${r.result.choice.label}。${r.result.choice.outcome}`, r.result.companionBeat && `💌 ${r.result.companionBeat.title}：${r.result.companionBeat.story}`, r.result.chapterEnding && `✦ ${r.result.chapterEnding.title}：${r.result.chapterEnding.story}`, r.result.signature && `✨ ${r.result.signature.title}：${r.result.signature.story}`, r.result.randomEvent && `🎲 ${r.result.randomEvent.title}：${r.result.randomEvent.story}`].filter(Boolean);
    showFx({ title: `${r.result.icon} ${r.result.nodeName}`, sub: esc(bits.join('\n')), btn: '收下这段星光', sound: 'coin', speak: bits.join(' ') });
  }
  renderChild();
}
async function advanceAdventureChapter() {
  const r = await api('/api/adventure/advance', {});
  if (r.error) { if (r.state) me = r.state; return toast(r.error, true); }
  me = r.state;
  toast(`已点亮 ${r.chapter.title}，明天带着心光继续出发。`);
  renderChild();
}
// 温和回归：服务端判定 show 才弹；session 内同 gapKey 只弹一次；ack 不阻塞 UI
let lastReturnNudgeKey = null;
function maybeShowReturnNudge() {
  const n = me && me.returnNudge;
  if (!n || !n.show || !n.gapKey || n.gapKey === lastReturnNudgeKey) return;
  lastReturnNudgeKey = n.gapKey;
  // 休眠茧卡片不能被遮太久：3.5s 自动淡出（按钮仍在，可立刻关）
  showFx({ title: '🌿 好久不见', sub: '好久不见，回来就很好。今天只做一小步也算开始。', btn: '看看今天能做什么', auto: (me && me.fainted) ? 3500 : 0 });
  const b = document.querySelector('#fx .fx-btn');
  if (b) b.onclick = function () {
    closeFx();
    const t = document.querySelector('.today-adventure');
    if (t && t.scrollIntoView) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  api('/api/return-nudge/ack', { gapKey: n.gapKey });
}

// —— v9: 每日任务板 + 兄妹动态卡 ————————————————————————
function questBoardCard() {
  const dq = me.dailyQuests;
  if (!dq || !Array.isArray(dq.quests) || !dq.quests.length) return '';
  const doneCount = dq.quests.filter(q => q.done).length;
  const allDone = doneCount >= dq.quests.length;
  const rows = dq.quests.map(q => `
    <div class="item q-row ${q.done ? 'q-done' : ''}">
      <div class="t"><div class="n">${q.done ? '✅' : '⬜'} ${esc(q.label)}</div><div class="s">${esc(q.hint || '')}</div></div>
      ${q.done ? '<span class="badge g">完成</span>' : ''}
    </div>`).join('');
  return `<div class="card quest-board">
    <h3>📋 今日任务板 <span class="badge ${dq.rewarded ? 'g' : 'r'}">${doneCount}/${dq.quests.length}${dq.rewarded ? ' · 活跃奖已领' : ' · 完成 2 个领 +5 羁绊'}</span></h3>
    ${rows}
    <div class="muted-line">${dq.rewarded ? '今天干得漂亮，明天换个新组合！' : allDone ? '' : '任意完成 2 个就能领今日活跃奖，每天 0 点刷新'}</div>
  </div>`;
}
function siblingFeedCard() {
  const feed = me.siblingFeed || [];
  if (!feed.length) return '';
  const ago = ts => {
    const m = Math.floor((Date.now() - new Date(ts).getTime()) / 60000);
    if (m < 60) return m + ' 分钟前';
    if (m < 1440) return Math.floor(m / 60) + ' 小时前';
    return Math.floor(m / 1440) + ' 天前';
  };
  return `<div class="card sibling-feed">
    <h3>🏠 家里动态 <span class="badge">近 7 天</span></h3>
    ${feed.map(f => `<div class="item"><div class="t"><div class="n">${esc(f.childName)}：${esc(f.text)}</div><div class="s">${ago(f.ts)}</div></div></div>`).join('')}
  </div>`;
}

// —— v13.6: 30 日星光热力点阵 + 愿望钉选进度条 + 家庭共愿储蓄罐 ——
function localDayKeyOffset(daysAgo) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - daysAgo);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function starHeatmapHtml() {
  const hist = new Set(Array.isArray(me.feedHistory) ? me.feedHistory : []);
  if (me.fedToday) hist.add(localDayKeyOffset(0));
  let lit30 = 0;
  for (let i = 29; i >= 0; i--) if (hist.has(localDayKeyOffset(i))) lit30++;
  const dots14 = [];
  for (let i = 13; i >= 0; i--) {
    const dk = localDayKeyOffset(i);
    const on = hist.has(dk);
    const isToday = i === 0;
    dots14.push(`<i class="st-dot${on ? ' on' : ''}${isToday ? ' today' : ''}" title="${dk}${on ? ' 已点亮' : ''}"></i>`);
  }
  const comebackNote = (me.comebackCount || 0) > 0 ? ` · 回归 ${me.comebackCount} 次` : '';
  return `<div class="star-trail" role="button" tabindex="0" onclick="openStarCalendar()" aria-label="近30天已点亮${lit30}颗星，点击查看完整星历">
    <div class="st-dots">${dots14.join('')}</div>
    <div class="st-meta"><span>近 30 天点亮 <b>${lit30}</b> 颗星${comebackNote}</span><span class="st-more">查看星历 ›</span></div>
  </div>`;
}
function openStarCalendar() {
  const hist = new Set(Array.isArray(me.feedHistory) ? me.feedHistory : []);
  if (me.fedToday) hist.add(localDayKeyOffset(0));
  const dots = [];
  let lit = 0;
  for (let i = 29; i >= 0; i--) {
    const dk = localDayKeyOffset(i);
    const on = hist.has(dk);
    if (on) lit++;
    dots.push(`<i class="hm-dot${on ? ' on' : ''}${i === 0 ? ' today' : ''}" title="${dk}${on ? ' 已点亮' : ''}"></i>`);
  }
  openModal(`<h3 class="h3-ic">${ic('sparkles')}30 日星光星历</h3>
    <div class="lead">歇一两天星海依然在，每一颗亮起的星都算数。</div>
    <div class="star-heatmap" style="margin:14px 0"><div class="hm-grid">${dots.join('')}</div><div class="hm-caption">近 30 天共点亮 <b>${lit}</b> 颗星</div></div>
    <button class="btn ghost" onclick="closeModal()">关闭</button>`);
}
function pinnedGoalBarHtml() {
  const rid = me.pinnedRewardId;
  if (!rid) return '';
  const rw = (me.rewards || []).find(r => r.id === rid);
  if (!rw) return '';
  const pct = Math.min(100, Math.round(me.intimacy / Math.max(1, rw.cost) * 100));
  const gap = Math.max(0, rw.cost - me.intimacy);
  const done = gap === 0;
  return `<div class="pin-goal-bar${done ? ' is-ready' : ''}" onclick="switchChildTab('shop')" role="button" tabindex="0">
    <div class="pg-top">
      <span class="pg-title">${ic('star', 'sm')}<span>心愿目标 · ${esc(rw.name)}</span></span>
      <span class="pg-status">${done ? '已攒够 · 去兑换' : `还差 ${gap} 分`}</span>
    </div>
    <div class="xpbar"><i style="width:${pct}%"></i></div>
    <div class="pg-meta"><span>羁绊 ${me.intimacy} / ${rw.cost}</span><span>${pct}%</span></div>
  </div>`;
}
function sharedGoalCardHtml(sg, mode) {
  if (mode === 'parent') {
    if (!sg) {
      return `<div class="sg-admin-empty">
        <div class="t">
          <div class="n">${ic('target', 'sm')}<span>家庭共愿储蓄罐</span></div>
          <div class="s">设一个全家共同目标（如电影夜、露营），兄妹俩一起凑羁绊实现。</div>
        </div>
        <button class="btn sm ghost" onclick="openSharedGoalModal(false)">${ic('plus', 'sm')}<span>设立</span></button>
      </div>`;
    }
    const pct = Math.min(100, Math.round(sg.total / Math.max(1, sg.target) * 100));
    const reached = sg.status === 'achieved' || sg.total >= sg.target;
    const contribHtml = (sg.byChild || []).length
      ? `<div class="sg-contribs">${sg.byChild.map(x => `<span class="sg-chip">${esc(x.childName)} <b>${x.amount}</b></span>`).join('')}</div>`
      : '<div class="muted-line" style="margin-top:6px">还没有孩子投入羁绊，快告诉大家一起来凑～</div>';
    return `<div class="shared-goal-card sg-parent${reached ? ' is-reached' : ''}">
      <div class="sg-head">
        <div class="t">
          <div class="sg-kicker">${ic('target', 'sm')}<span>${sg.status === 'achieved' ? '家庭共愿 · 已实现' : reached ? '家庭共愿 · 已攒满待兑现' : '家庭共愿储蓄罐'}</span></div>
          <div class="sg-title">${esc(sg.title)}</div>
          ${sg.desc ? `<div class="sg-desc">${esc(sg.desc)}</div>` : ''}
        </div>
        <div class="sg-ratio"><b>${sg.total}</b><span>/${sg.target}</span></div>
      </div>
      <div class="xpbar mt8"><i style="width:${pct}%"></i></div>
      ${contribHtml}
      <div class="sg-parent-actions">
        ${sg.status === 'active' ? `
          <button class="btn sm ok" onclick="achieveSharedGoal(${sg.total >= sg.target ? 'false' : 'true'})">${ic('check', 'sm')}<span>${sg.total >= sg.target ? '标记已实现' : '提前圆梦'}</span></button>
          <button class="btn sm ghost" onclick="openSharedGoalModal(true)">编辑</button>
          <button class="btn-link danger" onclick="clearSharedGoal(${sg.total > 0 ? 'true' : 'false'})">${sg.total > 0 ? '解散退回' : '取消'}</button>
        ` : `
          <button class="btn sm ghost" onclick="openSharedGoalModal(false)">开启新共愿</button>
          <button class="btn-link" onclick="clearSharedGoal(false)">归档清除</button>
        `}
      </div>
    </div>`;
  }
  if (!sg) return '';
  const pct = Math.min(100, Math.round(sg.total / Math.max(1, sg.target) * 100));
  const achieved = sg.status === 'achieved';
  const full = sg.total >= sg.target;
  if (mode === 'home') {
    if (achieved) return '';
    return `<div class="pin-goal-bar sg-home-bar${full ? ' is-ready' : ''}" onclick="switchChildTab('shop')" role="button" tabindex="0">
      <div class="pg-top">
        <span class="pg-title">${ic('target', 'sm')}<span>全家共愿 · ${esc(sg.title)}</span></span>
        <span class="pg-status">${full ? '已攒满！' : `${pct}% · 去凑分`}</span>
      </div>
      <div class="xpbar"><i style="width:${pct}%"></i></div>
    </div>`;
  }
  const canGive = !achieved && !full && !me.paused && me.intimacy >= 1;
  const contribHtml = (sg.byChild || []).length
    ? `<div class="sg-contribs">${sg.byChild.map(x => `<span class="sg-chip">${esc(x.childName)} <b>${x.amount}</b></span>`).join('')}</div>`
    : '<div class="muted-line" style="margin-top:6px">还没人投第一笔，来当第一个点亮者吧。</div>';
  return `<div class="shared-goal-card${achieved || full ? ' is-reached' : ''}">
    <div class="sg-head">
      <div class="t">
        <div class="sg-kicker">${ic('target', 'sm')}<span>${achieved ? '全家共愿 · 已实现' : full ? '全家共愿 · 已攒满' : '全家共愿储蓄罐'}</span></div>
        <div class="sg-title">${esc(sg.title)}</div>
        ${sg.desc ? `<div class="sg-desc">${esc(sg.desc)}</div>` : ''}
      </div>
      <div class="sg-ratio"><b>${sg.total}</b><span>/${sg.target}</span></div>
    </div>
    <div class="xpbar mt8"><i style="width:${pct}%"></i></div>
    <div class="pg-meta"><span>${achieved ? '梦想已点亮！' : full ? '已攒满，等待守护人兑现' : `还差 ${sg.remaining} 羁绊 · 跨月不清空`}</span><span>${pct}%</span></div>
    ${contribHtml}
    ${!achieved && !full ? `
      <div class="sg-give-row">
        <button class="btn sm soft-ok" ${canGive && me.intimacy >= 5 ? '' : 'disabled'} onclick="contributeSharedGoal(5)">投 5 分</button>
        <button class="btn sm" ${canGive && me.intimacy >= 10 ? '' : 'disabled'} onclick="contributeSharedGoal(10)">投 10 分</button>
        <button class="btn sm ghost" ${canGive ? '' : 'disabled'} onclick="openCustomContribute()">自定义</button>
      </div>` : ''}
  </div>`;
}
async function pinGoal(rewardId) {
  const next = rewardId && me.pinnedRewardId === rewardId ? null : (rewardId || null);
  const r = await api('/api/goal/pin', { rewardId: next });
  if (r.error) return toast(r.error, true);
  me = r.state;
  toast(next ? '已设为心愿目标，回灵伴页能看到进度' : '已取消心愿目标');
  renderChild();
}
async function contributeSharedGoal(amount) {
  const r = await api('/api/shared-goal/contribute', { amount });
  if (r.error) return toast(r.error, true);
  me = r.state;
  if (window.LocalRT && LocalRT.updateFromState) LocalRT.updateFromState(r.state);
  burstStars(r.reached ? 24 : 14);
  Sfx.coin();
  toast(r.reached ? `投入 ${r.contributed} 羁绊，全家共愿已攒满！` : `已投入 ${r.contributed} 羁绊，谢谢你为全家添光`);
  renderChild();
}
function openCustomContribute() {
  const sg = me.sharedGoal;
  if (!sg) return;
  const maxGive = Math.min(me.intimacy, sg.remaining);
  if (maxGive < 1) return toast('可用羁绊不足或已攒满', true);
  openModal(`<h3>投入全家共愿</h3>
    <div class="lead">「${esc(sg.title)}」还差 ${sg.remaining} 羁绊，你最多可投 ${maxGive} 分（投入后跨月不清空）。</div>
    <label>投入羁绊</label><input id="sg_amt" type="number" inputmode="numeric" min="1" max="${maxGive}" value="${Math.min(20, maxGive)}">
    <button class="btn" onclick="const v=Math.floor(+$('#sg_amt').value);if(!(v>=1)){toast('请输入正整数羁绊',true);return;}closeModal();contributeSharedGoal(v)">确认投入</button>
    <button class="btn ghost" onclick="closeModal()">取消</button>`);
}
function openSharedGoalModal(isEdit) {
  const sg = isEdit ? fam.sharedGoal : null;
  openModal(`<h3>${sg ? '编辑家庭共愿' : '设立家庭共愿'}</h3>
    <div class="lead">全家一起凑羁绊实现一个大奖。投入的羁绊不会随月初清空，解散时原路退回。</div>
    <label>共愿名称</label><input id="sg_title" maxlength="24" value="${sg ? esc(sg.title) : ''}" placeholder="例如 周末全家电影夜">
    <label>目标羁绊</label><input id="sg_target" type="number" min="1" max="99999" value="${sg ? sg.target : 200}">
    <label>备注（可选）</label><input id="sg_desc" maxlength="60" value="${sg ? esc(sg.desc || '') : ''}" placeholder="例如 爆米花加可乐，自己选片">
    <button class="btn" onclick="doSaveSharedGoal()">${sg ? '保存修改' : '开启共愿'}</button>
    <button class="btn ghost" onclick="closeModal()">取消</button>`);
}
async function doSaveSharedGoal() {
  const r = await api('/api/shared-goal/set', { title: $('#sg_title').value, target: +$('#sg_target').value, desc: $('#sg_desc').value });
  if (r.error) return toast(r.error, true);
  fam = r.family; closeModal(); toast('家庭共愿已保存'); renderParent();
}
async function achieveSharedGoal(force) {
  const sg = fam.sharedGoal;
  if (!sg) return;
  const msg = force ? `当前进度 ${sg.total}/${sg.target}，确认提前圆梦并标记「${sg.title}」已实现？` : `确认「${sg.title}」已兑现并标记完成？`;
  askConfirm(msg, async () => {
    const r = await api('/api/shared-goal/achieve', { force: !!force });
    if (r.error) return toast(r.error, true);
    fam = r.family; toast('全家共愿已达成！'); renderParent();
  }, '共愿达成确认');
}
async function clearSharedGoal(needRefund) {
  const sg = fam.sharedGoal;
  if (!sg) return;
  if (!needRefund) {
    askConfirm(`清除「${sg.title}」？`, async () => {
      const r = await api('/api/shared-goal/clear', {});
      if (r.error) return toast(r.error, true);
      fam = r.family; toast('已清除'); renderParent();
    }, '清除共愿');
    return;
  }
  if (requireParentPhrase(`clear-sg:${sg.id}`, '解散并退回共愿', `将解散「${sg.title}」，并把 ${sg.total} 羁绊按贡献原路退回各孩子账户（已删除的孩子仅留账本说明）。`, '解散', '继续解散', () => clearSharedGoal(true))) return;
  askConfirm('确认解散并退回全部已投羁绊？', async () => {
    const r = await pinApi('/api/shared-goal/clear', {});
    if (!r) return; if (r.error) return toast(r.error, true);
    fam = r.family; toast('已解散并原路退回羁绊'); renderParent();
  }, '解散退回');
}

function childPetTab() {
  const p = me.pet;
  const xpPct = Math.min(100, Math.round((p.xp - p.xpCur) / Math.max(1, p.xpNext - p.xpCur) * 100));
  const fed = me.fedToday;
  const initInt = me.initialIntimacy !== undefined ? me.initialIntimacy : (me.rules && me.rules.initialIntimacy);
  const isNew = me.feedStreak === 0 && me.pokedex.length === 0 && (initInt === undefined || me.intimacy === initInt);
  const sid = Object.keys(ART_BY_SPECIES).find(k => ART_BY_SPECIES[k] === ART_BY_EMOJI[p.emoji]) || 'firam';
  const lore = petLore(sid);
  const welcome = isNew ? `
    <div class="okbox">
      <b>欢迎来到灵汐大陆，${esc(p.nickname)}！</b><br>
      你们来自「${lore.region}」，今天的一个好习惯，就是一束新的心光。完成作业可以投喂灵伴，申报成就还能帮助星图继续亮起来。
    </div>` : '';
  const pending = (me.pending || []).filter(e => e.status === 'pending');
  const nextAction = me.fainted ? '先让伙伴醒来' : me.paused ? '今天安心休息' : fed ? '记录今天的闪光点' : '完成作业，投喂伙伴';
  const nextHint = me.fainted ? '恢复后就能继续冒险。慢一点也没关系，我们从现在开始。' : me.paused ? '暂停期间不会扣分，也不会打断你的连击。' : fed ? '投喂已经完成！有考试、默写或值得骄傲的事，再告诉家长吧。' : me.hungerDays >= 2 ? '伙伴有点想念你。完成一小步，就能一起回到冒险里。' : '把今天完成的作业变成一顿能量餐吧。';
  const nextDisabled = me.fainted || me.paused;
  let milestoneHtml = '';
  if (p.stageKey === 'awaken' && !me.milestone.used) {
    const hasPending = me.milestone.applications.some(a => a.status === 'pending');
    milestoneHtml = `<div class="okbox">🏆 灵伴已觉醒！你获得一次「学期大奖申请权」${hasPending ? '（申请审核中…）' : ''}</div>
      ${hasPending ? '' : `<button class="btn warn" onclick="applyMilestone()">申请学期大奖</button>`}`;
  }
  // 缺席机制：休眠茧（唤醒免费）/ 温和提醒（默认不扣分、不休眠）
  let hungerHtml = '';
  if (me.fainted) {
    hungerHtml = `
    <div class="card" style="border-color:var(--amber)">
      <h3>💤 ${esc(p.nickname)} 在休眠茧里休息</h3>
      <div class="warnbox">有 ${me.hungerDays} 天没投喂，灵伴先睡一会儿。唤醒是免费的：不扣羁绊、不降级，章节进度和星光相册全都还在。</div>
      <div class="row mt8">
        <button class="btn ok" onclick="doRevive()">✨ 免费唤醒灵伴</button>
      </div>
    </div>`;
  } else if (me.hungerDays >= 3) {
    hungerHtml = `<div class="warnbox">🍖 灵伴已经 ${me.hungerDays} 天没吃饭。别担心，进度都保留着，今天 ${me.fedToday ? '已投喂 ✓' : '回来投喂就能继续冒险。'}</div>`;
  } else if (me.hungerDays === 2) {
    hungerHtml = me.absenceMode === 'strict'
      ? `<div class="muted-line">⏰ 提醒：明天再不投喂，灵伴就要先睡一会儿啦（进度不会丢）</div>`
      : `<div class="muted-line">🌟 灵伴有点想念你啦，今天回来投喂就能继续点亮星光～</div>`;
  }
  const subParts = [];
  if (p.nickname !== p.speciesName) subParts.push(p.speciesName);
  subParts.push(p.stage, `${p.elementName}系`, lore.region);
  if (p.tier) subParts.push(`${p.tier}级神兽`);
  else if (p.stageKey === 'awaken') subParts.push('觉醒');
  return `${welcome}
    <div class="pet-hero-stage v13-hero" data-el="${esc(p.element || 'fire')}" data-tilt="1">
      ${petArtHero(p, me.fainted)}
      <div class="hero-identity">
        <div class="hero-name-row">
          <h1 class="hero-title">${esc(p.nickname)}</h1>
          <span class="hero-lv">Lv${p.level}</span>
        </div>
        <div class="hero-sub">${subParts.join(' · ')}</div>
      </div>
      <div class="hero-xp">
        <div class="xpbar"><i style="width:${xpPct}%"></i></div>
        <div class="hero-xp-meta"><span>心光 ${p.xp} / ${p.xpNext}</span><span>连续 <b>${me.feedStreak}</b> 天${me.weeklyCap > 0 ? ` · 本周 ${me.weekEarned}/${me.weeklyCap}` : ''}</span></div>
        ${starHeatmapHtml()}
      </div>
      <button class="btn hero-cta" ${nextDisabled ? 'disabled' : ''} onclick="openTodayAdventure()">${me.fainted ? `${ic('sparkles', 'sm')}<span>先在下方唤醒伙伴</span>` : me.paused ? `<span>今天先休息</span>` : !fed ? `${ic('flame', 'sm')}<span>投喂伙伴 +${me.rules.feed}</span>` : `${ic('fileText', 'sm')}<span>记录今天的闪光点</span>`}</button>
      <div class="hero-whisper">${pending.length ? `${ic('clock', 'sm')}<span>${pending.length} 个成就等待家长查看</span>` : fed ? `${ic('check', 'sm')}<span>今日已投喂 · ${pickDaily(WHISPERS, me.id)}</span>` : `<span>${pickDaily(WHISPERS, me.id)}</span>`}</div>
    </div>
    ${pinnedGoalBarHtml()}
    ${sharedGoalCardHtml(me.sharedGoal, 'home')}
    ${hungerHtml}
    ${milestoneHtml}
    <section class="today-adventure section-flat" aria-labelledby="today-adventure-title">
      <h2 class="section-heading" id="today-adventure-title">${esc(aTitleFallback(nextAction))}</h2>
      ${adventureCard()}
      ${onboardingCard()}
    </section>
    ${questBoardCard()}
    ${siblingFeedCard()}
    <div class="card">
      <h3>📊 五维能力</h3>
      <div class="radar">${radarSVG(p.stats)}</div>
      <div class="stat-sense">
        <div class="s-line">⚡ 敏捷 ${p.stats.spd}：${p.stats.spd >= 10 ? '好友对战里你多半先出手' : '好友对战里你可能后出手'}；对手的攻击约有 <b>${Math.min(15, Math.max(0, (p.stats.spd - 10) * 2))}%</b> 被你闪开</div>
        <div class="s-line">⚔️ 攻击 ${p.stats.atk}：普通招式威力约为标准伙伴的 <b>${Math.round(p.stats.atk / 10 * 100)}%</b></div>
        <div class="s-line">🛡️ 防御 ${p.stats.def}：受到的普通伤害约为标准伙伴的 <b>${Math.round(1000 / Math.max(1, p.stats.def)) / 10}%</b></div>
        <div class="s-line">🔮 智慧 ${p.stats.wis}：念系招式威力约 <b>${Math.round(p.stats.wis / 10 * 100)}%</b>，同时是你的法术护盾</div>
      </div>
      ${p.freePoints > 0 ? `
        <div class="okbox">有 ${p.freePoints} 点自由加点！</div>
        <div class="row">
          <select id="al_stat" style="margin-top:0">
            <option value="atk">攻</option><option value="def">防</option><option value="hp">体</option><option value="spd">敏</option><option value="wis">慧</option>
          </select>
          <input id="al_pts" type="number" min="1" max="${p.freePoints}" value="1" style="margin-top:0">
          <button class="btn sm" onclick="doAllocate()">加点</button>
        </div>` : '<div class="muted-line">升级获得自由加点，可以把伙伴培养成你的风格</div>'}
    </div>
    <div class="card skills">
      <h3>✨ 技能</h3>
      ${p.skills.map(s => `
        <div class="item ${s.unlocked ? 'unlocked' : ''}">
          <div class="t"><div class="n">${esc(s.name)}<small>威力 ${s.power}</small></div></div>
          ${s.unlocked ? '<span class="badge g">已掌握</span>' : `<span class="badge">Lv${s.unlockLv} 解锁</span>`}
        </div>`).join('')}
      <button class="btn ghost" onclick="renamePet()">✏️ 给伙伴改名</button>
      ${ANIM_DEMO ? '<button class="btn ghost" onclick="openAnimDemo()">🎬 动画演示</button>' : ''}
    </div>`;
}
async function doFeed() {
  Sfx.tap();
  const oldPet = me.pet;
  const r = await api('/api/feed', {});
  if (r.error) return toast(r.error, true);
  me = r.state;
  Sfx.feed();
  if (r.feedEvent) {
    // 随机灵汐奇遇：专属插画 + 金币音 + 星光纸屑 + 台词
    burstStars(20);
    const ev = r.feedEvent;
    const gain = [ev.xp ? '+' + ev.xp + ' 心光' : '', ev.intimacy ? '+' + ev.intimacy + ' 羁绊' : ''].filter(Boolean).join('，');
    showFx({ img: 'img/reward.webp', title: `${ev.icon} 灵汐奇遇 · ${ev.name}`, sub: `${esc(ev.desc)}${gain ? '（' + gain + '）' : ''}`, btn: '运气爆棚！', auto: 4500, sound: 'coin', speak: '灵汐奇遇，' + ev.name + '！' });
    if (r.comebackEvent) toast(`欢迎回来！歇了 ${r.comebackEvent.gapDays} 天，星海一直替你留着灯`);
  } else if (r.comebackEvent) {
    // v13.6: 温暖回归彩蛋（纯叙事欢迎，不扣分不制造羞耻）
    burstStars(20);
    showFx({ img: 'img/wishball.webp', title: '星光归来', sub: `歇了 ${r.comebackEvent.gapDays} 天，你又回来啦！之前的星星都好好的，今天我们继续往前走一小步。`, btn: '继续出发', auto: 4500, sound: 'coin', speak: '欢迎回来，星海一直替你留着灯！' });
    petReact();
  } else {
    burstStars(14);
    toast(r.streakBonus ? `投喂成功！羁绊 +${me.rules.feed}、心光 +${me.rules.feed}，连续 ${me.feedStreak} 天额外 +${r.streakBonus}！` : `投喂成功！羁绊 +${me.rules.feed}、心光 +${me.rules.feed}`);
    // 精灵动画只在成体焰狼播；其它阶段（愿望球/幼体）给 CSS 弹跳反馈，不抛事件（避免挂死 pending）
    const fFile = ART_BY_EMOJI[me.pet.emoji] || '';
    const fSid = Object.keys(ART_BY_SPECIES).find(k => ART_BY_SPECIES[k] === fFile) || '';
    if (window.PetAnim && PetAnim.isEnabled() && PetAnim.canAnimate(fSid, me.pet.stageKey)) PetAnim.queueEvent('hero', 'feed_success');
    petReact();
  }
  celebratePet(oldPet, me.pet);
  renderChild();
}
async function doAllocate() {
  const r = await api('/api/pet/allocate', { stat: $('#al_stat').value, points: +$('#al_pts').value });
  if (r.error) return toast(r.error, true);
  me = r.state; renderChild();
}
function renamePet() {
  openModal(`<h3>给伙伴改名</h3>
    <input id="pn" maxlength="10" placeholder="${esc(me.pet.nickname)}">
    <button class="btn" onclick="doRename()">保存</button>
    <button class="btn ghost" onclick="closeModal()">取消</button>`);
}
async function doRename() {
  const r = await api('/api/pet/nickname', { nickname: $('#pn').value });
  if (r.error) return toast(r.error, true);
  me = r.state; closeModal(); renderChild();
}
async function doRevive() {
  askConfirm('唤醒灵伴？免费：不扣羁绊、不降级，收藏和章节进度都不会丢。', async () => {
    const r = await api('/api/pet/revive', { mode: 'free' });
    if (r.error) return toast(r.error, true);
    me = r.state; toast('灵伴醒来啦！记得每天投喂 🍖'); renderChild();
  }, '✨ 唤醒确认');
}
function applyMilestone() {
  openModal(`<h3>申请学期大奖</h3>
    <div class="lead">说说你想要什么、以及这学期你有多努力～家长审核通过才算数</div>
    <textarea id="ms_note" rows="3" placeholder="例如：这学期我每天都按时完成作业，想要一次漂流"></textarea>
    <button class="btn warn" onclick="doApplyMilestone()">提交申请</button>
    <button class="btn ghost" onclick="closeModal()">取消</button>`);
}
async function doApplyMilestone() {
  const r = await api('/api/milestone/apply', { note: $('#ms_note').value });
  if (r.error) return toast(r.error, true);
  me = r.state; closeModal(); toast('申请已提交，等家长审核'); renderChild();
}

// —— 申报 Tab（v13.5 星海绘本拍平版） ——————————————————
function childReportTab() {
  const prideType = me.holidayMode ? 'holiday' : 'pride';
  const prideLabel = me.holidayMode ? '假期课外成就' : '自豪的事';
  const prideUsed = me.prideUsedThisWeek;
  // v12.6：申报记录只增不减（审核不归档），按时间正序排序 → 取最近 60 条 → 倒序渲染（最新在最上面）。
  const REPORTS_PER_PAGE = 60;
  const allReports = (me.pending || []).slice().sort((a, b) => String(a.ts || '').localeCompare(String(b.ts || '')));
  const reportRows = allReports.slice(-REPORTS_PER_PAGE).reverse();
  const reportHidden = Math.max(0, allReports.length - REPORTS_PER_PAGE);
  return `
    <div class="page-intro">
      <div class="page-kicker">成就鉴定 · 留影封印</div>
      <h2 class="page-title">记录闪光点</h2>
      <p class="page-sub">考试、默写或自豪的小事，经守护人鉴定化作心光。</p>
    </div>
    <div class="section-flat">
      <div class="action-row">
        <div class="row-orb gold">${ic('award', 'sm')}</div>
        <div class="t"><div class="n">考试 ≥${me.rules.examMin ?? 80} 分</div><div class="s">正式单元测及以上，拍照更快通过</div></div>
        <button class="btn sm" onclick="openSubmit('exam')">+${me.rules.exam}</button>
      </div>
      <div class="action-row">
        <div class="row-orb teal">${ic('fileText', 'sm')}</div>
        <div class="t"><div class="n">默写 / 出门测 ≥${me.rules.quizMin ?? 80}%</div><div class="s">拍张默写本照片，让心光更明亮</div></div>
        <button class="btn sm" onclick="openSubmit('quiz')">+${me.rules.quiz}</button>
      </div>
      <div class="action-row">
        <div class="row-orb">${ic('sparkles', 'sm')}</div>
        <div class="t"><div class="n">${prideLabel}</div><div class="s">每周限 1 次${prideUsed ? ' · 本周已记下啦' : ' · 主动帮忙或小突破'}</div></div>
        ${prideUsed ? '<span class="badge g">本周已记</span>' : `<button class="btn sm ok" onclick="openSubmit('${prideType}')">+${me.rules.pride}</button>`}
      </div>
    </div>
    <div class="section-flat mt16">
      <div class="section-head-row">
        <h3 class="section-heading"><span class="h3-ic">${ic('clock')}申报记录</span></h3>
        ${allReports.length ? `<span class="head-count">共 ${allReports.length} 条</span>` : ''}
      </div>
      ${reportRows.length ? `${reportHidden ? `<div class="muted-line" style="margin-bottom:6px">仅显示最近 ${REPORTS_PER_PAGE} 条，更早的 ${reportHidden} 条可在家长端查看</div>` : ''}${reportRows.map(e => `
        <div class="action-row ledger-line">
          <div class="t">
            <div class="n">${esc(e.label)}${e.note ? `<span class="row-note"> · ${esc(e.note)}</span>` : ''}</div>
            <div class="s">${fmt(e.ts)} · +${e.points} 分</div>
            ${e.reason ? `<div class="row-reject-note">驳回原因：${esc(e.reason)}</div>` : ''}
          </div>
          ${e.status === 'pending' ? '<span class="badge a">待审核</span>' : e.status === 'approved' ? '<span class="badge g">已通过</span>' : '<span class="badge r">被驳回</span>'}
        </div>`).join('')}` : `<div class="empty-calm">${ic('sparkles', 'lg')}<span>还没有申报记录，有闪光的小事随时来记一笔。</span></div>`}
    </div>`;
}
let submitEvidence = null;
function openSubmit(type) {
  const map = {
    exam: [`考试 ≥${me.rules.examMin ?? 80} 分`, '哪一科、多少分'],
    quiz: [`默写/出门测 ≥${me.rules.quizMin ?? 80}%`, '内容与成绩'],
    pride: ['自豪的事', '例如：自己整理书包还帮妈妈洗碗'],
    holiday: ['假期课外成就', '例如：学会游泳 / 读完一本书']
  };
  const [t, ph] = map[type];
  submitEvidence = null;
  openModal(`<h3>${t}</h3>
    <div class="lead">填一句说明${type === 'pride' || type === 'holiday' ? '' : '，最好拍照留证（家长要审核）'}</div>
    <textarea id="subNote" rows="3" placeholder="${ph}"></textarea>
    <button class="btn ghost icon-btn-wide" id="photoBtn" onclick="addPhoto()">${ic('camera', 'sm')}<span>${type === 'pride' || type === 'holiday' ? '拍照（可选）' : '拍照佐证（推荐）'}</span></button>
    <button class="btn" onclick="sendSubmit('${type}')">提交审核</button>
    <button class="btn ghost" onclick="closeModal()">取消</button>`);
}
async function addPhoto() {
  const b64 = await pickPhoto();
  if (b64) {
    submitEvidence = b64;
    const btn = $('#photoBtn');
    if (btn) btn.innerHTML = `${ic('check', 'sm')}<span>已附加照片</span>`;
  }
}
async function sendSubmit(type) {
  const r = await api('/api/submit', { type, note: $('#subNote').value, evidence: submitEvidence });
  if (r.error) return toast(r.error, true);
  me = r.state; closeModal(); toast('已提交，等家长通过～'); renderChild();
}

// —— 对战 Tab ————————————————————————————————
function renderChildBattleTab(b) {
  if (curBattle) return renderArena();
  const others = me.siblings.filter(s => s.id !== me.id);
  const bxpToday = me.battleXpToday !== undefined ? me.battleXpToday : 0;
  const bxpCap = me.battleXpCap !== undefined ? me.battleXpCap : 4;
  const bxpPct = bxpCap > 0 ? Math.min(100, Math.round(bxpToday / bxpCap * 100)) : 0;
  b.innerHTML = `
    ${me.boss ? `
    <div class="boss-poster">
      <div class="boss-poster-art">
        ${V13_ART[me.boss.speciesId] ? `<img src="${speciesImgPath(me.boss.speciesId, 'awaken')}" alt="">` : `<img src="img/boss.webp" alt="">`}
      </div>
      <div class="boss-poster-info">
        <div class="boss-poster-meta"><span>本赛季首领 · ${me.boss.elementName}系</span><span>${me.boss.daysLeft} 天后轮换</span></div>
        <h2 class="boss-poster-name">${esc(me.boss.name)}</h2>
        <p class="boss-poster-lore">${esc(me.boss.lore)}</p>
        <div class="boss-poster-tip">${ic('swords', 'sm')}<span>${(() => { const ct = bossCountersText(me.boss.element); return ct ? `推荐${ct}系技能克制 · 首杀点亮图鉴` : `首杀点亮图鉴 · 额外奖励羁绊`; })()}</span></div>
      </div>
    </div>` : ''}
    <div class="bt-meter">
      <div class="kv"><span>今日心光 <b>${bxpToday}/${bxpCap}</b></span><span class="muted-line" style="margin:0">场次 ${me.battlesToday}/${me.battleDailyLimit} · 不花羁绊</span></div>
      <div class="xpbar"><i style="width:${bxpPct}%"></i></div>
    </div>
    <div class="section-flat">
      <div class="action-row">
        <div class="t"><div class="n">出战技能</div><div class="s" id="loadout_text">${loadoutText()}</div></div>
        <button class="btn sm ghost" onclick="openLoadout()">配置</button>
      </div>
      <div class="action-row">
        <div class="t"><div class="n">挑战荒野 Boss</div><div class="s">单人闯关 · 随你的等级动态匹配</div></div>
        <button class="btn sm" onclick="startBattle('boss')">出发</button>
      </div>
      ${others.map(o => `
        <div class="action-row"><div class="t"><div class="n">与${esc(o.name)}联手讨伐</div><div class="s">TA 的灵伴分身并肩作战</div></div><button class="btn sm soft-ok" onclick="startBattle('coop','${o.id}')">组队</button></div>
        <div class="action-row"><div class="t"><div class="n">与${esc(o.name)}切磋</div><div class="s">单挑${esc(o.name)}的 AI 分身（Lv${o.level}）</div></div><button class="btn sm soft-gold" onclick="startBattle('sibling','${o.id}')">切磋</button></div>`).join('') || '<div class="muted-line">还没有兄弟姐妹可以约战（等家长添加）</div>'}
    </div>
    <div class="section-flat mt16">
      <h3 class="section-heading"><span class="h3-ic">${ic('users')}好友对战</span></h3>
      <div class="friend-code-banner"><div class="friend-code-left"><span>我的 6 位对战码（分享给同学）</span><b>${esc(me.friendCode || '------')}</b></div><button class="btn sm ghost" onclick="copyFriendCode()">${ic('copy', 'sm')}<span>复制</span></button></div>
      <div class="row mt8"><input id="fr_code" inputmode="numeric" maxlength="6" placeholder="输入对方 6 位对战码" style="margin-top:0;flex:1"><button class="btn sm soft-gold" onclick="doAddFriend()">加好友</button></div>
      ${(me.invites || []).length ? `
        <h3 class="mt8">收到的对战邀请</h3>
        ${me.invites.map(inv => `
          <div class="item">
            <div class="t"><div class="n">${esc(inv.from.name)} Lv${inv.from.level}（${esc(inv.from.speciesName)}）</div><div class="s">向你发起对战</div></div>
            <button class="btn sm soft-ok" onclick="acceptInvite('${inv.id}')">应战</button>
            <button class="btn sm ghost" onclick="declineInvite('${inv.id}')">拒绝</button>
          </div>`).join('')}` : ''}
      <div class="muted-line mt8">我的好友（${(me.friends || []).length}/20）</div>
      ${(me.friends || []).length ? me.friends.map(fr => `
        <div class="item">
          <div class="t"><div class="n">${esc(fr.name)} Lv${fr.level} ${fr.online ? '<span class="badge g">在线</span>' : ''}</div><div class="s">最近活跃：${fr.lastSeenAt ? fmt(fr.lastSeenAt) : '未知'}</div></div>
          <button class="btn sm soft-gold" ${fr.online ? '' : 'disabled'} data-code="${esc(fr.friendCode)}" data-name="${esc(fr.name)}" onclick="inviteFriend(this.dataset.code, this.dataset.name)">邀请对战</button>
          <button class="btn sm ghost" data-fid="${esc(fr.familyId)}" data-cid="${esc(fr.childId)}" onclick="delFriend(this.dataset.fid, this.dataset.cid)">删除</button>
        </div>`).join('') : '<div class="muted-line">输入同学的 6 位对战码即可加好友约战。</div>'}
    </div>`;
}
function copyFriendCode() {
  const code = String((me && me.friendCode) || '').trim();
  if (!code) return toast('暂未生成对战码，请稍后刷新', true);
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(code)
      .then(() => toast('已复制对战码：' + code))
      .catch(() => fallbackCopyCode(code));
    return;
  }
  fallbackCopyCode(code);
}
function fallbackCopyCode(code) {
  try {
    const ta = document.createElement('textarea');
    ta.value = code;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const copied = document.execCommand && document.execCommand('copy');
    ta.remove();
    toast(copied ? ('已复制对战码：' + code) : ('请手动记下对战码：' + code));
  } catch (_) {
    toast('请手动记下对战码：' + code);
  }
}
// —— v9: 出战技能配置（4 选 3）——————————————————————
let loPick = [];
function loadoutText() {
  if (!me.battleLoadout) return '默认全带';
  const names = (me.pet.skills || []).filter(s => me.battleLoadout.includes(s.id)).map(s => s.name);
  return names.length ? '出战：' + names.join('、') : '默认全带';
}
function openLoadout() {
  loPick = (me.battleLoadout || []).slice();
  const unlocked = (me.pet.skills || []).filter(s => s.unlocked);
  openModal(`
    <h3>🎒 选择出战技能（最多 3 个）</h3>
    <div class="muted-line">上场的技能才能在对战里用——遇到不同 Boss，带上克制它的技能！</div>
    ${unlocked.map(s => {
      const elZh = esc(s.elementName || ({ fire: '火', water: '水', grass: '草', electric: '电', rock: '岩', ice: '冰', dark: '暗', psy: '智' })[s.element] || s.element);
      const tag = s.kind === 'heal' ? `回复${Math.round((s.healPct || 0.20) * 100)}%` : s.kind === 'shield' ? `护盾50%${s.healPct ? '+回' + Math.round(s.healPct * 100) + '%' : ''}` : `${s.power}威力${s.kind === 'spec' ? '·特攻' : '·物攻'}`;
      const cdTxt = s.cd ? ` · 冷却${s.cd}回合` : '';
      return `
      <div class="item lo-row" id="lo_${s.id}" style="cursor:pointer" onclick="toggleLo('${s.id}')">
        <div class="t"><div class="n">${esc(s.name)} <small>${tag}</small></div><div class="s">${elZh}系${cdTxt}${s.desc ? ' · ' + esc(s.desc) : ''}</div></div>
        <span class="badge ${loPick.includes(s.id) ? 'g' : ''}" id="lo_badge_${s.id}">${loPick.includes(s.id) ? '✓ 出战' : '休息'}</span>
      </div>`;
    }).join('')}
    <div class="row mt8"><button class="btn ok" onclick="doSaveLoadout()">保存</button><button class="btn ghost" onclick="closeModal()">取消</button></div>`);
}
function toggleLo(id) {
  const i = loPick.indexOf(id);
  if (i >= 0) loPick.splice(i, 1);
  else {
    if (loPick.length >= 3) return toast('最多带 3 个技能', true);
    loPick.push(id);
  }
  const badge = $('#lo_badge_' + id);
  if (badge) { badge.textContent = loPick.includes(id) ? '✓ 出战' : '休息'; badge.className = 'badge ' + (loPick.includes(id) ? 'g' : ''); }
}
async function doSaveLoadout() {
  const r = await api('/api/battle/loadout', { loadout: loPick.length ? loPick : null });
  if (r.error) return toast(r.error, true);
  me = r.state; closeModal(); toast('出战技能已更新！'); renderChild();
}
async function doAddFriend() {
  const code = $('#fr_code').value.trim();
  if (!code) return toast('先输入对战码', true);
  const r = await api('/api/friend/add', { code });
  if (r.error) return toast(r.error, true);
  me = r.state; toast('加好友成功！'); renderChild();
}
async function delFriend(familyId, childId) {
  askConfirm('删除该好友？删除后需要重新互加好友码', async () => {
    const r = await api('/api/friend/del', { familyId, childId });
    if (r.error) return toast(r.error, true);
    me = r.state; renderChild();
  }, '👋 删除好友');
}
async function inviteFriend(code, name) {
  const r = await api('/api/battle/invite', { code });
  if (r.error) return toast(r.error, true);
  toast(`已向 ${name} 发起对战邀请，等 TA 应战（10 分钟内有效）`);
}
async function acceptInvite(inviteId) {
  const r = await api('/api/battle/invite/accept', { inviteId });
  if (r.error) return toast(r.error, true);
  resetArenaAnim();
  me = r.state; curBattle = r.battle; renderArena(); startPoll();
}
async function declineInvite(inviteId) {
  const r = await api('/api/battle/invite/decline', { inviteId });
  if (r.error) return toast(r.error, true);
  me = r.state; renderChild();
}
async function startBattle(mode, opponentId) {
  const r = await api('/api/battle/start', { mode, opponentId });
  if (r.error) return toast(r.error, true);
  resetArenaAnim();
  curBattle = r.battle; renderArena(); startPoll();
}
function startPoll() {
  if (battleTimer) clearInterval(battleTimer);
  battleTimer = setInterval(async () => {
    if (!curBattle) return stopPoll();
    const r = await api('/api/battle/state', { battleId: curBattle.id });
    if (r.battle) {
      const wasActive = curBattle.status === 'active';
      curBattle = r.battle;
      if (curBattle.status === 'finished' && wasActive) { stopPoll(); battleEndJingle(curBattle); await refreshMe(); toast('战斗结束！心光已到账'); }
      // 状态签名没变就不重画，避免每 2 秒闪一次"假刷新"
      if (arenaSigOf(curBattle) !== arenaSig) renderArena();
    } else if (r.error && /不存在/.test(r.error)) {
      // 战斗已失效（过期清理/重启丢失）：回大厅而不是卡死/白屏
      curBattle = null; stopPoll();
      toast('战斗已失效，回到对战大厅', true);
      renderChild();
    }
  }, 2000);
}
function stopPoll() { if (battleTimer) { clearInterval(battleTimer); battleTimer = null; } }
let prevHp = {};   // 上一帧各 fighter 的 HP，用于动画判定
let lastLogTop = ''; // 上一帧顶部日志，用于仅扫描新增日志避免跨回合误判
let arenaSig = ''; // 当前渲染过的战场状态签名（防无效重绘）
function resetArenaAnim() { prevHp = {}; lastLogTop = ''; }
function arenaSigOf(bt) {
  return JSON.stringify([bt.round, bt.status, bt.winner, bt.turn, bt.fighters.map(f => f.hp), (bt.log || [])[0] || '']);
}
function renderArena() {
  const bt = curBattle;
  arenaSig = arenaSigOf(bt);
  // 守卫：状态异常一律回大厅，绝不能白屏
  if (!bt || !Array.isArray(bt.fighters) || !bt.fighters.length) {
    curBattle = null; stopPoll();
    return renderChildBattleTab($('#tabbody'));
  }
  const meF = bt.fighters.find(f => f.childId === me.id && !f.isAI);
  if (!meF) { curBattle = null; stopPoll(); return renderChildBattleTab($('#tabbody')); }
  const myIdx = bt.fighters.indexOf(meF);
  const isFriend = bt.mode === 'friend';
  const myTurn = bt.status !== 'active' || (isFriend ? bt.turn === myIdx : true);
  const finishCopy = bt.mode === 'sibling' || bt.mode === 'friend'
    ? (bt.winner === myIdx ? '你赢了！心光已到账' : '虽败犹荣，也有心光拿')
    : (bt.winner === 'kids' ? '击败 Boss！' : `Boss 太强了。建议先升到 Lv${Math.max(2, me.level + 1)}，或解锁下一招后再来。`);
  const hpPct = f => Math.max(0, Math.round(f.hp / f.hpMax * 100));
  $('#tabbody').innerHTML = `
    <div class="card arena">
      <h3>${bt.mode === 'sibling' ? '⚔️ 兄妹对决（AI 分身）' : bt.mode === 'friend' ? '🔥 好友对决' : bt.mode === 'coop' ? '🤝 联手作战' : '🌲 Boss 挑战'} <span class="badge">第 ${bt.round} 回合</span></h3>
      ${bt.fighters.map((f, i) => `
        <div class="fighter ${i === myIdx ? 'me' : ''}" id="fig${i}">
          <div class="emoji">${battleArt(f)}</div>
          <div class="info">
            <div class="fname">${esc(f.name)} · Lv${f.level}${f.isAI ? '（AI分身）' : i === myIdx ? '（我）' : ''}${f.shieldTurns > 0 ? ' <span class="badge g">🛡️ 护盾</span>' : ''} ${bt.status === 'finished' && (((bt.mode === 'sibling' || bt.mode === 'friend') && bt.winner === i) || (bt.mode !== 'sibling' && bt.mode !== 'friend' && f.childId && bt.winner === 'kids') || (bt.mode !== 'sibling' && bt.mode !== 'friend' && !f.childId && bt.winner === 'boss')) ? '👑' : ''}</div>
            <div class="hpbar"><i class="${hpPct(f) < 30 ? 'low' : ''}" style="width:${hpPct(f)}%"></i></div>
            <div class="muted-line">HP ${f.hp}/${f.hpMax} · 攻${f.stats.atk} 防${f.stats.def} 体${f.stats.hp} 敏${f.stats.spd} 慧${f.stats.wis}</div>
          </div>
        </div>${i < bt.fighters.length - 1 ? '<div class="vs">VS</div>' : ''}`).join('')}
      ${bt.status === 'active' ? (myTurn ? `
        <div class="skill-grid">${meF.skills.map((s, i) => {
          const foe = bt.fighters.find((x, xi) => xi !== myIdx && x.side !== 'ally' && x.hp > 0);
          const elZh = s.elementName || ({ fire: '火', water: '水', grass: '草', electric: '电', rock: '岩', ice: '冰', dark: '暗', psy: '智' })[s.element] || s.element;
          let effTag = '';
          if (foe && s.power > 0 && window.SpeciesMod && SpeciesMod.typeMult) {
            const m = SpeciesMod.typeMult(s.element, foe.element);
            if (m > 1) effTag = ' <span class="sk-up">↑克制</span>';
            else if (m < 1) effTag = ' <span class="sk-dn">↓微弱</span>';
          }
          const cdLeft = s.cdLeft || 0;
          const kindLabel = s.kind === 'heal' ? '💚回复' : s.kind === 'shield' ? '🛡️护盾' : `${elZh}·${s.power}`;
          const btnCls = s.kind === 'heal' ? 'ok' : s.kind === 'shield' ? 'warn' : (i === 0 ? '' : 'ghost');
          return `<button class="btn skill-btn ${btnCls}" ${cdLeft > 0 ? 'disabled' : ''} onclick="battleMove(${i})"><span>${esc(s.name)}</span><span class="skill-meta">${cdLeft > 0 ? `冷却中(${cdLeft})` : `${kindLabel}${effTag}`}</span></button>`;
        }).join('')}</div>`
        : '<div class="warnbox mt8">等待对方出招…（页面会自动刷新）</div>') : `
        <div class="okbox mt8">战斗结束！${finishCopy}</div>
        <button class="btn" onclick="curBattle=null;stopPoll();resetArenaAnim();if(window.LocalRT&&LocalRT.state&&(LocalRT.state.pendingFinishes?.length||LocalRT.state.oplog?.length))renderChild();else refreshMe().then(renderChild)">返回对战大厅</button>`}
      <div class="blog">${bt.log.map(l => `<p>${esc(l)}</p>`).join('') || '<p>战斗开始！</p>'}</div>
    </div>`;
  playBattleAnim(bt);
}
// 受击动画：按本回合新增日志分别判定双方暴击/闪避，不再让 AI 日志覆盖玩家暴击
function playBattleAnim(bt) {
  const allLogs = bt.log || [];
  let recentLogs = [];
  if (lastLogTop) {
    const cut = allLogs.indexOf(lastLogTop);
    recentLogs = cut >= 0 ? allLogs.slice(0, cut) : allLogs.slice(0, 3);
  } else {
    recentLogs = allLogs.slice(0, 3);
  }
  lastLogTop = allLogs[0] || '';
  const drops = [];
  const heals = [];
  bt.fighters.forEach((f, i) => {
    const old = prevHp[f.childId || ('ai' + i)];
    if (old !== undefined && f.hp < old) drops.push({ idx: i, name: f.name, dmg: old - f.hp });
    if (old !== undefined && f.hp > old) heals.push({ idx: i, amt: f.hp - old });
  });
  const anyMiss = recentLogs.some(l => l.includes('闪避'));
  if (anyMiss && !drops.length && !heals.length) Sfx.dodge();
  prevHp = {};
  bt.fighters.forEach((f, i) => { prevHp[f.childId || ('ai' + i)] = f.hp; });
  drops.forEach(({ idx, name, dmg }, k) => {
    const el = document.getElementById('fig' + idx);
    if (!el) return;
    const hitLog = recentLogs.find(l => l.includes(`对 ${name} 造成`)) || '';
    const isCrit = hitLog.includes('暴击');
    setTimeout(() => {
      el.classList.add('hit-shake');
      const num = document.createElement('div');
      num.className = 'dmg-float' + (isCrit ? ' crit' : '');
      num.textContent = (isCrit ? '暴击 -' : '-') + dmg;
      el.style.position = 'relative';
      el.appendChild(num);
      if (isCrit) Sfx.crit(); else Sfx.hit();
      setTimeout(() => { el.classList.remove('hit-shake'); try { num.remove(); } catch (e) {} }, 900);
    }, k * 240);
  });
  heals.forEach(({ idx, amt }) => {
    const el = document.getElementById('fig' + idx);
    if (!el) return;
    const num = document.createElement('div');
    num.className = 'dmg-float';
    num.style.color = '#6ee7b7';
    num.textContent = '+' + amt;
    el.style.position = 'relative';
    el.appendChild(num);
    Sfx.heal();
    setTimeout(() => { try { num.remove(); } catch (e) {} }, 900);
  });
}
// 战斗结束号角（按我方胜负）
function battleEndJingle(bt) {
  const meF = (bt.fighters || []).find(f => f.childId === me.id && !f.isAI);
  if (!meF) return;
  const win = (bt.mode === 'sibling' || bt.mode === 'friend') ? bt.winner === bt.fighters.indexOf(meF) : bt.winner === 'kids';
  if (win) { burstStars(24); Sfx.victory(); Sfx.speak('战斗胜利！心光到账！'); }
  else { Sfx.defeat(); Sfx.speak('虽败犹荣，下次再战'); }
}
async function battleMove(idx) {
  const r = await api('/api/battle/move', { battleId: curBattle.id, skillIndex: idx });
  if (r.error) {
    if (/不存在/.test(r.error)) { curBattle = null; stopPoll(); toast('战斗已失效，回到对战大厅', true); return renderChild(); }
    return toast(r.error, true);
  }
  if (r.battle) {
    const wasActive = curBattle.status === 'active';
    curBattle = r.battle;
    if (r.finished && wasActive) {
      stopPoll();
      battleEndJingle(curBattle);
      if (r.state && r.state.id) { celebratePet(me?.pet, r.state.pet); me = r.state; }
      else await refreshMe();
      toast('战斗结束！心光已到账');
    }
  }
  renderArena();
}

// —— 兑换 Tab（v13.5 星海绘本拍平版） ——————————————————
function childShopTab() {
  const rewards = me.rewards || [];
  const redemptions = me.redemptions || [];
  const rewardOrb = t => t === 'cash' ? `<div class="row-orb gold">${ic('wallet', 'sm')}</div>` : t === 'ticket' ? `<div class="row-orb teal">${ic('gift', 'sm')}</div>` : `<div class="row-orb">${ic('sparkles', 'sm')}</div>`;
  const typeLabel = r => {
    if (r.type === 'cash') {
      const info = cashRewardInfo(r, me.pointsToYuan);
      return `本月提前支取 ¥${info.cashYuan}${info.fee > 0 ? `（折损 ${info.fee}）` : ''}`;
    }
    return r.type === 'ticket' ? '券 / 特权' : '实物';
  };
  return `
    <div class="balance-hero">
      <div class="balance-kicker">许愿池 · 可用羁绊</div>
      <div class="balance-num">${me.intimacy}<span>分</span></div>
      <div class="balance-sub">耐心留到月底结算更划算；急用现金可提前支取，由守护人发放核销</div>
    </div>
    ${sharedGoalCardHtml(me.sharedGoal, 'child')}
    <div class="section-flat">
      <div class="section-head-row">
        <h3 class="section-heading"><span class="h3-ic">${ic('gift')}奖励商店</span></h3>
        <span class="head-count">${rewards.length} 项</span>
      </div>
      ${rewards.length ? rewards.map(r => {
        const pinned = me.pinnedRewardId === r.id;
        const gap = Math.max(0, r.cost - me.intimacy);
        const canRedeem = me.intimacy >= r.cost;
        const cashSub = r.type === 'cash' ? typeLabel(r) : '';
        const descText = r.type === 'cash'
          ? (r.desc && r.desc.includes('折损') ? esc(r.desc) : `${cashSub}${r.desc ? ' · ' + esc(r.desc) : ''}`)
          : esc(r.desc || typeLabel(r));
        const btnLabel = r.type === 'cash' ? `${r.cost}分 · 支取` : `${r.cost}分 · 兑换`;
        return `
        <div class="action-row">
          ${rewardOrb(r.type)}
          <div class="t">
            <div class="n">${esc(r.name)}</div>
            <div class="s">${descText}</div>
            <div class="reward-meta-row">
              <span class="reward-gap${gap === 0 ? ' ready' : ''}">${gap === 0 ? '已攒够' : `还差 ${gap} 分`}</span>
              ${(gap > 0 || pinned) ? `<button type="button" class="pin-btn${pinned ? ' on' : ''}" onclick="pinGoal('${r.id}')">${ic('star', 'sm')}<span>${pinned ? '目标中' : '设为目标'}</span></button>` : ''}
            </div>
          </div>
          <button class="btn sm ${canRedeem ? (r.type === 'cash' ? 'soft-gold' : '') : 'ghost'}" ${canRedeem ? '' : 'disabled'} onclick="doRedeem('${r.id}')">${btnLabel}</button>
        </div>`;
      }).join('') : `<div class="empty-calm">${ic('gift', 'lg')}<span>家长还没有上架奖励，快去提醒一下吧。</span></div>`}
    </div>
    <div class="section-flat mt16">
      <div class="section-head-row">
        <h3 class="section-heading"><span class="h3-ic">${ic('fileText')}我的兑换</span></h3>
        ${redemptions.length ? `<span class="head-count">${redemptions.length} 条</span>` : ''}
      </div>
      ${redemptions.length ? redemptions.map(r => {
        const st = r.status || (r.fulfilled ? 'fulfilled' : 'held');
        const cashNote = r.type === 'cash'
          ? (typeof r.cashAmount === 'number' && r.cashAmount > 0 ? ` · 本月提前支取 ¥${r.cashAmount}` : ' · 历史现金兑现')
          : '';
        return `
        <div class="action-row ledger-line">
          <div class="t">
            <div class="n">${esc(r.name)}</div>
            <div class="s">${fmt(r.ts)}${cashNote}</div>
          </div>
          ${st === 'fulfilled' ? '<span class="badge g">已核销</span>'
            : st === 'requested' ? '<span class="badge a">等待确认</span>'
            : `<button class="btn sm ok" onclick="requestRedeem('${r.id}')">申请核销</button>`}
        </div>`;
      }).join('') : `<div class="empty-calm">${ic('sparkles', 'lg')}<span>还没有兑换记录，攒够羁绊来许个愿吧。</span></div>`}
    </div>`;
}
async function requestRedeem(id) {
  const r = await api('/api/redeem/request', { redemptionId: id });
  if (r.error) return toast(r.error, true);
  me = r.state; toast('已申请核销，家长确认后就能用啦'); renderChild();
}
async function doRedeem(id) {
  const rw = (me.rewards || []).find(x => x.id === id);
  const runRedeem = async () => {
    const r = await api('/api/redeem', { rewardId: id });
    if (r.error) return toast(r.error, true);
    me = r.state; burstStars(16); Sfx.coin(); toast('兑换成功！等家长发放～'); renderChild();
  };
  if (rw && rw.type === 'cash') {
    const info = cashRewardInfo(rw, me.pointsToYuan);
    const feeTip = info.fee > 0 ? `（比等月底结算 ¥${info.settleYuan} 少 ¥${info.fee}）` : '';
    askConfirm(`确认本月提前支取「${rw.name}」？\n将扣除 ${info.cost} 羁绊，本月到手 ¥${info.cashYuan}${feeTip}，申请核销后由守护人发放。`, runRedeem, '💰 提前支取确认');
    return;
  }
  runRedeem();
}

// —— 图鉴 Tab ————————————————————————————————
function childBookTab() {
  // v9: 遭遇图鉴——三态（毕业拥有 / 遭遇过剪影 / 未遭遇？？？）+ 收集称号
  const seenMap = me.pokedexSeen || {};
  const killMap = me.pokedexKills || {};
  const graduatedNames = new Set((me.pokedex || []).map(p => p.speciesName));
  const wild = (window.SpeciesMod ? window.SpeciesMod.SPECIES : []).filter(s => !s.hidden);
  const dexRows = wild.map(sp => {
    const thumb = V13_ART[sp.id] ? `<img class="dex-img" src="${speciesImgPath(sp.id)}" alt="" loading="lazy" decoding="async">` : `<div class="dex-emoji">${sp.emoji}</div>`;
    if (graduatedNames.has(sp.name)) return `<div class="dex-slot own">${thumb}<div class="dex-name">${esc(sp.name)}</div><div class="badge g">毕业伙伴</div></div>`;
    if (seenMap[sp.id]) return `<div class="dex-slot seen">${thumb.replace('dex-img', 'dex-img sil').replace('dex-emoji', 'dex-emoji sil')}<div class="dex-name">？？？</div><div class="badge">遭遇过</div></div>`;
    const mysteryThumb = V13_ART[sp.id]
      ? `<img class="dex-img mystery" src="${speciesImgPath(sp.id)}" alt="" loading="lazy" decoding="async">`
      : `<div class="dex-unknown-orb">${ic('sparkles', 'sm')}</div>`;
    return `<div class="dex-slot unknown">${mysteryThumb}<div class="dex-name">未遭遇</div></div>`;
  }).join('');
  const bossTotal = window.SpeciesMod ? window.SpeciesMod.BOSS_ROSTER.length : 0;
  const wildIds = new Set(wild.map(s => s.id));
  const killCount = Object.keys(killMap).length;
  const seenCount = Object.keys(seenMap).filter(id => wildIds.has(id)).length;
  const gradCount = (me.pokedex || []).length;
  const titles = [];
  if (killCount >= 1) titles.push('🏅 首杀者');
  if (bossTotal && killCount >= bossTotal) titles.push('👑 荒野制霸');
  if (seenCount >= wild.length) titles.push('🔭 星海见习家');
  if (gradCount >= 3) titles.push('💎 星海收藏家');
  const seenOrGrad = new Set([
    ...Object.keys(seenMap).filter(id => wildIds.has(id)),
    ...wild.filter(s => graduatedNames.has(s.name)).map(s => s.id)
  ]);
  const dexProgress = seenOrGrad.size;
  const familyLvSum = me.siblings.reduce((acc, s) => acc + (s.level || 0), 0);
  return `
    <div class="card">
      <h3><span class="h3-ic">${ic('sparkles')}家庭星河共鸣墙</span> <span class="badge g">并肩发光 · 不比高低</span></h3>
      <div class="lead">我们家灵伴合计成长 <b>Lv${familyLvSum}</b>，每个人都有自己的节奏与闪光点：</div>
      <div class="star-wall">${me.siblings.slice().map(s => {
        const stKey = s.level >= 20 ? 'awaken' : s.level >= 12 ? 'adult' : s.level >= 5 ? 'juvenile' : 'orb';
        const stName = s.level >= 20 ? '觉醒同行' : s.level >= 12 ? '成体星辉' : s.level >= 5 ? '幼体启程' : '心光初聚';
        const badgeTxt = s.level >= 20 ? '星海觉醒' : s.level >= 12 ? '星芒炽盛' : s.level >= 5 ? '星火成长' : '初入星途';
        const avatar = petArt(s.petEmoji, stKey, 'xs', false);
        return `
        <div class="star-wall-row">${avatar}<div class="t"><div class="n">${esc(s.name)}</div><div class="s">${stName} · Lv${s.level} · 羁绊 ${s.intimacy}</div></div><span class="badge ${s.level >= 12 ? 'a' : 'g'}">${badgeTxt}</span></div>`;
      }).join('')}
      </div>
    </div>
    <div class="card">
      <h3><span class="h3-ic">${ic('compass')}遭遇图鉴（${dexProgress}/${wild.length}）</span></h3>
      <div class="dex-grid">${dexRows}</div>
      <div class="muted-line">对战遇到的灵伴会点亮剪影，自己毕业的伙伴会永远留在这页。赛季 Boss 首杀还会发奖励！</div>
      ${titles.length ? `<div class="okbox">已获称号：${titles.join(' · ')}</div>` : ''}
      <div class="muted-line">图鉴进度：Boss 首杀 ${killCount}/${bossTotal} · 毕业伙伴 ${gradCount} 只</div>
    </div>
    <div class="card">
      <h3><span class="h3-ic">${ic('bookOpen')}我的图鉴（${me.pokedex.length}）</span></h3>
      ${me.pokedex.length ? me.pokedex.map(p => `
        <div class="item">
          ${petArt(p.emoji, null, 'xs')}
          <div class="t"><div class="n">${esc(p.speciesName)} <span class="badge g">Lv${p.level} 毕业</span></div><div class="s">${esc(p.semester)} · 攻${p.stats.atk} 防${p.stats.def} 体${p.stats.hp} 敏${p.stats.spd} 慧${p.stats.wis}</div></div>
        </div>`).join('') : '<div class="muted-line">第一只毕业灵伴等你养成！学期结束它就会光荣毕业</div>'}
    </div>`;
}

// ============================================================
// 家长端
// ============================================================
// Bring urgent parent work forward without overriding a tab they explicitly chose.
let pTab = null;
let parentDangerAction = null;
let parentDangerPhrase = '';
const parentRiskAcknowledged = new Set();

function parentDangerConfirm(title, impact, phrase, actionLabel, onConfirm) {
  parentDangerAction = onConfirm;
  parentDangerPhrase = String(phrase || '');
  openModal(`<h3>${esc(title)}</h3>
    <div class="warnbox">${esc(impact)}</div>
    <div class="lead">此操作将删除或修改孩子的数据，请完整输入「${esc(parentDangerPhrase)}」以继续。</div>
    <input id="parent_danger_phrase" autocomplete="off" placeholder="输入 ${esc(parentDangerPhrase)}">
    <button class="btn bad" onclick="runParentDangerConfirm()">${esc(actionLabel)}</button>
    <button class="btn ghost" onclick="parentDangerAction=null;parentDangerPhrase='';closeModal()">取消</button>`);
}
async function runParentDangerConfirm() {
  const phrase = parentDangerPhrase;
  if (!$('#parent_danger_phrase') || $('#parent_danger_phrase').value.trim() !== phrase) return toast(`请输入「${phrase}」以确认`, true);
  const action = parentDangerAction;
  parentDangerAction = null;
  parentDangerPhrase = '';
  closeModal();
  if (action) await action();
}
function setReviewActionState(id, label) {
  document.querySelectorAll(`[data-review-id="${id}"]`).forEach(btn => {
    if (!btn.dataset.origHtml) btn.dataset.origHtml = btn.innerHTML;
    btn.disabled = true; btn.textContent = label;
  });
}
function restoreReviewActionState(id) {
  document.querySelectorAll(`[data-review-id="${id}"]`).forEach(btn => {
    btn.disabled = false;
    if (btn.dataset.origHtml) { btn.innerHTML = btn.dataset.origHtml; delete btn.dataset.origHtml; }
  });
}
function requireParentPhrase(key, title, impact, phrase, actionLabel, retry) {
  if (parentRiskAcknowledged.has(key)) { parentRiskAcknowledged.delete(key); return false; }
  parentDangerConfirm(title, impact, phrase, actionLabel, () => { parentRiskAcknowledged.add(key); retry(); });
  return true;
}
function renderParent() {
  if (!fam) return;
  if (!fam.pinChanged) return renderForcePin();   // v4: 首次登录强制修改 PIN
  if (!pTab) pTab = totalPending() ? 'inbox' : 'overview';
  const pendingN = totalPending();
  $('#app').innerHTML = `
    <div class="topbar">
      <div class="topbar-left">
        <div class="title">${ic('shield', 'lg')}<span>${esc(fam.name)}</span></div>
        <div class="topbar-chips">
          <span class="top-chip">${esc(fam.username)}</span>
          <span class="top-chip gold">${fam.children.length} 个孩子</span>
        </div>
      </div>
      <div class="topbar-tools">
        <button class="icon-btn" title="刷新" onclick="refreshFam().then(renderParent)">${ic('refresh', 'sm')}</button>
        <button class="icon-btn is-danger" title="退出登录" onclick="doLogout()">${ic('logOut', 'sm')}</button>
      </div>
    </div>
    ${installLink() ? `<div class="muted-line" style="text-align:right;margin:-4px 2px 6px">${installLink().replace(' · ', '')}</div>` : ''}
    <div class="bottom-dock-veil" aria-hidden="true"></div>
    <div class="tabs parent-tabs" role="tablist">
      ${[['overview', 'layoutGrid', '总览'], ['inbox', 'inbox', '审核'], ['ops', 'sliders', '操作'], ['rewards', 'gift', '奖励'], ['ledger', 'wallet', '账本'], ['settings', 'settings', '设置']].map(([k, ico, n]) =>
        `<button class="tab ${pTab === k ? 'on' : ''}" role="tab" aria-selected="${pTab === k}" onclick="pTab='${k}';scrollTopInstant();renderParent()">${ic(ico)}<span>${n}</span>${k === 'inbox' && pendingN ? `<span class="tab-dot">${pendingN}</span>` : ''}</button>`).join('')}
    </div>
    <div id="ptab"></div>`;
  const b = $('#ptab');
  if (pTab === 'overview') b.innerHTML = parentOverview();
  else if (pTab === 'inbox') b.innerHTML = parentInbox();
  else if (pTab === 'ops') b.innerHTML = parentOps();
  else if (pTab === 'rewards') b.innerHTML = parentRewards();
  else if (pTab === 'ledger') b.innerHTML = parentLedger();
  else b.innerHTML = parentSettings();
  if (pTab === 'inbox') hydrateEvidencePhotos();
}
function totalPending() { return (fam.children || []).reduce((s, c) => s + (c.pending || []).filter(e => e.status === 'pending').length, 0); }
function totalFulfillPending() {
  return (fam.children || []).reduce((s, c) => s + (c.redemptions || []).filter(r => (r.status || (r.fulfilled ? 'fulfilled' : 'held')) !== 'fulfilled').length, 0);
}
function totalFulfillRequested() {
  return (fam.children || []).reduce((s, c) => s + (c.redemptions || []).filter(r => r.status === 'requested').length, 0);
}
function totalMilestonePending() {
  return (fam.children || []).reduce((s, c) => s + (c.milestone?.applications || []).filter(a => a.status === 'pending').length, 0);
}
function parentTodoBanner() {
  const pendR = totalPending();
  const pendF = totalFulfillRequested();
  const pendFAll = totalFulfillPending();
  const pendM = totalMilestonePending();
  const parts = [];
  if (pendR) parts.push(`<button class="todo-pill gold" onclick="pTab='inbox';scrollTopInstant();renderParent()">${ic('inbox', 'sm')}<span><b>${pendR}</b> 条申报待审</span></button>`);
  if (pendFAll) parts.push(`<button class="todo-pill teal" onclick="pTab='rewards';scrollTopInstant();renderParent()">${ic('gift', 'sm')}<span><b>${pendFAll}</b> 项奖励待处理${pendF ? `（含 ${pendF} 申请核销）` : ''}</span></button>`);
  if (pendM) parts.push(`<span class="todo-pill gold static">${ic('trophy', 'sm')}<span><b>${pendM}</b> 份学期大奖待裁定</span></span>`);
  if (!parts.length) {
    return `<div class="parent-calm-bar">${ic('check', 'sm')}<span>当前无待处理申报或核销，一切安好。</span></div>`;
  }
  return `<div class="parent-todo-banner">
    <div class="todo-title">待办提醒</div>
    <div class="todo-pills">${parts.join('')}</div>
  </div>`;
}
async function refreshFam() { const r = await api('/api/family'); if (r.id) fam = r; }

// 首次登录强制修改 PIN（不可跳过）
function renderForcePin() {
  $('#app').innerHTML = `
    <div class="topbar">
      <div class="topbar-left"><div class="title">${ic('lock', 'lg')}<span>安全设置</span></div></div>
      <div class="topbar-tools"><button class="icon-btn is-danger" title="退出" onclick="doLogout()">${ic('logOut', 'sm')}</button></div>
    </div>
    <div class="card" style="margin-top:32px">
      <h3 class="h3-ic">${ic('shield')}首次登录，请修改初始 PIN</h3>
      <div class="warnbox">初始 PIN 是 1234，孩子猜得到。请改成你自己的 PIN 后继续。</div>
      <label>初始 PIN</label><input id="fp_old" type="password" value="1234" readonly>
      <label>新 PIN（4-8 位数字，别再用 1234）</label><input id="fp_new" type="password" inputmode="numeric" maxlength="8" placeholder="例如 8642">
      <label>再输一遍</label><input id="fp_new2" type="password" inputmode="numeric" maxlength="8">
      <button class="btn" onclick="doForcePin()">确认修改并进入</button>
    </div>`;
}
async function doForcePin() {
  const nw = $('#fp_new').value, nw2 = $('#fp_new2').value;
  if (!/^\d{4,8}$/.test(nw)) return toast('新 PIN 需 4-8 位数字', true);
  if (nw === '1234') return toast('不许还用 1234！', true);
  if (nw !== nw2) return toast('两次输入不一致', true);
  const r = await api('/api/pin/change', { oldPin: '1234', newPin: nw });
  if (r.error) return toast(r.error, true);
  fam.pinChanged = true; toast('PIN 已修改，欢迎使用！'); renderParent();
}

// PIN 不再拦门：仅在敏感操作（结算/改规则/撤销/删投诉）时由 withPin 弹出二次确认

function parentOverview() {
  const kidsHtml = (fam.children || []).map(c => {
    const a = c.adventure;
    const last = a && a.lastResult;
    const q = a && a.weeklyQuest;
    const ending = a && a.story && a.story.chapterEnding;
    const campaign = a && a.campaign;
    const petThumb = c.pet
      ? petArtById(c.pet.speciesId, c.pet.stageKey, 'xs', false)
      : `<div class="row-orb">${ic('sparkles', 'sm')}</div>`;
    const pendingApp = (c.milestone?.applications || []).find(x => x.status === 'pending');
    const adventureSummary = a ? `<div class="parent-adventure-summary">
      <b>${ic('map', 'sm')}<span>${campaign ? `主线 ${campaign.currentIndex}/${campaign.totalChapters} 章 · ` : ''}星图 ${a.completedDays.length}/${a.totalDays} 日${a.chapterCompleted ? ' · 本章已完成' : ` · 当前第 ${a.chapterDay} 日`}</span></b>
      <span>${last ? `最近：${esc(last.nodeName)}${last.choice ? ` · 选择「${esc(last.choice.label)}」` : ''}${last.randomEvent ? ' · 奇遇' : ''}${last.signature ? ' · 签名事件' : ''}` : '还没有冒险记录'}</span>
      ${ending ? `<span>章节结语：${esc(ending.title)}</span>` : ''}
      ${q ? `<span>本周任务：${q.completed}/${q.total} 完成</span>` : ''}
    </div>` : '';
    return `
    <div class="kid-card">
      <div class="kid-head">
        ${petThumb}
        <div class="kid-meta">
          <div class="kid-name">${esc(c.name)}${c.grade ? ` <span class="badge">${esc(c.grade)}</span>` : ''}${c.paused ? ' <span class="badge a">暂停计</span>' : ''}</div>
          <div class="kid-sub">${c.pet ? `${esc(c.pet.stage)} · ${esc(c.pet.nickname)}` : '尚未选择灵伴'}</div>
        </div>
        <div class="kid-lv">${c.pet ? `Lv${c.level}` : '—'}</div>
      </div>
      <div class="stat-strip">
        <div class="st"><div class="v">${c.intimacy}</div><div class="k">月度羁绊</div></div>
        <div class="st"><div class="v">${c.currentAllowance ? `¥${c.currentAllowance.allowanceYuan}` : '—'}</div><div class="k">${allowanceMonthLabel(c.currentAllowance)}</div></div>
        <div class="st"><div class="v">${c.feedStreak}</div><div class="k">连续投喂</div></div>
        <div class="st"><div class="v">${c.devices || 0}</div><div class="k">绑定设备</div></div>
      </div>
      ${(() => {
        const lines = formatAllowanceLine(c.allowanceSummary || { current: c.currentAllowance || null, next: { monthKey: '', intimacy: c.intimacy, noComplaintBonus: 0, complained: false, baseAllowance: c.allowanceBase || 0, pointsToYuan: c.pointsToYuan || 1, allowanceYuan: c.nextAllowance || 0 } });
        return `<div class="kid-allowance-note"><div>${lines.cur}</div><div class="an-sub">${lines.next}</div></div>`;
      })()}
      ${adventureSummary}
      ${c.pausedDays >= 7 ? `<div class="warnbox mt8">暂停计已开启 ${c.pausedDays} 天，孩子恢复后记得关闭。</div>` : ''}
      ${pendingApp ? `
        <div class="milestone-alert mt8">
          <div class="ms-head">${ic('trophy', 'sm')}<span>学期大奖申请</span></div>
          <p>${esc(pendingApp.note)}</p>
          <div class="row mt8"><button class="btn sm ok" onclick="decideMilestone('${c.id}','approve')">通过</button><button class="btn sm bad" onclick="decideMilestone('${c.id}','reject')">驳回</button></div>
        </div>` : ''}
      <div class="kid-actions-primary">
        <button class="btn sm ghost" onclick="genBind('${c.id}')">${ic('smartphone', 'sm')}<span>绑定码</span></button>
        <button class="btn sm ${c.paused ? 'soft-ok' : 'ghost'}" onclick="togglePause('${c.id}',${!c.paused})">${ic(c.paused ? 'play' : 'pause', 'sm')}<span>${c.paused ? '恢复计分' : '暂停计分'}</span></button>
      </div>
      <div class="kid-actions-secondary">
        <button class="btn-link" onclick="unbindChild('${c.id}')">${ic('logOut', 'sm')}<span>解绑设备(${c.devices || 0})</span></button>
        <button class="btn-link" onclick="editChild('${c.id}')">${ic('edit', 'sm')}<span>编辑</span></button>
        <button class="btn-link danger" onclick="deleteChild('${c.id}')">${ic('trash', 'sm')}<span>删除</span></button>
      </div>
    </div>`;
  }).join('');
  return `
    ${parentTodoBanner()}
    ${sharedGoalCardHtml(fam.sharedGoal, 'parent')}
    ${kidsHtml || `<div class="empty-calm">${ic('users', 'lg')}<span>还没有添加孩子档案，先在下方创建一位吧。</span></div>`}
    <div class="section-flat mt16">
      <h3 class="section-heading"><span class="h3-ic">${ic('plus')}添加孩子</span></h3>
      <div class="form-grid-2">
        <input id="nc_name" placeholder="名字" style="margin-top:0">
        <input id="nc_grade" placeholder="年级（如 G4）" style="margin-top:0">
      </div>
      <button class="btn ghost mt8" onclick="addChild()">添加档案</button>
    </div>`;
}
function editChild(childId) {
  const c = fam.children.find(x => x.id === childId);
  if (!c) return;
  openModal(`<h3>✏️ 编辑孩子信息</h3>
    <label>名字</label><input id="ce_name" value="${esc(c.name)}" maxlength="12">
    <label>年级</label><input id="ce_grade" value="${esc(c.grade || '')}" maxlength="12">
    <button class="btn" onclick="doEditChild('${childId}')">保存</button>
    <button class="btn ghost" onclick="closeModal()">取消</button>`);
}
async function doEditChild(childId) {
  const r = await api('/api/child/edit', { childId, name: $('#ce_name').value, grade: $('#ce_grade').value });
  if (r.error) return toast(r.error, true);
  fam = r.family; closeModal(); toast('已保存'); renderParent();
}
async function deleteChild(childId) {
  if (requireParentPhrase(`delete-child:${childId}`, '🗑️ 永久删除孩子', '将清空灵伴、心光、兑换与设备绑定；删除后无法恢复，历史账本仅保留留痕。', '删除', '继续删除', () => deleteChild(childId))) return;
  const c = fam.children.find(x => x.id === childId);
  if (!c) return;
  askConfirm(`⚠️ 彻底删除「${c.name}」？灵伴/心光/兑换全部清空且不可恢复（历史账本保留留痕）。`, async () => {
    const r = await pinApi('/api/child/delete', { childId });
    if (!r) return; if (r.error) return toast(r.error, true);
    fam = r.family; toast('已删除（历史账本保留）'); renderParent();
  }, '🗑️ 删除孩子');
}
async function addChild() {
  const r = await api('/api/child', { name: $('#nc_name').value, grade: $('#nc_grade').value });
  if (r.error) return toast(r.error, true);
  fam = r.family; renderParent();
}
async function genBind(childId) {
  const r = await api('/api/child/bindcode', { childId });
  if (r.error) return toast(r.error, true);
  openModal(`<h3>孩子端绑定</h3>
    <div class="okbox">在孩子手机上打开 App → 「我是孩子」→ 输入下面的码</div>
    <div style="text-align:center;font-size:40px;font-weight:800;letter-spacing:8px;padding:16px">${r.code}</div>
    <div class="lead" style="text-align:center">8 位码 · 30 分钟内有效 · 一次性</div>
    <div class="muted-line" style="text-align:center">绑定后该手机长期免登录；换手机/丢手机可在总览「解绑设备」</div>
    <button class="btn" onclick="closeModal()">知道了</button>`);
}
async function unbindChild(childId) {
  if (requireParentPhrase(`unbind:${childId}`, '📵 解绑全部设备', '孩子的所有已绑定设备将立即退出，下次打开需要重新输入绑定码。', '解绑', '继续解绑', () => unbindChild(childId))) return;
  askConfirm('解绑该孩子的全部登录设备？孩子手机下次打开需要重新输绑定码（换手机/丢手机时用）', async () => {
    const r = await api('/api/child/unbind', { childId });
    if (r.error) return toast(r.error, true);
    fam = r.family; toast(`已解绑 ${r.revoked} 台设备`); renderParent();
  }, '📵 解绑设备');
}
async function togglePause(childId, on) {
  const r = await api('/api/pause', { childId, on });
  if (r.error) return toast(r.error, true);
  fam = r.family; renderParent();
}
async function decideMilestone(childId, decision) {
  const r = await api('/api/milestone/approve', { childId, decision });
  if (r.error) return toast(r.error, true);
  fam = r.family; toast(decision === 'approve' ? '已通过，记得兑现大奖' : '已驳回（申请权保留，可重提）'); renderParent();
}

function parentInbox() {
  const items = [];
  (fam.children || []).forEach(c => (c.pending || []).filter(e => e.status === 'pending').forEach(e => items.push({ c, e })));
  if (!items.length) {
    return `<div class="page-intro">
      <div class="page-kicker">守护人鉴定</div>
      <h2 class="page-title">待审核申报</h2>
    </div>
    <div class="empty-calm">${ic('check', 'lg')}<span>没有待审核的申报，清净～</span></div>`;
  }
  return `
    <div class="page-intro">
      <div class="page-kicker">守护人鉴定 · 共 ${items.length} 条待处理</div>
      <h2 class="page-title">待审核申报</h2>
    </div>
    ${items.map(({ c, e }) => `
    <div class="review-card">
      <div class="review-head">
        <div class="t">
          <div class="n">${esc(c.name)} · ${esc(e.label)}</div>
          <div class="s">${fmt(e.ts)}</div>
        </div>
        <span class="badge a">+${e.points}</span>
      </div>
      <div class="review-note">${esc(e.note || '（无说明）')}</div>
      ${e.hasPhoto ? `<img class="photo-thumb" data-photo-id="${esc(e.id)}" alt="正在加载照片证据">` : '<div class="muted-line">无照片佐证</div>'}
      <div class="review-actions">
        <button class="btn sm ok" data-review-id="${e.id}" onclick="approve('${e.id}','approve')">${ic('check', 'sm')}<span>通过 +${e.points}</span></button>
        <button class="btn sm bad" data-review-id="${e.id}" onclick="approve('${e.id}','reject')">${ic('x', 'sm')}<span>驳回</span></button>
      </div>
    </div>`).join('')}`;
}
async function approve(id, decision) {
  if (decision === 'reject') {
    askText('驳回申报', '驳回原因（孩子可见，可留空）', async reason => {
      setReviewActionState(id, '正在驳回…');
      const r = await api('/api/approve', { eventId: id, decision, reason: reason || '' });
      if (r.error) { restoreReviewActionState(id); return toast(r.error, true); }
      fam = r.family; toast('已驳回'); renderParent();
    }, { tip: '驳回原因会展示给孩子' });
  } else {
    setReviewActionState(id, '正在通过…');
    const r = await api('/api/approve', { eventId: id, decision });
    if (r.error) { restoreReviewActionState(id); return toast(r.error, true); }
    fam = r.family; toast('已通过，分数到账 ✅'); renderParent();
  }
}

function parentOps() {
  const kids = fam.children || [];
  return `
    <div class="section-flat first-flat">
      <h3 class="section-heading"><span class="h3-ic">${ic('sliders')}手动加减分</span></h3>
      ${kids.map(c => `
        <div class="action-row">
          <div class="t"><div class="n">${esc(c.name)}</div><div class="s">当前羁绊 ${c.intimacy} 分</div></div>
          <div class="row-btns">
            <button class="btn sm ok" onclick="manual('${c.id}', 1)">加分</button>
            <button class="btn sm ghost" onclick="manual('${c.id}', -1)">减分</button>
          </div>
        </div>`).join('') || '<div class="muted-line">先去总览添加孩子</div>'}
    </div>
    <div class="section-flat mt16">
      <h3 class="section-heading"><span class="h3-ic">${ic('alertCircle')}录入投诉</span></h3>
      <div class="warnbox">扣分可自定义（1~200）；当月存在未取消的投诉，当月无投诉奖作废。误录可「取消退分」留痕，或彻底删除（需 PIN）。</div>
      ${kids.map(c => `
        <div class="action-row">
          <div class="t"><div class="n">${esc(c.name)}</div><div class="s">本月有效 ${activeComplaintCount(c)} 条 · 默认扣 ${c.rules.complaint} 分</div></div>
          <button class="btn sm bad" onclick="openComplaint('${c.id}')">${ic('plus', 'sm')}<span>录入</span></button>
        </div>
        ${complaintRecords(c)}`).join('')}
    </div>`;
}
function openComplaint(childId) {
  const c = fam.children.find(x => x.id === childId);
  if (!c) return;
  openModal(`<h3>📣 录入投诉（${esc(c.name)}）</h3>
    <label>投诉来源</label>
    <select id="cm_src" onchange="document.getElementById('cm_cust').style.display=this.value==='other'?'block':'none'">
      <option value="teacher">老师</option>
      <option value="grandparent">爷爷奶奶</option>
      <option value="other">其他（自填）</option>
    </select>
    <div id="cm_cust" style="display:none"><label>来源名称</label><input id="cm_srcname" maxlength="10" placeholder="例如 补习班老师 / 邻居"></div>
    <label>扣分（默认 ${c.rules.complaint}，可改 1~200）</label><input id="cm_d" type="number" min="1" max="200" value="${c.rules.complaint}">
    <label>事由（可选）</label><input id="cm_r" placeholder="例如 上课讲话 / 作业没写完">
    <button class="btn bad" onclick="doComplaint('${childId}')">确认录入</button>
    <button class="btn ghost" onclick="closeModal()">取消</button>`);
}
async function doComplaint(childId) {
  const srcSel = $('#cm_src');
  const r = await api('/api/complaint', {
    childId, source: srcSel.value, srcName: $('#cm_srcname') ? $('#cm_srcname').value : '',
    delta: +$('#cm_d').value, reason: $('#cm_r').value
  });
  if (r.error) return toast(r.error, true);
  fam = r.family; closeModal(); toast('已录入 −' + $('#cm_d').value + ' 羁绊'); renderParent();
}
function curMonthKey() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
function localMonthKeyOf(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  if (isNaN(d.getTime())) return String(ts).slice(0, 7);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}
function activeComplaintCount(c) {
  const mk = curMonthKey();
  return (c.complaints || []).filter(x => x.status === 'active' && (x.monthKey || localMonthKeyOf(x.ts)) === mk).length;
}
function complaintRecords(c) {
  const list = (c.complaints || []).slice().reverse().slice(0, 10);
  if (!list.length) return '';
  return `<div class="sub-records">${list.map(x => {
    const srcName = x.src === 'teacher' ? '老师' : x.src === 'grandparent' ? '爷爷奶奶' : (x.srcName || '其他');
    return `
    <div class="sub-row">
      <div class="t"><div class="n">${esc(srcName)} · −${x.delta}${x.reason ? '：' + esc(x.reason) : ''}</div><div class="s">${fmt(x.ts)}${x.status === 'cancelled' ? ' · 已取消（分已退）' : ''}</div></div>
      ${x.status === 'active' ? `
        <div class="row-btns">
          <button class="btn-link" onclick="editComplaint('${c.id}','${x.id}')">改</button>
          <button class="btn-link ok" onclick="cancelComplaint('${c.id}','${x.id}')">退分</button>
          <button class="btn-link danger" onclick="delComplaint('${c.id}','${x.id}')">删</button>
        </div>` : '<span class="badge">已退</span>'}
    </div>`;
  }).join('')}</div>`;
}
async function manual(childId, sign) {
  const kid = (fam.children || []).find(x => x.id === childId);
  const srcRules = (kid && Array.isArray(kid.customRules) && kid.customRules.length) ? kid.customRules : (fam.customRules || []);
  const quick = srcRules.filter(r => sign > 0 ? r.delta > 0 : r.delta < 0);
  openModal(`<h3>手动${sign > 0 ? '加' : '减'}分</h3>
    ${quick.length ? `<div class="lead">快捷项（按设置里配置的分值直接记）：</div>${quick.map(r => `<button class="btn ghost" onclick="quickRule('${childId}','${r.id}')">${esc(r.name)}（${r.delta > 0 ? '+' : ''}${r.delta}）</button>`).join('')}` : ''}
    <label>自定义分值</label><input id="mn_n" type="number" min="1">
    <label>原因（账本留痕）</label><input id="mn_r" placeholder="例如 主动帮忙做家务">
    <button class="btn" onclick="doManual('${childId}', ${sign})">确认</button>
    <button class="btn ghost" onclick="closeModal()">取消</button>`);
}
async function doManual(childId, sign) {
  const n = Math.abs(Math.round(+$('#mn_n').value));
  if (!n) return toast('请输入分值', true);
  const r = await api('/api/manual', { childId, delta: sign * n, reason: $('#mn_r').value });
  if (r.error) return toast(r.error, true);
  fam = r.family; closeModal(); toast(`已${sign > 0 ? '加' : '减'} ${n} 分`); renderParent();
}
async function quickRule(childId, ruleId) {
  const r = await api('/api/manual', { childId, ruleId });
  if (r.error) return toast(r.error, true);
  fam = r.family; closeModal(); toast('已按快捷项记分'); renderParent();
}
async function complaint(childId, source) {
  askText('录入投诉', '投诉事由（可选）', async reason => {
    const r = await api('/api/complaint', { childId, source, reason: reason || '' });
    if (r.error) return toast(r.error, true);
    fam = r.family; toast('已录入，-' + fam.rules.complaint + ' 羁绊'); renderParent();
  }, { tip: '取消则不录入、不扣分' });
}
function editComplaint(childId, recId) {
  const c = fam.children.find(x => x.id === childId);
  const rec = (c.complaints || []).find(x => x.id === recId);
  if (!rec) return;
  openModal(`<h3>编辑投诉</h3>
    <label>来源</label><select id="cp_src"><option value="teacher" ${rec.src === 'teacher' ? 'selected' : ''}>老师</option><option value="grandparent" ${rec.src === 'grandparent' ? 'selected' : ''}>爷爷奶奶</option><option value="other" ${rec.src === 'other' ? 'selected' : ''}>其他</option></select>
    <label>来源名称（选"其他"时生效）</label><input id="cp_srcn" value="${esc(rec.srcName || '')}" maxlength="10">
    <label>扣分</label><input id="cp_d" type="number" min="0" value="${rec.delta}">
    <label>事由</label><input id="cp_r" value="${esc(rec.reason)}">
    <div class="muted-line">改扣分会自动补/退差额并写账本</div>
    <button class="btn" onclick="doEditComplaint('${childId}','${recId}')">保存</button>
    <button class="btn ghost" onclick="closeModal()">取消</button>`);
}
async function doEditComplaint(childId, recId) {
  const r = await api('/api/complaint/edit', { childId, recId, src: $('#cp_src').value, srcName: $('#cp_srcn').value, delta: +$('#cp_d').value, reason: $('#cp_r').value });
  if (r.error) return toast(r.error, true);
  fam = r.family; closeModal(); toast('投诉已更新'); renderParent();
}
async function cancelComplaint(childId, recId) {
  askConfirm('取消该投诉并退还扣分？（留痕可查，不影响账目对齐）', async () => {
    const r = await api('/api/complaint/cancel', { childId, recId });
    if (r.error) return toast(r.error, true);
    fam = r.family; toast('已取消并退分'); renderParent();
  }, '↩️ 取消投诉');
}
async function delComplaint(childId, recId) {
  if (requireParentPhrase(`delete-complaint:${recId}`, '🗑️ 永久删除投诉', '将删除这条投诉记录并退回已扣分。删除后不可恢复，建议仅用于误录。', '删除', '继续删除', () => delComplaint(childId, recId))) return;
  askConfirm('彻底删除该投诉记录（退回扣分）？删除后不可恢复。', async () => {
    const r = await pinApi('/api/complaint/delete', { childId, recId });
    if (!r) return; if (r.error) return toast(r.error, true);
    fam = r.family; toast('已删除并退分'); renderParent();
  }, '🗑️ 删除投诉');
}

function parentRewards() {
  const fulfillItems = [];
  (fam.children || []).forEach(c => (c.redemptions || [])
    .filter(r => (r.status || (r.fulfilled ? 'fulfilled' : 'held')) !== 'fulfilled')
    .forEach(r => fulfillItems.push({ c, r })));
  fulfillItems.sort((a, b) => (a.r.status === 'requested' ? -1 : 1) - (b.r.status === 'requested' ? -1 : 1));
  const rewards = fam.rewards || [];
  return `
    <div class="section-flat first-flat">
      <div class="section-head-row">
        <h3 class="section-heading"><span class="h3-ic">${ic('inbox')}待发放 / 核销</span></h3>
        ${fulfillItems.length ? `<span class="head-count">${fulfillItems.length} 项</span>` : ''}
      </div>
      <div class="muted-line" style="margin-bottom:6px">「申请核销中」是孩子主动要用的，优先处理；也可直接主动核销。</div>
      ${fulfillItems.length ? fulfillItems.map(({ c, r }) => {
        const cashLine = r.type === 'cash'
          ? (typeof r.cashAmount === 'number' && r.cashAmount > 0 ? ` · 本月提前支取，请发 ¥${r.cashAmount}（已扣 ${r.cost} 羁绊）` : ` · 历史现金记录（未存实发金额，如已发放请直接点已发放）`)
          : '';
        return `
        <div class="action-row">
          <div class="t">
            <div class="n">${esc(c.name)} · ${esc(r.name)}${r.status === 'requested' ? ' <span class="badge a">申请中</span>' : ''}</div>
            <div class="s">${fmt(r.ts)}${cashLine}</div>
          </div>
          <button class="btn sm ok" onclick="fulfill('${r.id}')">已发放</button>
        </div>`;
      }).join('') : `<div class="empty-calm">${ic('check', 'sm')}<span>没有待发放的奖励。</span></div>`}
    </div>
    <div class="section-flat mt16">
      <div class="section-head-row">
        <h3 class="section-heading"><span class="h3-ic">${ic('gift')}奖励目录</span></h3>
        <button class="btn sm ghost" onclick="editReward(null)">${ic('plus', 'sm')}<span>新增</span></button>
      </div>
      ${rewards.map(r => {
        const info = r.type === 'cash' ? cashRewardInfo(r, fam.config && fam.config.pointsToYuan) : null;
        const costTxt = info ? `扣 ${info.cost} 分 → 发 ¥${info.cashYuan}${info.fee > 0 ? `（折损 ${info.fee}）` : ''}` : `${r.cost} 分`;
        return `
        <div class="action-row">
          <div class="row-orb ${r.type === 'cash' ? 'gold' : r.type === 'ticket' ? 'teal' : ''}">${ic(r.type === 'cash' ? 'wallet' : r.type === 'ticket' ? 'gift' : 'sparkles', 'sm')}</div>
          <div class="t">
            <div class="n">${esc(r.name)} <span class="badge">${r.type === 'cash' ? '提前支取' : r.type === 'ticket' ? '券' : '实物'}</span></div>
            <div class="s">${costTxt}${r.desc ? ' · ' + esc(r.desc) : ''}</div>
          </div>
          <button class="btn sm ghost" onclick="editReward('${r.id}')">改</button>
        </div>`;
      }).join('') || '<div class="muted-line">还没有奖励，点击右上角新增。</div>'}
    </div>`;
}
function syncRewardCashBox() {
  const t = $('#rw_t'), box = $('#rw_cash_box'), tip = $('#rw_cash_tip');
  if (!t || !box) return;
  const isCash = t.value === 'cash';
  box.classList.toggle('hidden', !isCash);
  if (isCash && tip) {
    const cost = Math.max(0, Number($('#rw_c').value) || 0);
    const rate = Math.max(0.1, Number(fam && fam.config && fam.config.pointsToYuan) || 1);
    const settleYuan = Math.round(cost * rate * 100) / 100;
    const cash = Number($('#rw_cash').value);
    if (cash > 0 && cash <= settleYuan) {
      const fee = Math.round((settleYuan - cash) * 100) / 100;
      tip.textContent = fee > 0 ? `提前支取折损：¥${fee}（孩子扣 ${cost} 分，本月拿 ¥${cash}；等月底结算可拿 ¥${settleYuan}）` : `当前无提前支取折损（与月底等值金额 ¥${settleYuan} 相同）`;
    } else if (cash > settleYuan) {
      tip.textContent = `实际到手现金不能大于月底等值金额 ¥${settleYuan}`;
    } else {
      tip.textContent = `请填写大于 0 且不超过 ¥${settleYuan} 的到手金额`;
    }
  }
}
function editReward(id) {
  const r = id ? fam.rewards.find(x => x.id === id) : null;
  const rate = Math.max(0.1, Number(fam && fam.config && fam.config.pointsToYuan) || 1);
  const initCost = r ? r.cost : 50;
  const initSettle = Math.round(initCost * rate * 100) / 100;
  const initCash = r && r.type === 'cash' ? cashRewardInfo(r, rate).cashYuan : Math.max(1, Math.round(initSettle * 0.8));
  openModal(`<h3>${r ? '编辑' : '新增'}奖励</h3>
    <label>名称</label><input id="rw_n" value="${r ? esc(r.name) : ''}" placeholder="例如 提前支取现金 ¥100">
    <label>消耗羁绊</label><input id="rw_c" type="number" min="1" value="${initCost}" oninput="syncRewardCashBox()">
    <label>类型</label><select id="rw_t" onchange="syncRewardCashBox()"><option value="ticket" ${r && r.type === 'ticket' ? 'selected' : ''}>券/特权</option><option value="cash" ${r && r.type === 'cash' ? 'selected' : ''}>现金（本月提前支取）</option><option value="thing" ${r && r.type === 'thing' ? 'selected' : ''}>实物</option></select>
    <div id="rw_cash_box" class="${r && r.type === 'cash' ? '' : 'hidden'}">
      <label>实际到手现金（元，本月发放）</label><input id="rw_cash" type="number" step="0.01" min="0.01" value="${initCash}" oninput="syncRewardCashBox()">
      <div class="muted-line" id="rw_cash_tip" style="margin-top:4px"></div>
    </div>
    <label>说明</label><input id="rw_d" value="${r ? esc(r.desc || '') : ''}">
    <button class="btn" onclick="saveReward('${id || ''}')">保存</button>
    ${r ? `<button class="btn bad" onclick="delReward('${r.id}')">删除该奖励</button>` : ''}
    <button class="btn ghost" onclick="closeModal()">取消</button>`);
  syncRewardCashBox();
}
async function saveReward(id) {
  const type = $('#rw_t').value;
  const p = { name: $('#rw_n').value, cost: +$('#rw_c').value, type, desc: $('#rw_d').value };
  if (type === 'cash') p.cashAmount = +$('#rw_cash').value;
  if (id) p.id = id;
  const r = await api('/api/reward', p);
  if (r.error) return toast(r.error, true);
  fam = r.family; closeModal(); renderParent();
}
async function delReward(id) {
  if (requireParentPhrase(`delete-reward:${id}`, '🗑️ 删除奖励', '该奖励会从目录中永久移除；已兑换记录不会受影响。', '删除', '继续删除', () => delReward(id))) return;
  const r = await api('/api/reward', { delete: true, id });
  if (r.error) return toast(r.error, true);
  fam = r.family; closeModal(); renderParent();
}
async function fulfill(id) {
  const r = await api('/api/fulfill', { redemptionId: id });
  if (r.error) return toast(r.error, true);
  fam = r.family; toast('已标记发放 ✅'); renderParent();
}

function parentLedger() {
  const mk = curMonthKey();
  const settledAtByChild = {};
  for (const ch of (fam.children || [])) {
    const cur = ch.currentAllowance && ch.currentAllowance.monthKey === mk && ch.currentAllowance.settledAt ? ch.currentAllowance : null;
    const rep = cur || (ch.monthlyReports || []).find(r => r && r.monthKey === mk && r.settledAt);
    if (rep) {
      const ts = Date.parse(rep.settledAt);
      if (!isNaN(ts)) settledAtByChild[ch.id] = ts;
    }
  }
  return `<div class="section-flat first-flat">
    <div class="section-head-row">
      <h3 class="section-heading"><span class="h3-ic">${ic('wallet')}账本</span></h3>
      <button class="btn sm ghost" onclick="openMonthly()">${ic('barChart', 'sm')}<span>历史月报</span></button>
    </div>
    <div class="muted-line" style="margin-bottom:8px">每笔留痕，当月可撤销（反向调分并留对冲记录；灵伴成长点不回收）。系统结算、对冲记录与跨月/已结算账目不可撤销。</div>
    ${(fam.ledger || []).slice(0, 100).map(l => {
      const settledTs = l.childId ? settledAtByChild[l.childId] : undefined;
      const entryTs = l.ts ? Date.parse(l.ts) : NaN;
      const lockedByEarlySettle = typeof settledTs === 'number' && !isNaN(entryTs) && entryTs <= settledTs;
      const isUndoRow = !!(l.isUndo || String(l.reason || '').startsWith('撤销：'));
      const canUndo = !l.reversed && !l.noUndo && !isUndoRow && !lockedByEarlySettle && l.by !== 'system' && localMonthKeyOf(l.ts) === mk && l.childName;
      const cls = l.delta > 0 ? 'pos' : l.delta < 0 ? 'neg' : 'zero';
      return `
      <div class="action-row ledger-line">
        <div class="t">
          <div class="n">${l.childName ? esc(l.childName) + ' · ' : ''}${esc(l.reason)}</div>
          <div class="s">${fmt(l.ts)} · ${l.by === 'parent' ? '家长' : l.by === 'child' ? '孩子' : '系统'}${l.reversed ? ' · 已撤销' : ''}</div>
        </div>
        ${canUndo ? `<button class="btn-link" onclick="undoLedger('${l.id}')">${ic('undo', 'sm')}<span>撤销</span></button>` : l.reversed ? '<span class="badge r">已撤销</span>' : ''}
        <div class="ledger-amt">
          <div class="amt ${cls}">${l.delta > 0 ? '+' + l.delta : l.delta === 0 ? '—' : l.delta}</div>
          ${typeof l.after === 'number' ? `<div class="s">余 ${l.after}</div>` : ''}
        </div>
      </div>`;
    }).join('') || `<div class="empty-calm">${ic('wallet', 'lg')}<span>还没有账本记录。</span></div>`}
  </div>`;
}
async function undoLedger(id) {
  if (requireParentPhrase(`undo-ledger:${id}`, '↩️ 撤销账目', '将反向调整羁绊和心光，并新增一条对冲记录；灵伴成长点不会回收。', '撤销', '继续撤销', () => undoLedger(id))) return;
  askConfirm('撤销该笔账目？将反向调整羁绊/心光（灵伴五维成长点不回收），并留下对冲记录。', async () => {
    const r = await pinApi('/api/ledger/undo', { ledgerId: id });
    if (!r) return; if (r.error) return toast(r.error, true);
    fam = r.family; toast('已撤销'); renderParent();
  }, '↩️ 撤销账目');
}

let rulesChildId = '';   // v4: 每孩子独立规则，当前编辑的孩子
function parentSettings() {
  const c = fam.config;
  if (!rulesChildId || !fam.children.find(x => x.id === rulesChildId)) rulesChildId = fam.children[0]?.id || '';
  const rc = fam.children.find(x => x.id === rulesChildId) || fam.children[0];
  const rl = rc ? rc.rules : fam.rules;
  return `
    <div class="section-flat first-flat">
      <h3 class="section-heading"><span class="h3-ic">${ic('sliders')}分值规则</span></h3>
      <div class="seg-tabs">
        ${fam.children.map(x => `<button type="button" class="seg-tab ${x.id === rulesChildId ? 'on' : ''}" onclick="rulesChildId='${x.id}';renderParent()">${esc(x.name)}</button>`).join('')}
      </div>
      ${rc ? `
      <div class="form-grid-2">
        ${[['feed', '每日作业投喂'], ['streak', '连续7天奖励'], ['quiz', '默写/出门测奖励'], ['exam', '考试奖励'], ['examMin', '考试门槛（分）'], ['quizMin', '默写门槛（%）'], ['pride', '自豪/假期成就'], ['noComplaint', '当月无投诉奖'], ['complaint', '投诉扣分']].map(([k, n], idx) => `
          <div class="${idx === 8 ? 'form-span-2' : ''}"><label>${n}</label><input id="rl_${k}" type="number" value="${rl[k] !== undefined ? rl[k] : fam.rules[k]}"></div>`).join('')}
      </div>
      <div class="muted-line mt8">仅对${esc(rc.name)}生效；保存属敏感操作，需输入 PIN 确认。</div>
      <button class="btn" onclick="saveRules()">保存${esc(rc.name)}的规则</button>` : '<div class="muted-line">先添加孩子</div>'}
    </div>
    <div class="section-flat mt16">
      <h3 class="section-heading"><span class="h3-ic">${ic('plus')}自定义快捷项${rc ? `（${esc(rc.name)}）` : ''}</span></h3>
      <div class="muted-line" style="margin-bottom:6px">手动加减分时一键选用，分值可正可负。</div>
      ${rc && (rc.customRules || []).length ? rc.customRules.map(r => `
        <div class="action-row ledger-line">
          <div class="t"><div class="n">${esc(r.name)}</div><div class="s">${r.delta > 0 ? '+' : ''}${r.delta} 分</div></div>
          <button class="btn-link danger" onclick="delCustomRule('${r.id}')">${ic('trash', 'sm')}<span>删除</span></button>
        </div>`).join('') : '<div class="muted-line" style="margin-bottom:8px">还没有自定义项</div>'}
      <div class="form-inline-add mt8"><input id="cr_n" placeholder="项目名称" style="margin-top:0"><input id="cr_d" type="number" placeholder="分值" style="margin-top:0;width:88px;flex:none"><button class="btn sm ghost" onclick="addCustomRule()">添加</button></div>
    </div>
    <div class="section-flat mt16">
      <h3 class="section-heading"><span class="h3-ic">${ic('settings')}基础配置</span></h3>
      <div class="form-grid-2">
        <div><label>月初羁绊</label><input id="cf_init" type="number" value="${c.initialIntimacy}"></div>
        <div><label>基础零花钱</label><input id="cf_base" type="number" value="${c.baseAllowance}"></div>
      </div>
      <label>投喂时段（小时，假期模式自动全天）</label>
      <div class="form-window-row"><input id="cf_sh" type="number" value="${c.feedWindow.startHour}" style="margin-top:0"><span>点 至</span><input id="cf_eh" type="number" value="${c.feedWindow.endHour}" style="margin-top:0"><span>点</span></div>
      <div class="form-grid-2">
        <div><label>每周加分上限（0=不限）</label><input id="cf_cap" type="number" value="${c.weeklyCap}"></div>
        <div><label>每日对战场次上限</label><input id="cf_bt" type="number" value="${c.battleDailyLimit}"></div>
      </div>
      <label>随机奇遇概率（0~1，0=关闭，如 0.12 = 12%）</label><input id="cf_rev" type="number" min="0" max="1" step="0.01" value="${c.randomEventChance !== undefined ? c.randomEventChance : 0.12}">
      <label>缺席陪伴模式</label>
      <select id="cf_abs">
        <option value="mercy" ${(c.absenceMode !== 'strict') ? 'selected' : ''}>温和模式（推荐：不扣分、不进休眠茧）</option>
        <option value="strict" ${(c.absenceMode === 'strict') ? 'selected' : ''}>严格模式（3 天未投喂 −10 羁绊，5 天进休眠茧，唤醒免费）</option>
      </select>
      <div class="form-grid-2">
        <div><label>学期名称</label><input id="cf_semn" value="${esc(c.semester.name)}"></div>
        <div><label>开学日期</label><input id="cf_semd" type="date" value="${c.semester.startDate || ''}"></div>
      </div>
      <button class="btn" onclick="saveConfig()">保存配置</button>
      <button class="btn ghost" onclick="toggleHoliday()">${ic('sun', 'sm')}<span>${c.holidayMode ? '关闭假期模式' : '开启假期模式'}</span></button>
    </div>
    <div class="section-flat mt16">
      <h3 class="section-heading"><span class="h3-ic">${ic('award')}结算与月报</span></h3>
      <div class="muted-line" style="margin-bottom:6px">月度结算每月 1 号自动执行，手动仅用于纠错。</div>
      <button class="btn ok" onclick="showReport()">${ic('fileText', 'sm')}<span>生成月报（可复制发微信）</span></button>
      <button class="btn ghost" onclick="settleMonth()">手动触发月度结算</button>
      <button class="btn warn" onclick="settleSemester()">学期结算（灵伴毕业进图鉴）</button>
    </div>
    <div class="section-flat mt16">
      <h3 class="section-heading"><span class="h3-ic">${ic('key')}修改 PIN</span></h3>
      <div class="muted-line" style="margin-bottom:6px">忘了 PIN 可在登录页用密保问题找回。</div>
      <div class="form-grid-2"><input id="pc_old" type="password" placeholder="旧 PIN" style="margin-top:0"><input id="pc_new" type="password" placeholder="新 PIN（4-8位）" style="margin-top:0"></div>
      <button class="btn ghost mt8" onclick="changePin()">更新 PIN</button>
    </div>
    <div class="section-flat mt16">
      <h3 class="section-heading"><span class="h3-ic">${ic('shield')}密保问题</span></h3>
      <div class="muted-line">${fam.securityQ ? '当前问题：' + esc(fam.securityQ) : '尚未设置，强烈建议补充以便忘记密码时自助找回。'}</div>
      <label>密保问题</label><input id="sq_q" value="${esc(fam.securityQ || '')}" maxlength="60" placeholder="例如 我的小学叫什么">
      <label>密保答案</label><input id="sq_a" maxlength="60" placeholder="${fam.securityQ ? '留空表示不修改答案' : '答案（不分大小写）'}">
      <button class="btn ghost mt8" onclick="saveSecurity()">保存密保</button>
    </div>`;
}
async function saveSecurity() {
  const q = $('#sq_q').value.trim(), a = $('#sq_a').value.trim();
  if (!q) return toast('问题不能为空', true);
  if (!a && !fam.securityQ) return toast('答案不能为空', true);
  const r = await api('/api/security', { question: q, answer: a });
  if (r.error) return toast(r.error, true);
  fam = r.family; toast('密保已保存'); renderParent();
}
async function saveRules() {
  const p = { core: {}, childId: rulesChildId }; ['feed', 'streak', 'quiz', 'exam', 'examMin', 'quizMin', 'pride', 'noComplaint', 'complaint'].forEach(k => p.core[k] = +$('#rl_' + k).value);
  const r = await pinApi('/api/rules', p);
  if (!r) return; if (r.error) return toast(r.error, true);
  fam = r.family; toast('规则已保存'); renderParent();
}
async function addCustomRule() {
  const name = $('#cr_n').value.trim(), delta = Math.round(+$('#cr_d').value);
  if (!name || !delta) return toast('需填名称和非 0 分值', true);
  const r = await pinApi('/api/rules', { customAdd: { name, delta }, childId: rulesChildId });
  if (!r) return; if (r.error) return toast(r.error, true);
  fam = r.family; toast('自定义项已添加'); renderParent();
}
async function delCustomRule(id) {
  const r = await pinApi('/api/rules', { customDel: id, childId: rulesChildId });
  if (!r) return; if (r.error) return toast(r.error, true);
  fam = r.family; toast('已删除'); renderParent();
}
async function saveConfig() {
  try {
    const r = await api('/api/config', {
      initialIntimacy: +$('#cf_init').value, baseAllowance: +$('#cf_base').value,
      feedWindow: { startHour: +$('#cf_sh').value, endHour: +$('#cf_eh').value },
      weeklyCap: +$('#cf_cap').value, battleDailyLimit: +$('#cf_bt').value,
      randomEventChance: +$('#cf_rev').value,
      absenceMode: $('#cf_abs') ? $('#cf_abs').value : 'mercy',
      semesterName: $('#cf_semn').value, semesterStartDate: $('#cf_semd').value
    });
    if (r.error) return toast(r.error, true);
    fam = r.family; toast('配置已保存');
  } catch (e) {
    console.error('saveConfig 失败', e);
    toast('保存失败：' + e.message, true);
  }
}
async function toggleHoliday() {
  const r = await api('/api/config', { holidayMode: !fam.config.holidayMode });
  if (r.error) return toast(r.error, true);
  fam = r.family; toast(fam.config.holidayMode ? '假期模式已开启：投喂全天可领，申报切换为假期成就' : '已恢复日常模式'); renderParent();
}
async function settleMonth() {
  if (requireParentPhrase('settle-month', '🗓️ 手动月度结算', '将立即发放无投诉奖并重置羁绊。通常应等待每月 1 日自动执行。', '结算', '继续结算', settleMonth)) return;
  askConfirm('确认手动触发月度结算？将发放无投诉奖并重置羁绊（通常无需手动）', async () => {
    const r = await pinApi('/api/settle/month', {});
    if (!r) return; if (r.error) return toast(r.error, true);
    fam = r.family; toast('月度结算完成'); renderParent();
  }, '🗓️ 月度结算');
}
async function settleSemester() {
  if (requireParentPhrase('settle-semester', '🎓 学期结算', '所有灵伴将毕业进入图鉴，心光清零；新学期需要重新选择灵伴。', '毕业', '继续结算', settleSemester)) return;
  askConfirm('学期结算：所有灵伴毕业进图鉴、心光清零、新学期重挑灵伴。确认？', async () => {
    const r = await pinApi('/api/settle/semester', {});
    if (!r) return; if (r.error) return toast(r.error, true);
    fam = r.family; toast(`学期结算完成，${r.entries} 只灵伴毕业进图鉴 🎓`); renderParent();
  }, '🎓 学期结算');
}
async function showReport() {
  const r = await api('/api/report');
  if (r.error) return toast(r.error, true);
  openModal(`<h3>📄 本月月报</h3>
    <textarea id="rep" rows="14" readonly>${esc(r.text)}</textarea>
    <button class="btn ok" onclick="copyReport()">一键复制（发微信）</button>
    <button class="btn ghost" onclick="closeModal()">关闭</button>`);
}
function copyReport() {
  const ta = $('#rep'); ta.select();
  if (navigator.clipboard) navigator.clipboard.writeText(ta.value).then(() => toast('已复制，去粘贴发微信吧'));
  else { document.execCommand('copy'); toast('已复制'); }
}
async function changePin() {
  const r = await api('/api/pin/change', { oldPin: $('#pc_old').value, newPin: $('#pc_new').value });
  if (r.error) return toast(r.error, true);
  fam.pinChanged = true; toast('PIN 已修改'); renderParent();
}

boot();
