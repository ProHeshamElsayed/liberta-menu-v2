/* ==========================================
   LIBERTA CAFE - ADMIN APP
   ========================================== */
(function () {
  'use strict';

  let data = loadData();
  let currentPage = 'dashboard';
  let confirmCallback = null;

  const $ = (id) => document.getElementById(id);
  const q = (sel, ctx = document) => ctx.querySelector(sel);
  const qa = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  /* ---------- Firebase Auth gate ---------- */
  let authReady = false;

  function authError(msg) {
    const el = $('adminGateError');
    if (!el) return;
    el.textContent = msg || '';
    el.style.display = msg ? 'block' : 'none';
  }

  function showGate(show) {
    const gate = $('adminGate');
    const app = $('adminApp');
    if (gate) gate.style.display = show ? 'flex' : 'none';
    if (app) app.style.display = show ? 'none' : '';
  }

  function unlock() {
    if (authReady) return;
    authReady = true;
    showGate(false);
    init();
    // ترحيل البيانات القديمة إلى الصيغة الجديدة (منتجات منفصلة) عند أول دخول.
    if (window.LIBERTA_FB && window.LIBERTA_FB.getConfig()) window.LIBERTA_FB.push(data);
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (!window.firebase || !window.firebase.auth || !window.LIBERTA_FB) {
      authError('ملفات Firebase مش محمّلة — حدّث الصفحة.');
      return;
    }
    if (!window.LIBERTA_FB.getConfig()) {
      authError('افتح الإعدادات وأضف firebaseConfig أولاً — أو افتح رابط إعداد التابلت.');
      return;
    }
    window.LIBERTA_FB.init();
    firebase.auth().setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(() => {});
    firebase.auth().onAuthStateChanged((user) => {
      if (user) {
        authError('');
        unlock();
      } else {
        authReady = false;
        showGate(true);
      }
    });

    $('adminGateBtn')?.addEventListener('click', async () => {
      const email = ($('adminEmail')?.value || '').trim();
      const password = $('adminPassword')?.value || '';
      if (!email || !password) { authError('ادخل البريد وكلمة المرور'); return; }
      const btn = $('adminGateBtn');
      if (btn) { btn.disabled = true; }
      authError('');
      try {
        await firebase.auth().signInWithEmailAndPassword(email, password);
      } catch (e) {
        const msg = (e && e.code === 'auth/invalid-credential') ? 'البريد أو كلمة المرور غلط'
          : (e && e.message ? e.message : 'تعذر الدخول');
        authError(msg);
      } finally {
        if (btn) btn.disabled = false;
      }
    });

    $('adminPassword')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') $('adminGateBtn')?.click();
    });

    $('gateSetupBtn')?.addEventListener('click', () => {
      const box = $('gateConfig');
      if (!box) return;
      if (box.style.display === 'none') { box.style.display = 'block'; box.focus(); return; }
      try {
        const cfg = parseFirebaseConfig(box.value);
        if (!cfg.projectId || !cfg.apiKey || !cfg.appId) throw new Error('missing');
        window.LIBERTA_FB.saveConfig(cfg);
        window.LIBERTA_FB.init();
        showToast('تم حفظ إعدادات Firebase — سجّل الدخول الآن', 'success');
        location.reload();
      } catch (e) {
        authError('الكود غير صحيح — الصق firebaseConfig كما هو');
      }
    });

    $('adminLogout')?.addEventListener('click', () => {
      firebase.auth().signOut().catch(() => {});
    });
  });

  function init() {
    applyTheme();
    bindNav();
    bindGlobalActions();
    bindSettingsForm();
    bindPopupForm();
    bindEntityForm();
    refreshAll();
  }

  /* ---------- Theme ---------- */
  function hexToRgb(hex) {
    const h = (hex || '').replace('#','').trim();
    const full = h.length === 3 ? h.split('').map(x=>x+x).join('') : h;
    if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
    return { r: parseInt(full.slice(0,2),16), g: parseInt(full.slice(2,4),16), b: parseInt(full.slice(4,6),16) };
  }
  function mix(hex, target, amount) {
    const rgb = hexToRgb(hex); if (!rgb) return hex;
    const t = target === 'white' ? 255 : 0;
    const m = Math.max(0, Math.min(1, amount));
    const toHex = (n)=> Math.round(n).toString(16).padStart(2,'0');
    const r = rgb.r + (t - rgb.r) * m;
    const g = rgb.g + (t - rgb.g) * m;
    const b = rgb.b + (t - rgb.b) * m;
    return '#' + toHex(r) + toHex(g) + toHex(b);
  }
  function rgba(hex, a){
    const rgb = hexToRgb(hex); if(!rgb) return 'rgba(255,241,212,'+a+')';
    return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${a})`;
  }
  function applyBrandTheme() {
    const t = (typeof normalizeTheme === 'function') ? normalizeTheme(data.theme) : (data.theme || {});
    data.theme = t;
    const root = document.documentElement;
    const accent = t.colors?.accent || '#fff1d4';
    const base = t.colors?.base || '#4e240f';
    root.style.setProperty('--gold', accent);
    root.style.setProperty('--gold-2', mix(accent,'white',0.18));
    root.style.setProperty('--gold-deep', mix(accent,'black',0.18));
    root.style.setProperty('--bg', mix(base,'black',0.25));
    root.style.setProperty('--bg-soft', mix(base,'black',0.12));
    root.style.setProperty('--bg-card', mix(base,'black',0.05));
    root.style.setProperty('--bg-card-2', mix(base,'white',0.03));
    root.style.setProperty('--bg-input', mix(base,'black',0.18));
    root.style.setProperty('--line', rgba(accent, 0.16));
    root.style.setProperty('--line-strong', rgba(accent, 0.40));
    root.style.setProperty('--text', '#fff8ee');
    root.style.setProperty('--text-muted', mix(accent,'black',0.2));
    let light = document.getElementById('theme-dynamic-light');
    if(!light){ light = document.createElement('style'); light.id='theme-dynamic-light'; document.head.appendChild(light); }
    light.textContent = `
      body.theme-light{
        --bg: ${mix(accent,'white',0.72)};
        --bg-soft: ${mix(accent,'white',0.52)};
        --bg-card: ${mix(accent,'white',0.86)};
        --bg-card-2: ${mix(accent,'white',0.78)};
        --bg-input: ${mix(accent,'white',0.88)};
        --text: ${base};
        --text-muted: ${mix(base,'white',0.35)};
        --line: ${rgba(base,0.14)};
        --line-strong: ${rgba(base,0.30)};
      }
      body.theme-light .sidebar-name{ color: ${base}; }
    `;
    applyLogoStyle();
  }
  function applyLogoStyle(){
    const t = (typeof normalizeTheme === 'function') ? normalizeTheme(data.theme) : (data.theme || {});
    const logoCfg = t.logo || {};
    const side = document.getElementById('sideLogo');
    if (side) {
      side.style.width = Math.max(44, Math.min(90, (logoCfg.navSize||72) - 8)) + 'px';
      side.style.height = side.style.width;
      side.style.objectFit = 'contain';
      side.style.padding = '0';
      side.style.background = 'transparent';
      side.style.border = 'none';
      side.style.boxShadow = 'none';
      side.style.borderRadius = '0';
      if (logoCfg.frame) {
        side.style.background = rgba((t.colors&&t.colors.accent)||'#fff1d4', 0.08);
        side.style.border = '1px solid ' + rgba((t.colors&&t.colors.accent)||'#fff1d4', 0.28);
        side.style.padding = '4px';
      }
      if (logoCfg.shape === 'circle') side.style.borderRadius = '50%';
      else if (logoCfg.shape === 'rounded') side.style.borderRadius = '14px';
      else if (logoCfg.shape === 'square') side.style.borderRadius = '8px';
      else side.style.borderRadius = '0px';
    }
  }
  function applyTheme() {
    const dark = data.theme ? data.theme.dark !== false : true;
    document.body.classList.toggle('theme-dark', dark);
    document.body.classList.toggle('theme-light', !dark);
    applyBrandTheme();
    const icon = q('#themeToggleAdmin i');
    if (icon) icon.className = dark ? 'fa-solid fa-moon' : 'fa-solid fa-sun';
  }
  function toggleTheme() {
    data.theme = data.theme || {};
    data.theme.dark = !(data.theme.dark !== false);
    saveData(data);
    applyTheme();
  }

  /* ---------- Navigation ---------- */
  const pageMeta = {
    dashboard: { title: 'نظرة عامة', sub: 'ملخص سريع لأداء ومحتوى المنيو' },
    products:  { title: 'إدارة المنتجات', sub: 'أضف وعدّل واحذف منتجات المنيو' },
    categories:{ title: 'إدارة الأقسام', sub: 'نظّم أقسام المنيو وترتيبها' },
    banners:   { title: 'البنرات الإعلانية', sub: 'تحكم ببنرات الهيرو والسلايدر' },
    offers:    { title: 'العروض الحصرية', sub: 'أضف عروض خاصة واجذب عملاءك' },
    popup:     { title: 'النافذة المنبثقة', sub: 'نافذة ترويجية تظهر للزائر' },
    settings:  { title: 'إعدادات الكافيه', sub: 'معلومات الهوية والتواصل والمظهر' }
  };

  function bindNav() {
    qa('.nav-item[data-page]').forEach(btn => {
      btn.addEventListener('click', () => goPage(btn.dataset.page));
    });
    qa('[data-goto]').forEach(btn => {
      btn.addEventListener('click', () => goPage(btn.dataset.goto));
    });

    // mobile sidebar
    $('mobileMenuBtn').addEventListener('click', openSidebar);
    $('sidebarClose').addEventListener('click', closeSidebar);
    $('sidebarOverlay').addEventListener('click', closeSidebar);
  }

  function goPage(page) {
    currentPage = page;
    qa('.nav-item[data-page]').forEach(b => b.classList.toggle('active', b.dataset.page === page));
    qa('.page').forEach(p => p.classList.toggle('active', p.id === 'page-' + page));
    const meta = pageMeta[page] || { title: '', sub: '' };
    $('pageTitle').textContent = meta.title;
    $('pageSub').textContent = meta.sub;
    closeSidebar();
    // refresh page data
    renderPage(page);
  }

  function openSidebar() { $('sidebar').classList.add('open'); $('sidebarOverlay').classList.add('show'); }
  function closeSidebar() { $('sidebar').classList.remove('open'); $('sidebarOverlay').classList.remove('show'); }

  /* ---------- Global actions ---------- */
  function bindGlobalActions() {
    const pill = $('syncPill');
    if (pill) {
      const stamp = () => {
        const t = new Date().toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' });
        pill.innerHTML = '<i class="fa-solid fa-circle-check"></i> متزامن ' + t;
        pill.classList.remove('syncing');
      };
      stamp();
      window.addEventListener('liberta:data-changed', () => {
        pill.classList.add('syncing');
        pill.innerHTML = '<i class="fa-solid fa-rotate"></i> جارٍ المزامنة...';
        if (window.LIBERTA_FB && window.LIBERTA_FB.getConfig()) {
          window.LIBERTA_FB.push(data).then((ok) => {
            if (ok) {
              const t = new Date().toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' });
              pill.innerHTML = '<i class="fa-solid fa-bolt"></i> مباشر ' + t;
              pill.classList.remove('syncing');
            } else {
              pill.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i> فشل المزامنة';
              pill.classList.remove('syncing');
            }
          });
        } else {
          setTimeout(stamp, 650);
        }
      });
      window.addEventListener('liberta:storage-error', () => {
        lastStorageErrorAt = Date.now();
        pill.classList.add('syncing');
        pill.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i> مساحة المتصفح ممتلئة';
        showToast('مساحة التخزين امتلأت — الصور كبيرة جداً. استخدم رابط صورة أو احذف صور قديمة.', 'error');
      });
    }

    $('themeToggleAdmin').addEventListener('click', toggleTheme);



    // quick actions
    $('qaAddProduct').addEventListener('click', () => openProductForm());
    $('qaAddCategory').addEventListener('click', () => openCategoryForm());
    $('qaAddBanner').addEventListener('click', () => openBannerForm());
    $('qaAddOffer').addEventListener('click', () => openOfferForm());

    // add buttons
    $('btnAddProduct').addEventListener('click', () => openProductForm());
    $('btnAddCategory').addEventListener('click', () => openCategoryForm());
    $('btnAddBanner').addEventListener('click', () => openBannerForm());
    $('btnAddOffer').addEventListener('click', () => openOfferForm());

    // product filters
    $('productSearch').addEventListener('input', renderProductsTable);
    $('productFilterCategory').addEventListener('change', renderProductsTable);

    // Backup & Firebase
    $('btnExportPublished')?.addEventListener('click', backupData);
    $('btnImportBackup')?.addEventListener('click', () => $('importFile')?.click());
    $('importFile')?.addEventListener('change', importBackup);
    $('fbSave')?.addEventListener('click', saveFirebaseSetup);
    $('fbLinkBtn')?.addEventListener('click', showFirebaseLink);

    // reset data
    $('btnResetData').addEventListener('click', () => {
      showConfirm('إعادة ضبط البيانات', 'سيتم حذف كل التعديلات والعودة للبيانات الافتراضية. هل أنت متأكد؟', () => {
        data = resetData();
        saveData(data);
        applyTheme();
        refreshAll();
        showToast('تمت إعادة ضبط البيانات الافتراضية', 'success');
      }, 'إعادة ضبط');
    });

    // confirm modal
    $('confirmYesBtn').addEventListener('click', () => {
      if (typeof confirmCallback === 'function') confirmCallback();
      confirmCallback = null;
      bootstrap.Modal.getOrCreateInstance($('confirmModal')).hide();
    });
  }

  /* ---------- Backup ---------- */
  function backupData() {
    try {
      const payload = deepClone(data);
      delete payload.__brandPaletteRestored;
      delete payload.__savedAt;
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'liberta-backup.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('تم تنزيل نسخة احتياطية JSON', 'success');
    } catch (e) {
      showToast('تعذر إنشاء النسخة الاحتياطية', 'error');
    }
  }

  function importBackup(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.products)) throw new Error('ملف غير صالح');
        showConfirm('استيراد نسخة احتياطية', 'سيتم استبدال كل البيانات الحالية بالنسخة المستوردة. هل أنت متأكد؟', () => {
          data = Object.assign(deepClone(DEFAULT_DATA), parsed);
          if (typeof normalizeTheme === 'function') data.theme = normalizeTheme(data.theme);
          saveData(data);
          applyTheme();
          refreshAll();
          showToast('تم استيراد النسخة بنجاح', 'success');
        }, 'استيراد');
      } catch (e) {
        showToast('الملف مش نسخة احتياطية صحيحة', 'error');
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  }

  /* ---------- Firebase realtime sync ---------- */
  function parseFirebaseConfig(raw) {
    let s = String(raw || '').trim();
    // Firebase بيعطي: const firebaseConfig = { apiKey: "...", ... };
    s = s.replace(/^(?:const|let|var)?\s*firebaseConfig\s*=\s*/i, '').trim();
    const start = s.indexOf('{');
    const end = s.lastIndexOf('}');
    if (start < 0 || end <= start) throw new Error('مفيش كود config');
    const body = s.slice(start, end + 1);
    try { return JSON.parse(body); } catch (e) { /* js object literal */ }
    return Function('return (' + body + ')')();
  }

  async function saveFirebaseSetup() {
    const raw = ($('fbConfig')?.value || '').trim();
    if (!raw) { showToast('الصق إعدادات Firebase أولاً', 'error'); return; }
    let cfg;
    try { cfg = parseFirebaseConfig(raw); } catch (e) { showToast('الكود مش صحيح — الصقه كما هو من Firebase', 'error'); return; }
    if (!cfg.apiKey || !cfg.projectId || !cfg.appId) {
      showToast('الكود ناقص: apiKey / projectId / appId', 'error'); return;
    }
    if (!window.LIBERTA_FB) { showToast('ملف Firebase مش محمّل', 'error'); return; }
    window.LIBERTA_FB.saveConfig(cfg);
    const ok = await window.LIBERTA_FB.push(data);
    if (ok) {
      showToast('تم تفعيل المزامنة الفورية ✓', 'success');
      const out = $('fbLinkOut');
      if (out) out.value = window.LIBERTA_FB.setupLink();
    } else {
      showToast('اتصل بـ Firebase فشل — تأكد من إعدادات Firestore', 'error');
    }
  }

  function showFirebaseLink() {
    const out = $('fbLinkOut');
    if (!window.LIBERTA_FB || !window.LIBERTA_FB.getConfig()) {
      showToast('فعّل المزامنة أولاً', 'error'); return;
    }
    const link = window.LIBERTA_FB.setupLink();
    if (out) { out.value = link; out.focus(); out.select(); }
    showToast('افتح الرابط ده على التابلت مرة واحدة', 'success');
  }

  function refreshAll() {
    syncBrand();
    renderDashboard();
    renderProductsTable();
    renderCategoriesTable();
    renderBannersGrid();
    renderOffersTable();
    fillPopupForm();
    fillSettingsForm();
    fillCategoryFilter();
  }

  function renderPage(page) {
    switch (page) {
      case 'dashboard': renderDashboard(); break;
      case 'products': renderProductsTable(); fillCategoryFilter(); break;
      case 'categories': renderCategoriesTable(); break;
      case 'banners': renderBannersGrid(); break;
      case 'offers': renderOffersTable(); break;
      case 'popup': fillPopupForm(); break;
      case 'settings': fillSettingsForm(); break;
    }
  }

  function syncBrand() {
    const logo = data.cafe.logo || 'assets/logo.png';
    $('sideLogo').src = logo;
    q('.sidebar-name').textContent = data.cafe.name || 'كافيه ليبيرتا';
  }

  /* ---------- Dashboard ---------- */
  function renderDashboard() {
    const products = data.products || [];
    const categories = data.categories || [];
    const offers = (data.offers || []).filter(o => o.active !== false);
    const banners = (data.banners || []).filter(b => b.active !== false);
    $('statProductsCount').textContent = products.length;
    $('statCategoriesCount').textContent = categories.length;
    $('statOffersCount').textContent = offers.length;
    $('statBannersCount').textContent = banners.length;

    // distribution bars
    const bars = $('categoryBars');
    if (bars) {
      const max = Math.max(1, ...categories.map(c => products.filter(p => p.category === c.id).length));
      bars.innerHTML = categories.slice().sort((a,b)=>(a.order||0)-(b.order||0)).map(c => {
        const count = products.filter(p => p.category === c.id).length;
        return `<div class="dist-item">
          <div class="dist-top"><span><i class="fa-solid ${esc(c.icon||'fa-mug-hot')}"></i> ${esc(c.name)}</span><strong>${count}</strong></div>
          <div class="dist-track"><div class="dist-fill" style="width:${Math.round(count/max*100)}%"></div></div>
        </div>`;
      }).join('') || '<div class="muted" style="padding:20px">لا توجد أقسام بعد</div>';
    }

    // recent products
    const recent = products.slice(-6).reverse();
    $('recentProductsBody').innerHTML = recent.length ? recent.map(p => `
      <tr>
        <td>
          <div class="td-product">
            <img class="td-thumb" src="${esc(p.image)}" alt="${esc(p.name)}">
            <div>
              <span class="td-name">${esc(p.name)}</span>
              <span class="td-sub">${esc(truncate(p.description, 36))}</span>
            </div>
          </div>
        </td>
        <td>${esc(getCategoryName(data, p.category))}</td>
        <td class="td-price">${Number(p.price)||0} ${esc(data.cafe.currency||'ر.س')}</td>
        <td>${p.available !== false ? '<span class="pill pill-green">متاح</span>' : '<span class="pill pill-gray">غير متاح</span>'}</td>
      </tr>
    `).join('') : '<tr><td colspan="4" style="text-align:center;color:var(--text-muted);padding:24px;">لا توجد منتجات بعد</td></tr>';

    // status
    $('dashCafeName').textContent = data.cafe.name || '-';
    $('dashCurrency').textContent = data.cafe.currency || '-';
    const popupOn = data.popup && data.popup.enabled;
    $('dashPopupStatus').innerHTML = popupOn ? '<span class="pill pill-green">مفعّلة</span>' : '<span class="pill pill-gray">متوقفة</span>';
    const dark = data.theme ? data.theme.dark !== false : true;
    $('dashThemeStatus').textContent = dark ? 'داكن' : 'فاتح';
  }
  /* ---------- Products Table ---------- */
  function fillCategoryFilter() {
    const sel = $('productFilterCategory');
    const current = sel.value || 'all';
    const cats = (data.categories || []).slice().sort((a,b)=>(a.order||0)-(b.order||0));
    sel.innerHTML = '<option value="all">كل الأقسام</option>' + cats.map(c =>
      `<option value="${esc(c.id)}">${esc(c.name)}</option>`
    ).join('');
    sel.value = current;
    if (sel.value !== current) sel.value = 'all';
  }

  function renderProductsTable() {
    const tbody = $('productsTableBody');
    const term = ($('productSearch').value || '').trim().toLowerCase();
    const cat = $('productFilterCategory').value || 'all';
    const items = (data.products || []).filter(p => {
      const matchCat = cat === 'all' || p.category === cat;
      const hay = ((p.name||'') + ' ' + (p.description||'') + ' ' + getCategoryName(data, p.category)).toLowerCase();
      const matchTerm = !term || hay.indexOf(term) !== -1;
      return matchCat && matchTerm;
    });

    if (!items.length) {
      tbody.innerHTML = '';
      $('productsEmpty').classList.add('show');
      return;
    }
    $('productsEmpty').classList.remove('show');
    tbody.innerHTML = items.map(p => {
      const sameCat = (data.products || []).filter(x => x.category === p.category);
      const pos = sameCat.findIndex(x => x.id === p.id);
      return `
      <tr>
        <td><img class="td-thumb" src="${esc(p.image)}" alt="${esc(p.name)}"></td>
        <td>
          <span class="td-name">${esc(p.name)}</span>
          <span class="td-sub">${esc(truncate(p.description, 42))}</span>
        </td>
        <td>${esc(getCategoryName(data, p.category))}</td>
        <td class="td-price">${Number(p.price)||0} ${esc(data.cafe.currency||'ر.س')}</td>
        <td>${p.badge ? `<span class="pill pill-gold">${esc(p.badge)}</span>` : '<span class="muted">—</span>'}</td>
        <td>${p.available !== false ? '<span class="pill pill-green">متاح</span>' : '<span class="pill pill-gray">مخفي</span>'}</td>
        <td>
          <div class="td-actions">
            <button class="btn-icon" data-move-product="${esc(p.id)}" data-dir="up" title="تحريك للأعلى" ${pos === 0 ? 'disabled' : ''}><i class="fa-solid fa-arrow-up"></i></button>
            <button class="btn-icon" data-move-product="${esc(p.id)}" data-dir="down" title="تحريك للأسفل" ${pos === sameCat.length - 1 ? 'disabled' : ''}><i class="fa-solid fa-arrow-down"></i></button>
            <button class="btn-icon" data-toggle-product="${esc(p.id)}" title="${p.available === false ? 'إظهار' : 'إخفاء'}"><i class="fa-solid ${p.available === false ? 'fa-eye' : 'fa-eye-slash'}"></i></button>
            <button class="btn-icon" data-edit-product="${esc(p.id)}" title="تعديل"><i class="fa-solid fa-pen"></i></button>
            <button class="btn-icon danger" data-del-product="${esc(p.id)}" title="حذف"><i class="fa-solid fa-trash"></i></button>
          </div>
        </td>
      </tr>`;
    }).join('');

    qa('[data-toggle-product]', tbody).forEach(btn => btn.addEventListener('click', () => {
      const item = (data.products || []).find(x => x.id === btn.dataset.toggleProduct);
      if (!item) return;
      item.available = item.available === false;
      saveData(data);
      refreshAll();
      showToast(item.available ? 'تم إظهار المنتج' : 'تم إخفاء المنتج', 'success');
    }));
    qa('[data-move-product]', tbody).forEach(btn => btn.addEventListener('click', () => moveProduct(btn.dataset.moveProduct, btn.dataset.dir)));
    qa('[data-edit-product]', tbody).forEach(btn => btn.addEventListener('click', () => openProductForm(btn.dataset.editProduct)));
    qa('[data-del-product]', tbody).forEach(btn => btn.addEventListener('click', () => deleteProduct(btn.dataset.delProduct)));
  }

  function moveProduct(id, dir) {
    const all = data.products || [];
    const item = all.find(x => x.id === id);
    if (!item) return;
    const same = all.filter(x => x.category === item.category);
    const pos = same.findIndex(x => x.id === id);
    const target = dir === 'up' ? pos - 1 : pos + 1;
    if (target < 0 || target >= same.length) return;
    const other = same[target];
    const i1 = all.indexOf(item);
    const i2 = all.indexOf(other);
    all[i1] = other;
    all[i2] = item;
    saveData(data);
    refreshAll();
    showToast('تم تغيير ترتيب المنتج', 'success');
  }

  function deleteProduct(id) {
    const p = (data.products || []).find(x => x.id === id);
    showConfirm('حذف المنتج', `هل تريد حذف "${p ? p.name : 'هذا المنتج'}"؟`, () => {
      data.products = (data.products || []).filter(x => x.id !== id);
      saveData(data);
      refreshAll();
      showToast('تم حذف المنتج', 'success');
    });
  }

  /* ---------- Categories Table ---------- */
  function renderCategoriesTable() {
    const tbody = $('categoriesTableBody');
    const cats = (data.categories || []).slice().sort((a,b)=>(a.order||0)-(b.order||0));
    if (!cats.length) {
      tbody.innerHTML = '';
      $('categoriesEmpty').classList.add('show');
      return;
    }
    $('categoriesEmpty').classList.remove('show');
    tbody.innerHTML = cats.map((c, index) => {
      const count = (data.products || []).filter(p => p.category === c.id).length;
      return `
      <tr>
        <td><span class="pill pill-gold" style="font-size:0.9rem;padding:8px 12px;"><i class="fa-solid ${esc(c.icon || 'fa-mug-hot')}"></i></span></td>
        <td><span class="td-name">${esc(c.name)}</span></td>
        <td><span class="muted">${esc(c.id)}</span></td>
        <td>${count}</td>
        <td>${Number(c.order) || 0}</td>
        <td>
          <div class="td-actions">
            <button class="btn-icon" data-move-cat="${esc(c.id)}" data-dir="up" title="تحريك للأعلى" ${index === 0 ? 'disabled' : ''}><i class="fa-solid fa-arrow-up"></i></button>
            <button class="btn-icon" data-move-cat="${esc(c.id)}" data-dir="down" title="تحريك للأسفل" ${index === cats.length - 1 ? 'disabled' : ''}><i class="fa-solid fa-arrow-down"></i></button>
          </div>
        </td>
        <td>
          <div class="td-actions">
            <button class="btn-icon" data-edit-cat="${esc(c.id)}" title="تعديل"><i class="fa-solid fa-pen"></i></button>
            <button class="btn-icon danger" data-del-cat="${esc(c.id)}" title="حذف"><i class="fa-solid fa-trash"></i></button>
          </div>
        </td>
      </tr>`;
    }).join('');

    qa('[data-edit-cat]', tbody).forEach(btn => btn.addEventListener('click', () => openCategoryForm(btn.dataset.editCat)));
    qa('[data-del-cat]', tbody).forEach(btn => btn.addEventListener('click', () => deleteCategory(btn.dataset.delCat)));
    qa('[data-move-cat]', tbody).forEach(btn => btn.addEventListener('click', () => moveCategory(btn.dataset.moveCat, btn.dataset.dir)));
  }

  function moveCategory(id, dir) {
    const sorted = (data.categories || []).slice().sort((a,b) => (a.order||0)-(b.order||0));
    const idx = sorted.findIndex(c => c.id === id);
    const swapWith = dir === 'up' ? idx - 1 : idx + 1;
    if (idx < 0 || swapWith < 0 || swapWith >= sorted.length) return;
    const a = sorted[idx];
    const b = sorted[swapWith];
    const tmp = a.order;
    a.order = b.order;
    b.order = tmp;
    if (!a.order || !b.order || a.order === b.order) {
      sorted.forEach((c, i) => { c.order = i + 1; });
    }
    saveData(data);
    refreshAll();
    showToast('تم تغيير ترتيب القسم', 'success');
  }

  function deleteCategory(id) {
    const c = (data.categories || []).find(x => x.id === id);
    const count = (data.products || []).filter(p => p.category === id).length;
    const msg = count > 0
      ? `القسم "${c ? c.name : ''}" يحتوي على ${count} منتج. سيتم حذف القسم وسيبقى المنتجات بدون قسم. هل تريد المتابعة؟`
      : `هل تريد حذف قسم "${c ? c.name : ''}"؟`;
    showConfirm('حذف القسم', msg, () => {
      data.categories = (data.categories || []).filter(x => x.id !== id);
      // keep products but category becomes orphan; that's safer than deleting products
      saveData(data);
      refreshAll();
      showToast('تم حذف القسم', 'success');
    });
  }

  /* ---------- Banners Grid ---------- */
  function renderBannersGrid() {
    const grid = $('bannersAdminGrid');
    const banners = data.banners || [];
    if (!banners.length) {
      grid.innerHTML = '';
      $('bannersEmpty').classList.add('show');
      return;
    }
    $('bannersEmpty').classList.remove('show');
    grid.innerHTML = banners.map(b => `
      <div class="banner-admin-card">
        <div class="banner-admin-media">
          <img src="${esc(b.image)}" alt="${esc(b.title)}">
          <div class="banner-admin-status">${b.active !== false ? '<span class="pill pill-green">نشط</span>' : '<span class="pill pill-gray">مخفي</span>'}</div>
        </div>
        <div class="banner-admin-body">
          <h4>${esc(b.title || 'بدون عنوان')}</h4>
          <p>${esc(b.subtitle || '')}</p>
          <div class="banner-admin-actions">
            <button class="btn-soft" data-edit-banner="${esc(b.id)}"><i class="fa-solid fa-pen"></i> تعديل</button>
            <button class="btn-icon danger" data-del-banner="${esc(b.id)}" title="حذف"><i class="fa-solid fa-trash"></i></button>
          </div>
        </div>
      </div>
    `).join('');

    qa('[data-edit-banner]', grid).forEach(btn => btn.addEventListener('click', () => openBannerForm(btn.dataset.editBanner)));
    qa('[data-del-banner]', grid).forEach(btn => btn.addEventListener('click', () => deleteBanner(btn.dataset.delBanner)));
  }

  function deleteBanner(id) {
    const b = (data.banners || []).find(x => x.id === id);
    showConfirm('حذف البنر', `هل تريد حذف بنر "${b ? b.title : ''}"؟`, () => {
      data.banners = (data.banners || []).filter(x => x.id !== id);
      saveData(data);
      refreshAll();
      showToast('تم حذف البنر', 'success');
    });
  }

  /* ---------- Offers Table ---------- */
  function renderOffersTable() {
    const tbody = $('offersTableBody');
    const offers = data.offers || [];
    if (!offers.length) {
      tbody.innerHTML = '';
      $('offersEmpty').classList.add('show');
      return;
    }
    $('offersEmpty').classList.remove('show');
    tbody.innerHTML = offers.map(o => `
      <tr>
        <td><img class="td-thumb" src="${esc(o.image)}" alt="${esc(o.title)}"></td>
        <td><span class="td-name">${esc(o.title)}</span></td>
        <td><span class="td-sub">${esc(truncate(o.desc, 40))}</span></td>
        <td>${Number(o.oldPrice)||0} ${esc(data.cafe.currency||'ر.س')}</td>
        <td class="td-price">${Number(o.newPrice)||0} ${esc(data.cafe.currency||'ر.س')}</td>
        <td>${o.active !== false ? '<span class="pill pill-green">نشط</span>' : '<span class="pill pill-gray">مخفي</span>'}</td>
        <td>
          <div class="td-actions">
            <button class="btn-icon" data-edit-offer="${esc(o.id)}" title="تعديل"><i class="fa-solid fa-pen"></i></button>
            <button class="btn-icon danger" data-del-offer="${esc(o.id)}" title="حذف"><i class="fa-solid fa-trash"></i></button>
          </div>
        </td>
      </tr>
    `).join('');
    qa('[data-edit-offer]', tbody).forEach(btn => btn.addEventListener('click', () => openOfferForm(btn.dataset.editOffer)));
    qa('[data-del-offer]', tbody).forEach(btn => btn.addEventListener('click', () => deleteOffer(btn.dataset.delOffer)));
  }

  function deleteOffer(id) {
    const o = (data.offers || []).find(x => x.id === id);
    showConfirm('حذف العرض', `هل تريد حذف عرض "${o ? o.title : ''}"؟`, () => {
      data.offers = (data.offers || []).filter(x => x.id !== id);
      saveData(data);
      refreshAll();
      showToast('تم حذف العرض', 'success');
    });
  }
  /* ---------- Entity Modal (Add/Edit) ---------- */
  function getModal() { return bootstrap.Modal.getOrCreateInstance($('formModal')); }

  function openProductForm(id) {
    const p = (data.products || []).find(x => x.id === id) || {};
    const cats = (data.categories || []).slice().sort((a,b)=>(a.order||0)-(b.order||0));
    $('formModalTitle').textContent = id ? 'تعديل منتج' : 'إضافة منتج جديد';
    $('entityType').value = 'product';
    $('entityId').value = id || '';
    $('entityFields').innerHTML = `
      <div class="field field-full">
        <label class="field-label">اسم المنتج *</label>
        <input type="text" class="admin-input" id="f_name" value="${esc(p.name||'')}" required placeholder="مثال: كابتشينو">
      </div>
      <div class="field">
        <label class="field-label">القسم *</label>
        <select class="admin-input admin-select" id="f_category">
          <option value="">اختر القسم</option>
          ${cats.map(c => `<option value="${esc(c.id)}" ${p.category===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label class="field-label">السعر *</label>
        <input type="number" class="admin-input" id="f_price" value="${p.price != null ? Number(p.price) : ''}" min="0" step="0.5" placeholder="0">
      </div>
      <div class="field field-full">
        <label class="field-label">تفاصيل المنتج</label>
        <textarea class="admin-input" id="f_description" rows="3" placeholder="وصف مختصر وجذاب...">${esc(p.description||'')}</textarea>
      </div>
      <div class="field">
        <label class="field-label">رابط الصورة</label>
        <input type="text" class="admin-input" id="f_image" value="${esc(p.image||'')}" placeholder="https://...">
      </div>
      <div class="field">
        <label class="field-label">أو ارفع صورة</label>
        <input type="file" class="admin-input" id="f_imageFile" accept="image/*">
      </div>
      <div class="field">
        <label class="field-label">شارة (اختياري)</label>
        <input type="text" class="admin-input" id="f_badge" value="${esc(p.badge||'')}" placeholder="مثال: الأكثر مبيعاً">
      </div>
      <div class="field">
        <label class="field-label">الحالة</label>
        <select class="admin-input admin-select" id="f_available">
          <option value="true" ${p.available !== false ? 'selected' : ''}>متاح</option>
          <option value="false" ${p.available === false ? 'selected' : ''}>مخفي</option>
        </select>
      </div>
    `;
    setupEntityImagePreview(p.image || '');
    getModal().show();
  }

  function openCategoryForm(id) {
    const c = (data.categories || []).find(x => x.id === id) || {};
    $('formModalTitle').textContent = id ? 'تعديل قسم' : 'إضافة قسم جديد';
    $('entityType').value = 'category';
    $('entityId').value = id || '';
    $('entityFields').innerHTML = `
      <div class="field">
        <label class="field-label">اسم القسم *</label>
        <input type="text" class="admin-input" id="f_name" value="${esc(c.name||'')}" required placeholder="مثال: مشروبات ساخنة">
      </div>
      <div class="field">
        <label class="field-label">المعرّف (ID)</label>
        <input type="text" class="admin-input" id="f_catId" value="${esc(c.id||'')}" placeholder="مثال: hot (اتركه فارغاً للتوليد)" ${id ? 'readonly' : ''}>
        <small class="muted small">يُستخدم داخلياً، يفضّل حروف إنجليزية بدون مسافات.</small>
      </div>
      <div class="field">
        <label class="field-label">أيقونة FontAwesome</label>
        <input type="text" class="admin-input" id="f_icon" value="${esc(c.icon||'fa-mug-hot')}" placeholder="fa-mug-hot">
        <small class="muted small">مثال: fa-mug-hot, fa-ice-cream, fa-burger</small>
      </div>
      <div class="field">
        <label class="field-label">الترتيب</label>
        <input type="number" class="admin-input" id="f_order" value="${c.order != null ? Number(c.order) : ((data.categories||[]).length + 1)}" min="0" step="1">
      </div>
    `;
    hideEntityPreview();
    getModal().show();
  }

  function openBannerForm(id) {
    const b = (data.banners || []).find(x => x.id === id) || {};
    $('formModalTitle').textContent = id ? 'تعديل بنر' : 'إضافة بنر جديد';
    $('entityType').value = 'banner';
    $('entityId').value = id || '';
    $('entityFields').innerHTML = `
      <div class="field field-full">
        <label class="field-label">عنوان البنر *</label>
        <input type="text" class="admin-input" id="f_title" value="${esc(b.title||'')}" required placeholder="عنوان جذاب">
      </div>
      <div class="field field-full">
        <label class="field-label">النص الفرعي</label>
        <input type="text" class="admin-input" id="f_subtitle" value="${esc(b.subtitle||'')}" placeholder="وصف قصير">
      </div>
      <div class="field">
        <label class="field-label">الشارة (Tag)</label>
        <input type="text" class="admin-input" id="f_tag" value="${esc(b.tag||'')}" placeholder="مثال: عرض محدود">
      </div>
      <div class="field">
        <label class="field-label">الحالة</label>
        <select class="admin-input admin-select" id="f_active">
          <option value="true" ${b.active !== false ? 'selected' : ''}>نشط</option>
          <option value="false" ${b.active === false ? 'selected' : ''}>مخفي</option>
        </select>
      </div>
      <div class="field">
        <label class="field-label">رابط الصورة</label>
        <input type="text" class="admin-input" id="f_image" value="${esc(b.image||'')}" placeholder="https://...">
      </div>
      <div class="field">
        <label class="field-label">أو ارفع صورة</label>
        <input type="file" class="admin-input" id="f_imageFile" accept="image/*">
      </div>
    `;
    setupEntityImagePreview(b.image || '');
    getModal().show();
  }

  function openOfferForm(id) {
    const o = (data.offers || []).find(x => x.id === id) || {};
    $('formModalTitle').textContent = id ? 'تعديل عرض' : 'إضافة عرض جديد';
    $('entityType').value = 'offer';
    $('entityId').value = id || '';
    $('entityFields').innerHTML = `
      <div class="field field-full">
        <label class="field-label">عنوان العرض *</label>
        <input type="text" class="admin-input" id="f_title" value="${esc(o.title||'')}" required placeholder="مثال: عرض الصباح">
      </div>
      <div class="field field-full">
        <label class="field-label">وصف العرض</label>
        <input type="text" class="admin-input" id="f_desc" value="${esc(o.desc||'')}" placeholder="تفاصيل العرض">
      </div>
      <div class="field">
        <label class="field-label">السعر القديم</label>
        <input type="number" class="admin-input" id="f_oldPrice" value="${o.oldPrice != null ? Number(o.oldPrice) : ''}" min="0" step="0.5">
      </div>
      <div class="field">
        <label class="field-label">السعر الجديد *</label>
        <input type="number" class="admin-input" id="f_newPrice" value="${o.newPrice != null ? Number(o.newPrice) : ''}" min="0" step="0.5">
      </div>
      <div class="field">
        <label class="field-label">رابط الصورة</label>
        <input type="text" class="admin-input" id="f_image" value="${esc(o.image||'')}" placeholder="https://...">
      </div>
      <div class="field">
        <label class="field-label">أو ارفع صورة</label>
        <input type="file" class="admin-input" id="f_imageFile" accept="image/*">
      </div>
      <div class="field">
        <label class="field-label">الحالة</label>
        <select class="admin-input admin-select" id="f_active">
          <option value="true" ${o.active !== false ? 'selected' : ''}>نشط</option>
          <option value="false" ${o.active === false ? 'selected' : ''}>مخفي</option>
        </select>
      </div>
    `;
    setupEntityImagePreview(o.image || '');
    getModal().show();
  }

  function setupEntityImagePreview(url) {
    const wrap = $('entityPreviewWrap');
    const img = $('entityImagePreview');
    if (url) { img.src = url; img.classList.add('show'); wrap.style.display = 'block'; }
    else { img.src = ''; img.classList.remove('show'); wrap.style.display = 'none'; }

    // live preview on url change / file upload
    setTimeout(() => {
      const urlInput = $('f_image');
      const fileInput = $('f_imageFile');
      if (urlInput) {
        urlInput.addEventListener('input', () => {
          const v = urlInput.value.trim();
          if (v) { img.src = v; img.classList.add('show'); wrap.style.display = 'block'; }
        });
      }
      if (fileInput) {
        fileInput.addEventListener('change', () => handleFilePreview(fileInput, img, wrap, urlInput));
      }
    }, 0);
  }
  function hideEntityPreview() {
    $('entityPreviewWrap').style.display = 'none';
    $('entityImagePreview').classList.remove('show');
    $('entityImagePreview').src = '';
  }
  /* ---------- Save Entity ---------- */
  function bindEntityForm() {
    $('saveEntityBtn').addEventListener('click', saveEntity);
    // submit on enter inside form
    $('entityForm').addEventListener('submit', (e) => { e.preventDefault(); saveEntity(); });
  }

  function saveEntity() {
    const type = $('entityType').value;
    const id = $('entityId').value;
    try {
      if (type === 'product') saveProduct(id);
      else if (type === 'category') saveCategory(id);
      else if (type === 'banner') saveBanner(id);
      else if (type === 'offer') saveOffer(id);
      else return;
      saveData(data);
      getModal().hide();
      refreshAll();
      showToast('تم الحفظ بنجاح', 'success');
    } catch (err) {
      showToast(err.message || 'حدث خطأ أثناء الحفظ', 'error');
    }
  }

  function val(id) { const el = $(id); return el ? el.value.trim() : ''; }
  function checked(id) { const el = $(id); return el ? el.value === 'true' : true; }

  function saveProduct(id) {
    const name = val('f_name');
    if (!name) throw new Error('اسم المنتج مطلوب');
    const category = val('f_category');
    if (!category) throw new Error('يرجى اختيار القسم');
    const price = parseFloat(val('f_price'));
    if (isNaN(price) || price < 0) throw new Error('السعر غير صحيح');
    const payload = {
      name,
      category,
      price,
      description: val('f_description'),
      image: val('f_image') || 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=90',
      badge: val('f_badge'),
      available: checked('f_available')
    };
    if (id) {
      const idx = (data.products || []).findIndex(x => x.id === id);
      if (idx === -1) throw new Error('المنتج غير موجود');
      data.products[idx] = Object.assign({}, data.products[idx], payload);
    } else {
      payload.id = uid('p');
      data.products = data.products || [];
      data.products.push(payload);
    }
  }

  function saveCategory(id) {
    const name = val('f_name');
    if (!name) throw new Error('اسم القسم مطلوب');
    let catId = val('f_catId');
    if (!catId) catId = slugify(name) || uid('cat');
    // prevent duplicate id on create
    if (!id) {
      const exists = (data.categories || []).some(c => c.id === catId);
      if (exists) catId = catId + '_' + Math.random().toString(36).slice(2,5);
    }
    const payload = {
      name,
      icon: val('f_icon') || 'fa-mug-hot',
      order: parseInt(val('f_order'), 10) || 0
    };
    if (id) {
      const idx = (data.categories || []).findIndex(x => x.id === id);
      if (idx === -1) throw new Error('القسم غير موجود');
      data.categories[idx] = Object.assign({}, data.categories[idx], payload);
    } else {
      payload.id = catId;
      data.categories = data.categories || [];
      data.categories.push(payload);
    }
  }

  function saveBanner(id) {
    const title = val('f_title');
    if (!title) throw new Error('عنوان البنر مطلوب');
    const payload = {
      title,
      subtitle: val('f_subtitle'),
      tag: val('f_tag'),
      image: val('f_image') || 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1600&q=90',
      active: checked('f_active')
    };
    if (id) {
      const idx = (data.banners || []).findIndex(x => x.id === id);
      if (idx === -1) throw new Error('البنر غير موجود');
      data.banners[idx] = Object.assign({}, data.banners[idx], payload);
    } else {
      payload.id = uid('b');
      data.banners = data.banners || [];
      data.banners.push(payload);
    }
  }

  function saveOffer(id) {
    const title = val('f_title');
    if (!title) throw new Error('عنوان العرض مطلوب');
    const newPrice = parseFloat(val('f_newPrice'));
    if (isNaN(newPrice) || newPrice < 0) throw new Error('السعر الجديد غير صحيح');
    const oldPriceRaw = val('f_oldPrice');
    const payload = {
      title,
      desc: val('f_desc'),
      oldPrice: oldPriceRaw === '' ? 0 : parseFloat(oldPriceRaw) || 0,
      newPrice,
      image: val('f_image') || 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1200&q=90',
      active: checked('f_active')
    };
    if (id) {
      const idx = (data.offers || []).findIndex(x => x.id === id);
      if (idx === -1) throw new Error('العرض غير موجود');
      data.offers[idx] = Object.assign({}, data.offers[idx], payload);
    } else {
      payload.id = uid('o');
      data.offers = data.offers || [];
      data.offers.push(payload);
    }
  }
  /* ---------- Popup Form ---------- */
  function fillPopupForm() {
    const p = data.popup || {};
    $('popupEnabled').checked = !!p.enabled;
    $('popupTitle').value = p.title || '';
    $('popupBadge').value = p.badge || '';
    $('popupText').value = p.text || '';
    $('popupButtonText').value = p.buttonText || '';
    $('popupImage').value = p.image || '';
    setPreview($('popupImagePreview'), p.image || '');
  }

  function bindPopupForm() {
    $('popupImage').addEventListener('input', () => setPreview($('popupImagePreview'), $('popupImage').value.trim()));
    $('popupImageFile').addEventListener('change', () => handleFilePreview($('popupImageFile'), $('popupImagePreview'), null, $('popupImage')));

    $('popupForm').addEventListener('submit', (e) => {
      e.preventDefault();
      data.popup = {
        enabled: $('popupEnabled').checked,
        title: $('popupTitle').value.trim(),
        badge: $('popupBadge').value.trim(),
        text: $('popupText').value.trim(),
        buttonText: $('popupButtonText').value.trim() || 'تصفح المنيو',
        image: $('popupImage').value.trim()
      };
      saveData(data);
      renderDashboard();
      showToast('تم حفظ إعدادات النافذة المنبثقة', 'success');
    });
  }

  /* ---------- Settings Form ---------- */
  function fillSettingsForm() {
    const c = data.cafe || {};
    const t = (typeof normalizeTheme === 'function') ? normalizeTheme(data.theme) : (data.theme || {});
    data.theme = t;
    $('setName').value = c.name || '';
    $('setNameEn').value = c.nameEn || '';
    $('setTagline').value = c.tagline || '';
    $('setPhone').value = c.phone || '';
    $('setAddress').value = c.address || '';
    $('setWhatsapp').value = c.whatsapp || '';
    $('setInstagram').value = c.instagram || '';
    $('setFacebook').value = c.facebook || '';
    $('setCurrency').value = c.currency || 'ر.س';
    $('setVerse').value = c.verse || '';
    $('setVerseRef').value = c.verseRef || '';
    if ($('setVerseAudio')) $('setVerseAudio').value = c.verseAudio || '';
    if ($('setVerseAudioLabel')) $('setVerseAudioLabel').value = c.verseAudioLabel || 'استماع للآية';
    $('setLogo').value = c.logo || '';
    $('setHeroImage').value = c.heroImage || '';
    $('setHeroTitle').value = c.heroTitle || '';
    $('setHeroSubtitle').value = c.heroSubtitle || '';

    const base = (t.colors && t.colors.base) || '#4e240f';
    const accent = (t.colors && t.colors.accent) || '#fff1d4';
    if ($('setColorBase')) $('setColorBase').value = base;
    if ($('setColorBasePicker')) $('setColorBasePicker').value = base;
    if ($('setColorAccent')) $('setColorAccent').value = accent;
    if ($('setColorAccentPicker')) $('setColorAccentPicker').value = accent;
    if ($('setLogoShape')) $('setLogoShape').value = (t.logo && t.logo.shape) || 'plain';
    if ($('setLogoFrame')) $('setLogoFrame').value = String(!!(t.logo && t.logo.frame));
    if ($('setLogoNavSize')) $('setLogoNavSize').value = (t.logo && t.logo.navSize) || 72;
    if ($('setLogoHeroSize')) $('setLogoHeroSize').value = (t.logo && t.logo.heroSize) || 180;

    if ($('fbConfig') && window.LIBERTA_FB) {
      const cfg = window.LIBERTA_FB.getConfig();
      $('fbConfig').value = cfg ? JSON.stringify(cfg, null, 2) : '';
    }
    setPreview($('logoPreview'), c.logo || 'assets/logo.png', true);
    setPreview($('heroPreview'), c.heroImage || '', true);
  }

  function bindSettingsForm() {
    $('setLogo').addEventListener('input', () => setPreview($('logoPreview'), $('setLogo').value.trim() || 'assets/logo.png', true));
    $('setHeroImage').addEventListener('input', () => setPreview($('heroPreview'), $('setHeroImage').value.trim(), true));
    $('setLogoFile').addEventListener('change', () => handleFilePreview($('setLogoFile'), $('logoPreview'), null, $('setLogo'), true));
    $('setHeroImageFile').addEventListener('change', () => handleFilePreview($('setHeroImageFile'), $('heroPreview'), null, $('setHeroImage'), true));

    const syncColor = (pickerId, textId) => {
      const p = $(pickerId), t = $(textId);
      if (p && t) {
        p.addEventListener('input', () => { t.value = p.value; });
        t.addEventListener('input', () => { if(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(t.value.trim())) p.value = t.value.trim(); });
      }
    };
    syncColor('setColorBasePicker','setColorBase');
    syncColor('setColorAccentPicker','setColorAccent');

    $('settingsForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = $('setName').value.trim();
      if (!name) { showToast('اسم الكافيه مطلوب', 'error'); return; }
      data.cafe = Object.assign({}, data.cafe, {
        name,
        nameEn: $('setNameEn').value.trim(),
        tagline: $('setTagline').value.trim(),
        phone: $('setPhone').value.trim(),
        address: $('setAddress').value.trim(),
        whatsapp: $('setWhatsapp').value.trim(),
        instagram: $('setInstagram').value.trim(),
        facebook: $('setFacebook').value.trim(),
        currency: $('setCurrency').value.trim() || 'ر.س',
        verse: $('setVerse').value.trim(),
        verseRef: $('setVerseRef').value.trim(),
        verseAudio: ($('setVerseAudio')?.value || '').trim(),
        verseAudioLabel: ($('setVerseAudioLabel')?.value || '').trim() || 'استماع للآية',
        logo: $('setLogo').value.trim() || 'assets/logo.png',
        heroImage: $('setHeroImage').value.trim(),
        heroTitle: $('setHeroTitle').value.trim(),
        heroSubtitle: $('setHeroSubtitle').value.trim()
      });

      const currentTheme = (typeof normalizeTheme === 'function') ? normalizeTheme(data.theme) : (data.theme || {});
      data.theme = Object.assign({}, currentTheme, {
        dark: currentTheme.dark !== false,
        colors: {
          base: ($('setColorBase')?.value || currentTheme.colors.base || '#4e240f').trim(),
          accent: ($('setColorAccent')?.value || currentTheme.colors.accent || '#fff1d4').trim()
        },
        logo: {
          shape: $('setLogoShape')?.value || currentTheme.logo.shape || 'plain',
          frame: ($('setLogoFrame')?.value || 'false') === 'true',
          navSize: parseInt($('setLogoNavSize')?.value || currentTheme.logo.navSize || 72, 10),
          heroSize: parseInt($('setLogoHeroSize')?.value || currentTheme.logo.heroSize || 180, 10)
        }
      });
      if (typeof normalizeTheme === 'function') data.theme = normalizeTheme(data.theme);

      saveData(data);
      syncBrand();
      renderDashboard();
      showToast('تم حفظ إعدادات الكافيه', 'success');
    });
  }

  /* ---------- Helpers ---------- */
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function truncate(str, n) {
    str = String(str || '');
    return str.length > n ? str.slice(0, n) + '...' : str;
  }

  function slugify(str) {
    // basic slug: keep latin letters/numbers/dashes, else fallback to empty (caller will uid)
    return String(str || '')
      .toLowerCase()
      .trim()
      .replace(/[\s_]+/g, '-')
      .replace(/[^a-z0-9\-]/g, '')
      .replace(/\-+/g, '-')
      .replace(/^\-|\-$/g, '')
      .slice(0, 24);
  }

  let lastStorageErrorAt = 0;
  function showToast(message, type) {
    // لو الحفظ فشل بسبب المساحة، ما نعرضش رسالة نجاح كدابة بعدها مباشرة.
    if (type !== 'error' && Date.now() - lastStorageErrorAt < 1800) return;
    const wrap = $('toastWrap');
    const el = document.createElement('div');
    el.className = 'toast-msg ' + (type || '');
    const icon = type === 'error' ? 'fa-circle-exclamation' : 'fa-circle-check';
    el.innerHTML = `<i class="fa-solid ${icon}"></i><span>${esc(message)}</span>`;
    wrap.appendChild(el);
    setTimeout(() => { el.remove(); }, 3100);
  }

  function showConfirm(title, text, onYes, yesLabel) {
    $('confirmTitle').textContent = title || 'تأكيد';
    $('confirmText').textContent = text || '';
    $('confirmYesBtn').textContent = yesLabel || 'حذف';
    confirmCallback = onYes;
    bootstrap.Modal.getOrCreateInstance($('confirmModal')).show();
  }

  function setPreview(imgEl, url, forceShow) {
    if (!imgEl) return;
    if (url) {
      imgEl.src = url;
      imgEl.classList.add('show');
      imgEl.style.display = 'block';
    } else if (forceShow) {
      imgEl.src = '';
      imgEl.classList.remove('show');
      imgEl.style.display = 'none';
    } else {
      imgEl.src = '';
      imgEl.classList.remove('show');
    }
  }

  // ضغط الصور قبل تخزينها في localStorage عشان ما نملاش المساحة (الحد تقريباً 5MB).
  function compressImageFile(file, maxDim = 1400, quality = 0.72) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('قراءة الصورة فشلت'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('فك الصورة فشل'));
        img.onload = () => {
          try {
            const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
            const w = Math.max(1, Math.round((img.width || 1) * scale));
            const h = Math.max(1, Math.round((img.height || 1) * scale));
            const canvas = document.createElement('canvas');
            canvas.width = w; canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(0, 0, w, h);
              ctx.drawImage(img, 0, 0, w, h);
            }
            resolve(canvas.toDataURL('image/jpeg', quality));
          } catch (err) { reject(err); }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function handleFilePreview(fileInput, imgEl, wrap, urlInput, forceShow) {
    const file = fileInput && fileInput.files && fileInput.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('يرجى اختيار ملف صورة صالح', 'error');
      return;
    }
    const maxInput = 20 * 1024 * 1024;
    if (file.size > maxInput) {
      showToast('الصورة كبيرة جداً (الحد 20MB قبل الضغط).', 'error');
      fileInput.value = '';
      return;
    }
    try {
      const result = await compressImageFile(file);
      imgEl.src = result;
      imgEl.classList.add('show');
      if (wrap) wrap.style.display = 'block';
      if (forceShow) imgEl.style.display = 'block';
      if (urlInput) urlInput.value = result; // صورة مضغوطة جاهزة للتخزين
      showToast('تم ضغط الصورة وتجهيزها للحفظ', 'success');
    } catch (e) {
      showToast('تعذرت معالجة الصورة — جرّب صورة أخرى', 'error');
      fileInput.value = '';
    }
  }

})();



