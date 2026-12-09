(() => {
  "use strict";

  let isMenuEnabled = false;
  let trigger = null;
  let panel = null;
  let outsideTapTimer = null;
  let keepMenu = false;
  let settingsPanel = null;
  let menuConfig = null;
  let gestureEnabled = false;
  let fontScaleInput = null;
  let fontFocusPanel = null;
  let openFontSizeFocus = null;
  let openSpacingFocus = null;
  let spacingFocusPanel = null;
  let dismissFontFocusClick = false;
  let gestureConfig = null;
  let swipeStart = null;
  let configDefaultGesture = false;
  const outsideTapDelay = 350;
  const keepMenuStorageKey = "istighosah-android-keep-menu";
  const gestureStorageKey = "istighosah-gesture-enabled";
  const menuSizeStorageKey = "istighosah-ukuranmenu-plus";

  function setupGoogleSearch(config) {
    // Aktif berarti browser boleh menampilkan seleksi teks dan aksi Google Search.
    if (window.IstighosahMenuCore.isEnabled(config.android?.default?.sea)) return;

    document.addEventListener("contextmenu", event => event.preventDefault(), true);
    document.addEventListener("selectstart", event => event.preventDefault(), true);
  }

  function setMenuOpen(open, force = false) {
    if (!panel || !trigger) return;
    if (!open && keepMenu && !force) return;
    panel.hidden = !open;
    trigger.setAttribute("aria-expanded", String(open));
    trigger.setAttribute("aria-label", open ? "Tutup menu" : "Buka menu");
  }

  function clearOutsideTap() {
    if (outsideTapTimer !== null) {
      window.clearTimeout(outsideTapTimer);
      outsideTapTimer = null;
    }
  }

  function createMenuTrigger() {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "menu-trigger";
    button.setAttribute("aria-label", "Buka menu");
    button.setAttribute("aria-controls", "menu-panel");
    button.setAttribute("aria-expanded", "false");
    button.innerHTML = '<span></span><span></span><span></span>';
    button.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();
      clearOutsideTap();
      setMenuOpen(panel.hidden);
    });
    return button;
  }

  function createMenuPanel(config) {
    const menu = document.createElement("div");
    menu.id = "menu-panel";
    menu.className = "settings-panel--android android-menu-grid";
    menu.setAttribute("role", "menu");
    menu.setAttribute("aria-label", "Menu Android");
    menu.hidden = true;

    const hideGridValue = config.android?.parameter?.menu?.["hide-grid-menu"]?.value ?? 0;
    if (![0, 1, 2].includes(hideGridValue)) {
      throw new Error("parameter.android.menu.hide-grid-menu.value harus 0, 1, atau 2.");
    }
    menu.dataset.hideGridMenu = String(hideGridValue);

    const subScale = config.android?.parameter?.menu?.["sub-skala"] ?? 0;
    if (typeof subScale !== "number" || !Number.isFinite(subScale) || subScale <= -1) {
      throw new Error("parameter.android.menu.sub-skala harus berupa angka lebih besar dari -1.");
    }
    const subScaleFactor = 1 + subScale;
    menu.style.setProperty("--android-menu-sub-font-size", (subScaleFactor * 100) + "%");
    menu.style.setProperty("--android-menu-sub-row-height", (38 * subScaleFactor) + "px");
    menu.style.setProperty("--android-menu-sub-scale-factor", String(subScaleFactor));

    const header = document.createElement("div");
    header.className = "android-menu-row android-menu-header";
    header.setAttribute("role", "presentation");

    const headerText = document.createElement("div");
    headerText.className = "android-menu-cell android-menu-cell--text";
    headerText.textContent = "Setting";
    const headerSymbol = document.createElement("div");
    headerSymbol.className = "android-menu-cell android-menu-cell--symbol";
    const pinButton = document.createElement("button");
    pinButton.type = "button";
    pinButton.className = "android-menu-pin";
    pinButton.setAttribute("aria-pressed", String(keepMenu));
    pinButton.setAttribute("aria-label", keepMenu ? "Lepas pin menu" : "Sematkan menu");
    pinButton.title = keepMenu ? "Lepas pin menu" : "Sematkan menu";
    pinButton.dataset.pinned = String(keepMenu);
    pinButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3h8l-1.5 5 3 3v2H6.5v-2l3-3L8 3Z"></path><path d="M12 13v8"></path></svg>';
    pinButton.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();
      keepMenu = !keepMenu;
      pinButton.dataset.pinned = String(keepMenu);
      pinButton.setAttribute("aria-pressed", String(keepMenu));
      pinButton.setAttribute("aria-label", keepMenu ? "Lepas pin menu" : "Sematkan menu");
      pinButton.title = keepMenu ? "Lepas pin menu" : "Sematkan menu";
      try {
        localStorage.setItem(keepMenuStorageKey, String(keepMenu));
      } catch (error) {
        console.warn("Status Keep Menu tidak dapat disimpan.", error);
      }
    });
    headerSymbol.appendChild(pinButton);
    header.append(headerText, headerSymbol);

    // Area teks berfungsi sebagai tombol kembali; area ikon hanya untuk pin.
    headerText.setAttribute("role", "button");
    headerText.tabIndex = 0;
    headerText.setAttribute("aria-label", "Kembali dan tutup menu");
    headerText.addEventListener("click", () => {
      clearOutsideTap();
      setMenuOpen(false, true);
    });
    headerText.addEventListener("keydown", event => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      clearOutsideTap();
      setMenuOpen(false, true);
    });

    menu.appendChild(header);

    const menuOrder = window.IstighosahMenuCore.getMenuOrder(config, "android");
    for (const group of menuOrder) {
      const isSubOrder = group.isSubOrder;
      for (const item of group.rows) {
        const row = document.createElement("div");
        row.className = isSubOrder
          ? "android-menu-row android-menu-row--sub"
          : "android-menu-row";
        row.dataset.menuId = item.id;
        if (item.id === "ins" && window.AndroidPwaInstall?.isInstalled?.()) row.hidden = true;
        if (item.parentId) row.dataset.parentId = item.parentId;

        const firstColumn = document.createElement("div");
        firstColumn.className = "android-menu-cell android-menu-cell--text";
        firstColumn.textContent = item.label;
        if (isSubOrder) {
          const menuStyle = config.android?.parameter?.menu || {};
          const italic = menuStyle.italic;
          const indent = menuStyle["sub-spasi-awal"];
          if (italic !== 0 && italic !== 1) {
            throw new Error("parameter.android.menu.italic harus bernilai 0 atau 1.");
          }
          if (typeof indent !== "number" || !Number.isFinite(indent) || indent < 0) {
            throw new Error("parameter.android.menu.sub-spasi-awal harus berupa angka nol atau lebih.");
          }
          firstColumn.style.fontStyle = italic === 1 ? "italic" : "normal";
          firstColumn.style.setProperty("--android-menu-sub-indent", indent + "ch");
        }
        const secondColumn = document.createElement("div");
        secondColumn.className = "android-menu-cell android-menu-cell--symbol";

        let icon = null;
        if (item.jenis === "boolean") {
          icon = document.createElement("span");
          icon.className = "android-menu-icon android-menu-icon--checkbox";
          const defaultValue = config.shared?.default?.[item.id]
            ?? config.android?.default?.[item.id];
          icon.dataset.checked = String(window.IstighosahMenuCore.isEnabled(defaultValue));
        } else if (item.jenis === "pilihan" || item.jenis === "menu" || item.jenis === "kelompok") {
          icon = document.createElement("span");
          icon.className = "android-menu-icon android-menu-icon--arrow";
        } else if (item.jenis === "opsi") {
          const defaultChoice = config.shared?.default?.[item.parentId]
            ?? config.android?.default?.[item.parentId];
          const selected = String(defaultChoice) === String(item.id);
          icon = document.createElement("span");
          icon.className = "android-menu-icon android-menu-icon--check";
          icon.dataset.selected = String(selected);
          icon.textContent = "✓";
        }

        if (icon) {
          icon.setAttribute("aria-hidden", "true");
          secondColumn.appendChild(icon);
        }

        row.append(firstColumn, secondColumn);
        if (item.jenis === "boolean" && item.id !== "keep") {
          const defaultValue = config.shared?.default?.[item.id]
            ?? config.android?.default?.[item.id]
            ?? 0;
          let checked = window.IstighosahMenuCore.isEnabled(defaultValue);
          if (item.id === "ges") {
            try {
              const saved = localStorage.getItem(gestureStorageKey);
              if (saved === "true" || saved === "false") checked = saved === "true";
            } catch (error) {
              console.warn("Status Gesture tidak dapat dibaca.", error);
            }
          }
          if (icon) {
            icon.dataset.checked = String(checked);
            icon.setAttribute("role", "checkbox");
            icon.setAttribute("aria-checked", String(checked));
          }
          row.setAttribute("role", "checkbox");
          row.setAttribute("aria-checked", String(checked));
          row.tabIndex = 0;
          const toggleBoolean = () => {
            const control = settingsPanel?.querySelector(
              '[data-setting-id="' + item.id + '"] input[type="checkbox"]'
            );
            if (control) {
              control.checked = !control.checked;
              control.dispatchEvent(new Event("change", { bubbles: true }));
              checked = control.checked;
            } else {
              checked = !checked;
              if (item.id === "ges") {
                gestureEnabled = checked;
                try { localStorage.setItem(gestureStorageKey, String(checked)); }
                catch (error) { console.warn("Status Gesture tidak dapat disimpan.", error); }
              }
            }
            row.setAttribute("aria-checked", String(checked));
            if (icon) {
              icon.dataset.checked = String(checked);
              icon.setAttribute("aria-checked", String(checked));
            }
          };
          row.addEventListener("click", toggleBoolean);
          row.addEventListener("keydown", event => {
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault();
            toggleBoolean();
          });
        }

        if (item.jenis === "aksi" || item.jenis === "markdown") {
          row.setAttribute("role", "button");
          row.tabIndex = 0;
          const runAction = () => {
            if (item.jenis === "aksi" && item.id === "ins") {
              setMenuOpen(false, true);
              if (typeof window.AndroidPwaInstall === "function") {
                window.AndroidPwaInstall();
              } else {
                window.alert("Modul instalasi Android belum berhasil dimuat.");
              }
              return;
            }
            if (item.jenis === "aksi" && (item.id === "res" || item.id === "rel")) {
              const action = settingsPanel?.querySelector(
                '[data-setting-id="' + item.id + '"] .settings-action__button'
              );
              if (action) action.click();
              else console.warn("Aksi Advanced tidak ditemukan:", item.id);
              return;
            }
            if (item.jenis === "markdown" && (item.id === "ban" || item.id === "ten")) {
              showAndroidInfo(item);
            }
          };
          row.addEventListener("click", runAction);
          row.addEventListener("keydown", event => {
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault();
            runAction();
          });
        }

        if (item.id === "j-nas") {
          row.setAttribute("role", "button");
          row.tabIndex = 0;
          const openSpacingPanel = () => {
            if (typeof openSpacingFocus === "function") openSpacingFocus();
          };
          row.addEventListener("click", openSpacingPanel);
          row.addEventListener("keydown", event => {
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault();
            openSpacingPanel();
          });
        }

        if (item.id === "u-fon") {
          row.setAttribute("role", "button");
          row.tabIndex = 0;
          const openFontPanel = () => {
            if (typeof openFontSizeFocus === "function") openFontSizeFocus();
          };
          row.addEventListener("click", openFontPanel);
          row.addEventListener("keydown", event => {
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault();
            openFontPanel();
          });
        }
        if (item.id === "u-men" || item.id === "tem" || item.id === "fon" || item.id === "adv") {
          row.dataset.hasSubmenu = "true";
          row.dataset.expanded = "false";
          row.setAttribute("aria-expanded", "false");
          row.tabIndex = 0;
          const toggleOptions = () => {
            // Pertahankan posisi viewport menu; perubahan tinggi submenu hanya
            // menambah/mengurangi baris ke arah bawah dari item induknya.
            const previousScrollTop = menu.scrollTop;
            const expanded = row.dataset.expanded !== "true";
            row.dataset.expanded = String(expanded);
            row.setAttribute("aria-expanded", String(expanded));
            menu.querySelectorAll('.android-menu-row--sub[data-parent-id="' + item.id + '"]').forEach(subRow => {
              subRow.hidden = !expanded;
            });
            menu.scrollTop = previousScrollTop;
          };
          row.addEventListener("click", toggleOptions);
          row.addEventListener("keydown", event => {
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault();
            toggleOptions();
          });
        }

        if (isSubOrder && item.parentId === "adv") {
          row.hidden = true;
        }

        if (isSubOrder && (item.parentId === "tem" || item.parentId === "fon")) {
          row.hidden = true;
          row.setAttribute("role", "menuitemradio");
          row.tabIndex = 0;
          const applyChoice = () => {
            const control = settingsPanel?.querySelector(
              '[data-setting-id="' + item.parentId + '"] select'
            );
            if (!control || !Array.from(control.options).some(option => String(option.value) === String(item.id))) {
              console.warn("Kontrol pilihan tidak ditemukan untuk " + item.parentId);
              return;
            }
            control.value = String(item.id);
            control.dispatchEvent(new Event("change", { bubbles: true }));
            updateChoiceSelection(item.parentId, item.id);
          };
          row.addEventListener("click", applyChoice);
          row.addEventListener("keydown", event => {
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault();
            applyChoice();
          });
        }

        if (isSubOrder && item.parentId === "u-men") {
          row.hidden = true;
          row.setAttribute("role", "menuitemradio");
          row.tabIndex = 0;
          const applySize = () => {
            const scale = Number(config.android?.parameter?.["u-men"]?.[item.id]);
            if (!Number.isFinite(scale) || scale <= 0) {
              throw new Error("Skala ukuran menu tidak valid untuk opsi " + item.id);
            }
            menu.style.setProperty("--android-menu-zoom", String(scale));
            menu.querySelectorAll('.android-menu-row--sub[data-parent-id="u-men"]').forEach(optionRow => {
              const selected = optionRow === row;
              optionRow.setAttribute("aria-checked", String(selected));
              const checkIcon = optionRow.querySelector(".android-menu-icon--check");
              if (checkIcon) checkIcon.dataset.selected = String(selected);
            });
            try {
              localStorage.setItem(menuSizeStorageKey, String(item.id));
            } catch (error) {
              console.warn("Ukuran menu tidak dapat disimpan.", error);
            }
          };
          row.addEventListener("click", applySize);
          row.addEventListener("keydown", event => {
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault();
            applySize();
          });
        }

        menu.appendChild(row);
      }
    }

    return menu;
  }

  function applyMenuGridWidth(menu, config) {
    const referenceId = config.android?.parameter?.menu?.["acuan-lebar-menu-android"];
    const trailingSpaces = config.android?.parameter?.menu?.["spasi-akhir"];
    if (typeof referenceId !== "string" || !referenceId.trim()) {
      throw new Error("acuan-lebar-menu-android belum ditentukan pada rules.json.");
    }
    if (!Number.isInteger(trailingSpaces) || trailingSpaces < 0) {
      throw new Error("spasi-akhir harus berupa bilangan bulat nol atau lebih.");
    }

    const referenceRow = Array.from(menu.querySelectorAll(".android-menu-row"))
      .find(row => row.dataset.menuId === referenceId);
    const referenceCell = referenceRow?.querySelector(".android-menu-cell--text");
    if (!referenceCell) {
      throw new Error("ID acuan lebar menu tidak ditemukan: " + referenceId);
    }

    const sampleCell = menu.querySelector(".android-menu-cell--text");
    if (!sampleCell) return;

    const style = window.getComputedStyle(sampleCell);
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Pengukur lebar teks menu tidak tersedia.");

    context.font = style.font;
    const measuredText = referenceCell.textContent + " ".repeat(trailingSpaces);
    const textWidth = context.measureText(measuredText).width;
    const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    const labelWidth = Math.ceil(textWidth + padding);
    const controlWidth = 28;
    const borderWidth = 2;

    menu.style.setProperty("--android-menu-label-width", labelWidth + "px");
    menu.style.width = (labelWidth + controlWidth + borderWidth) + "px";
  }

  function setupOutsideTap() {
    document.addEventListener("click", event => {
      const target = event.target instanceof Element
        ? event.target
        : event.target?.parentElement;

      if (dismissFontFocusClick) {
        dismissFontFocusClick = false;
        return;
      }
      if (!target || target.closest(".menu-trigger, .android-font-focus, .android-spacing-focus") || panel.contains(target)) return;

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

    document.addEventListener("keydown", event => {
      if (event.key !== "Escape" || panel.hidden) return;
      clearOutsideTap();
      setMenuOpen(false);
    });
  }

  async function init() {
    const config = await window.IstighosahMenuCore.loadConfig({ cache: "no-store" });
    menuConfig = config;
    keepMenu = window.IstighosahMenuCore.isEnabled(config.shared?.default?.pin);
    try {
      const savedKeep = localStorage.getItem(keepMenuStorageKey);
      if (savedKeep === "true" || savedKeep === "false") keepMenu = savedKeep === "true";
      else localStorage.setItem(keepMenuStorageKey, String(keepMenu));
    } catch (error) {
      console.warn("Status Keep Menu tidak dapat dibaca.", error);
    }
    gestureConfig = config.android?.parameter?.gesture?.fon || null;
    configDefaultGesture = window.IstighosahMenuCore.isEnabled(config.android?.default?.ges);
    setupGoogleSearch(config);
    isMenuEnabled = window.IstighosahMenuCore.isMenuEnabled(config);

    if (!isMenuEnabled) return;

    const anchor = document.querySelector(".document-basmalah");
    if (!anchor) throw new Error("Tempat ikon menu Android tidak ditemukan.");

    trigger = createMenuTrigger();
    panel = createMenuPanel(config);
    anchor.prepend(trigger);
    document.body.appendChild(panel);
    window.addEventListener("android-pwa-install-state", event => {
      const installRow = panelElement("ins");
      if (installRow) installRow.hidden = event.detail?.installed === true;
    });
    applyMenuGridWidth(panel, config);
    const sizeOptions = config.katalog?.find(item => item.id === "u-men")?.["u-men-sub"] || [];
    let savedSize = null;
    try { savedSize = localStorage.getItem(menuSizeStorageKey); } catch (error) {}
    const configuredDefaultSize = String(
      config.android?.default?.["u-men"] ?? sizeOptions[0]?.id ?? "2"
    );
    const defaultSize = sizeOptions.some(option => String(option.id) === configuredDefaultSize)
      ? configuredDefaultSize
      : String(sizeOptions[0]?.id ?? "2");
    const initialSize = sizeOptions.some(option => String(option.id) === savedSize)
      ? savedSize
      : defaultSize;
    if (savedSize !== initialSize) {
      try { localStorage.setItem(menuSizeStorageKey, initialSize); }
      catch (error) { console.warn("Ukuran menu awal tidak dapat disimpan.", error); }
    }
    const initialScale = Number(config.android?.parameter?.["u-men"]?.[initialSize]);
    if (Number.isFinite(initialScale) && initialScale > 0) {
      panel.style.setProperty("--android-menu-zoom", String(initialScale));
      panel.querySelectorAll('.android-menu-row--sub[data-parent-id="u-men"]').forEach(row => {
        const selected = row.dataset.menuId === initialSize;
        row.setAttribute("aria-checked", String(selected));
        const checkIcon = row.querySelector(".android-menu-icon--check");
        if (checkIcon) checkIcon.dataset.selected = String(selected);
      });
    }
    setupOutsideTap();
  }

  async function showAndroidInfo(item) {
    try {
      const { markdown } = await window.IstighosahMenuCore.loadInfoContent(item);

      let dialog = document.getElementById("android-info-dialog");
      if (!dialog) {
        dialog = document.createElement("div");
        dialog.id = "android-info-dialog";
        dialog.className = "android-info-dialog";
        dialog.hidden = true;
        dialog.innerHTML = '<section class="android-info-card" role="dialog" aria-modal="true"><header class="android-info-header"><strong class="android-info-title"></strong><button type="button" class="android-info-close" aria-label="Tutup">×</button></header><article class="android-info-content"></article></section>';
        document.body.appendChild(dialog);
        const closeDialog = () => {
          dialog.hidden = true;
          if (keepMenu) setMenuOpen(true, true);
        };
        dialog.addEventListener("click", event => {
          if (event.target === dialog || event.target.closest(".android-info-close")) closeDialog();
        });
        document.addEventListener("keydown", event => {
          if (event.key === "Escape" && !dialog.hidden) closeDialog();
        });
      }
      dialog.querySelector(".android-info-title").textContent = item.label || item.id;
      await window.IstighosahMenuCore.renderMarkdown(markdown, dialog.querySelector(".android-info-content"));
      dialog.hidden = false;
    } catch (error) {
      console.error(error);
      window.alert(error.message || "Informasi gagal dimuat.");
    }
  }

  function updateChoiceSelection(parentId, selectedId) {
    panel?.querySelectorAll('.android-menu-row--sub[data-parent-id="' + parentId + '"]').forEach(row => {
      const selected = String(row.dataset.menuId) === String(selectedId);
      row.setAttribute("aria-checked", String(selected));
      const icon = row.querySelector(".android-menu-icon--check");
      if (icon) icon.dataset.selected = String(selected);
    });
  }

  function bindSettings(panel, readings) {
    settingsPanel = panel;
    if (!settingsPanel || !menuPanelReady()) return;
    for (const parentId of ["tem", "fon"]) {
      const control = settingsPanel.querySelector('[data-setting-id="' + parentId + '"] select');
      if (control) updateChoiceSelection(parentId, control.value);
    }
    const fontControl = settingsPanel.querySelector('[data-setting-id="u-fon"] input[type="range"]');
    fontScaleInput = fontControl || null;
    setupFontSizeFocus();
    setupSpacingFocus();
    const gestureDefault = gestureConfig?.["enabled-by"]
      ? (configDefaultGesture ?? false)
      : false;
    gestureEnabled = gestureDefault;
    try {
      const savedGesture = localStorage.getItem(gestureStorageKey);
      if (savedGesture === "true" || savedGesture === "false") gestureEnabled = savedGesture === "true";
      else localStorage.setItem(gestureStorageKey, String(gestureEnabled));
    } catch (error) {
      console.warn("Status Gesture tidak dapat dibaca.", error);
    }
    const gestureRow = panelElement("ges");
    if (gestureRow) {
      const gestureIcon = gestureRow.querySelector(".android-menu-icon--checkbox");
      gestureRow.setAttribute("aria-checked", String(gestureEnabled));
      if (gestureIcon) {
        gestureIcon.dataset.checked = String(gestureEnabled);
        gestureIcon.setAttribute("aria-checked", String(gestureEnabled));
      }
    }
    if (readings && fontScaleInput) setupFontSwipe(readings);
    settingsPanel.querySelectorAll('[data-setting-id] input[type="checkbox"]').forEach(control => {
      const settingId = control.closest("[data-setting-id]")?.dataset.settingId;
      const row = panelElement(settingId);
      if (!row) return;
      const icon = row.querySelector(".android-menu-icon--checkbox");
      row.setAttribute("aria-checked", String(control.checked));
      if (icon) {
        icon.dataset.checked = String(control.checked);
        icon.setAttribute("aria-checked", String(control.checked));
      }
    });
  }

  function adjustFontScaleStep(direction) {
    if (!fontScaleInput || (direction !== 1 && direction !== -1)) return;
    const minimum = Number(fontScaleInput.min);
    const maximum = Number(fontScaleInput.max);
    const step = Number(fontScaleInput.step) || 1;
    const current = Number(fontScaleInput.value);
    if (!Number.isFinite(current) || !Number.isFinite(minimum) || !Number.isFinite(maximum)) return;
    const next = Math.min(maximum, Math.max(minimum, current + direction * step));
    if (next === current) return;
    fontScaleInput.value = String(next);
    fontScaleInput.dispatchEvent(new Event("input", { bubbles: true }));
  }
  function setupFontSwipe(readings) {
    if (readings.dataset.fontSwipeReady === "true") return;
    readings.dataset.fontSwipeReady = "true";
    readings.addEventListener("touchstart", event => {
      if (!gestureEnabled || event.touches.length !== 1) {
        swipeStart = null;
        return;
      }
      const touch = event.touches[0];
      swipeStart = { x: touch.clientX, y: touch.clientY };
    }, { passive: true });
    readings.addEventListener("touchend", event => {
      if (!gestureEnabled || !swipeStart || event.changedTouches.length !== 1) {
        swipeStart = null;
        return;
      }
      const touch = event.changedTouches[0];
      const deltaX = touch.clientX - swipeStart.x;
      const deltaY = touch.clientY - swipeStart.y;
      swipeStart = null;
      if (Math.abs(deltaX) < 55 || Math.abs(deltaX) < Math.abs(deltaY) * 1.35) return;
      const action = deltaX > 0 ? gestureConfig?.["swipe-right"] : gestureConfig?.["swipe-left"];
      const direction = action === "increase" ? 1 : action === "decrease" ? -1 : 0;
      if (direction) adjustFontScaleStep(direction);
    }, { passive: true });
    readings.addEventListener("touchcancel", () => { swipeStart = null; }, { passive: true });
  }

  function setupFontSizeFocus() {
    const source = fontScaleInput;
    if (!source || fontFocusPanel) return;

    const focusPanel = document.createElement("div");
    focusPanel.className = "android-font-focus";
    focusPanel.hidden = true;
    focusPanel.innerHTML = '<section class="android-font-focus__sheet" aria-label="Pengaturan ukuran font"><button class="android-font-focus__step" type="button" data-step="-1" aria-label="Perkecil ukuran font">−</button><input class="android-font-focus__range" type="range" aria-label="Ukuran font"><button class="android-font-focus__step" type="button" data-step="1" aria-label="Perbesar ukuran font">+</button><output class="android-font-focus__value" role="button" tabindex="0" aria-label="Kembalikan ukuran font ke nilai bawaan" title="Klik untuk mengembalikan nilai bawaan"></output></section>';
    document.body.appendChild(focusPanel);
    fontFocusPanel = focusPanel;

    const syncPanelWidth = () => {
      const portrait = window.matchMedia("(orientation: portrait)").matches;
      const width = portrait
        ? document.documentElement.clientWidth
        : Number(localStorage.getItem("android-portrait-viewport-width")) || Math.min(screen.width, screen.height);
      if (portrait) localStorage.setItem("android-portrait-viewport-width", String(width));
      focusPanel.style.setProperty("--android-slider-width", width + "px");
    };
    syncPanelWidth();
    window.addEventListener("resize", syncPanelWidth);
    window.visualViewport?.addEventListener("resize", syncPanelWidth);

    const range = focusPanel.querySelector(".android-font-focus__range");
    const value = focusPanel.querySelector(".android-font-focus__value");
    const defaultValue = source.defaultValue || "120";
    range.min = source.min;
    range.max = source.max;
    range.step = source.step;

    const sync = () => {
      range.value = source.value;
      const progress = (Number(source.value) - Number(range.min))
        / (Number(range.max) - Number(range.min)) * 100;
      range.style.setProperty("--font-progress", progress + "%");
      value.value = source.value + "%";
      value.textContent = source.value + "%";
    };
    const setValue = next => {
      source.value = String(Math.min(Number(source.max), Math.max(Number(source.min), next)));
      source.dispatchEvent(new Event("input", { bubbles: true }));
      sync();
    };
    const close = () => {
      focusPanel.hidden = true;
      document.body.classList.remove("android-font-focus-open");
      if (keepMenu) setMenuOpen(true, true);
    };
    openFontSizeFocus = () => {
      setMenuOpen(false, true);
      sync();
      focusPanel.hidden = false;
      document.body.classList.add("android-font-focus-open");
    };
    const reset = () => setValue(Number(defaultValue));

    const percentagePopup = document.createElement("output");
    percentagePopup.className = "android-font-percentage-popup";
    percentagePopup.setAttribute("aria-live", "polite");
    percentagePopup.setAttribute("aria-atomic", "true");
    percentagePopup.hidden = true;
    document.body.appendChild(percentagePopup);
    let percentagePopupTimer = null;
    const showPercentagePopup = () => {
      percentagePopup.textContent = source.value + "%";
      percentagePopup.hidden = false;
      percentagePopup.classList.remove("is-visible");
      void percentagePopup.offsetWidth;
      percentagePopup.classList.add("is-visible");
      clearTimeout(percentagePopupTimer);
      percentagePopupTimer = setTimeout(() => {
        percentagePopup.classList.remove("is-visible");
        percentagePopup.hidden = true;
      }, 850);
    };

    source.addEventListener("input", () => {
      sync();
      showPercentagePopup();
    });
    range.addEventListener("input", () => setValue(Number(range.value)));
    focusPanel.querySelectorAll("[data-step]").forEach(button => {
      button.addEventListener("click", () => {
        adjustFontScaleStep(Number(button.dataset.step));
      });
    });
    value.addEventListener("click", reset);
    value.addEventListener("keydown", event => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      reset();
    });
    document.addEventListener("pointerdown", event => {
      if (!focusPanel.hidden && !focusPanel.querySelector(".android-font-focus__sheet").contains(event.target)) {
        dismissFontFocusClick = true;
        close();
      }
    }, true);
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && !focusPanel.hidden) close();
    });
  }
 
  function setupSpacingFocus() {
    if (!settingsPanel || spacingFocusPanel) return;
    const sources = [
      { id: "j-bar", label: "Jarak Baris", kind: "line" },
      { id: "j-bag", label: "Jarak Bagian", kind: "block" }
    ].map(item => ({
      ...item,
      source: settingsPanel.querySelector('[data-setting-id="' + item.id + '"] input[type="range"]')
    }));
    if (sources.some(item => !item.source)) return;

    const focusPanel = document.createElement("div");
    focusPanel.className = "android-spacing-focus";
    focusPanel.hidden = true;
    focusPanel.innerHTML = '<section class="android-spacing-focus__sheet" aria-label="Pengaturan jarak naskah"></section>';
    const sheet = focusPanel.querySelector(".android-spacing-focus__sheet");
    document.body.appendChild(focusPanel);
    spacingFocusPanel = focusPanel;

    const syncPanelWidth = () => {
      const portrait = window.matchMedia("(orientation: portrait)").matches;
      const width = portrait
        ? document.documentElement.clientWidth
        : Number(localStorage.getItem("android-portrait-viewport-width")) || Math.min(screen.width, screen.height);
      if (portrait) localStorage.setItem("android-portrait-viewport-width", String(width));
      focusPanel.style.setProperty("--android-slider-width", width + "px");
    };
    syncPanelWidth();
    window.addEventListener("resize", syncPanelWidth);
    window.visualViewport?.addEventListener("resize", syncPanelWidth);

    const popup = document.createElement("output");
    popup.className = "android-font-percentage-popup";
    popup.setAttribute("aria-live", "polite");
    popup.setAttribute("aria-atomic", "true");
    popup.hidden = true;
    document.body.appendChild(popup);
    let popupTimer = null;
    const showPopup = text => {
      popup.textContent = text;
      popup.hidden = false;
      popup.classList.remove("is-visible");
      void popup.offsetWidth;
      popup.classList.add("is-visible");
      clearTimeout(popupTimer);
      popupTimer = setTimeout(() => {
        popup.classList.remove("is-visible");
        popup.hidden = true;
      }, 850);
    };

    sources.forEach(control => {
      const row = document.createElement("div");
      row.className = "android-spacing-focus__control";
      const heading = document.createElement("div");
      heading.className = "android-spacing-focus__heading";
      const label = document.createElement("span");
      label.textContent = control.label;
      const value = document.createElement("output");
      value.className = "android-font-focus__value";
      value.title = "Ketuk untuk mengembalikan nilai bawaan";
      value.setAttribute("role", "button");
      value.tabIndex = 0;
      heading.append(label, value);
      const tools = document.createElement("div");
      tools.className = "android-spacing-focus__tools";
      const minus = document.createElement("button");
      minus.type = "button";
      minus.className = "android-font-focus__step";
      minus.textContent = "−";
      minus.setAttribute("aria-label", "Kurangi " + control.label);
      const range = document.createElement("input");
      range.type = "range";
      range.className = "android-font-focus__range";
      range.min = control.source.min;
      range.max = control.source.max;
      range.step = control.source.step;
      range.setAttribute("aria-label", control.label);
      const plus = document.createElement("button");
      plus.type = "button";
      plus.className = "android-font-focus__step";
      plus.textContent = "+";
      plus.setAttribute("aria-label", "Tambah " + control.label);
      tools.append(minus, range, plus);
      row.append(heading, tools);
      sheet.appendChild(row);
      control.range = range;
      control.value = value;

      const formatValue = () => control.kind === "line"
        ? (Number(control.source.value) > 0 ? "+" : "") + Number(control.source.value).toFixed(2)
        : Number(control.source.value) + " px";
      const sync = () => {
        range.value = control.source.value;
        const min = Number(range.min);
        const max = Number(range.max);
        const current = Number(control.source.value);
        const progress = max === min ? 0 : (current - min) / (max - min) * 100;
        range.style.setProperty("--font-progress", progress + "%");
        value.textContent = formatValue();
      };
      const setValue = next => {
        const min = Number(range.min);
        const max = Number(range.max);
        const bounded = Math.min(max, Math.max(min, next));
        if (!Number.isFinite(bounded) || bounded === Number(control.source.value)) return;
        control.source.value = String(bounded);
        control.source.dispatchEvent(new Event("input", { bubbles: true }));
      };
      range.addEventListener("input", () => setValue(Number(range.value)));
      minus.addEventListener("click", () => setValue(Number(control.source.value) - Number(range.step || 1)));
      plus.addEventListener("click", () => setValue(Number(control.source.value) + Number(range.step || 1)));
      const reset = () => setValue(Number(menuConfig?.shared?.default?.[control.id] ?? control.source.defaultValue));
      value.addEventListener("click", reset);
      value.addEventListener("keydown", event => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        reset();
      });
      control.source.addEventListener("input", () => {
        sync();
        showPopup(formatValue());
      });
      sync();
    });

    const close = () => {
      focusPanel.hidden = true;
      document.body.classList.remove("android-spacing-focus-open");
      if (keepMenu) setMenuOpen(true, true);
    };
    openSpacingFocus = () => {
      setMenuOpen(false, true);
      focusPanel.hidden = false;
      document.body.classList.add("android-spacing-focus-open");
    };
    document.addEventListener("pointerdown", event => {
      if (!focusPanel.hidden && !sheet.contains(event.target)) {
        dismissFontFocusClick = true;
        close();
      }
    }, true);
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && !focusPanel.hidden) close();
    });
  }

  function menuPanelReady() {
    return Boolean(panel);
  }

  function panelElement(id) {
    return panel?.querySelector('.android-menu-row[data-menu-id="' + id + '"]') || null;
  }

  window.AndroidMenu = {
    init,
    bindSettings,
    get isMenu() {
      return isMenuEnabled;
    }
  };
})();
