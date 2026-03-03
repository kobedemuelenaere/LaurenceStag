const stickyHeader = document.getElementById('stickyHeader');
const stickyPlan = document.getElementById('stickyPlan');
const stickyDay = document.getElementById('stickyDay');
const stickyMeta = document.getElementById('stickyMeta');
const scrollBar = document.getElementById('scrollBar');
const themeToggle = document.getElementById('themeToggle');

function initImageViewport() {
  const images = Array.from(document.querySelectorAll('main img'));
  if (images.length === 0) return;

  const overlay = document.createElement('div');
  overlay.className = 'lightbox';
  overlay.hidden = true;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Afbeelding bekijken');

  overlay.innerHTML = `
    <div class="lightbox__panel" role="document">
      <div class="lightbox__top">
        <button class="lightbox__close" type="button">Sluiten</button>
      </div>
      <figure class="lightbox__figure">
        <div class="lightbox__imgWrap">
          <img class="lightbox__img" alt="" />
        </div>
        <figcaption class="lightbox__caption"></figcaption>
      </figure>
    </div>
  `;

  document.body.appendChild(overlay);

  const closeBtn = overlay.querySelector('.lightbox__close');
  const bigImg = overlay.querySelector('.lightbox__img');
  const caption = overlay.querySelector('.lightbox__caption');
  const panel = overlay.querySelector('.lightbox__panel');

  let lastActiveEl = null;
  let prevOverflow = '';

  function openForImage(imgEl) {
    lastActiveEl = document.activeElement;
    const src = imgEl.currentSrc || imgEl.src;
    const alt = imgEl.getAttribute('alt') || '';

    bigImg.src = src;
    bigImg.alt = alt;

    const fig = imgEl.closest('figure');
    const figcap = fig?.querySelector('figcaption');
    const capText = figcap?.textContent?.trim() || alt;
    caption.textContent = capText || '';
    caption.style.display = capText ? '' : 'none';

    overlay.hidden = false;

    prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    closeBtn?.focus();
  }

  function close() {
    if (overlay.hidden) return;
    overlay.hidden = true;
    bigImg.removeAttribute('src');
    bigImg.alt = '';

    document.body.style.overflow = prevOverflow;

    if (lastActiveEl && typeof lastActiveEl.focus === 'function') {
      lastActiveEl.focus();
    }
  }

  images.forEach((img) => {
    // Avoid making UI icons or tiny images behave like photos.
    const w = img.naturalWidth || 0;
    const h = img.naturalHeight || 0;
    if (w && h && w < 64 && h < 64) return;

    img.addEventListener('click', (e) => {
      e.preventDefault();
      openForImage(img);
    });
  });

  closeBtn?.addEventListener('click', close);

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });

  panel?.addEventListener('click', (e) => {
    e.stopPropagation();
  });

  bigImg?.addEventListener('click', close);

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });
}

function getThemeFromQuery() {
  const url = new URL(window.location.href);
  const raw = (url.searchParams.get('theme') || '').toLowerCase();
  if (raw === 'light' || raw === 'dark') return raw;
  return null;
}

function getPreferredTheme() {
  return window.matchMedia?.('(prefers-color-scheme: light)')?.matches ? 'light' : 'dark';
}

function applyTheme(theme, { persist } = { persist: true }) {
  document.documentElement.dataset.theme = theme;
  if (persist) localStorage.setItem('theme', theme);
  if (themeToggle) themeToggle.textContent = theme === 'light' ? 'Dark' : 'Light';
}

function initTheme() {
  const queryTheme = getThemeFromQuery();
  const stored = localStorage.getItem('theme');
  const theme = queryTheme ?? (stored === 'light' || stored === 'dark' ? stored : null) ?? getPreferredTheme();
  applyTheme(theme, { persist: queryTheme == null });
}

function syncStickyHeight() {
  const h = stickyHeader?.getBoundingClientRect().height ?? 56;
  document.documentElement.style.setProperty('--sticky-h', `${Math.ceil(h)}px`);
}

function setStickyContext({ dayName, dayIndex, dayTotal }) {
  stickyDay.textContent = dayName;
  if (dayIndex != null && dayTotal != null) stickyMeta.textContent = `Dag ${dayIndex} van ${dayTotal}`;
  else stickyMeta.textContent = '—';
}

function setStickyPlanContext(planName) {
  if (!stickyPlan) return;
  stickyPlan.textContent = planName || 'ALGEMEEN';
}

function clamp01(n) {
  return Math.max(0, Math.min(1, n));
}

function updateScrollBar() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const p = max > 0 ? clamp01(window.scrollY / max) : 0;
  scrollBar.style.width = `${(p * 100).toFixed(2)}%`;
}

updateScrollBar();
initTheme();
syncStickyHeight();
initImageViewport();
window.addEventListener('scroll', updateScrollBar, { passive: true });
window.addEventListener('resize', () => {
  updateScrollBar();
  syncStickyHeight();
  scheduleDayUpdate();
});

const daySentinels = Array.from(document.querySelectorAll('[data-role="sentinel-day"]'));
const planSentinels = Array.from(document.querySelectorAll('[data-role="sentinel-plan"]'));

function readingLinePx() {
  const h = stickyHeader?.getBoundingClientRect().height ?? 0;
  return Math.max(80, Math.round(h + 18));
}

function lastSentinelAboveLine(elements, linePx) {
  let last = null;
  for (const el of elements) {
    if (el.getBoundingClientRect().top <= linePx) last = el;
  }
  return last;
}

let rafId = 0;
function scheduleDayUpdate() {
  if (rafId) return;
  rafId = window.requestAnimationFrame(() => {
    rafId = 0;
    const linePx = readingLinePx();

    const activePlanEl = lastSentinelAboveLine(planSentinels, linePx);
    setStickyPlanContext(activePlanEl?.dataset?.plan || 'ALGEMEEN');

    const activeDayEl = lastSentinelAboveLine(daySentinels, linePx);

    if (!activeDayEl) {
      setStickyContext({ dayName: 'Intro', dayIndex: null, dayTotal: null });
      return;
    }

    const dayIndex = Number(activeDayEl.dataset.day || '0') || null;
    const dayTotal = Number(activeDayEl.dataset.daytotal || '0') || null;
    const dayName = activeDayEl.dataset.dayname ?? 'Dag';
    setStickyContext({ dayName, dayIndex, dayTotal });
  });
}

window.addEventListener('scroll', scheduleDayUpdate, { passive: true });
// resize handled above

if (themeToggle) {
  themeToggle.addEventListener('click', () => {
    const current = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
    const next = current === 'light' ? 'dark' : 'light';
    applyTheme(next, { persist: true });
  });
}

// Initial context
setStickyContext({ dayName: 'Intro', dayIndex: null, dayTotal: null });
setStickyPlanContext('ALGEMEEN');
scheduleDayUpdate();
