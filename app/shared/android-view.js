(() => {
  "use strict";

  const cssPath = window.PATH.styles.androidView;

  function loadStyles() {
    if (document.querySelector('link[data-shared-android-view]')) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = new URL(cssPath, window.PATH_ROOT).href;
    link.dataset.pcAndroidView = "true";
    document.head.appendChild(link);
  }

  function addMenuItem(panel) {
    if (!panel || panel.querySelector(".android-view-menu-item")) return;
    loadStyles();
    const group = document.createElement("div");
    group.className = "settings-action android-view-menu-item";
    group.dataset.settingId = "androidView";

    const button = document.createElement("button");
    button.type = "button";
    button.className = "settings-action__button";
    button.textContent = "Android View";
    button.addEventListener("click", () => {
      try { sessionStorage.setItem("istighosah-pc-android-view", "1"); } catch {}
      const target = new URL(window.PATH.entry.index, window.PATH_ROOT);
      window.location.assign(target.href);
    });

    group.appendChild(button);
    const advancedSubmenu = panel.querySelector(".settings-advanced-submenu");
    (advancedSubmenu || panel).appendChild(group);
  }

  function initAndroidView() {
    let isAndroidView = false;
    try { isAndroidView = sessionStorage.getItem("istighosah-pc-android-view") === "1"; } catch {}
    if (!isAndroidView || document.getElementById("android-view-exit")) return;
    loadStyles();

    const button = document.createElement("button");
    button.id = "android-view-exit";
    button.className = "android-view-exit";
    button.type = "button";
    button.setAttribute("aria-label", "Kembali ke mode otomatis");
    button.title = "Kembali ke mode otomatis";
    button.textContent = "×";
    button.addEventListener("click", () => {
      try { sessionStorage.removeItem("istighosah-pc-android-view"); } catch {}
      const target = new URL(window.PATH.entry.index, window.PATH_ROOT);
      window.location.assign(target.href);
    });

    const row = document.querySelector(".document-basmalah");
    (row || document.body).appendChild(button);
  }

  window.IstighosahAndroidView = { addMenuItem, initAndroidView };
})();
