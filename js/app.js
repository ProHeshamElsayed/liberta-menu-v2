/* Liberta Cafe — منيو فقط (النسخة الجديدة) بنظام البطاقات القديم */
(function () {
  'use strict';

  let data = loadData();
  let activeCategory = 'all';
  let searchTerm = '';

  const $ = (id) => document.getElementById(id);

  document.addEventListener('DOMContentLoaded', async () => {
    if (await fixTablet()) return;
    init();
  });

  // رابط إصلاح للتابلت: يمسح الكاش والـ Service Worker ويحفظ إعداد Firebase ثم يعيد التحميل.
  async function fixTablet() {
    if (!/[?&]fix=1/.test(location.search)) return false;
    try { if (window.LIBERTA_FB) window.LIBERTA_FB.consumeSetup(); } catch (e) {}
    try {
      if (window.caches) {
        const keys = await caches.keys();
        await Promise.all(keys.map(k => caches.delete(k)));
      }
    } catch (e) {}
    try {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map(r => r.unregister()));
    } catch (e) {}
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    history.replaceState({}, '', location.pathname);
    location.reload();
    return true;
  }

  function init() {
    applyTheme();
    renderLogo();
    renderCategories();
    renderProducts();
    bindUI();
    initFirebase();
    initAutoUpdate();
  }

  // فحص تلقائي لأي نسخة جديدة: لو الملفات اتغيرت، التطبيق يعمل reload لوحده.
  function initAutoUpdate() {
    const KEY = 'liberta_v2_build';
    let checking = false;
    const check = async () => {
      if (checking) return;
      checking = true;
      try {
        const urls = ['index.html', 'css/style.css', 'js/app.js'];
        const parts = await Promise.all(urls.map(u =>
          fetch(u + '?u=' + Date.now(), { cache: 'no-store' }).then(r => r.text()).catch(() => '')
        ));
        let hash = 0;
        const all = parts.join('');
        for (let i = 0; i < all.length; i++) hash = ((hash << 5) - hash + all.charCodeAt(i)) | 0;
        const id = String(hash);
        const prev = localStorage.getItem(KEY);
        if (prev && prev !== id) {
          localStorage.setItem(KEY, id);
          location.reload();
          return;
        }
        if (!prev) localStorage.setItem(KEY, id);
      } catch (e) {}
      checking = false;
    };
    check();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    window.addEventListener('focus', check);
  }

  function applyTheme() {
    const dark = !data.theme || data.theme.dark !== false;
    document.documentElement.style.setProperty('--bg', dark ? '#2a1309' : '#fff8ea');
    document.documentElement.style.setProperty('--card', dark ? '#4a2212' : '#fffaf0');
    document.documentElement.style.setProperty('--text', dark ? '#fff8ee' : '#4e240f');
    document.documentElement.style.setProperty('--muted', dark ? '#d8bfa2' : '#7a5638');
  }

  function renderLogo() {
    const el = $('brandLogo');
    // الشعار الأصلي للكافيه كما هو تمامًا — بدون أي تعديل.
    if (el) el.src = (data.cafe && data.cafe.logo) || 'assets/logo.png';
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
      .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }
  function escapeAttr(str) { return escapeHtml(str); }

  function renderCategories() {
    const wrap = $('categoryTabs');
    const cats = (data.categories || []).slice().sort((a,b) => (a.order||0)-(b.order||0));
    wrap.innerHTML = `<button class="category-btn ${activeCategory==='all'?'active':''}" data-cat="all"><i class="fa-solid fa-border-all"></i> الكل</button>`
      + cats.map(c => `<button class="category-btn ${activeCategory===c.id?'active':''}" data-cat="${escapeAttr(c.id)}"><i class="fa-solid ${escapeAttr(c.icon||'fa-mug-hot')}"></i> ${escapeHtml(c.name)}</button>`).join('');
    wrap.querySelectorAll('[data-cat]').forEach(btn => btn.addEventListener('click', () => {
      activeCategory = btn.dataset.cat;
      renderCategories();
      renderProducts();
    }));
  }

  function renderProducts() {
    const grid = $('productsGrid');
    const term = searchTerm.trim().toLowerCase();
    const items = (data.products || []).filter(p => {
      if (p.available === false) return false;
      const catOk = activeCategory === 'all' || p.category === activeCategory;
      const hay = ((p.name||'') + ' ' + (p.description||'')).toLowerCase();
      return catOk && (!term || hay.indexOf(term) !== -1);
    });

    $('emptyState').classList.toggle('show', items.length === 0);
    grid.innerHTML = items.map((p, i) => `
      <article class="product-card reveal" style="transition-delay:${Math.min(i,8)*0.05}s" data-id="${escapeAttr(p.id)}">
        <div class="product-media">
          <img class="product-img" src="${escapeAttr(p.image)}" alt="${escapeAttr(p.name)}" loading="lazy">
          ${p.badge ? `<span class="product-badge">${escapeHtml(p.badge)}</span>` : ''}
        </div>
        <div class="product-body">
          <span class="product-cat"><i class="fa-solid ${escapeAttr(catIcon(p.category))}"></i> ${escapeHtml(getCategoryName(data, p.category))}</span>
          <h3 class="product-name">${escapeHtml(p.name)}</h3>
          <p class="product-desc">${escapeHtml(p.description || '')}</p>
          <div class="product-footer">
            <div class="product-price">${Number(p.price)||0} <small>${escapeHtml(data.cafe.currency||'ر.س')}</small></div>
            <span class="product-action"><i class="fa-solid fa-arrow-left"></i></span>
          </div>
        </div>
      </article>
    `).join('');

    grid.querySelectorAll('.product-card').forEach(card => {
      card.addEventListener('click', () => {
        const p = (data.products || []).find(x => x.id === card.dataset.id);
        if (p) openProductModal(p);
      });
    });
  }

  function catIcon(id) {
    const c = (data.categories || []).find(x => x.id === id);
    return c ? (c.icon || 'fa-mug-hot') : 'fa-mug-hot';
  }

  function openLightbox(src, caption) {
    const box = $('lightbox');
    if (!box || !src) return;
    $('lightboxImage').src = src;
    $('lightboxImage').alt = caption || '';
    $('lightboxCaption').textContent = caption || '';
    box.classList.add('show');
    box.setAttribute('aria-hidden', 'false');
    document.body.classList.add('lightbox-open');
  }
  function closeLightbox() {
    const box = $('lightbox');
    if (!box) return;
    box.classList.remove('show');
    box.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('lightbox-open');
    $('lightboxImage').src = '';
  }

  // Product Details Modal (زي القديم بالظبط)
  let currentModalProduct = null;
  function openProductModal(p) {
    const modal = $('productModal');
    if (!modal || !p) return;
    currentModalProduct = p;
    $('pmImage').src = p.image || '';
    $('pmImage').alt = p.name || '';
    $('pmTitle').textContent = p.name || '';
    $('pmDesc').textContent = p.description || '';
    const catName = getCategoryName(data, p.category);
    $('pmCategory').innerHTML = `<i class="fa-solid ${catIcon(p.category)}"></i> ${escapeHtml(catName)}`;
    $('pmPrice').innerHTML = `${Number(p.price)||0} <small>${escapeHtml(data.cafe?.currency||'ر.س')}</small>`;
    const badge = $('pmBadge');
    if (badge) {
      if (p.badge) { badge.textContent = p.badge; badge.classList.add('show'); }
      else { badge.textContent = ''; badge.classList.remove('show'); }
    }
    modal.classList.add('show');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
  }
  function closeProductModal() {
    const modal = $('productModal');
    if (!modal) return;
    modal.classList.remove('show');
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
  }

  function bindUI() {
    $('menuSearch').addEventListener('input', (e) => {
      searchTerm = e.target.value;
      renderProducts();
    });
    $('lightboxClose')?.addEventListener('click', closeLightbox);
    $('lightbox')?.addEventListener('click', (e) => { if (e.target.id === 'lightbox') closeLightbox(); });

    // Product modal
    $('productModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'productModal' || e.target.closest('[data-close-modal="true"]')) closeProductModal();
    });
    $('pmImageWrap')?.addEventListener('click', () => {
      if (currentModalProduct && currentModalProduct.image) openLightbox(currentModalProduct.image, currentModalProduct.name);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeLightbox();
        closeProductModal();
      }
    });
  }

  function applyCloud(next) {
    if (!next) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.assign({}, next, { __savedAt: Date.now() })));
    } catch (e) {}
    data = next;
    applyTheme();
    renderLogo();
    renderCategories();
    renderProducts();
  }

  function initFirebase() {
    if (!window.LIBERTA_FB) return;
    window.LIBERTA_FB.consumeSetup();
    window.LIBERTA_FB.watch(applyCloud);
  }
})();
