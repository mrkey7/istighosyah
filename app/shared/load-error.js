(() => {
  "use strict";

  function show(error) {
    document.getElementById("istighosah-load-error")?.remove();

    const overlay = document.createElement("div");
    overlay.id = "istighosah-load-error";
    overlay.className = "load-error-overlay";
    overlay.setAttribute("role", "alert");

    const panel = document.createElement("section");
    panel.className = "load-error-panel";

    const title = document.createElement("h2");
    title.textContent = "Data belum dapat dimuat";

    const message = document.createElement("p");
    message.className = "load-error-message";
    message.textContent = error?.message || String(error || "Terjadi kesalahan yang tidak diketahui.");

    const status = document.createElement("p");
    status.className = "load-error-status";
    status.setAttribute("aria-live", "polite");

    const button = document.createElement("button");
    button.type = "button";
    button.className = "load-error-button";
    button.textContent = "Reload Data";

    panel.append(title, message, status, button);
    overlay.appendChild(panel);
    document.body.appendChild(overlay);

    button.addEventListener("click", async () => {
      const host = location.hostname.toLowerCase();
      const isLocal = host === "localhost" || host.endsWith(".localhost") ||
        host === "127.0.0.1" || host === "::1" || host === "[::1]" ||
        host.endsWith(".local") ||
        (/^(10|192\.168)\./.test(host)) ||
        (/^172\.(1[6-9]|2\d|3[01])\./.test(host));

      if (isLocal) {
        status.textContent = "Memuat ulang halaman lokal…";
        button.disabled = true;
        location.reload();
        return;
      }

      if (!host.endsWith(".github.io")) {
        status.textContent = "Reload Data hanya tersedia melalui GitHub Pages. Silakan buka aplikasi dari alamat resminya.";
        return;
      }

      if (!navigator.onLine) {
        status.textContent = "Perangkat sedang offline. Hubungkan ke internet lalu coba lagi.";
        return;
      }

      button.disabled = true;
      button.textContent = "Memulai…";
      status.textContent = "Menghubungkan ke GitHub dan memeriksa pembaruan…";

      try {
        if (!("serviceWorker" in navigator)) {
          throw new Error("Browser tidak mendukung Service Worker.");
        }

        const registration = await window.IstighosahDocumentCore.updateServiceWorker();
        const worker = registration.active;
        if (!worker) throw new Error("Service Worker belum aktif setelah pemeriksaan pembaruan.");

        await new Promise((resolve, reject) => {
          const channel = new MessageChannel();
          const timeout = setTimeout(() => {
            channel.port1.close();
            reject(new Error("Waktu Reload Data habis. Silakan coba lagi."));
          }, 180000);

          channel.port1.onmessage = event => {
            const data = event.data || {};
            if (data.progress) {
              const percent = data.total
                ? Math.round((Number(data.current) || 0) / data.total * 100)
                : 0;
              status.textContent = `Memperbarui data… ${percent}% (${data.current || 0}/${data.total || 0})`;
              button.textContent = "Memperbarui…";
              return;
            }
            clearTimeout(timeout);
            channel.port1.close();
            if (data.ok) resolve();
            else reject(new Error(data.message || "Reload Data gagal."));
          };

          try {
            worker.postMessage({ type: "RELOAD_DATA", mode: "needed" }, [channel.port2]);
          } catch (postError) {
            clearTimeout(timeout);
            channel.port1.close();
            reject(postError);
          }
        });

        status.textContent = "Reload Data berhasil. Membuka ulang aplikasi…";
        button.textContent = "Memuat ulang…";
        const refreshed = new URL(location.href);
        refreshed.searchParams.set("_data_reload", String(Date.now()));
        location.replace(refreshed.href);
      } catch (reloadError) {
        console.error("Reload Data gagal:", reloadError);
        status.textContent = reloadError?.message || "Reload Data gagal. Silakan coba lagi.";
        button.disabled = false;
        button.textContent = "Coba Reload Data Lagi";
      }
    });
  }

  if (!document.getElementById("istighosah-load-error-style")) {
    const style = document.createElement("style");
    style.id = "istighosah-load-error-style";
    style.textContent = `
      .load-error-overlay {
        position: fixed; inset: 0; z-index: 2147483000;
        display: grid; place-items: center; padding: 20px;
        background: var(--page-bg, #fff); color: var(--page-fg, #222);
      }
      .load-error-panel {
        width: min(100%, 460px); padding: 24px;
        border: 1px solid var(--menu-border, #d5d5d5);
        border-radius: 12px; background: var(--menu-bg, #fff);
        box-shadow: 0 12px 36px #0002; text-align: center;
      }
      .load-error-panel h2 { margin: 0 0 14px; font: 700 19px/1.35 Arial,sans-serif; }
      .load-error-message { margin: 0; color: var(--menu-fg, #333); font: 14px/1.6 Arial,sans-serif; overflow-wrap: anywhere; }
      .load-error-status { min-height: 1.5em; margin: 12px 0 0; color: var(--menu-muted, #666); font: 12px/1.5 Arial,sans-serif; overflow-wrap: anywhere; }
      .load-error-button {
        display: block; width: 100%; margin-top: 14px; padding: 12px 16px;
        border: 0; border-radius: 7px; background: var(--control-accent, #315f9e);
        color: white; font: 700 14px Arial,sans-serif; cursor: pointer;
      }
      .load-error-button:disabled { opacity: .6; cursor: wait; }
    `;
    document.head.appendChild(style);
  }

  window.IstighosahLoadError = { show };
})();
