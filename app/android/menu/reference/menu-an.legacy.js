/* REFERENSI SAJA — tidak boleh dimuat oleh halaman. Versi sebelum menu Android dikosongkan. */
(() => {
  "use strict";

  function readStorage(key) { try { return localStorage.getItem(key); } catch { return null; } }
  function writeStorage(key, value) { try { localStorage.setItem(key, String(value)); } catch {} }

  function createAndroidToggle(id, labelText, checked) {
    const group = document.createElement('label');
    group.className = 'settings-toggle';
    group.dataset.settingId = id;
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = checked === true;
    input.setAttribute('aria-label', labelText);
    const label = document.createElement('span');
    label.textContent = labelText;
    group.append(input, label);
    return { group, input };
  }

  function setupAndroidGestureToggle(menuPanel, rulesConfig) {
    if (menuPanel.querySelector('[data-setting-id="ges"]')) return;
    const storageKey = 'istighosah-gesture-enabled';
    const saved = readStorage(storageKey);
    const enabled = saved === null ? rulesConfig.default?.ges === true : saved === 'true';
    const { group, input } = createAndroidToggle('ges', 'Gesture', enabled);
    menuPanel.appendChild(group);
    input.addEventListener('change', () => writeStorage(storageKey, input.checked));
  }

  function setupAndroidFontSizeFocus(menuPanel, rulesConfig) {
    const control = menuPanel.querySelector('[data-setting-id="u-fon"]');
    const source = control?.querySelector('input[type="range"]');
    if (!control || !source || menuPanel.querySelector('.android-font-size-trigger')) return;
    const gesture = rulesConfig.parameter?.android?.gesture?.fon;
    const gestureToggle = gesture?.enabledBy
      ? menuPanel.querySelector(`[data-setting-id="${gesture.enabledBy}"] input[type="checkbox"]`)
      : null;
    const entry = document.createElement('div');
    entry.className = 'settings-action android-font-size-trigger';
    entry.dataset.settingId = 'u-fon';
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'settings-action__button';
    trigger.textContent = 'Ukuran Font';
    entry.appendChild(trigger);
    control.removeAttribute('data-setting-id');
    control.before(entry);
    control.remove();
    const panel = document.createElement('div');
    panel.className = 'android-font-focus';
    panel.hidden = true;
    panel.innerHTML = `<section class="android-font-focus__sheet" aria-label="Pengaturan ukuran font">
      <button class="android-font-focus__step" type="button" data-step="-1" aria-label="Perkecil ukuran font">−</button>
      <input class="android-font-focus__range" type="range" aria-label="Ukuran font">
      <button class="android-font-focus__step" type="button" data-step="1" aria-label="Perbesar ukuran font">+</button>
      <output class="android-font-focus__value" role="button" tabindex="0" aria-label="Kembalikan ukuran font ke nilai bawaan" title="Klik untuk mengembalikan nilai bawaan"></output>
    </section>`;
    document.body.appendChild(panel);
    const syncPanelWidth = () => {
      const portrait = window.matchMedia('(orientation: portrait)').matches;
      const width = portrait ? document.documentElement.clientWidth
        : Number(readStorage('android-portrait-viewport-width')) || Math.min(screen.width, screen.height);
      if (portrait) writeStorage('android-portrait-viewport-width', width);
      panel.style.setProperty('--android-slider-width', `${width}px`);
    };
    syncPanelWidth();
    window.addEventListener('resize', syncPanelWidth);
    window.visualViewport?.addEventListener('resize', syncPanelWidth);
    const range = panel.querySelector('.android-font-focus__range');
    const value = panel.querySelector('.android-font-focus__value');
    const defaultValue = rulesConfig.default?.['u-fon'] ?? source.value;
    range.min = source.min;
    range.max = source.max;
    range.step = source.step;
    const sync = () => {
      range.value = source.value;
      const progress = (Number(source.value) - Number(range.min)) / (Number(range.max) - Number(range.min)) * 100;
      range.style.setProperty('--font-progress', progress + '%');
      value.value = source.value + '%';
      value.textContent = source.value + '%';
    };
    const setValue = next => {
      source.value = String(Math.min(Number(source.max), Math.max(Number(source.min), next)));
      source.dispatchEvent(new Event('input', { bubbles: true }));
      sync();
    };
    if (gesture && gestureToggle) {
      let swipeStart = null;
      document.addEventListener('touchstart', event => {
        if (!gestureToggle.checked || event.touches.length !== 1) return;
        if (event.target.closest('#menu-panel, .menu-trigger, .android-font-focus, .android-spacing-focus')) return;
        swipeStart = { x: event.touches[0].clientX, y: event.touches[0].clientY };
      }, { passive: true });
      document.addEventListener('touchend', event => {
        if (!swipeStart || !gestureToggle.checked || !event.changedTouches.length) { swipeStart = null; return; }
        const touch = event.changedTouches[0];
        const dx = touch.clientX - swipeStart.x;
        const dy = touch.clientY - swipeStart.y;
        swipeStart = null;
        if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy)) return;
        const action = dx > 0 ? gesture.swipeRight : gesture.swipeLeft;
        const step = Number(source.step) || 1;
        if (action === 'increase') setValue(Number(source.value) + step);
        else if (action === 'decrease') setValue(Number(source.value) - step);
      }, { passive: true });
    }
    const close = () => { panel.hidden = true; };
    const open = () => { closeWholeMenu(); sync(); panel.hidden = false; };
    const reset = () => setValue(Number(defaultValue));
    source.addEventListener('input', sync);
    range.addEventListener('input', () => setValue(Number(range.value)));
    panel.querySelectorAll('[data-step]').forEach(button => {
      button.addEventListener('click', () => setValue(Number(source.value) + Number(button.dataset.step) * Number(source.step || 1)));
    });
    value.addEventListener('click', reset);
    value.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault(); reset();
    });
    document.addEventListener('pointerdown', event => {
      if (!panel.hidden && !panel.querySelector('.android-font-focus__sheet').contains(event.target)) close();
    }, true);
    document.addEventListener('keydown', event => { if (event.key === 'Escape' && !panel.hidden) close(); });
    trigger.addEventListener('click', open);
  }

  function setupAndroidSpacingPanel(menuPanel, rulesConfig) {
    const lineControl = menuPanel.querySelector('[data-setting-id="j-bar"]');
    const blockControl = menuPanel.querySelector('[data-setting-id="j-bag"]');
    const advancedSubmenu = menuPanel.querySelector('.settings-advanced-submenu');
    const lineSource = lineControl?.querySelector('input[type="range"]');
    const blockSource = blockControl?.querySelector('input[type="range"]');
    if (!lineControl || !blockControl || !advancedSubmenu || !lineSource || !blockSource
      || menuPanel.querySelector('.android-spacing-trigger')) return;
    const entry = document.createElement('div');
    entry.className = 'settings-action android-spacing-trigger';
    entry.dataset.settingId = 'android-jarak-naskah';
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'settings-action__button';
    trigger.textContent = 'Jarak Naskah';
    entry.appendChild(trigger);
    advancedSubmenu.insertBefore(entry, lineControl);
    lineControl.hidden = true;
    blockControl.hidden = true;
    const panel = document.createElement('div');
    panel.className = 'android-spacing-focus';
    panel.hidden = true;
    panel.innerHTML = '<section class="android-spacing-focus__sheet"></section>';
    const sheet = panel.querySelector('.android-spacing-focus__sheet');
    document.body.appendChild(panel);
    const syncPanelWidth = () => {
      const portrait = window.matchMedia('(orientation: portrait)').matches;
      const width = portrait ? document.documentElement.clientWidth
        : Number(readStorage('android-portrait-viewport-width')) || Math.min(screen.width, screen.height);
      if (portrait) writeStorage('android-portrait-viewport-width', width);
      panel.style.setProperty('--android-slider-width', `${width}px`);
    };
    syncPanelWidth();
    window.addEventListener('resize', syncPanelWidth);
    window.visualViewport?.addEventListener('resize', syncPanelWidth);
    const controls = [
      { source: lineSource, label: 'Jarak Baris', suffix: '', defaultValue: rulesConfig.default?.['j-bar'] ?? lineSource.value },
      { source: blockSource, label: 'Jarak Naskah', suffix: ' px', defaultValue: rulesConfig.default?.['j-bag'] ?? blockSource.value }
    ];
    const sync = control => {
      const number = Number(control.source.value);
      control.range.value = control.source.value;
      const min = Number(control.range.min), max = Number(control.range.max);
      const progress = max === min ? 0 : (number - min) / (max - min) * 100;
      control.range.style.setProperty('--font-progress', progress + '%');
      control.value.textContent = control.label === 'Jarak Baris'
        ? (number > 0 ? '+' : '') + number.toFixed(2) : number + control.suffix;
    };
    controls.forEach(control => {
      const row = document.createElement('div');
      row.className = 'android-spacing-focus__control';
      const heading = document.createElement('div');
      heading.className = 'android-spacing-focus__heading';
      const label = document.createElement('span');
      label.textContent = control.label;
      const value = document.createElement('output');
      value.className = 'android-font-focus__value';
      value.title = 'Ketuk untuk mengembalikan nilai bawaan';
      value.setAttribute('role', 'button');
      value.tabIndex = 0;
      heading.append(label, value);
      const tools = document.createElement('div');
      tools.className = 'android-spacing-focus__tools';
      const minus = document.createElement('button');
      minus.type = 'button'; minus.className = 'android-font-focus__step'; minus.textContent = '−';
      minus.setAttribute('aria-label', 'Kurangi ' + control.label);
      const range = document.createElement('input');
      range.type = 'range'; range.className = 'android-font-focus__range';
      range.min = control.source.min; range.max = control.source.max; range.step = control.source.step;
      range.setAttribute('aria-label', control.label);
      const plus = document.createElement('button');
      plus.type = 'button'; plus.className = 'android-font-focus__step'; plus.textContent = '+';
      plus.setAttribute('aria-label', 'Tambah ' + control.label);
      tools.append(minus, range, plus);
      row.append(heading, tools); sheet.appendChild(row);
      Object.assign(control, { range, value });
      const setValue = next => {
        control.source.value = String(Math.min(Number(range.max), Math.max(Number(range.min), next)));
        control.source.dispatchEvent(new Event('input', { bubbles: true }));
        sync(control);
      };
      range.addEventListener('input', () => setValue(Number(range.value)));
      minus.addEventListener('click', () => setValue(Number(control.source.value) - Number(range.step || 1)));
      plus.addEventListener('click', () => setValue(Number(control.source.value) + Number(range.step || 1)));
      const reset = () => setValue(Number(control.defaultValue));
      value.addEventListener('click', reset);
      value.addEventListener('keydown', event => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault(); reset();
      });
      control.source.addEventListener('input', () => sync(control));
      sync(control);
    });
    const close = () => { panel.hidden = true; };
    const open = () => { closeWholeMenu(); controls.forEach(sync); panel.hidden = false; };
    document.addEventListener('pointerdown', event => { if (!panel.hidden && !sheet.contains(event.target)) close(); }, true);
    document.addEventListener('keydown', event => { if (event.key === 'Escape' && !panel.hidden) close(); });
    trigger.addEventListener('click', open);
  }

  function setupAndroidMenuSize(menuPanel, rulesConfig) {
    if (menuPanel.querySelector('[data-setting-id="u-men"]')) return;
    const storageKey = 'istighosah-ukuranmenu-plus';
    const scaleConfig = rulesConfig.parameter?.['u-men'] || {};
    const defaultValue = String(rulesConfig.default?.['u-men'] ?? '1');
    const menuSizeItem = (rulesConfig.katalog || []).find(item => item.id === 'u-men');
    const options = (menuSizeItem?.['u-men-sub'] || []).map(item => ({
      value: String(item.id),
      label: item.nama || String(item.id)
    }));
    if (!options.length) return;
    const saved = readStorage(storageKey);
    const initial = options.some(option => option.value === saved) ? saved : defaultValue;
    const group = document.createElement('div');
    group.className = 'settings-choice settings-choice--cascade android-menu-size';
    group.dataset.settingId = 'u-men';
    const trigger = document.createElement('button');
    trigger.type = 'button'; trigger.className = 'settings-choice__trigger'; trigger.textContent = 'Ukuran Menu';
    group.appendChild(trigger);
    const submenu = document.createElement('div');
    submenu.className = 'settings-choice__submenu android-embedded-submenu';
    submenu.hidden = false;
    submenu.removeAttribute('hidden');
    const apply = value => {
      const configuredScale = Number(scaleConfig[value]);
      const scale = Number.isFinite(configuredScale) && configuredScale > 0 ? configuredScale : 1;
      menuPanel.style.setProperty('--android-menu-zoom', String(scale));
      submenu.querySelectorAll('.settings-choice__item').forEach(item => item.setAttribute('aria-checked', String(item.dataset.optionId === value)));
      writeStorage(storageKey, value);
    };
    options.forEach(option => {
      const item = document.createElement('button');
      item.type = 'button'; item.className = 'settings-choice__item'; item.textContent = option.label;
      item.dataset.optionId = option.value;
      item.setAttribute('role', 'menuitemradio');
      item.setAttribute('aria-checked', String(option.value === initial));
      item.addEventListener('click', () => apply(option.value));
      submenu.appendChild(item);
    });
    group.appendChild(submenu);
    const themeGroup = menuPanel.querySelector('[data-setting-id="tem"]');
    const fontGroup = menuPanel.querySelector('[data-setting-id="fon"]');
    (themeGroup || fontGroup || menuPanel.lastElementChild)?.insertAdjacentElement('afterend', group);
    apply(initial);
  }

  function setupAndroidInstall(menuPanel) {
    if (menuPanel.querySelector('[data-setting-id="android-install"]')) return;

    const item = document.createElement('div');
    item.className = 'settings-action';
    item.dataset.settingId = 'android-install';

    const installed = window.matchMedia('(display-mode: standalone)').matches
      || navigator.standalone === true;
    if (installed) return;

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'settings-action__button';
    button.textContent = 'Install Aplikasi';
    item.appendChild(button);

    button.addEventListener('click', () => {
      closeWholeMenu();

      window.AndroidPwaInstall?.();
    });

    // Tempatkan sebagai item menu utama, sebelum halaman submenu yang tersembunyi.
    const firstPage = menuPanel.querySelector(':scope > .android-settings-page');
    menuPanel.insertBefore(item, firstPage || null);
  }


  function setupAndroidInfo(menuPanel, config) {

    const infoItems = window.IstighosahMenuCore.getMenuItems(config, 'android')
      .filter(item => item.type === 'markdown');

    infoItems.forEach(item => {
      const entry = document.createElement('div');
      entry.className = 'settings-action';
      entry.dataset.settingId = item.id;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'settings-action__button';
      button.textContent = item.label || item.id;
      entry.appendChild(button);

      const page = document.createElement('div');
      page.className = 'android-help-page';
      page.hidden = true;
      document.body.appendChild(page);
      let pageLoaded = false;

      button.addEventListener('click', async () => {
        closeWholeMenu();
        try {
          if (pageLoaded) {
            document.querySelectorAll('.android-help-page').forEach(other => {
              if (other !== page) other.hidden = true;
            });
            page.scrollTop = 0;
            page.hidden = false;
            document.body.classList.add('android-help-page-open');
            return;
          }
          const source = window.PATH.data[item.source];
          if (!source) throw new Error('Lokasi informasi belum dikonfigurasi.');
          const result = await fetch(new URL(source, window.PATH_ROOT));
          if (!result.ok) throw new Error('Konten ' + item.label + ' gagal dimuat (' + result.status + ').');
          let markdown = await result.text();
          if (item.id === 'ten') {
            let timestamp = null;
            if ('caches' in window) {
              const manifestUrl = new URL(window.PATH.serviceWorker.reload.manifest, window.PATH_ROOT).href;
              const cached = await caches.match(manifestUrl);
              if (cached) {
                try { timestamp = (await cached.json())._meta?.lastUpdated || null; } catch {}
              }
            }
            const date = timestamp
              ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeStyle: 'short' }).format(new Date(timestamp))
              : 'Belum tersedia';
            markdown = markdown.replace(/\{\{lastUpdated\}\}/g, date);
          }
          page.replaceChildren();
          const heading = document.createElement('div');
          heading.className = 'android-settings-page-heading';
          const back = document.createElement('button');
          back.type = 'button';
          back.className = 'android-settings-page-back';
          back.setAttribute('aria-label', 'Kembali ke menu');
          back.textContent = item.label || 'Informasi';
          heading.appendChild(back);
          const content = document.createElement('div');
          content.className = 'android-help-content';
          window.IstighosahMenuCore.renderMarkdown(markdown, content);
          page.append(heading, content);
          pageLoaded = true;
          back.addEventListener('click', event => {
            event.preventDefault();
            event.stopPropagation();
            page.hidden = true;
            document.body.classList.remove('android-help-page-open');
            setMenuOpen(true);
          });
          document.querySelectorAll('.android-help-page').forEach(other => {
            if (other !== page) other.hidden = true;
          });
          page.scrollTop = 0;
          page.hidden = false;
          document.body.classList.add('android-help-page-open');
        } catch (error) {
          setMenuOpen(true);
          console.error(error);
          window.alert(error.message || 'Informasi gagal dimuat.');
        }
      });

      menuPanel.appendChild(entry);
    });

    menuPanel.closeAndroidInfoPages = () => {
      document.querySelectorAll('.android-help-page').forEach(page => { page.hidden = true; });
      document.body.classList.remove('android-help-page-open');
    };

    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !document.body.classList.contains('android-help-page-open')) return;
      document.querySelectorAll('.android-help-page').forEach(page => { page.hidden = true; });
      document.body.classList.remove('android-help-page-open');
      setMenuOpen(true);
    });
  }

  function applyAndroidMenuConfig(menuPanel, config) {
    const items = window.IstighosahMenuCore.getMenuItems(config, 'android');
    const selectors = {
      har: '[data-setting-id="har"]', var: '[data-setting-id="var"]',
      tat: '[data-setting-id="tat"]', teb: '[data-setting-id="teb"]',
      fon: '[data-setting-id="fon"]', tem: '[data-setting-id="tem"]',
      'u-fon': '.android-font-size-trigger', ges: '[data-setting-id="ges"]',
      'u-men': '[data-setting-id="u-men"]', adv: '.settings-advanced',
      ins: '[data-setting-id="android-install"]', keep: '[data-setting-id="keep"]',
      ban: '[data-setting-id="ban"]', ten: '[data-setting-id="ten"]'
    };
    items.forEach(item => {
      let element = selectors[item.id] ? menuPanel.querySelector(':scope > ' + selectors[item.id]) : null;
      if (!element && item.type === 'boolean') {
        const checked = item.id === 'keep'
          ? readStorage('istighosah-android-keep-menu') === 'true'
          : config.default?.[item.id] === true;
        element = createAndroidToggle(item.id, item.label || item.id, checked).group;
      }
      if (!element) {
        console.warn('Item menu Android tidak ditemukan:', item.id);
        return;
      }
      if (typeof item.label === 'string') {
        const label = element.matches('.settings-toggle')
          ? element.querySelector(':scope > span')
          : element.querySelector(':scope > .settings-choice__trigger, :scope > .settings-action__button');
        if (label) {
          const textNode = [...label.childNodes].find(node => node.nodeType === Node.TEXT_NODE);
          if (textNode) textNode.textContent = item.label;
          else label.textContent = item.label;
        }
      }
      menuPanel.appendChild(element);
    });
  }

  const trigger = document.querySelector('.menu-trigger');
  const panel = document.querySelector('#menu-panel');
  panel.hidden = true;
  trigger.setAttribute('aria-expanded', 'false');

  let keepMenuInput = null;
  function setMenuOpen(open) {
    if (!open && keepMenuInput?.checked) open = true;
    if (!open) {
      panel.closeAndroidInfoPages?.();
    }
    panel.hidden = !open;
    panel.style.setProperty('display', open ? 'flex' : 'none', 'important');
    trigger.setAttribute('aria-expanded', String(open));
  }

  function closeWholeMenu() {
    setMenuOpen(false);
  }

  trigger.addEventListener('click', event => {
    event.preventDefault();
    event.stopPropagation();
    setMenuOpen(panel.hidden);
  });

  // Area luar: satu ketukan menutup menu yang sedang terbuka,
  // sedangkan dua ketukan membuka menu yang sedang tertutup.
  let outsideTapTimer = null;
  const outsideTapDelay = 350;
  const clearOutsideTap = () => {
    if (outsideTapTimer !== null) {
      window.clearTimeout(outsideTapTimer);
      outsideTapTimer = null;
    }
  };

  document.addEventListener('click', event => {
    const target = event.target instanceof Element
      ? event.target
      : event.target?.parentElement;
    if (!target || target.closest('.menu-trigger') || panel.contains(target)) return;

    // Panel pengaturan fokus dan halaman informasi bukan area pemicu menu.
    if (target.closest('.android-font-focus, .android-spacing-focus, .android-help-page')) {
      clearOutsideTap();
      return;
    }

    if (!panel.hidden) {
      clearOutsideTap();
      setMenuOpen(false);
      return;
    }

    if (outsideTapTimer !== null) {
      clearOutsideTap();
      setMenuOpen(true);
      return;
    }

    outsideTapTimer = window.setTimeout(() => {
      outsideTapTimer = null;
    }, outsideTapDelay);
  }, true);


  function buildAndroidGridRow(row) {
    if (row.dataset.androidGridBuilt === 'true') return;
    const isToggle = row.matches('.settings-toggle');
    const button = isToggle ? null : row.querySelector(':scope > .settings-choice__trigger, :scope > .settings-action__button');
    const label = isToggle ? row.querySelector(':scope > span') : null;
    const input = isToggle ? row.querySelector(':scope > input[type="checkbox"]') : null;
    if (isToggle && (!label || !input)) return;
    if (!isToggle && !button) return;

    const target = isToggle ? row : button;
    const text = document.createElement('span');
    text.className = 'android-menu-cell android-menu-cell--text';
    const symbol = document.createElement('span');
    symbol.className = 'android-menu-cell android-menu-cell--symbol';

    if (isToggle) {
      text.textContent = label.textContent;
      symbol.appendChild(input);
    } else {
      text.textContent = button.textContent;
      if (row.matches('.settings-choice--cascade')) {
        const arrow = document.createElement('span');
        arrow.className = 'android-menu-chevron';
        arrow.setAttribute('aria-hidden', 'true');
        symbol.appendChild(arrow);
      }
    }

    target.replaceChildren(text, symbol);
    target.classList.add('android-menu-row');
    row.dataset.androidGridBuilt = 'true';
  }

  function buildAndroidOptionGrid(item) {
    if (item.dataset.androidGridBuilt === 'true') return;
    const text = document.createElement('span');
    text.className = 'android-menu-cell android-menu-cell--text';
    text.textContent = item.textContent;
    const symbol = document.createElement('span');
    symbol.className = 'android-menu-cell android-menu-cell--symbol';
    item.replaceChildren(text, symbol);
    item.classList.add('android-menu-row');
    item.dataset.androidGridBuilt = 'true';
  }

  function buildAndroidParentGrid(menuPanel) {
    menuPanel.querySelectorAll('.settings-choice__submenu, .android-embedded-submenu, .settings-advanced-submenu').forEach(submenu => {
      submenu.hidden = false;
      submenu.removeAttribute('hidden');
    });

    menuPanel.querySelectorAll('.settings-choice__item').forEach(item => {
      item.hidden = false;
      item.removeAttribute('hidden');
      buildAndroidOptionGrid(item);
    });

    menuPanel.querySelectorAll(':scope > .settings-toggle, :scope > .settings-choice--cascade, :scope > .settings-action, :scope > .settings-advanced, .settings-advanced-submenu > .settings-toggle, .settings-advanced-submenu > .settings-control, .settings-advanced-submenu > .settings-choice--cascade, .settings-advanced-submenu > .settings-action').forEach(buildAndroidGridRow);
  }

  async function init(menuPanel) {
    menuPanel.hidden = true;
    menuPanel.style.setProperty('display', 'none', 'important');
    trigger.setAttribute('aria-expanded', 'false');
    await window.IstighosahMenuCore.loadSettings('android');
    const config = await window.IstighosahMenuCore.loadConfig();
    menuPanel.classList.add('settings-panel--android');
    menuPanel.classList.add('android-menu-grid');
    await window.IstighosahSettings.init({ panel: menuPanel, readings: document.getElementById('naskah'), rulesConfig: config });
    setupAndroidGestureToggle(menuPanel, config);
    setupAndroidFontSizeFocus(menuPanel, config);
    setupAndroidSpacingPanel(menuPanel, config);
    setupAndroidMenuSize(menuPanel, config);
    setupAndroidInfo(menuPanel, config);
    setupAndroidInstall(menuPanel);
    applyAndroidMenuConfig(menuPanel, config);
    buildAndroidParentGrid(menuPanel);
    keepMenuInput = menuPanel.querySelector('[data-setting-id="keep"] input[type="checkbox"]');
    keepMenuInput?.addEventListener('change', () => {
      writeStorage('istighosah-android-keep-menu', keepMenuInput.checked);
      if (keepMenuInput.checked) setMenuOpen(true);
    });
    setMenuOpen(false);
  }

  window.AndroidMenu = { init };
})();