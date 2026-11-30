(() => {
  async function init({ panel, createAction, showDialog, showNotice }) {
    const [rulesResponse, configResponse] = await Promise.all([
      fetch(new URL(window.PATH.data.settings, window.PATH_ROOT)),
      fetch(new URL(window.PATH.data.reload, window.PATH_ROOT))
    ]);
    if (!rulesResponse.ok) throw new Error(`Konfigurasi menu gagal dimuat (${rulesResponse.status})`);
    if (!configResponse.ok) throw new Error(`Konfigurasi Reload Data gagal dimuat (${configResponse.status})`);
    const [rules, config] = await Promise.all([
      rulesResponse.json(),
      configResponse.json()
    ]);
    const item = rules.katalog?.find(entry => entry.id === 'rel');
    const tooltip = rules.parameter?.popupInfo?.rel || config.popupInfo || '';
    const reloadButton = createAction(panel, item?.nama || 'Reload Data', 'rel', reloadData);
    if (tooltip) {
      reloadButton.dataset.tooltip = tooltip;
      reloadButton.setAttribute('aria-label', tooltip);
    }

    function showReloadProgress(detailed = false, mode = 'needed') {
      document.getElementById('istighosah-dialog')?.remove();

      const overlay = document.createElement('div');
      overlay.id = 'istighosah-dialog';
      overlay.innerHTML = `
        <section class="dialog-card reload-progress-card${detailed ? " reload-progress-card--detailed" : ""}" role="dialog" aria-modal="true" aria-live="polite">
          <p class="dialog-message reload-progress-title">Reload Data sedang berlangsung</p>
          <div class="reload-progress-track"><div class="reload-progress-fill"></div></div>
          <div class="reload-progress-meta"><strong class="reload-progress-status">0%</strong></div>
          <div class="reload-progress-counts"${detailed ? "" : " hidden"}>Total: 0 file · Diunduh: 0 · Diabaikan: 0</div>
          <div class="reload-progress-detail"${detailed ? " hidden" : ""} aria-live="polite">Menyiapkan proses…</div>
          <div class="reload-progress-files"${detailed ? "" : " hidden"} aria-live="polite"></div>
          <button type="button" class="dialog-primary reload-return" disabled>Kembali ke halaman utama</button>
        </section>`;

      if (!document.getElementById('istighosah-reload-progress-style')) {
        const style = document.createElement('style');
        style.id = 'istighosah-reload-progress-style';
        style.textContent = `
          #istighosah-dialog .reload-progress-card { width:min(100%,${detailed ? 680 : 390}px); }
          #istighosah-dialog:has(.reload-progress-card--detailed) {
            place-items:start center;
            overflow-y:auto;
          }
          #istighosah-dialog .reload-progress-card--detailed {
            display:flex;
            flex-direction:column;
            max-height:calc(100dvh - 40px);
          }
          #istighosah-dialog .reload-progress-title { margin:0; font-weight:700; text-align:center; }
          #istighosah-dialog .reload-progress-track { height:9px; margin-top:22px; border-radius:99px; overflow:hidden; background:var(--menu-border,#ddd); }
          #istighosah-dialog .reload-progress-fill { width:0; height:100%; border-radius:inherit; background:var(--control-accent,#2457c5); transition:width .2s ease; }
          #istighosah-dialog .reload-progress-meta { display:flex; justify-content:center; margin-top:10px; color:var(--menu-fg,#222); font:700 13px Arial,sans-serif; }
          #istighosah-dialog .reload-progress-counts { margin-top:9px; color:var(--menu-fg,#222); font:12px Arial,sans-serif; text-align:center; font-variant-numeric:tabular-nums; }
          #istighosah-dialog .reload-progress-detail { margin-top:9px; max-height:92px; overflow:auto; color:var(--menu-muted,#666); font:12px/1.5 Arial,sans-serif; overflow-wrap:anywhere; text-align:left; }
          #istighosah-dialog .reload-progress-files { display:grid; gap:5px; margin-top:10px; min-height:0; flex:1 1 auto; overflow-y:auto; overscroll-behavior:contain; padding:8px; border:1px solid var(--menu-border,#ddd); border-radius:5px; text-align:left; }
          #istighosah-dialog .reload-progress-file { display:grid; grid-template-columns:28px minmax(0,1fr) auto; align-items:start; gap:10px; font:12px/1.4 Arial,sans-serif; }\n          #istighosah-dialog .reload-progress-file-number { color:var(--menu-muted,#666); text-align:right; font-variant-numeric:tabular-nums; }
          #istighosah-dialog .reload-progress-file-name { min-width:0; overflow-wrap:anywhere; color:var(--menu-fg,#222); }
          #istighosah-dialog .reload-progress-file-status { flex:0 0 auto; color:var(--menu-muted,#666); white-space:nowrap; }
          #istighosah-dialog .reload-return { display:block; width:100%; margin-top:22px; }
          #istighosah-dialog .reload-return:disabled { opacity:.45; cursor:default; }
        `;
        document.head.appendChild(style);
      }

      document.body.appendChild(overlay);
      const button = overlay.querySelector('.reload-return');
      const fileList = overlay.querySelector('.reload-progress-files');
      button.addEventListener('click', () => {
        overlay.remove();
        // Kembali ke URL induk aplikasi tanpa parameter sementara Reload Data.
        window.location.replace(window.PATH_ROOT);
      });

      return {
        update(data) {
          const total = Number(data.total) || 0;
          const current = Number(data.current) || 0;
          const percent = total > 0 ? Math.min(100, Math.round(current / total * 100)) : 0;
          overlay.querySelector('.reload-progress-title').textContent = mode === 'all' ? 'Mengunduh semua file' : 'Memeriksa file yang dibutuhkan';
          overlay.querySelector('.reload-progress-status').textContent = `${percent}%`;
          overlay.querySelector('.reload-progress-fill').style.width = `${percent}%`;
          overlay.querySelector('.reload-progress-counts').textContent =
            `Total: ${total} file · Diunduh: ${Number(data.downloaded) || 0} · Diabaikan: ${Number(data.ignored) || 0}`;
          if (!detailed && data.message) {
            overlay.querySelector('.reload-progress-detail').textContent = data.message;
          }
          if (detailed && data.path && data.status) {
            const row = document.createElement('div');
            row.className = 'reload-progress-file';
            const number = document.createElement('span');
            number.className = 'reload-progress-file-number';
            number.textContent = String(current);
            const name = document.createElement('span');
            name.className = 'reload-progress-file-name';
            name.textContent = data.path;
            const state = document.createElement('span');
            state.className = 'reload-progress-file-status';
            state.textContent = data.status;
            row.append(number, name, state);
            fileList.appendChild(row);
            fileList.scrollTop = fileList.scrollHeight;
          }
        },
        finish(ok) {
          overlay.querySelector('.reload-progress-title').textContent = ok ? 'Reload Data berhasil' : 'Reload Data gagal. Data lama tetap digunakan';
          overlay.querySelector('.reload-progress-status').textContent = ok ? '100%' : 'Gagal';
          if (ok) overlay.querySelector('.reload-progress-fill').style.width = '100%';
          button.disabled = false;
        }
      };
    }

    function isLocalEnvironment() {
      const host = window.location.hostname.toLowerCase();

      if (
        host === 'localhost' ||
        host.endsWith('.localhost') ||
        host === '127.0.0.1' ||
        host === '::1' ||
        host === '[::1]' ||
        host.endsWith('.local')
      ) return true;

      // Server pengembangan yang diakses dari perangkat lain melalui LAN.
      const ipv4 = host.split('.').map(Number);
      if (ipv4.length === 4 && ipv4.every(part => Number.isInteger(part) && part >= 0 && part <= 255)) {
        return ipv4[0] === 10 ||
          (ipv4[0] === 192 && ipv4[1] === 168) ||
          (ipv4[0] === 172 && ipv4[1] >= 16 && ipv4[1] <= 31);
      }

      return false;
    }

    async function reloadData() {
      // Di server lokal, muat ulang halaman langsung dari server pengembangan.
      // Jangan menjalankan alur manifest/GitHub API milik GitHub Pages.
      if (isLocalEnvironment()) {
        window.location.reload();
        return;
      }

      // Sinkronisasi repository saat ini hanya didukung pada GitHub Pages.
      // Jangan melakukan pemeriksaan Service Worker/jaringan pada host lain.
      if (!window.location.hostname.toLowerCase().endsWith('.github.io')) {
        showNotice('Reload Data hanya tersedia saat aplikasi dibuka melalui GitHub Pages.');
        return;
      }

      // Periksa koneksi sebelum konfirmasi dan sebelum menghubungi Service Worker.
      if (!navigator.onLine) {
        showNotice('Reload Data tidak dapat dilanjutkan karena perangkat sedang offline.', 'offline');
        return;
      }

      const mode = await showDialog(
        'Pilih data yang akan dimuat ulang:',
        [
          { label: 'Semua data', value: 'all' },
          { label: 'Hanya yang dibutuhkan', value: 'needed' }
        ]
      );
      if (!mode) return;

      if (!('serviceWorker' in navigator)) {
        showNotice('Browser tidak mendukung Service Worker. Reload Data tidak dapat dijalankan.');
        return;
      }

      let registration;
      try {
        // Satu jalur pembaruan bersama untuk PC dan Android:
        // periksa worker dan importScripts terbaru, tunggu aktif, lalu pastikan
        // halaman sudah dikendalikan worker yang baru.
        registration = await window.IstighosahDocumentCore.updateServiceWorker();
      } catch (error) {
        showNotice(`Pembaruan Service Worker gagal: ${error.message || error}. Data lama tetap dipertahankan.`);
        return;
      }

      const worker = registration?.active;
      if (!worker) {
        showNotice('Service Worker belum aktif. Coba muat ulang halaman lalu ulangi Reload Data.');
        return;
      }

      const progress = showReloadProgress(config.reloadDataDetailed === 1, mode);
      const channel = new MessageChannel();
      const timeout = setTimeout(() => {
        progress.finish(false);
        channel.port1.close();
      }, 180000);

      channel.port1.onmessage = event => {
        const data = event.data || {};
        if (data.progress) {
          progress.update(data);
          return;
        }
        clearTimeout(timeout);
        if (data.total !== undefined) {
          progress.update({
            current: data.total,
            total: data.total,
            downloaded: data.downloaded,
            ignored: data.ignored
          });
        }
        progress.finish(Boolean(data.ok));
        channel.port1.close();
      };

      worker.postMessage({ type: 'RELOAD_DATA', mode }, [channel.port2]);
    }

  }

  window.IstighosahReload = { init };
})();
