(() => {
  "use strict";
  const script = document.currentScript;
  const appURL = new URL("./", script.src);
  const rootURL = new URL("../", appURL);
  const resolve = value => new URL(value, rootURL).href;

  fetch(new URL("path.json", appURL), { cache: "no-store" })
    .then(response => {
      if (!response.ok) throw new Error(`path.json: HTTP ${response.status}`);
      return response.json();
    })
    .then(async path => {
      window.PATH = path;
      window.PATH_ROOT = rootURL.href;

      const manifest = document.getElementById("app-manifest");
      if (manifest) manifest.href = resolve(path.manifest);

      const page = script.dataset.page;
      if (page) {
        // Halaman platform selalu menampilkan URL induk tanpa parameter pemilihan platform.
        const parentURL = new URL(rootURL.href);
        parentURL.search = window.location.search;
        parentURL.searchParams.delete("platform");
        parentURL.hash = window.location.hash;
        if (window.location.pathname !== parentURL.pathname
            || new URL(window.location.href).searchParams.has("platform")) {
          window.history.replaceState(window.history.state, "", parentURL.href);
        }
      }
      if (!page) {
        // Android View adalah status internal sesi, bukan parameter URL.
        let androidView = false;
        try { androidView = sessionStorage.getItem("istighosah-pc-android-view") === "1"; } catch {}

        const platform = ["auto", "android", "pc"].includes(path.platform) ? path.platform : "auto";
        const selectedPlatform = androidView
          ? "android"
          : (platform === "auto"
            ? (/Android/i.test(navigator.userAgent) ? "android" : "pc")
            : platform);
        const entry = new URL(resolve(path.entry[selectedPlatform]));
        const currentURL = new URL(window.location.href);
        currentURL.searchParams.delete("platform");
        entry.search = currentURL.search;
        entry.hash = currentURL.hash;
        window.location.replace(entry.href);
        return;
      }

      const style = document.getElementById("page-style");
      if (style) style.href = resolve(path.styles[page]);
      const menuStyle = document.getElementById("menu-style");
      if (menuStyle && page === "android") menuStyle.href = resolve(path.styles.androidMenu);

      for (const [id, key] of [["heading-portrait", "portrait"], ["heading-logo", "logo"], ["document-opening", "basmalah"]]) {
        const element = document.getElementById(id);
        if (element) element.src = resolve(path.assets[key]);
      }

      if (page === "pc" || page === "android") {
        // Muat penampil kesalahan lebih awal agar kegagalan modul berikutnya
        // tetap ditangani dengan layar pemulihan yang seragam.
        await loadScript(path.scripts.loadError);
        if (path.recovery?.manual === 1) {
          window.IstighosahLoadError.show(new Error("Uji pemanggilan recovery manual."));
        }
        await loadScript(path.scripts.settingsCore);
        await loadScript(path.scripts.menuCore);
        await loadScript(path.scripts.documentCore);
      }
      if (page === "pc" || page === "android") await loadScript(path.scripts.androidView);
      if (page === "android") await loadScript(path.scripts.androidInstall);
      if (page === "pc") await loadScript(path.scripts.pcMenu);
      await loadScript(path.scripts.naskahCache);
      await loadScript(path.scripts[page]);
    })
    .catch(error => {
      console.error(error);
      if (window.IstighosahLoadError) {
        window.IstighosahLoadError.show(error);
      } else {
        const panel = document.createElement("section");
        panel.style.cssText = "position:fixed;inset:0;z-index:2147483000;display:grid;place-content:center;padding:24px;background:#fff;color:#222;text-align:center;font:14px/1.6 Arial,sans-serif";
        const message = document.createElement("p");
        message.textContent = error?.message || "Aplikasi gagal dimuat.";
        panel.appendChild(message);
        document.body.appendChild(panel);
      }
    });

  function loadScript(source) {
    return new Promise((resolve, reject) => {
      const node = document.createElement("script");
      node.src = new URL(source, rootURL).href;
      node.onload = resolve;
      node.onerror = () => reject(new Error(`Gagal memuat skrip: ${source}`));
      document.head.appendChild(node);
    });
  }
})();
