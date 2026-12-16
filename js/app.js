/* Liberta Cafe — منيو فقط (النسخة الجديدة) */
(function () {
  'use strict';

  let data = loadData();
  let activeCategory = 'all';
  let searchTerm = '';

  const $ = (id) => document.getElementById(id);

  document.addEventListener('DOMContentLoaded', init);

  function init() {
    applyTheme();
    renderLogo();
    renderCategories();
    renderProducts();
    bindUI();
    initReveal();
    window.__hideLoader && setTimeout(window.__hideLoader, 250);
    initFirebase();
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
    if (el) el.src = 'assets/logo.svg';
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
    grid.innerHTML = items.map(p => `
      <article class="product-card">
        <div class="media"><img src="${escapeAttr(p.image)}" alt="${escapeAttr(p.name)}" loading="lazy"></div>
        <div class="body">
          <div class="product-top">
            <span class="price">${escapeHtml(formatPrice(data, p.price))}</span>
            ${p.badge ? `<span class="badge">${escapeHtml(p.badge)}</span>` : ''}
          </div>
          <div class="cat-line"><i class="fa-solid ${escapeAttr(catIcon(p.category))}"></i> ${escapeHtml(getCategoryName(data, p.category))}</div>
          <h3>${escapeHtml(p.name)}</h3>
          <p>${escapeHtml(p.description || '')}</p>
        </div>
      </article>
    `).join('');
  }

  function catIcon(id) {
    const c = (data.categories || []).find(x => x.id === id);
    return c ? (c.icon || 'fa-mug-hot') : 'fa-mug-hot';
  }

  function bindUI() {
    $('menuSearch').addEventListener('input', (e) => {
      searchTerm = e.target.value;
      renderProducts();
    });
  }

  function initReveal() {
    document.querySelectorAll('.product-card').forEach((el, i) => {
      el.style.animation = `fadeUp .4s ease both`;
      el.style.animationDelay = Math.min(i * 25, 400) + 'ms';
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
