(() => {
  const { setupOccasionFit, renderReading } = window.IstighosahDocumentCore;

  async function init() {
    const data = await window.IstighosahNaskahCache.loadSource();
    document.title = `${data.title} - Istighosah`;
    document.getElementById("document-title").textContent = data.title || "";
    document.getElementById("document-subtitle").textContent = data.subtitle || "";
    const occasion = document.getElementById("document-occasion");
    occasion.textContent = data.occasion || "";
    setupOccasionFit(occasion);
    document.getElementById("document-opening").alt = data.opening || "Basmalah";

    const target = document.getElementById("naskah");
    target.replaceChildren();
    for (const reading of data.readings || []) renderReading(reading, target);

    // Menu dimuat setelah naskah selesai ditampilkan, sama seperti PC.
    await loadAndroidMenuScript();
    await window.AndroidMenu.init();

    await window.IstighosahMenuCore.loadSettings("android");
    const settingsPanel = document.createElement("div");
    await window.IstighosahSettings.init({ panel: settingsPanel, readings: target });
    window.AndroidMenu.bindSettings(settingsPanel, target);

    window.IstighosahAndroidView?.initAndroidView();
  }

  function loadAndroidMenuScript() {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = new URL(window.PATH.scripts.androidMenu, window.PATH_ROOT).href;
      script.onload = resolve;
      script.onerror = () => reject(new Error("Modul menu Android gagal dimuat."));
      document.head.appendChild(script);
    });
  }

  init().catch(error => {
    console.error(error);
    window.IstighosahLoadError.show(error);
  });
})();
