(() => {
  "use strict";
  function serviceWorkerOptions() {
    const scriptURL = new URL(window.PATH.scripts.serviceWorker, window.PATH_ROOT);
    const scope = new URL(window.PATH_ROOT).pathname;
    return { scriptURL, scope };
  }

  function waitForActivation(worker, timeoutMs = 45000) {
    if (worker.state === 'activated') return Promise.resolve();
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        worker.removeEventListener('statechange', onStateChange);
        reject(new Error(`Aktivasi Service Worker timeout (status: ${worker.state}).`));
      }, timeoutMs);
      const onStateChange = () => {
        if (worker.state === 'activated') {
          clearTimeout(timeout);
          worker.removeEventListener('statechange', onStateChange);
          resolve();
        } else if (worker.state === 'redundant') {
          clearTimeout(timeout);
          worker.removeEventListener('statechange', onStateChange);
          reject(new Error('Instalasi Service Worker gagal (status: redundant).'));
        }
      };
      worker.addEventListener('statechange', onStateChange);
      onStateChange();
    });
  }

  function waitForController(worker, timeoutMs = 15000) {
    if (navigator.serviceWorker.controller === worker) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        navigator.serviceWorker.removeEventListener('controllerchange', onChange);
        reject(new Error('Halaman belum dikendalikan Service Worker terbaru.'));
      }, timeoutMs);
      const onChange = () => {
        if (navigator.serviceWorker.controller === worker) {
          clearTimeout(timeout);
          navigator.serviceWorker.removeEventListener('controllerchange', onChange);
          resolve();
        }
      };
      navigator.serviceWorker.addEventListener('controllerchange', onChange);
      onChange();
    });
  }

  async function getServiceWorkerRegistration() {
    if (!window.isSecureContext || !('serviceWorker' in navigator)) {
      throw new Error('Browser tidak mendukung Service Worker pada alamat ini.');
    }
    const { scriptURL, scope } = serviceWorkerOptions();
    return navigator.serviceWorker.register(scriptURL.href, {
      scope,
      updateViaCache: 'none'
    });
  }

  async function updateServiceWorker() {
    // Registrasi dan pemeriksaan pembaruan memakai satu konfigurasi bersama.
    const registration = await getServiceWorkerRegistration();
    await registration.update();

    const candidate = registration.installing || registration.waiting;
    if (candidate) await waitForActivation(candidate);

    const { scope } = serviceWorkerOptions();
    const currentRegistration = await navigator.serviceWorker.getRegistration(scope);
    const activeWorker = currentRegistration?.active;
    if (!activeWorker) {
      throw new Error('Service Worker belum memiliki worker aktif setelah pemeriksaan pembaruan.');
    }

    await waitForController(activeWorker);
    return currentRegistration;
  }

  async function registerOfflineCache() {
    try {
      if (!window.isSecureContext || !('serviceWorker' in navigator)) return;
      const { scope } = serviceWorkerOptions();
      // Jangan memanggil register() berulang pada setiap pembukaan aplikasi.
      // Pemeriksaan/update worker hanya diminta secara eksplisit oleh Reload Data.
      const existing = await navigator.serviceWorker.getRegistration(scope);
      if (existing) return;
      await getServiceWorkerRegistration();
    } catch (error) {
      console.warn('Cache offline tidak dapat diaktifkan:', error);
    }
  }

  function fitOccasionLine(element) {
    if (!element) return;

    // Kembali ke ukuran responsif CSS sebelum menghitung kebutuhan ruang.
    element.style.removeProperty('font-size');
    const style = getComputedStyle(element);
    const baseSize = parseFloat(style.fontSize);
    const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    const availableWidth = element.clientWidth - padding;
    if (!baseSize || availableWidth <= 0) return;

    const range = document.createRange();
    range.selectNodeContents(element);
    const naturalWidth = range.getBoundingClientRect().width;
    if (!naturalWidth) return;

    // Sisakan sedikit ruang agar pembulatan subpiksel tidak memotong teks.
    const scale = Math.min(1, Math.max(0, (availableWidth - 2) / naturalWidth));
    if (scale < 1) element.style.fontSize = `${baseSize * scale}px`;
  }

  function setupOccasionFit(element) {
    if (!element) return;

    let frameId = 0;
    const scheduleFit = () => {
      cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(() => fitOccasionLine(element));
    };

    scheduleFit();
    window.addEventListener('resize', scheduleFit, { passive: true });

    if ('ResizeObserver' in window && element.parentElement) {
      const observer = new ResizeObserver(scheduleFit);
      observer.observe(element.parentElement);
    }
  }

  function addText(parent, tag, className, text, attributes = {}) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined && text !== null) element.textContent = text;
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    parent.appendChild(element);
    return element;
  }

  function readingContent(reading) {
    if (reading.kind !== 'asmaul-husna') return reading.text || '';
    return [
      reading.intro,
      ...(reading.rows || []).flat(),
      reading.closing
    ].filter(Boolean).join(' ');
  }

  function toArabicDigits(value) {
    return String(value ?? '').replace(/[0-9]/g, digit => '٠١٢٣٤٥٦٧٨٩'[Number(digit)]);
  }

  function renderReading(reading, target) {
    const line = addText(target, 'p', `reading-text${reading.kind === 'asmaul-husna' ? ' reading-asma' : ''}`);
    line.dir = 'rtl';

    const number = reading.number_display || toArabicDigits(reading.number);
    if (number) addText(line, 'span', 'reading-number', `${number})`);

    addText(line, 'span', 'reading-content', readingContent(reading));

    if (reading.repeat !== undefined && reading.repeat !== null && reading.repeat !== '') {
      const repeat = toArabicDigits(reading.repeat);
      const repeatElement = addText(line, 'span', 'reading-repeat');
      repeatElement.dir = 'ltr';
      addText(repeatElement, 'span', 'reading-repeat__number', `(${repeat}`);
      addText(repeatElement, 'span', 'reading-repeat__multiplier', 'x');
      addText(repeatElement, 'span', 'reading-repeat__close', ')');
    }
  }
  registerOfflineCache();
  window.IstighosahDocumentCore = { setupOccasionFit, renderReading, updateServiceWorker };
})();
