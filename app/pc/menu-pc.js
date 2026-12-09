(() => {
  "use strict";

  function createMenuShell() {
    let menu = document.querySelector(".menu");
    if (menu) return menu;
    menu = document.createElement("div");
    menu.className = "menu";
    const trigger = document.createElement("button");
    trigger.className = "menu-trigger";
    trigger.type = "button";
    trigger.textContent = "⋮";
    trigger.setAttribute("aria-label", "Menu");
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-controls", "menu-panel");
    const panel = document.createElement("div");
    panel.className = "menu-panel";
    panel.id = "menu-panel";
    panel.hidden = true;
    menu.append(trigger, panel);
    document.body.appendChild(menu);
    return menu;
  }


  function initMenuResponsivePC(panel, config) {
    if (!panel) return;

    const responsive = config.pc?.parameter?.["menu-responsif"] || {};

    const threshold = Number.isFinite(Number(responsive["ambang-lebar"]))
      ? Math.max(1, Number(responsive["ambang-lebar"])) : 700;
    const normalScale = Number.isFinite(Number(responsive["skala-normal"]))
      ? Math.max(0.1, Number(responsive["skala-normal"])) : 1;
    const narrowScale = Number.isFinite(Number(responsive["skala-sempit"]))
      ? Math.max(0.1, Number(responsive["skala-sempit"])) : 0.5;

    const applyScale = () => {
      panel.style.zoom = String(window.innerWidth < threshold ? narrowScale : normalScale);
    };

    applyScale();
    window.addEventListener('resize', applyScale, { passive: true });
  }

  function setupPCShortcuts(panel, config) {
    if (panel.querySelector('.settings-shortcut')) return;

    const definition = config.katalog?.find(item => item.id === 'shor');
    const shortcuts = definition?.['shor-sub'];
    if (!definition || !Array.isArray(shortcuts) || !shortcuts.length) return;

    const group = document.createElement('div');
    group.className = 'settings-choice settings-choice--cascade settings-shortcut';
    group.dataset.settingId = 'shor';

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'settings-choice__trigger';
    trigger.textContent = definition.nama || definition.id;
    trigger.setAttribute('aria-haspopup', 'true');
    trigger.setAttribute('aria-label', definition.nama || definition.id);

    const submenu = document.createElement('div');
    submenu.className = 'settings-choice__submenu settings-shortcut-submenu';
    submenu.setAttribute('role', 'group');

    const enabled = {};

    for (const shortcut of shortcuts) {
      if (!shortcut || shortcut.jenis !== 'boolean' || !shortcut.id) continue;

      const storageSuffix = 'shor-' + shortcut.id.replace(/^s-/, '');
      const storageKey = 'istighosah-pc-shortcut-' + storageSuffix;
      let saved = window.IstighosahMenuCore.isEnabled(config.pc?.default?.[shortcut.id]);
      try {
        const stored = localStorage.getItem(storageKey);
        if (stored !== null) saved = stored === 'true';
        else localStorage.setItem(storageKey, String(saved));
      } catch {}

      const item = document.createElement('label');
      item.className = 'settings-toggle settings-shortcut-option';
      item.style.width = '100%';
      item.style.minWidth = '230px';
      item.style.padding = '8px 12px';
      item.style.whiteSpace = 'normal';

      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = saved;
      input.setAttribute('aria-label', shortcut.nama || shortcut.id);

      const title = document.createElement('span');
      title.textContent = shortcut.nama || shortcut.id;

      const detail = document.createElement('small');
      detail.textContent = shortcut.keterangan || '';
      detail.style.display = 'block';
      detail.style.fontSize = '11px';
      detail.style.opacity = '.7';
      detail.style.marginTop = '3px';

      const words = document.createElement('span');
      words.append(title, detail);
      item.append(input, words);
      submenu.appendChild(item);

      enabled[shortcut.id] = saved;
      input.addEventListener('change', () => {
        enabled[shortcut.id] = input.checked;
        try { localStorage.setItem(storageKey, String(input.checked)); } catch {}
      });
    }

    if (!submenu.childElementCount) return;

    group.append(trigger, submenu);
    const advanced = panel.querySelector('.settings-advanced');
    panel.insertBefore(group, advanced || panel.firstChild);

    let lastClick = 0;
    let clickTimer = null;
    let popupTimer = null;

    function showShortcutNotice(message) {
      let popup = document.getElementById('pc-shortcut-popup');
      if (!popup) {
        popup = document.createElement('div');
        popup.id = 'pc-shortcut-popup';
        Object.assign(popup.style, {
          position: 'fixed', left: '50%', top: '50%',
          transform: 'translate(-50%, -50%)', zIndex: '99999',
          padding: '9px 15px', borderRadius: '8px',
          background: 'var(--menu-bg)', color: 'var(--menu-fg)',
          border: '1px solid var(--menu-border)',
          boxShadow: '0 3px 14px #0004',
          font: '600 15px Arial, sans-serif',
          pointerEvents: 'none', opacity: '0',
          transition: 'opacity .12s ease'
        });
        document.body.appendChild(popup);
      }
      popup.textContent = message;
      popup.style.opacity = '1';
      clearTimeout(popupTimer);
      popupTimer = setTimeout(() => { popup.style.opacity = '0'; }, 850);
    }

    function toggleTatweel() {
      const input = panel.querySelector('[data-setting-id="tat"] input[type="checkbox"]');
      if (!input) return;
      input.checked = !input.checked;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      showShortcutNotice(`Tatwil ${input.checked ? 'On' : 'Off'}`);
    }

    document.addEventListener('click', event => {
      const target = event.target instanceof Element ? event.target : event.target.parentElement;
      if (!target?.closest('.frame') || target.closest('.menu')) {
        lastClick = 0;
        clearTimeout(clickTimer);
        return;
      }

      const now = Date.now();
      if (!lastClick) {
        lastClick = now;
        clearTimeout(clickTimer);
        clickTimer = setTimeout(() => { lastClick = 0; }, 900);
        return;
      }

      const elapsed = now - lastClick;
      lastClick = 0;
      clearTimeout(clickTimer);

      if (elapsed <= 300 && enabled['s-men']) {
        event.preventDefault();
        event.stopPropagation();
        panel.hidden = false;
        document.querySelector('.menu-trigger')?.setAttribute('aria-expanded', 'true');
      } else if (elapsed > 300 && elapsed <= 900 && enabled['s-tat']) {
        event.preventDefault();
        event.stopPropagation();
        toggleTatweel();
      }
    }, true);

    document.addEventListener('dblclick', event => {
      const target = event.target instanceof Element ? event.target : event.target.parentElement;
      if (target?.closest('.frame') && !target.closest('.menu')
          && (enabled['s-men'] || enabled['s-tat'])) event.preventDefault();
    }, true);

    document.addEventListener('wheel', event => {
      if (!enabled['s-fon'] || !event.shiftKey || !event.deltaY) return;
      const target = event.target instanceof Element ? event.target : event.target.parentElement;
      if (!target?.closest('.frame') || target.closest('.menu')) return;

      const input = panel.querySelector('[data-setting-id="u-fon"] input[type="range"]');
      if (!input) return;
      event.preventDefault();
      const step = Number(input.step) || 1;
      const direction = event.deltaY < 0 ? 1 : -1;
      const next = Math.min(Number(input.max), Math.max(Number(input.min),
        Number(input.value) + direction * step * 2));
      if (next !== Number(input.value)) {
        input.value = String(next);
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }
      showShortcutNotice(`Ukuran Font: ${input.value}%`);
    }, { capture: true, passive: false });
  }


  async function showPCInfo(item) {
    try {
      const { markdown } = await window.IstighosahMenuCore.loadInfoContent(item);
      let overlay = document.getElementById('pc-info-dialog');
      if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'pc-info-dialog';
        overlay.innerHTML = '<section class="pc-info-card" role="dialog" aria-modal="true"><header><strong class="pc-info-title"></strong><button type="button" class="pc-info-close" aria-label="Tutup">×</button></header><article class="pc-info-content"></article></section>';
        document.body.appendChild(overlay);
        overlay.addEventListener('click', event => {
          if (event.target === overlay || event.target.closest('.pc-info-close')) overlay.remove();
        });
      }
      overlay.querySelector('.pc-info-title').textContent = item.label || 'Informasi';
      await window.IstighosahMenuCore.renderMarkdown(markdown, overlay.querySelector('.pc-info-content'));
    } catch (error) {
      console.error(error);
      window.alert(error.message || 'Informasi gagal dimuat.');
    }
  }

  function arrangePCAdvanced(panel, config) {
    const advanced = panel.querySelector('.settings-advanced');
    const submenu = advanced?.querySelector('.settings-advanced-submenu');
    const definition = config.katalog?.find(item => item.id === 'adv');
    const entries = definition?.['adv-sub'];
    if (!advanced || !submenu || !Array.isArray(entries)) return;

    const controls = new Map();
    const collectControls = items => {
      for (const item of items || []) {
        if (item?.jenis === 'kelompok') collectControls(item.anak || []);
        else if (item?.id) {
          const element = panel.querySelector('[data-setting-id="' + item.id + '"]');
          if (element) controls.set(item.id, element);
        }
      }
    };
    collectControls(entries);

    function appendEntry(parent, item) {
      if (!item || !item.id) return;

      if (item.jenis === 'kelompok') {
        const group = document.createElement('div');
        group.className = 'settings-choice settings-choice--cascade settings-advanced-group';
        group.dataset.settingId = item.id;

        const trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.className = 'settings-choice__trigger';
        trigger.textContent = item.nama || item.id;
        trigger.setAttribute('aria-haspopup', 'true');
        trigger.setAttribute('aria-label', item.nama || item.id);

        const childMenu = document.createElement('div');
        childMenu.className = 'settings-choice__submenu';
        childMenu.setAttribute('role', 'menu');
        group.append(trigger, childMenu);
        parent.appendChild(group);

        for (const child of item.anak || []) appendEntry(childMenu, child);
        return;
      }

      const element = controls.get(item.id);
      if (!element) {
        console.warn('Item submenu Advanced PC tidak ditemukan:', item.id);
        return;
      }

      const label = element.matches('.settings-control')
        ? element.querySelector('.settings-control__heading label')
        : element.querySelector('.settings-action__button, :scope > button');
      if (label && item.nama) label.textContent = item.nama;
      parent.appendChild(element);
    }

    submenu.replaceChildren();
    entries.forEach(item => appendEntry(submenu, item));
  }

  function applyPCMenuConfig(panel, config) {
    // Konfigurasi dipasok satu kali oleh init().
    const items = window.IstighosahMenuCore.getMenuItems(config, 'pc');
    const selectors = {
      har: '[data-setting-id="har"]',
      var: '[data-setting-id="var"]',
      tat: '[data-setting-id="tat"]',
      teb: '[data-setting-id="teb"]',
      fon: '[data-setting-id="fon"]',
      tem: '[data-setting-id="tem"]',
      'u-fon': '[data-setting-id="u-fon"]',
      shor: '.settings-shortcut',
      adv: '.settings-advanced'
    };
    const managed = Object.values(selectors).map(selector => panel.querySelector(selector)).filter(Boolean);
    managed.forEach(element => { element.hidden = true; });

    // Item menu dibentuk dari katalog dan urutan pada rules.json.

    for (const item of items) {
      let element = selectors[item.id] ? panel.querySelector(selectors[item.id]) : null;

      if (!element && item.type === 'link') {
        const url = String(item.href || '');
        if (!/^(https?:|\/|\.\/|\.\.\/)/i.test(url)) continue;
        element = document.createElement('div');
        element.className = 'settings-action settings-menu-link';
        const link = document.createElement('a');
        link.className = 'settings-action__button';
        link.href = url;
        link.textContent = item.label || item.id || 'Menu';
        link.target = item.target === '_self' ? '_self' : '_blank';
        if (link.target === '_blank') link.rel = 'noopener noreferrer';
        element.appendChild(link);
      } else if (!element && item.type === 'markdown') {
        element = document.createElement('div');
        element.className = 'settings-action settings-menu-link';
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'settings-action__button';
        button.textContent = item.label || item.id || 'Informasi';
        button.addEventListener('click', () => showPCInfo(item));
        element.appendChild(button);
      } else if (!element && item.type === 'separator') {
        element = document.createElement('div');
        element.className = 'settings-menu-separator';
        element.setAttribute('role', 'separator');
        element.style.cssText = 'height:1px;margin:5px 10px;background:var(--menu-border,#ccc)';
      }

      if (!element) {
        console.warn('Item menu PC tidak memiliki elemen:', item.id);
        continue;
      }
      element.hidden = item.visible === false;
      if (typeof item.label === 'string') {
        const primary = element.matches('.settings-toggle')
          ? element.querySelector(':scope > span')
          : element.querySelector(':scope > .settings-choice__trigger, :scope > .settings-action__button, :scope > .settings-control__heading label');
        if (primary) {
          const textNode = [...primary.childNodes].find(node => node.nodeType === Node.TEXT_NODE);
          if (textNode) textNode.textContent = item.label;
          else primary.appendChild(document.createTextNode(item.label));
        } else if (!element.matches('.settings-control') && item.type !== 'separator') {
          console.warn('Elemen menu PC tidak memiliki target label:', item.id);
        }
        element.querySelectorAll('input, select').forEach(control => {
          control.setAttribute('aria-label', item.label);
        });
        const trigger = element.querySelector('.settings-choice__trigger');
        if (trigger) trigger.setAttribute('aria-label', item.label);
        const link = element.querySelector('a');
        if (link && item.type === 'link') link.setAttribute('aria-label', item.label);
      }
      panel.appendChild(element);
    }
  }




  function loadMenuStyles() {
    if (document.querySelector('link[data-pc-menu-style]')) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = new URL(window.PATH.styles.pcMenu, window.PATH_ROOT).href;
    link.dataset.pcMenuStyle = "true";
    document.head.appendChild(link);
  }

  async function init({ readings }) {
    const config = await window.IstighosahMenuCore.loadConfig({ cache: 'no-store' });
    await window.IstighosahMenuCore.loadSettings('pc');

    // Tetap terapkan pengaturan dokumen, tetapi jangan membentuk UI menu jika dinonaktifkan.
    if (!window.IstighosahMenuCore.isMenuEnabled(config)) {
      const settingsPanel = document.createElement("div");
      settingsPanel.classList.add("settings-panel--pc");
      await window.IstighosahSettings.init({ panel: settingsPanel, readings, rulesConfig: config });
      return;
    }

    loadMenuStyles();
    const menu = createMenuShell();
    const trigger = menu.querySelector(".menu-trigger");
    const panel = menu.querySelector("#menu-panel");
    panel.classList.add("settings-panel--pc");
    initMenuResponsivePC(panel, config);
    await window.IstighosahSettings.init({ panel, readings, rulesConfig: config });
    setupPCShortcuts(panel, config);
    arrangePCAdvanced(panel, config);
    applyPCMenuConfig(panel, config);
    window.IstighosahAndroidView?.addMenuItem(panel);

    // Nilai awal pin mengikuti default.pin; pilihan tersimpan mengesampingkan nilai bawaan.
    let keepMenu = window.IstighosahMenuCore.isEnabled(config.shared?.default?.pin);
    try {
      const storedPin = localStorage.getItem('istighosah-pc-menu-pinned');
      if (storedPin !== null) keepMenu = storedPin === 'true';
      else localStorage.setItem('istighosah-pc-menu-pinned', String(keepMenu));
    } catch {}

    const header = document.createElement('div');
    header.className = 'pc-menu-header';
    const headerText = document.createElement('button');
    headerText.type = 'button';
    headerText.className = 'pc-menu-header__text';
    headerText.textContent = 'Setting';
    headerText.setAttribute('aria-label', 'Kembali dan tutup menu');

    const pinButton = document.createElement('button');
    pinButton.type = 'button';
    pinButton.className = 'pc-menu-pin';
    pinButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3h8l-1.5 5 3 3v2H6.5v-2l3-3L8 3Z"></path><path d="M12 13v8"></path></svg>';
    const syncPin = () => {
      pinButton.dataset.pinned = String(keepMenu);
      pinButton.setAttribute('aria-pressed', String(keepMenu));
      pinButton.setAttribute('aria-label', keepMenu ? 'Lepas pin menu' : 'Sematkan menu');
      pinButton.title = keepMenu ? 'Lepas pin menu' : 'Sematkan menu';
    };
    syncPin();

    const setMenuOpen = open => {
      const shouldOpen = Boolean(open || keepMenu);
      panel.hidden = !shouldOpen;
      trigger.setAttribute('aria-expanded', String(shouldOpen));
    };
    const closeMenu = () => {
      panel.querySelectorAll('.settings-choice--cascade.is-expanded')
        .forEach(group => group.classList.remove('is-expanded'));
      setMenuOpen(false);
    };

    headerText.addEventListener('click', closeMenu);
    headerText.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      closeMenu();
    });
    pinButton.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      keepMenu = !keepMenu;
      try { localStorage.setItem('istighosah-pc-menu-pinned', String(keepMenu)); } catch {}
      syncPin();
      if (keepMenu) setMenuOpen(true);
      else {
        panel.classList.remove('keep-menu-active');
        panel.querySelectorAll('.settings-choice--cascade.is-expanded')
          .forEach(group => group.classList.remove('is-expanded'));
      }
    });

    header.append(headerText, pinButton);
    panel.prepend(header);

    const submenuGroups = [...panel.querySelectorAll('.settings-choice--cascade')];
    const keepLastHighlightedSubmenu = group => {
      const activePath = new Set();
      let current = group;
      while (current && panel.contains(current)) {
        if (current.matches('.settings-choice--cascade')) activePath.add(current);
        current = current.parentElement?.closest('.settings-choice--cascade') || null;
      }
      submenuGroups.forEach(item => {
        const active = activePath.has(item);
        item.classList.toggle('is-expanded', active);
        if (!active) item.querySelector('.settings-choice__trigger')?.blur();
      });
    };

    panel.classList.toggle('keep-menu-active', keepMenu);
    submenuGroups.forEach(group => {
      group.addEventListener('pointerenter', () => {
        if (keepMenu) keepLastHighlightedSubmenu(group);
      });
      group.addEventListener('pointerleave', () => {
        if (!keepMenu) group.classList.remove('is-expanded');
      });
    });

    menu.addEventListener('pointerenter', () => {
      if (window.matchMedia("(min-width: 701px)").matches) setMenuOpen(true);
    });
    trigger.addEventListener("click", () => setMenuOpen(panel.hidden));
    document.addEventListener("click", event => {
      if (event.target instanceof Node && menu.contains(event.target)) return;
      if (!keepMenu) setMenuOpen(false);
    });
    if (keepMenu) setMenuOpen(true);
  }

  window.PCMenu = { init };
})();
