(() => {
  "use strict";

  let deferredInstallPrompt = null;
  let installInProgress = false;

  function isInstalled() {
    return window.matchMedia("(display-mode: standalone)").matches
      || window.matchMedia("(display-mode: fullscreen)").matches
      || navigator.standalone === true;
  }

  function notifyInstallState() {
    window.dispatchEvent(new CustomEvent("android-pwa-install-state", {
      detail: {
        available: Boolean(deferredInstallPrompt),
        installed: isInstalled()
      }
    }));
  }

  window.addEventListener("beforeinstallprompt", event => {
    if (isInstalled()) return;
    event.preventDefault();
    deferredInstallPrompt = event;
    notifyInstallState();
  });

  window.addEventListener("appinstalled", () => {
    installInProgress = false;
    deferredInstallPrompt = null;
    notifyInstallState();
  });

  window.AndroidPwaInstall = async () => {
    if (isInstalled()) {
      window.alert("Aplikasi sudah terpasang.");
      return false;
    }

    if (installInProgress) return false;

    if (!deferredInstallPrompt) {
      window.alert(
        "Prompt instalasi belum tersedia. Buka menu browser (⋮), lalu pilih Install aplikasi atau Tambahkan ke layar utama."
      );
      return false;
    }

    const promptEvent = deferredInstallPrompt;
    deferredInstallPrompt = null;
    installInProgress = true;

    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      installInProgress = false;
      notifyInstallState();
      return choice?.outcome === "accepted";
    } catch (error) {
      installInProgress = false;
      console.warn("Prompt instalasi gagal:", error);
      notifyInstallState();
      window.alert("Instalasi aplikasi tidak dapat dimulai. Silakan gunakan menu instalasi browser.");
      return false;
    }
  };

  window.AndroidPwaInstall.isInstalled = isInstalled;
})();
