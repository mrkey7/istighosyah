// Update marker: recover missing cache entries from network
const CACHE_NAME = 'istighosah-static-v25';
const CACHE_PREFIX = 'istighosah-static-';
const META_CACHE = 'istighosah-cache-meta-v1';
const ACTIVE_CACHE_KEY = new URL('__istighosah_cache__/active', self.registration?.scope || self.location.href).href;

const PATH_CONFIG_URL = new URL('app/path.json', self.registration.scope).href;
const PRECACHE_MANIFEST_URL = new URL('app/precache-manifest.json', self.registration.scope).href;
let pathConfig;


// Daftar cache diambil dari seluruh file dalam app/ dan index.html di root.
async function getPathConfig() {
  if (pathConfig) return pathConfig;
  const cached = await caches.match(PATH_CONFIG_URL);
  const response = cached || await fetch(PATH_CONFIG_URL, { cache: 'no-store' });
  if (!response.ok) throw new Error('path.json tidak dapat dimuat.');
  pathConfig = await response.json();
  return pathConfig;
}

async function getRepositoryTreeUrl(signal) {
  const scope = new URL(self.registration.scope);
  const host = scope.hostname.toLowerCase();

  // GitHub API hanya dipakai pada GitHub Pages. Server lokal tidak memakai
  // endpoint repository sehingga konfigurasi pengembangan tetap mandiri.
  if (!host.endsWith('.github.io')) {
    throw new Error('Pembaruan repository hanya tersedia melalui GitHub Pages.');
  }

  const owner = host.slice(0, -'.github.io'.length);
  const repo = scope.pathname.split('/').filter(Boolean)[0];
  if (!owner || !repo) {
    throw new Error('Identitas owner/repository GitHub Pages tidak dapat dibaca dari URL aplikasi.');
  }

  // Endpoint /pages dapat mengembalikan 404 meskipun situs Pages aktif,
  // khususnya ketika deployment menggunakan GitHub Actions. Metadata repo
  // tetap menyediakan default_branch yang dapat dipakai untuk membaca Git Tree.
  const repositoryUrl = `https://api.github.com/repos/${owner}/${repo}`;
  const repositoryResponse = await fetch(repositoryUrl, {
    cache: 'no-store',
    signal
  });
  if (!repositoryResponse.ok) {
    throw new Error(`Metadata repository gagal dimuat (${repositoryResponse.status}).`);
  }

  const repository = await repositoryResponse.json();
  const branch = repository.default_branch;
  if (!branch) {
    throw new Error('Default branch repository tidak ditemukan.');
  }

  return `https://api.github.com/repos/${owner}/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`;
}

async function getPrecacheFiles(signal) {
  pathConfig = await getPathConfig();
  const treeUrl = await getRepositoryTreeUrl(signal);
  const response = await fetch(treeUrl, {
    cache: 'no-store',
    signal
  });
  if (!response.ok) {
    throw new Error(`Gagal mengambil daftar file GitHub (${response.status}).`);
  }

  const data = await response.json();
  if (data.truncated || !Array.isArray(data.tree)) {
    throw new Error('Daftar file GitHub tidak lengkap.');
  }

  const files = data.tree
    .filter(item => item.type === 'blob' && (
      pathConfig.serviceWorker.precache.include.some(prefix => item.path === prefix || item.path.startsWith(prefix)) && !(pathConfig.serviceWorker.precache.exclude || []).some(prefix => item.path.startsWith(prefix))
    ))
    .map(item => ({ path: item.path, sha: item.sha }));

  if (!files.some(file => file.path === pathConfig.entry.index) ||
      !files.some(file => file.path.startsWith(pathConfig.serviceWorker.precache.include.find(prefix => prefix.endsWith('/')) || 'app/')) ||
      files.some(file => !file.sha)) {
    throw new Error('Daftar file app/ atau index.html tidak lengkap.');
  }

  return files;
}

async function getPrecacheUrls(signal) {
  // Instalasi awal memakai manifest lokal, bukan GitHub API.
  const response = await fetch(PRECACHE_MANIFEST_URL, {
    cache: 'no-store',
    signal
  });
  if (!response.ok) throw new Error(`Manifest cache gagal dimuat (${response.status}).`);
  const manifest = await response.json();
  if (!Array.isArray(manifest.files) || !manifest.files.length) {
    throw new Error('Daftar file precache tidak valid.');
  }

  const files = [...new Set([...manifest.files, 'app/precache-manifest.json'])];
  if (!files.includes('index.html') || !files.includes('app/path.json')) {
    throw new Error('Manifest precache tidak memuat file inti aplikasi.');
  }
  return files;
}

async function getActiveCacheName() {
  const meta = await caches.open(META_CACHE);
  const saved = await meta.match(ACTIVE_CACHE_KEY);
  if (saved) {
    const name = (await saved.text()).trim();
    if (name && (await caches.keys()).includes(name)) return name;
  }
  return CACHE_NAME;
}

async function setActiveCacheName(name) {
  const meta = await caches.open(META_CACHE);
  await meta.put(ACTIVE_CACHE_KEY, new Response(name));
}

self.addEventListener('install', event => {
  // Cache inti harus lengkap sebelum worker baru boleh menggantikan worker lama.
  // Manifest berada di repository sehingga instalasi tidak perlu GitHub API.
  event.waitUntil((async () => {
    const urls = await getPrecacheUrls();
    const cache = await caches.open(CACHE_NAME);
    const previousName = await getActiveCacheName();
    const keys = await caches.keys();

    // Migrasikan seluruh isi cache aktif ke cache versi worker ini.
    // Cache aktif bisa berupa cache staging hasil Reload Data; karena itu
    // isinya harus menimpa salinan lama, bukan hanya mengisi file yang hilang.
    if (previousName !== CACHE_NAME && keys.includes(previousName)) {
      const previous = await caches.open(previousName);
      for (const request of await previous.keys()) {
        const response = await previous.match(request);
        if (response) await cache.put(request, response);
      }
    }

    const requests = urls.map(path => new Request(new URL(path, self.registration.scope), {
      cache: 'reload'
    }));
    const missing = [];
    for (const request of requests) {
      if (!(await cache.match(request, { ignoreSearch: true }))) missing.push(request);
    }
    if (missing.length) await cache.addAll(missing);

    for (const request of requests) {
      if (!(await cache.match(request, { ignoreSearch: true }))) {
        throw new Error(`Verifikasi precache gagal: ${request.url}`);
      }
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    // Install sudah memigrasikan cache aktif ke CACHE_NAME jika diperlukan.
    // Karena itu CACHE_NAME menjadi sumber aktif untuk versi worker ini.
    const keysBeforeCleanup = await caches.keys();
    if (!keysBeforeCleanup.includes(CACHE_NAME)) {
      throw new Error(`Cache versi worker tidak ditemukan: ${CACHE_NAME}`);
    }
    await setActiveCacheName(CACHE_NAME);
    await self.clients.claim();

    // Hapus cache lama hanya setelah pointer aktif berhasil diarahkan ke
    // cache versi worker yang sudah diverifikasi saat proses install.
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map(key => caches.delete(key)));
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // BrowserSync/local server: jangan gunakan cache PWA saat pengembangan.
  const rawHost = url.hostname.toLowerCase();
  const host = rawHost.startsWith('[') && rawHost.endsWith(']')
    ? rawHost.slice(1, -1)
    : rawHost;
  const ipv4Parts = host.split('.');
  const isIPv4 = ipv4Parts.length === 4 && ipv4Parts.every(part =>
    part.length > 0 &&
    [...part].every(char => char >= '0' && char <= '9') &&
    Number(part) <= 255
  );
  const isPrivateIPv4 = isIPv4 && (
    ipv4Parts[0] === '10' ||
    (ipv4Parts[0] === '192' && ipv4Parts[1] === '168') ||
    (ipv4Parts[0] === '172' && Number(ipv4Parts[1]) >= 16 && Number(ipv4Parts[1]) <= 31)
  );
  const isLocalDevelopmentHost =
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host.endsWith('.local') ||
    isPrivateIPv4;
  if (isLocalDevelopmentHost) return;

  // Operasi normal selalu cache-first dan tidak pernah menghubungi jaringan.
  event.respondWith((async () => {
    const cacheName = await getActiveCacheName();
    const cache = await caches.open(cacheName);
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;

    // Navigasi ke alamat utama dapat berupa "/" sementara file yang diprecache
    // bernama "index.html". Sajikan index.html dari cache untuk alamat root saja.
    if (request.mode === 'navigate') {
      const scopeUrl = new URL(self.registration.scope);
      const isRootNavigation =
        url.pathname.replace(/\/$/, '') === scopeUrl.pathname.replace(/\/$/, '');
      if (isRootNavigation) {
        // Fallback navigasi hanya membaca konfigurasi yang sudah tersimpan.
        // Jangan memicu fetch path.json ketika cache tidak lengkap.
        const cachedConfig = await cache.match(PATH_CONFIG_URL);
        if (cachedConfig) {
          const config = await cachedConfig.json();
          const indexUrl = new URL(config.entry.index, self.registration.scope).href;
          const cachedIndex = await cache.match(indexUrl, { ignoreSearch: true });
          if (cachedIndex) return cachedIndex;
        }
      }
    }

    // Mode normal sepenuhnya cache-only. Tidak ada fallback jaringan;
    // pembaruan file hanya dilakukan melalui perintah Reload Data.
    return new Response('File belum tersedia di cache lokal. Jalankan Reload Data saat online.', {
      status: 504,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  })());
});

// Bootstrap worker: importScripts harus sinkron sebelum event diproses.
importScripts('./app/reload/sw-reload.js');
