(() => {
  "use strict";
  const DB_NAME = "istighosah-naskah";
  const STORE = "cache";
  const SOURCE_KEY = "source";
  let sourceRevision = null;

  function openDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function read(key) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const request = db.transaction(STORE, "readonly").objectStore(STORE).get(key);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
      request.addEventListener("loadend", () => db.close(), { once: true });
    });
  }

  async function write(key, value) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, "readwrite");
      transaction.objectStore(STORE).put(value, key);
      transaction.oncomplete = () => { db.close(); resolve(); };
      transaction.onerror = () => { db.close(); reject(transaction.error); };
      transaction.onabort = () => { db.close(); reject(transaction.error); };
    });
  }

  async function getManifestRevision() {
    if (!("caches" in window)) return null;
    try {
      const url = new URL(window.PATH.serviceWorker.reload.manifest, window.PATH_ROOT).href;
      const response = await caches.match(url);
      if (!response) return null;
      const manifest = await response.json();
      return manifest[window.PATH.data.naskah] || null;
    } catch { return null; }
  }

  async function loadSource() {
    const revision = await getManifestRevision();
    const saved = await read(SOURCE_KEY).catch(() => null);
    if (saved && (!revision || saved.revision === revision)) {
      sourceRevision = saved.revision || revision;
      return saved.data;
    }
    const response = await fetch(new URL(window.PATH.data.naskah, window.PATH_ROOT));
    if (!response.ok) {
      if (response.status === 504) {
        throw new Error('Naskah belum tersedia di cache lokal. Saat online, jalankan Reload Data.');
      }
      throw new Error(`Naskah gagal dimuat (${response.status})`);
    }
    const data = await response.json();
    sourceRevision = revision || null;
    await write(SOURCE_KEY, { data, revision: sourceRevision }).catch(error => {
      console.warn("Cache naskah tidak dapat disimpan:", error);
    });
    return data;
  }

  async function getRender(key) {
    return read("render:" + key).catch(() => null);
  }

  async function saveRender(key, html) {
    return write("render:" + key, html).catch(error => {
      console.warn("Cache hasil naskah tidak dapat disimpan:", error);
    });
  }

  window.IstighosahNaskahCache = {
    loadSource,
    getRender,
    saveRender,
    getSourceRevision: () => sourceRevision
  };
})();