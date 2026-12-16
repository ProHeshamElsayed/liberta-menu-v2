/* Liberta Cafe - Firebase realtime sync (compat SDK) */
(function () {
  'use strict';
  var CFG_KEY = 'liberta_firebase_config';
  var MAIN = 'menu/main';
  var app = null, db = null, unsubMain = null, unsubProducts = null;
  var cachedMain = null, cachedProducts = [];

  function getConfig() {
    try { return JSON.parse(localStorage.getItem(CFG_KEY) || 'null'); }
    catch (e) { return null; }
  }

  function saveConfig(cfg) {
    localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
  }

  function init() {
    if (!window.firebase) return false;
    if (!getConfig()) return false;
    if (app) return true;
    try {
      app = firebase.initializeApp(getConfig());
      db = app.firestore();
      return true;
    } catch (e) {
      console.warn('Firebase init failed', e);
      return false;
    }
  }

  // المنتجات في مستندات منفصلة عشان ما نكسرش حد الـ 1MB بتاع Firestore.
  function push(data) {
    if (!init()) return Promise.resolve(false);
    try {
      var mainRef = db.doc(MAIN);
      var main = Object.assign({}, data);
      delete main.__savedAt;
      delete main.products;
      main.productIds = (data.products || []).map(function (p) { return p.id; });
      main.__cloudAt = Date.now();

      var productsRef = mainRef.collection('products');
      var batch = db.batch();
      batch.set(mainRef, main);

      var ids = {};
      (data.products || []).forEach(function (p) {
        ids[String(p.id)] = true;
        batch.set(productsRef.doc(String(p.id)), p);
      });

      return productsRef.get().then(function (snap) {
        snap.forEach(function (doc) {
          if (!ids[doc.id]) batch.delete(doc.ref);
        });
        return batch.commit();
      }).then(function () { return true; })
        .catch(function (e) { console.warn('Firebase push failed', e); return false; });
    } catch (e) {
      console.warn('Firebase push failed', e);
      return Promise.resolve(false);
    }
  }

  function emit(onData) {
    if (!cachedMain || !onData) return;
    var d = Object.assign({}, cachedMain);
    var ids = cachedMain.productIds || [];
    var list = ids.map(function (id) {
      return cachedProducts.find(function (p) { return p.id === id; });
    }).filter(Boolean);
    d.products = list.length ? list : (cachedMain.products || []);
    onData(d);
  }

  function watch(onData) {
    if (!init()) return;
    if (unsubMain) { unsubMain(); unsubMain = null; }
    if (unsubProducts) { unsubProducts(); unsubProducts = null; }
    try {
      var mainRef = db.doc(MAIN);
      unsubMain = mainRef.onSnapshot(function (snap) {
        if (snap.exists) { cachedMain = snap.data(); emit(onData); }
      }, function (e) { console.warn('Firebase watch failed', e); });
      unsubProducts = mainRef.collection('products').onSnapshot(function (snap) {
        cachedProducts = [];
        snap.forEach(function (doc) { cachedProducts.push(doc.data()); });
        emit(onData);
      }, function (e) { console.warn('Firebase watch failed', e); });
    } catch (e) { console.warn('Firebase watch failed', e); }
  }

  function setupLink() {
    var cfg = getConfig();
    if (!cfg) return '';
    var encoded = btoa(unescape(encodeURIComponent(JSON.stringify(cfg))));
    return location.origin + location.pathname + '?fbsetup=' + encodeURIComponent(encoded);
  }

  function consumeSetup() {
    var m = location.search.match(/[?&]fbsetup=([^&]+)/);
    if (!m) return false;
    try {
      var cfg = JSON.parse(decodeURIComponent(escape(atob(decodeURIComponent(m[1])))));
      if (!cfg || !cfg.projectId) return false;
      saveConfig(cfg);
      history.replaceState({}, '', location.pathname);
      return true;
    } catch (e) {
      console.warn('Firebase setup link invalid', e);
      return false;
    }
  }

  window.LIBERTA_FB = {
    getConfig: getConfig,
    saveConfig: saveConfig,
    init: init,
    push: push,
    watch: watch,
    setupLink: setupLink,
    consumeSetup: consumeSetup,
    KEY: CFG_KEY
  };
})();
