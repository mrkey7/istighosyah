(() => {

  const CONFIG_URL = new URL(window.PATH.data.settings, window.PATH_ROOT).href;

  function clamp(value, minimum, maksimum) {
    return Math.min(maksimum, Math.max(minimum, value));
  }

  function getDefaultStorageSettings(config) {
    return {
      'j-bag': config.jarakBlok.default,
      'u-fon': config.ukuranHuruf.default,
      'j-bar': config.jarakBaris.default,
      har: config.harakat.default,
      fon: config.jenisHuruf.default,
      teb: config.tebal.default,
      tem: config.tema.default,
      var: config.selangSeling.default,
      tat: config.tatweel.aktif
    };
  }

  function readStorageObject(storageKey) {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }

  function readSavedSettings(config, storageKey, useSaved = true) {
    const defaults = getDefaultStorageSettings(config);
    let saved = { ...defaults };

    if (useSaved) {
      let raw = null;
      let validSaved = false;
      try {
        raw = localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            saved = parsed;
            validSaved = true;
          }
        }
      } catch {}

      const aliases = {
        'j-bag': 'gap',
        'u-fon': 'fontScale',
        'j-bar': 'lineSpacing',
        har: 'harakat',
        fon: 'jenisHuruf',
        teb: 'tebal',
        tem: 'tema',
        var: 'selangSeling'
      };
      let changed = !validSaved;
      for (const [key, alias] of Object.entries(aliases)) {
        if (!Object.prototype.hasOwnProperty.call(saved, key)
            && Object.prototype.hasOwnProperty.call(saved, alias)) {
          saved[key] = saved[alias];
          changed = true;
        }
      }
      for (const [key, value] of Object.entries(defaults)) {
        if (!Object.prototype.hasOwnProperty.call(saved, key)) {
          saved[key] = value;
          changed = true;
        }
      }
      if (changed) {
        try { localStorage.setItem(storageKey, JSON.stringify(saved)); }
        catch (error) { console.warn('Pengaturan awal tidak dapat disimpan:', error); }
      }
    }

    return {
      jarakBlok: Number.isFinite(saved['j-bag'] ?? saved.gap)
        ? clamp(saved['j-bag'] ?? saved.gap, config.jarakBlok.minimum, config.jarakBlok.maksimum)
        : config.jarakBlok.default,
      ukuranHuruf: Number.isFinite(saved['u-fon'] ?? saved.fontScale)
        ? clamp(saved['u-fon'] ?? saved.fontScale, config.ukuranHuruf.minimum, config.ukuranHuruf.maksimum)
        : config.ukuranHuruf.default,
      jarakBaris: Number.isFinite(saved['j-bar'] ?? saved.lineSpacing)
        ? clamp(saved['j-bar'] ?? saved.lineSpacing, config.jarakBaris.minimum, config.jarakBaris.maksimum)
        : config.jarakBaris.default,
      harakat: typeof (saved.har ?? saved.harakat) === 'boolean' ? (saved.har ?? saved.harakat) : config.harakat.default,
      jenisHuruf: config.jenisHuruf.daftar.some(font => font.id === (saved.fon ?? saved.jenisHuruf))
        ? (saved.fon ?? saved.jenisHuruf) : config.jenisHuruf.default,
      tebal: typeof (saved.teb ?? saved.tebal) === 'boolean' ? (saved.teb ?? saved.tebal) : config.tebal.default,
      tema: config.tema.daftar.some(item => item.id === (saved.tem ?? saved.tema))
        ? (saved.tem ?? saved.tema) : config.tema.default,
      selangSeling: typeof (saved.var ?? saved.selangSeling) === 'boolean'
        ? (saved.var ?? saved.selangSeling) : config.selangSeling.default,
      tatweelAktif: typeof saved.tat === 'boolean' ? saved.tat : config.tatweel.aktif
    };
  }

  function writeSetting(storageKey, key, value) {
    try {
      const saved = readStorageObject(storageKey);
      saved[key] = value;
      localStorage.setItem(storageKey, JSON.stringify(saved));
    } catch (error) {
      console.warn('Pengaturan tidak dapat disimpan:', error);
    }
  }

  function writeSettings(storageKey, settings) {
    try {
      const saved = readStorageObject(storageKey);
      Object.assign(saved, settings);
      localStorage.setItem(storageKey, JSON.stringify(saved));
    } catch (error) {
      console.warn('Pengaturan tidak dapat disimpan:', error);
    }
  }

  function createRangeInput(title, config, value) {
    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(config.minimum);
    input.max = String(config.maksimum);
    input.step = String(config.langkah);
    input.value = String(value);
    input.setAttribute('aria-label', title);
    return input;
  }

  function createToggle(panel, title, checked, settingId) {
    const group = document.createElement('label');
    group.className = 'settings-toggle';
    if (settingId) group.dataset.settingId = settingId;
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = checked;
    const text = document.createElement('span');
    text.textContent = title;
    group.append(input, text);
    panel.appendChild(group);
    return input;
  }

  function createSelect(panel, title, options, value, settingId) {
    const group = document.createElement('div');
    group.className = 'settings-control settings-choice';
    if (settingId) group.dataset.settingId = settingId;
    const label = document.createElement('label');
    label.className = 'settings-choice__label';
    label.textContent = title;
    const select = document.createElement('select');
    select.className = 'settings-select';
    select.setAttribute('aria-label', title);
    options.forEach(option => {
      const item = document.createElement('option');
      item.value = option.id;
      item.textContent = option.nama;
      select.appendChild(item);
    });
    select.value = value;

      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'settings-choice__trigger';
      trigger.textContent = title;
      trigger.setAttribute('aria-haspopup', 'true');
      trigger.setAttribute('aria-label', title);
      const submenu = document.createElement('div');
      submenu.className = 'settings-choice__submenu';
      submenu.setAttribute('role', 'menu');
      options.forEach(option => {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'settings-choice__item';
        item.textContent = option.nama;
        item.dataset.optionId = option.id;
        item.setAttribute('role', 'menuitemradio');
        item.setAttribute('aria-checked', String(option.id === value));
        item.addEventListener('click', () => {
          select.value = option.id;
          select.dispatchEvent(new Event('change', { bubbles: true }));
        });
        submenu.appendChild(item);
      });
      select.addEventListener('change', () => {
        submenu.querySelectorAll('.settings-choice__item').forEach(node => {
          node.setAttribute('aria-checked', String(node.dataset.optionId === select.value));
        });
      });
      group.classList.add('settings-choice--cascade');
      group.append(label, trigger, submenu, select);
    panel.appendChild(group);
    return select;
  }

  function hapusHarakat(text) {
    return text.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g, '');
  }

  // Posisi Tatweel hanya pada sambungan huruf yang sah.
  function getTatweelPositions(word) {
    const segmenter = typeof Intl.Segmenter === 'function'
      ? new Intl.Segmenter('ar', { granularity: 'grapheme' })
      : null;
    const units = segmenter
      ? Array.from(segmenter.segment(word), item => item.segment)
      : Array.from(word);
    const arabicLetter = /[\u0621-\u063A\u0641-\u064A\u066E-\u06D3\u0750-\u077F\u08A0-\u08FF]/;
    const rightJoiningOnly = new Set(Array.from(
      'اآأإٱٲٳٵدذڈډڊڋڌڍڎڏڐرڑړڔڕږڗزژڙৱؤوۄۅۆۇۈۉۊ'
    ));
    const alif = new Set(Array.from('اآأإٱٲٳٵ'));
    const nonJoining = new Set(['ء', 'ٔ', 'ٕ']);
    const bases = units.map(unit => Array.from(unit).find(ch => arabicLetter.test(ch)) || null);
    const positions = [];

    for (let i = 0; i < units.length - 1; i++) {
      const left = bases[i];
      const right = bases[i + 1];
      if (!left || !right) continue;
      if (!rightJoiningOnly.has(left) && !nonJoining.has(left)
          && !nonJoining.has(right) && !alif.has(right)) positions.push(i + 1);
    }
    return { units, positions };
  }

  function applyTatweelToParagraph(element, text) {
    const fragment = document.createDocumentFragment();
    const words = [];
    const parts = text.match(/\s+|[^\s]+/gu) || [text];

    for (const part of parts) {
      if (/^\s+$/u.test(part)) {
        fragment.appendChild(document.createTextNode(part));
        continue;
      }

      const span = document.createElement('span');
      span.textContent = part;
      // Kata harus tetap utuh agar posisi baris dapat diukur dengan pasti.
      span.style.whiteSpace = 'nowrap';
      fragment.appendChild(span);

      const data = getTatweelPositions(part);
      words.push({
        span,
        units: data.units,
        positions: data.positions,
        counts: Array(data.positions.length).fill(0),
        blocked: Array(data.positions.length).fill(false)
      });
    }

    element.replaceChildren(fragment);
    const paragraph = element.closest('.reading-text');
    if (!paragraph || !words.length) return;

    // Ambil posisi kata dari hasil render browser yang sebenarnya.
    const lines = new Map();
    for (const word of words) {
      const rects = word.span.getClientRects();
      if (!rects.length) continue;
      const rect = rects[0];
      const key = Math.round(rect.top);
      if (!lines.has(key)) lines.set(key, []);
      lines.get(key).push(word);
    }

    const lineGroups = Array.from(lines.values());
    if (lineGroups.length < 2) return;

    const paragraphRect = paragraph.getBoundingClientRect();
    const innerLeft = paragraphRect.left + paragraph.clientLeft;
    const innerRight = innerLeft + paragraph.clientWidth;

    function renderWord(word) {
      let result = '';
      for (let index = 0; index < word.units.length; index++) {
        result += word.units[index];
        const slot = word.positions.indexOf(index + 1);
        if (slot !== -1 && word.counts[slot]) {
          result += '\u0640'.repeat(word.counts[slot]);
        }
      }
      return result;
    }

    function lineStillFits(lineWords, baselineTops) {
      // Memeriksa posisi aktual setiap kata setelah satu percobaan Tatweel.
      // Jika satu kata pindah baris atau melewati batas paragraf, percobaan ditolak.
      for (let index = 0; index < lineWords.length; index++) {
        const rects = lineWords[index].span.getClientRects();
        if (rects.length !== 1) return false;

        const rect = rects[0];
        if (Math.abs(rect.top - baselineTops[index]) > 2) return false;
        if (rect.left < innerLeft - 1 || rect.right > innerRight + 1) return false;
      }
      return true;
    }

    // Baris terakhir tidak dipanjangkan. Setiap percobaan di baris lain
    // langsung diuji pada DOM; daftar baris tidak diasumsikan tetap setelahnya.
    for (const lineWords of lineGroups.slice(0, -1)) {
      const baselineTops = lineWords.map(word => word.span.getBoundingClientRect().top);
      if (!lineStillFits(lineWords, baselineTops)) continue;

      let rounds = 0;
      while (rounds < 200) {
        rounds++;
        let activeSlot = false;
        let accepted = false;

        for (const word of lineWords) {
          for (let slot = 0; slot < word.positions.length; slot++) {
            if (word.blocked[slot]) continue;
            activeSlot = true;

            word.counts[slot]++;
            word.span.textContent = renderWord(word);

            if (lineStillFits(lineWords, baselineTops)) {
              accepted = true;
            } else {
              word.counts[slot]--;
              word.span.textContent = renderWord(word);
              word.blocked[slot] = true;
            }
          }
        }

        if (!activeSlot || !accepted) break;
      }
    }
  }

  
	function addStyles() {
		if (document.getElementById('istighosah-settings-style')) return;

		const style = document.createElement('style');
		style.id = 'istighosah-settings-style';

		const fontPath = new URL(window.PATH.assets.fonts, window.PATH_ROOT).href;
		const fonts = [
			['Traditional Arabic', 'TraditionalArabic'],
			['Noto Naskh Arabic', 'NotoNaskhArabic'],
			['Amiri', 'Amiri'],
			['Noto Sans Arabic', 'NotoSansArabic'],
			['Noto Kufi Arabic', 'NotoKufiArabic']
		];

		style.textContent = `
			${fonts.map(([family, filename]) =>
				[400, 700].map(weight => `
					@font-face {
						font-family: '${family}';
						src: url('${fontPath}${filename}-${weight === 400 ? 'Regular' : 'Bold'}.woff2') format('woff2');
						font-display: swap;
						font-weight: ${weight};
					}
				`).join('')
			).join('')}

			.settings-toggle {
				display: flex;
				align-items: center;
				gap: 10px;
				min-height: 44px;
				padding: 6px 14px;
				color: var(--menu-fg, #222222);
				font: 14px Arial, sans-serif;
				cursor: pointer;
			}
			.settings-toggle input { width: 18px; height: 18px; margin: 0; accent-color: var(--control-accent, #2457c5); }
			.settings-control {
				padding: 9px 14px 11px;
				color: var(--menu-fg, #222222);
				font: 14px Arial, sans-serif;
			}
			.settings-control__heading {
				display: flex;
				justify-content: space-between;
				align-items: center;
				gap: 12px;
				margin-bottom: 7px;
			}
			.settings-control output {
				min-width: 42px;
				text-align: right;
				color: var(--menu-muted, #555555);
				font-variant-numeric: tabular-nums;
			}
			.settings-action { padding: 7px 14px; }
			.settings-action__button { width: 100%; min-height: 34px; padding: 6px 10px; border: 1px solid var(--menu-border, #cccccc); border-radius: 4px; background: var(--menu-bg, #ffffff); color: var(--menu-fg, #222222); font: 14px Arial, sans-serif; cursor: pointer; }
			.settings-action[hidden], [data-setting-id][hidden] { display: none !important; }
			.settings-select { width: 100%; min-height: 34px; padding: 4px 8px; border: 1px solid var(--menu-border, #cccccc); border-radius: 4px; background: var(--menu-bg, #ffffff); color: var(--menu-fg, #222222); font: 14px Arial, sans-serif; }
			.settings-control input[type="range"] {
				display: block;
				width: 100%;
				min-height: 28px;
				margin: 0;
				accent-color: var(--control-accent, #2457c5);
				cursor: pointer;
				touch-action: pan-y;
			}
			@media (max-width: 700px) {
				.settings-action { padding: 8px 16px; }
				.settings-action__button { min-height: 46px; font-size: 16px; }
				.settings-toggle { min-height: 52px; padding: 8px 16px; font-size: 16px; gap: 12px; }
				.settings-toggle input { width: 22px; height: 22px; flex: 0 0 22px; }
				.settings-control { padding: 12px 16px 14px; font-size: 16px; }
				.settings-control__heading { margin-bottom: 9px; }
				.settings-control input[type="range"] { min-height: 36px; }
				.settings-select { min-height: 48px; padding: 8px 10px; font-size: 16px; }
			}
		`;
		
		document.head.appendChild(style);
	}

	
  function createAction(panel, title, settingId, onClick) {
    const group = document.createElement('div');
    group.className = 'settings-action';
    group.dataset.settingId = settingId;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'settings-action__button';
    button.textContent = title;
    button.addEventListener('click', onClick);
    group.appendChild(button);
    panel.appendChild(group);
    return button;
  }

  function showDialog(message, confirmMode = false, variant = '') {
    const choices = Array.isArray(confirmMode) ? confirmMode : null;
    const isConfirm = choices ? false : confirmMode;
    return new Promise(resolve => {
      document.getElementById('istighosah-dialog')?.remove();

      if (!document.getElementById('istighosah-dialog-style')) {
        const style = document.createElement('style');
        style.id = 'istighosah-dialog-style';
        style.textContent = `
          #istighosah-dialog {
            position: fixed; inset: 0; z-index: 100000;
            display: grid; place-items: center; padding: 20px;
            background: rgba(12, 18, 30, .52);
            backdrop-filter: blur(9px);
            -webkit-backdrop-filter: blur(9px);
          }
          #istighosah-dialog .dialog-card {
            width: min(100%, 390px); padding: 22px 22px 17px;
            border: 1px solid rgba(120,130,150,.22); border-radius: 16px;
            background: var(--menu-bg, #fff); color: var(--menu-fg, #222);
            box-shadow: 0 18px 55px rgba(0,0,0,.25);
            animation: istighosah-dialog-in .16s ease-out;
          }
          #istighosah-dialog .dialog-message {
            margin: 0; font: 15px/1.55 Arial, sans-serif;
            white-space: pre-line;
          }
          #istighosah-dialog .dialog-actions {
            display: flex; justify-content: flex-end; gap: 9px; margin-top: 22px;
          }
          #istighosah-dialog button {
            min-width: 76px; min-height: 38px; padding: 7px 15px;
            border: 1px solid var(--menu-border, #ccc); border-radius: 9px;
            background: transparent; color: inherit; font: 14px Arial, sans-serif;
            cursor: pointer;
          }
          #istighosah-dialog button.dialog-primary {
            border-color: var(--control-accent, #2457c5);
            background: var(--control-accent, #2457c5); color: #fff;
          }
          #istighosah-dialog.dialog-offline .dialog-card {
            border: 1px solid #ef4444;
            border-left: 6px solid #dc2626;
            background: #fef2f2;
            color: #991b1b;
          }
          #istighosah-dialog.dialog-offline .dialog-message {
            color: #991b1b;
            font-weight: 700;
          }
          #istighosah-dialog.dialog-offline button.dialog-primary {
            border-color: #dc2626; background: #dc2626; color: #fff;
          }
          @keyframes istighosah-dialog-in {
            from { opacity: 0; transform: translateY(7px) scale(.98); }
            to { opacity: 1; transform: none; }
          }
          @media (prefers-reduced-motion: reduce) {
            #istighosah-dialog .dialog-card { animation: none; }
          }
        `;
        document.head.appendChild(style);
      }

      const overlay = document.createElement('div');
      overlay.id = 'istighosah-dialog';
      if (variant === 'offline') overlay.classList.add('dialog-offline');
      overlay.innerHTML = `
        <section class="dialog-card" role="dialog" aria-modal="true">
          <p class="dialog-message"></p>
          <div class="dialog-actions">
            ${choices
              ? choices.map((choice, index) => `<button type="button" class="${index === choices.length - 1 ? 'dialog-primary' : ''}" data-choice="${String(choice.value)}">${choice.label}</button>`).join('')
              : `<button type="button" class="dialog-primary" data-result="true">${isConfirm ? 'Lanjutkan' : 'OK'}</button>`}
          </div>
        </section>`;
      overlay.querySelector('.dialog-message').textContent = message;

      const finish = value => {
        overlay.remove();
        resolve(value);
      };
      overlay.querySelectorAll('button').forEach(button => {
        button.addEventListener('click', () => {
          if (choices) finish(button.dataset.choice);
          else finish(button.dataset.result === 'true');
        });
      });
      overlay.addEventListener('click', event => {
        if (event.target === overlay) finish(choices ? null : !isConfirm);
      });
      document.body.appendChild(overlay);
      overlay.querySelector('button')?.focus();
    });
  }

  function showNotice(message, variant = '') {
    return showDialog(message, false, variant);
  }

  async function init({ panel, readings, rulesConfig }, adapter) {
    if (!panel || !readings || panel.dataset.settingsReady === 'true') return;

    let sourceRules = rulesConfig;
    if (!sourceRules) {
      const response = await fetch(CONFIG_URL);
      if (!response.ok) throw new Error(`Konfigurasi pengaturan gagal dimuat (${response.status})`);
      sourceRules = await response.json();
    }
    const defaults = sourceRules.shared?.default || {};
    const params = sourceRules.shared?.parameter || {};
    const catalogEntries = new Map((sourceRules.katalog || []).map(item => [item.id, item]));
    const getOptions = (parentId, childKey) => {
      const parent = catalogEntries.get(parentId);
      return Array.isArray(parent?.[childKey])
        ? parent[childKey].filter(item => item && item.jenis === 'opsi')
        : [];
    };
    const fontOptions = getOptions('fon', 'fon-sub').map(item => ({
      ...item,
      jarakBaris: params.fon?.[item.id]?.["jarak-baris"],
      skala: params.fon?.[item.id]?.skala,
      typeskala: params.fon?.[item.id]?.typeskala
    }));
    const themeOptions = getOptions('tem', 'tem-sub');
    const config = {
      padding: params.padding || {},
      jarakBlok: { ...(params['j-bag'] || {}), default: defaults['j-bag'] ?? 0 },
      ukuranHuruf: { ...(params['u-fon'] || {}), default: defaults['u-fon'] ?? 150 },
      jarakBaris: { ...(params['j-bar'] || {}), default: defaults['j-bar'] ?? 0 },
      harakat: { default: defaults.har === 1 },
      jenisHuruf: { daftar: fontOptions, default: defaults.fon },
      tebal: { default: defaults.teb === 1 },
      tema: { daftar: themeOptions, default: defaults.tem },
      selangSeling: { default: defaults.var === 1 },
      tatweel: { aktif: defaults.tat === 1 },
      settingInfo: Object.fromEntries(Object.entries((adapter.platform === "pc" ? sourceRules.pc?.parameter?.["popup-info"] : null) || {}).map(([id, keterangan]) => [id, { keterangan }]))
    };


    const pagePadding = config.padding || {};
    const frame = document.querySelector('.frame');
    if (frame) {
      for (const side of ['top', 'right', 'left']) {
        const value = Number(pagePadding[side]);
        if (Number.isFinite(value) && value >= 0) {
          frame.style[`padding${side[0].toUpperCase()}${side.slice(1)}`] = `${value}px`;
        }
      }
    }

    addStyles();
    adapter.addStyles?.();
    const settingInfo = config.settingInfo || {};
    const applyInfo = (element, id) => {
      const info = settingInfo[id];
      if (!info) return;
      element.dataset.tooltip = `${info.nama ? info.nama + ' — ' : ''}${info.keterangan || ''}`.trim();
      element.setAttribute('aria-label', element.dataset.tooltip);
    };

    const saved = readSavedSettings(config, adapter.storageKey, adapter.isMenu !== false);

    // Susunan menu utama mengikuti urutan yang ditetapkan.
    const harakatToggle = createToggle(panel, 'Harakat', saved.harakat, 'har');
    const selangSelingToggle = createToggle(panel, 'Variasi', saved.selangSeling, 'var');
    const tatweelToggle = createToggle(panel, 'Tatwil', saved.tatweelAktif, 'tat');
    const boldToggle = createToggle(panel, 'Tebal', saved.tebal, 'teb');
    const fontSelect = createSelect(panel, 'Font', config.jenisHuruf.daftar, saved.jenisHuruf, 'fon');
    const themeSelect = createSelect(panel, 'Tema', config.tema.daftar, saved.tema, 'tem');
    const fontControl = adapter.createControl(
      panel, 'Ukuran', config.ukuranHuruf, saved.ukuranHuruf, '%', 'u-fon'
    );

    // ID dan nama seluruh item Advanced bersumber dari rules.json.
    const catalog = new Map((sourceRules.katalog || []).map(item => [item.id, item]));
    const advancedLabel = catalog.get('adv')?.nama || 'adv';
    const advancedGroup = document.createElement('div');
    advancedGroup.className = 'settings-choice settings-choice--cascade settings-advanced';
    advancedGroup.dataset.settingId = 'adv';
    const advancedTrigger = document.createElement('button');
    advancedTrigger.type = 'button';
    advancedTrigger.className = 'settings-choice__trigger';
    advancedTrigger.textContent = advancedLabel;
    advancedTrigger.setAttribute('aria-haspopup', 'true');
    advancedTrigger.setAttribute('aria-label', advancedLabel);
    const advancedSubmenu = document.createElement('div');
    advancedSubmenu.className = 'settings-choice__submenu settings-advanced-submenu';
    advancedSubmenu.setAttribute('role', 'menu');
    advancedGroup.append(advancedTrigger, advancedSubmenu);
    panel.appendChild(advancedGroup);

    const labelFor = id => catalog.get(id)?.nama || id;
    const lineGapControl = adapter.createControl(
      panel, labelFor('j-bar'), config.jarakBaris, saved.jarakBaris, '', 'j-bar'
    );
    const gapControl = adapter.createControl(
      panel, labelFor('j-bag'), config.jarakBlok, saved.jarakBlok, ' px', 'j-bag'
    );
    createAction(panel, labelFor('res'), 'res', resetDefaults);

    panel.querySelectorAll('[data-setting-id]').forEach(element => {
      const id = element.dataset.settingId;
      if (['fon', 'tem'].includes(id)) return;
      applyInfo(element, id);
    });

    let jarakBlok = saved.jarakBlok;
    let ukuranHuruf = saved.ukuranHuruf;
    let tatweelAktif = saved.tatweelAktif;
    let jarakBaris = saved.jarakBaris;
    let harakat = saved.harakat;
    let jenisHuruf = saved.jenisHuruf;
    let tebal = saved.tebal;
    let tema = saved.tema;
    let selangSeling = saved.selangSeling;

    function applyTheme() {
      // ID opsi tema pada katalog dipetakan ke nama tema yang dipakai CSS.
      // Nilai ID asli tetap disimpan agar konsisten dengan rules.json.
      const themeName = ({ 't-kla': 'klasik', 't-ter': 'terang', 't-gel': 'gelap' }[tema] || tema);
      document.documentElement.dataset.theme = themeName;
      document.documentElement.dataset.selangSeling = selangSeling ? 'true' : 'false';
      const colors = { klasik: '#f2e4b8', terang: '#f5f7fb', gelap: '#151a22' };
      const themeColor = document.querySelector('meta[name="theme-color"]');
      if (themeColor) themeColor.setAttribute('content', colors[themeName] || colors.klasik);
    }
    function ukurTinggiBarisAlami(line) {
      const computed = getComputedStyle(line);
      const probe = document.createElement('span');
      probe.textContent = line.textContent || '\u0645';

      Object.assign(probe.style, {
        position: 'fixed',
        left: '-100000px',
        top: '0',
        display: 'inline-block',
        width: 'max-content',
        maxWidth: 'none',
        whiteSpace: 'nowrap',
        visibility: 'hidden',
        pointerEvents: 'none',
        margin: '0',
        padding: '0',
        border: '0',
        lineHeight: 'normal',
        fontFamily: computed.fontFamily,
        fontSize: computed.fontSize,
        fontWeight: computed.fontWeight,
        fontStyle: computed.fontStyle,
        fontVariant: computed.fontVariant,
        fontStretch: computed.fontStretch,
        letterSpacing: computed.letterSpacing,
        wordSpacing: computed.wordSpacing,
        direction: computed.direction,
        writingMode: computed.writingMode,
        fontKerning: computed.fontKerning,
        fontFeatureSettings: computed.fontFeatureSettings,
        fontVariationSettings: computed.fontVariationSettings
      });

      (document.body || document.documentElement).appendChild(probe);
      const tinggi = probe.getBoundingClientRect().height;
      probe.remove();
      return tinggi;
    }
    const originalTexts = [...readings.querySelectorAll('.reading-content')].map(el => el.textContent);
    const renderCacheKey = () => JSON.stringify({
      renderer: 3,
      revision: window.IstighosahNaskahCache?.getSourceRevision?.() || '',
      width: readings.clientWidth,
      ratio: window.devicePixelRatio || 1,
      font: jenisHuruf,
      fontCalibration: Number(config.jenisHuruf.daftar.find(font => font.id === jenisHuruf)?.skala) || 0,
      fontCalibrationType: config.jenisHuruf.daftar.find(font => font.id === jenisHuruf)?.typeskala || "",
      scale: ukuranHuruf,
      bold: tebal,
      harakat,
      tatweel: tatweelAktif,
      lineSpacing: jarakBaris,
      gap: jarakBlok,
      theme: tema,
      alternating: selangSeling
    });
    const teksAsli = new Map();
    let renderCacheHit = false;
    const cachedHTML = await window.IstighosahNaskahCache?.getRender(renderCacheKey());
    if (typeof cachedHTML === 'string' && cachedHTML) {
      readings.innerHTML = cachedHTML;
      renderCacheHit = true;
    }
    readings.querySelectorAll('.reading-content').forEach((el, index) => {
      teksAsli.set(el, originalTexts[index] ?? el.textContent);
    });
    const saveRenderCache = () => window.IstighosahNaskahCache?.saveRender(
      renderCacheKey(), readings.innerHTML
    );

    function applyFontScale() {
      const lines = readings.querySelectorAll('.reading-text');
      const fontConfig = config.jenisHuruf.daftar.find(font => font.id === jenisHuruf);
      const kalibrasi = fontConfig?.typeskala === 'prosentase'
        ? Number(fontConfig.skala) || 0
        : 0;
      lines.forEach(line => { line.style.fontSize = ''; });
      lines.forEach(line => {
        const baseSize = parseFloat(getComputedStyle(line).fontSize);
        line.style.fontSize = `${baseSize * (ukuranHuruf + kalibrasi) / 100}px`;
      });
    }

    let tatweelScheduleId = 0;

    function applyTatweelStyles() {
      readings.querySelectorAll('.reading-text').forEach(line => {
        line.style.textAlign = 'right';
        line.style.textAlignLast = 'right';
        line.style.fontFamily = config.jenisHuruf.daftar.find(font => font.id === jenisHuruf).keluarga;
        line.style.fontWeight = tebal ? '700' : '400';
      });
    }

    function applyTatweelContent() {
      teksAsli.forEach((teks, el) => {
        const sumber = harakat ? teks : hapusHarakat(teks);
        if (tatweelAktif) applyTatweelToParagraph(el, sumber);
        else el.textContent = sumber;
      });
    }

    // Pemicu manual tetap langsung; perubahan tipografi memakai scheduleTatweel().
    function applyTatweel() {
      tatweelScheduleId++;
      applyTatweelStyles();
      applyTatweelContent();
      saveRenderCache();
    }

    function scheduleTatweel() {
      applyTatweelStyles();
      const scheduleId = ++tatweelScheduleId;
      const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));

      return (async () => {
        // Beri browser kesempatan menerapkan ukuran/font sebelum mengukur baris.
        await nextFrame();
        if (document.fonts?.ready) await document.fonts.ready;
        await nextFrame();
        await nextFrame();

        if (scheduleId !== tatweelScheduleId) return;
        applyLineSpacing();
        await nextFrame();
        if (scheduleId !== tatweelScheduleId) return;
        applyTatweelContent();
        await saveRenderCache();
      })();
    }

    function applyLineSpacing() {
      readings.querySelectorAll('.reading-text').forEach(line => {
        // Nilai nol mengembalikan line-height alami yang ditentukan font.
        const fontConfig = config.jenisHuruf.daftar.find(font => font.id === jenisHuruf);
        const jarakDasar = Number(fontConfig?.jarakBaris) || 0;
        const penyesuaian = jarakDasar + jarakBaris;
        if (penyesuaian === 0) {
          line.style.lineHeight = '';
          return;
        }

        const ukuran = parseFloat(getComputedStyle(line).fontSize) || 1;
        const tinggiAlami = ukurTinggiBarisAlami(line);
        const tinggiManual = Math.max(ukuran * 0.8, tinggiAlami + penyesuaian * ukuran);
        line.style.lineHeight = `${tinggiManual}px`;
      });
    }

    function applyGap() {
      const temaGelap = document.documentElement.dataset.theme === 'gelap';
      const lines = [...readings.querySelectorAll('.reading-text')];

      lines.forEach((line, index) => {
        if (temaGelap) {
          // Pada tema gelap, ruang jarak menjadi bagian dari blok sebelumnya.
          // Dengan begitu warna selang-seling tidak disela warna latar halaman.
          line.style.marginBottom = '0';
          line.style.paddingBottom = index < lines.length - 1 ? `${jarakBlok}px` : '';
        } else {
          line.style.paddingBottom = '';
          line.style.marginBottom = `${jarakBlok}px`;
        }
      });
    }

    function save(settingId) {
      if (adapter.isMenu === false) return;
      const values = {
        'j-bag': jarakBlok,
        'u-fon': ukuranHuruf,
        'j-bar': jarakBaris,
        har: harakat,
        fon: jenisHuruf,
        teb: tebal,
        tem: tema,
        var: selangSeling,
        tat: tatweelAktif
      };
      const key = settingId;
      if (Object.prototype.hasOwnProperty.call(values, key)) {
        writeSetting(adapter.storageKey, key, values[key]);
      }
    }

    function showHomeTransition() {
      window.location.reload();
    }

    async function resetDefaults() {
      if (!await showDialog('Reset Setting akan mengembalikan seluruh pengaturan ke nilai bawaan. Lanjutkan?', true)) return;
      jarakBlok = config.jarakBlok.default;
      ukuranHuruf = config.ukuranHuruf.default;
      jarakBaris = config.jarakBaris.default;
      harakat = config.harakat.default;
      jenisHuruf = config.jenisHuruf.default;
      tebal = config.tebal.default;
      tema = config.tema.default;
      selangSeling = config.selangSeling.default;
      tatweelAktif = config.tatweel.aktif;
      writeSettings(adapter.storageKey, getDefaultStorageSettings(config));
      adapter.resetStorage?.(sourceRules);

      gapControl.input.value = String(jarakBlok);
      gapControl.output.textContent = `${jarakBlok} px`;
      fontControl.input.value = String(ukuranHuruf);
      fontControl.output.textContent = `${ukuranHuruf}%`;
      lineGapControl.input.value = String(jarakBaris);
      lineGapControl.output.textContent = jarakBaris.toFixed(2);
      boldToggle.checked = tebal;
      harakatToggle.checked = harakat;
      tatweelToggle.checked = tatweelAktif;
      selangSelingToggle.checked = selangSeling;
      fontSelect.value = jenisHuruf;
      themeSelect.value = tema;
      applyTheme();
      applyGap();
      applyFontScale();
      scheduleTatweel();
      showHomeTransition();
    }

    // Muat modul Reload Data secara terpisah.
    const reloadScript = document.createElement('script');
    reloadScript.src = new URL(window.PATH.scripts.reload, window.PATH_ROOT).href;
    await new Promise((resolve, reject) => {
      reloadScript.onload = resolve;
      reloadScript.onerror = () => reject(new Error('Modul Reload Data gagal dimuat.'));
      document.head.appendChild(reloadScript);
    });
    await window.IstighosahReload.init({
      panel: advancedSubmenu,
      createAction,
      showDialog,
      showNotice
    });

    // Urutan Advanced mengikuti katalog; kelompok diratakan sementara agar adapter
    // platform dapat membentuk tampilan submenu sesuai kebutuhannya.
    const advancedEntries = (catalog.get('adv')?.['adv-sub'] || [])
      .flatMap(item => item?.jenis === 'kelompok' ? (item.anak || []) : [item]);
    for (const item of advancedEntries) {
      const id = item?.id;
      if (!id || id === 'adv') continue;
      const element = panel.querySelector('[data-setting-id="' + id + '"]');
      if (!element) {
        console.warn('Item Advanced tidak ditemukan:', id);
        continue;
      }
      const label = element.matches('.settings-control')
        ? element.querySelector('.settings-control__heading label')
        : element.querySelector('.settings-action__button');
      if (label) label.textContent = item.nama || id;
      advancedSubmenu.appendChild(element);
    }

    gapControl.input.addEventListener('input', () => {
      jarakBlok = Number(gapControl.input.value);
      gapControl.output.textContent = `${jarakBlok} px`;
      applyGap();
      save('j-bag');
      saveRenderCache();
    });

    lineGapControl.input.addEventListener('input', () => {
      jarakBaris = Number(lineGapControl.input.value);
      lineGapControl.output.textContent = `${jarakBaris > 0 ? '+' : ''}${jarakBaris.toFixed(2)}`;
      applyLineSpacing();
      save('j-bar');
      saveRenderCache();
    });

    tatweelToggle.addEventListener('change', () => {
      tatweelAktif = tatweelToggle.checked;
      applyTatweel();
      save('tat');
    });

    selangSelingToggle.addEventListener('change', () => {
      selangSeling = selangSelingToggle.checked;
      applyTheme();
      save('var');
      saveRenderCache();
    });

    themeSelect.addEventListener('change', () => {
      tema = themeSelect.value;
      applyTheme();
      applyGap();
      save('tem');
      saveRenderCache();
    });

    fontControl.input.addEventListener('input', () => {
      ukuranHuruf = Number(fontControl.input.value);
      fontControl.output.textContent = `${ukuranHuruf}%`;
      applyFontScale();
      scheduleTatweel();
      save('u-fon');
    });

    harakatToggle.addEventListener('change', () => {
      harakat = harakatToggle.checked;
      applyTatweel();
      save('har');
    });

    fontSelect.addEventListener('change', () => {
      jenisHuruf = fontSelect.value;
      applyFontScale();
      scheduleTatweel();
      save('fon');
    });

    boldToggle.addEventListener('change', () => {
      tebal = boldToggle.checked;
      scheduleTatweel();
      save('teb');
    });

    applyTheme();
    applyGap();
    if (!renderCacheHit) {
      applyFontScale();
      scheduleTatweel();
    }

    window.addEventListener('resize', () => {
      applyFontScale();
      scheduleTatweel();
    }, { passive: true });

    panel.dataset.settingsReady = 'true';
  }

  async function loadAdapter(platform) {
    if (window.IstighosahSettings) return;
    if (!window.IstighosahSettingsCore) throw new Error('Mesin pengaturan bersama belum dimuat.');
    const source = window.PATH.scripts[platform + 'Settings'];
    if (!source) throw new Error('Adapter pengaturan tidak ditemukan: ' + platform);
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = new URL(source, window.PATH_ROOT).href;
      script.onload = resolve;
      script.onerror = () => reject(new Error('Adapter pengaturan gagal dimuat: ' + platform));
      document.head.appendChild(script);
    });
  }

  window.IstighosahSettingsCore = {
    clamp,
    createRangeInput,
    loadAdapter,
    init: (options, adapter) => init(options, adapter).catch(error => {
      console.error('Pengaturan gagal diinisialisasi:', error);
      throw error;
    })
  };
})();
