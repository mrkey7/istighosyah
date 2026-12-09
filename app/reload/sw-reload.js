// Reload Data memakai cache sementara agar cache aktif tetap aman jika proses gagal.
let RELOAD_MANIFEST_URL;

self.addEventListener('message', event => {
  if (event.data?.type !== 'RELOAD_DATA') return;
  const port = event.ports?.[0];
  const mode = event.data.mode === 'all' ? 'all' : 'needed';

  event.waitUntil((async () => {
    let stagingName = '';
    let activated = false;
    let pointerSwitched = false;
    let previousPointerValue = null;
    let previousName = '';
    const controller = new AbortController();
    const reloadTimeout = setTimeout(() => controller.abort(), 170000);

    try {
      const pathConfig = await getPathConfig();
      RELOAD_MANIFEST_URL = new URL(pathConfig.serviceWorker.reload.manifest,self.registration.scope).href;
      const files = await getPrecacheFiles(controller.signal);
      // Simpan kondisi pointer asli agar transaksi dapat di-rollback
      // persis seperti sebelum Reload Data, termasuk jika pointer awal invalid.
      const metaCache = await caches.open(META_CACHE);
      const previousPointer = await metaCache.match(ACTIVE_CACHE_KEY);
      previousPointerValue = previousPointer ? (await previousPointer.text()).trim() : null;

      previousName = await getActiveCacheName();
      const cacheKeys = await caches.keys();
      const hasPrevious = cacheKeys.includes(previousName);
      const previous = hasPrevious ? await caches.open(previousName) : null;

      let skipFolders = [];
      let skipExtensions = [];
      const configUrl = new URL(pathConfig.data.reload,self.registration.scope).href;
      const configResponse = await fetch(new Request(configUrl, {
        cache: 'no-store',
        signal: controller.signal
      }));
      if (!configResponse.ok) throw new Error(`Konfigurasi Reload Data gagal dimuat (${configResponse.status}).`);
      const reloadConfig = await configResponse.json();
      if (mode === 'needed') {
        if (Array.isArray(reloadConfig.skipFolders)) skipFolders = reloadConfig.skipFolders;
        if (Array.isArray(reloadConfig.skipExtensions)) skipExtensions = reloadConfig.skipExtensions;
      }
      const infoFiles = new Set(Array.isArray(reloadConfig.infoFiles) ? reloadConfig.infoFiles : []);

      function isSkippedPath(path) {
        const normalized = String(path).split('/').filter(Boolean).join('/').toLowerCase();
        if (skipFolders.some(value => {
          const folder = String(value || '').split('/').filter(Boolean).join('/').toLowerCase();
          return folder && (normalized === folder || normalized.startsWith(folder + '/'));
        })) return true;
        return skipExtensions.some(value => {
          let extension = String(value || '').trim().toLowerCase();
          if (!extension) return false;
          if (!extension.startsWith('.')) extension = '.' + extension;
          return normalized.endsWith(extension);
        });
      }

      let oldManifest = null;
      if (previous) {
        const saved = await previous.match(RELOAD_MANIFEST_URL);
        if (saved) {
          try { oldManifest = await saved.json(); } catch {}
        }
      }

      // Jika manifest belum tersedia, pilihan incremental otomatis menjadi unduhan penuh.
      const canCompare = mode === 'needed' && previous && oldManifest && typeof oldManifest === 'object';
      stagingName = `${CACHE_PREFIX}stage-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const staging = await caches.open(stagingName);

      // Salin cache lama terlebih dahulu. Cache aktif tidak pernah disentuh selama proses.
      if (previous) {
        for (const request of await previous.keys()) {
          const response = await previous.match(request);
          if (response) await staging.put(request, response);
        }
      }

      const currentUrls = new Set(files.map(file => new URL(file.path, self.registration.scope).href));
      // Singkirkan file yang sudah dihapus dari repository.
      for (const request of await staging.keys()) {
        const url = new URL(request.url);
        const isManagedFile = url.origin === self.location.origin &&
          (url.pathname === new URL(pathConfig.serviceWorker.reload.include[0],self.registration.scope).pathname ||
           url.pathname.startsWith(new URL(pathConfig.serviceWorker.reload.include[1],self.registration.scope).pathname));
        if (isManagedFile && !currentUrls.has(request.url)) await staging.delete(request);
      }

      const total = files.length;
      let current = 0;
      let downloaded = 0;
      let ignored = 0;
      const newManifest = {};
      let infoFilesChanged = false;

      port?.postMessage({ progress: true, current, total, downloaded, ignored, path: '', message: 'Memeriksa perubahan file…' });

      for (const file of files) {
        const url = new URL(file.path, self.registration.scope).href;
        const cached = await staging.match(url);
        const isNaskah = file.path === pathConfig.data.naskah;
        const skippedByRule = canCompare && mode === 'needed' && !isNaskah && isSkippedPath(file.path) && cached;
        const sameContent = Boolean(oldManifest && oldManifest[file.path] === file.sha && cached);
        const unchanged = canCompare && sameContent;
        if (infoFiles.has(file.path) && !sameContent) infoFilesChanged = true;
        const shouldKeep = mode === 'needed' && cached && (skippedByRule || unchanged);

        if (shouldKeep) {
          ignored++;
          newManifest[file.path] = oldManifest[file.path] || file.sha;
          current++;
          port?.postMessage({
            progress: true, current, total, downloaded, ignored,
            path: file.path, status: skippedByRule ? 'Dipertahankan (aturan)' : 'Tidak berubah',
            message: 'File tetap menggunakan cache lokal.'
          });
          continue;
        }

        port?.postMessage({ progress: true, current, total, downloaded, ignored, path: file.path, message: 'Mengunduh file…' });
        const response = await fetch(new Request(url, {
          cache: 'no-store',
          signal: controller.signal
        }));
        if (!response.ok) throw new Error(`Unduhan gagal: ${file.path} (${response.status})`);
        await staging.put(url, response);
        newManifest[file.path] = file.sha;
        current++;
        downloaded++;
        port?.postMessage({
          progress: true, current, total, downloaded, ignored,
          path: file.path, status: 'Diunduh', message: 'File berhasil diperbarui.'
        });
      }

      const previousInfo = oldManifest?._meta || {};
      const infoFileHashes = {};
      for (const path of infoFiles) {
        const match = files.find(file => file.path === path);
        if (match) infoFileHashes[path] = match.sha;
      }
      newManifest._meta = {
        lastUpdated: infoFilesChanged ? new Date().toISOString() : (previousInfo.lastUpdated || null),
        files: infoFileHashes
      };

      // Manifest ditulis terakhir dan hanya di cache sementara.
      await staging.put(RELOAD_MANIFEST_URL, new Response(JSON.stringify(newManifest), {
        headers: { 'Content-Type': 'application/json; charset=utf-8' }
      }));

      for (const file of files) {
        const url = new URL(file.path, self.registration.scope).href;
        if (!(await staging.match(url))) throw new Error(`Verifikasi cache gagal: ${file.path}`);
      }

      // Alihkan pointer cache aktif, lalu verifikasi kembali melalui jalur
      // pembacaan yang sama dengan fetch handler.
      await setActiveCacheName(stagingName);
      pointerSwitched = true;
      const confirmedName = await getActiveCacheName();
      if (confirmedName !== stagingName) {
        throw new Error('Cache aktif tidak berpindah ke hasil Reload Data.');
      }
      const confirmedCache = await caches.open(confirmedName);
      for (const file of files) {
        const url = new URL(file.path, self.registration.scope).href;
        if (!(await confirmedCache.match(url))) {
          throw new Error(`Verifikasi cache aktif gagal: ${file.path}`);
        }
      }
      activated = true;

      try {
        const keys = await caches.keys();
        await Promise.all(keys
          .filter(key => key.startsWith(CACHE_PREFIX) && key !== stagingName)
          .map(key => caches.delete(key)));
      } catch (error) {
        console.warn('Cache lama belum berhasil dibersihkan:', error);
      }

      clearTimeout(reloadTimeout);
      port?.postMessage({
        ok: true, total, downloaded, ignored, mode,
        message: mode === 'all'
          ? `Berhasil mengunduh ulang ${downloaded} file.`
          : `Selesai: ${downloaded} file diunduh, ${ignored} file dipertahankan.`
      });
    } catch (error) {
      clearTimeout(reloadTimeout);

      // Jika pointer sudah dipindahkan, kembalikan ke kondisi sebelumnya
      // sebelum menghapus staging. Jangan pernah menghapus cache yang masih
      // ditunjuk sebagai cache aktif.
      if (pointerSwitched && !activated) {
        try {
          const metaCache = await caches.open(META_CACHE);
          const keys = await caches.keys();

          if (previousPointerValue && keys.includes(previousPointerValue)) {
            await setActiveCacheName(previousPointerValue);
          } else {
            await metaCache.delete(ACTIVE_CACHE_KEY);
          }
        } catch (rollbackError) {
          console.error('Rollback pointer cache gagal:', rollbackError);
        }
      }

      if (stagingName && !activated) {
        try {
          const activeName = await getActiveCacheName();
          if (activeName !== stagingName) await caches.delete(stagingName);
          else console.error('Cache staging dipertahankan karena masih menjadi cache aktif.');
        } catch (cleanupError) {
          console.error('Pembersihan cache staging gagal:', cleanupError);
        }
      }

      console.error('Reload Data gagal:', error);
      port?.postMessage({ ok: false, message: 'Reload Data gagal. Cache sebelumnya dipertahankan jika masih tersedia.' });
    }
  })());
});
