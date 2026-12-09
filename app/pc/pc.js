(() => {
  const { setupOccasionFit, renderReading } = window.IstighosahDocumentCore;

  async function init() {
    const target = document.getElementById("naskah");
    const data = await window.IstighosahNaskahCache.loadSource();

    document.title = `${data.title} - Istighosah`;
    document.getElementById("document-title").textContent = data.title || "";
    document.getElementById("document-subtitle").textContent = data.subtitle || "";
    const occasion = document.getElementById("document-occasion");
    occasion.textContent = data.occasion || "";
    setupOccasionFit(occasion);
    document.getElementById("document-opening").alt = data.opening || "Basmalah";

    target.replaceChildren();
    for (const reading of data.readings || []) renderReading(reading, target);

    // Menu baru dimuat setelah naskah berhasil ditampilkan.
    await window.PCMenu.init({ readings: target });
  }

  init().catch(error => {
    console.error(error);
    window.IstighosahLoadError.show(error);
  });
})();
