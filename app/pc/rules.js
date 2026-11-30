(() => {
  "use strict";
  const clamp = window.IstighosahSettingsCore.clamp;
  const styleId = "istighosah-settings-pc-style";
  function addStyles() {
    if (document.getElementById(styleId)) return;
    const style = document.createElement("style");
    style.id = styleId;
    style.textContent = ".settings-panel--pc .settings-control--pc-inline {\n\t\t\t\tdisplay: flex;\n\t\t\t\talign-items: center;\n\t\t\t\tgap: 8px;\n\t\t\t\twidth: 100%;\n\t\t\t\tmin-width: 0;\n\t\t\t\tbox-sizing: border-box;\n\t\t\t\tpadding: 0 10px 0 12px;\n\t\t\t}\n\t\t\t.settings-panel--pc .settings-control--pc-inline input[type=\"range\"] {\n\t\t\t\tflex: 1 1 0;\n\t\t\t\twidth: 0;\n\t\t\t\tmin-width: 0;\n\t\t\t}\n\t\t\t.settings-panel--pc .settings-range-step {\n\t\t\t\tflex: 0 0 18px;\n\t\t\t\twidth: 18px;\n\t\t\t\tmin-width: 18px;\n\t\t\t\theight: 24px;\n\t\t\t\tpadding: 0;\n\t\t\t\tborder: 0;\n\t\t\t\tborder-radius: 3px;\n\t\t\t\tbackground: transparent;\n\t\t\t\tcolor: var(--menu-fg);\n\t\t\t\tfont: 15px/24px Arial, sans-serif;\n\t\t\t\ttext-align: center;\n\t\t\t\tcursor: pointer;\n\t\t\t}\n\t\t\t.settings-panel--pc .settings-range-step:hover,\n\t\t\t.settings-panel--pc .settings-range-step:focus-visible {\n\t\t\t\tbackground: color-mix(in srgb, var(--control-accent) 22%, var(--menu-bg));\n\t\t\t\toutline: none;\n\t\t\t}\n\t\t\t.settings-panel--pc .settings-control--pc-inline output {\n\t\t\t\tposition: static;\n\t\t\t\tflex: 0 0 auto;\n\t\t\t\tmin-width: 34px;\n\t\t\t\tpadding: 2px 3px;\n\t\t\t\ttransform: none;\n\t\t\t\ttext-align: center;\n\t\t\t\tpointer-events: auto;\n\t\t\t\tcursor: pointer;\n\t\t\t\tborder-radius: 3px;\n\t\t\t}\n\t\t\t.settings-panel--pc .settings-control--pc-inline output:hover,\n\t\t\t.settings-panel--pc .settings-control--pc-inline output:focus-visible {\n\t\t\t\tbackground: color-mix(in srgb, var(--control-accent) 22%, var(--menu-bg));\n\t\t\t\toutline: none;\n\t\t\t}\n\t\t\t.settings-panel--pc .settings-control--pc-inline .settings-control__heading {\n\t\t\t\tdisplay: none;\n\t\t\t}";
    document.head.appendChild(style);
  }
  window.IstighosahSettings = {
    init: options => window.IstighosahSettingsCore.init(options, {
      platform: "pc",
      isMenu: window.IstighosahMenuCore.isMenuEnabled(options.rulesConfig),
      storageKey: "istighosah-pengaturan-pc-v1",
      createControl: function createControl(panel, title, config, value, suffix, settingId) {
    const group = document.createElement('div');
    group.className = 'settings-control settings-control--pc-inline';
    if (settingId) group.dataset.settingId = settingId;

    const input = window.IstighosahSettingsCore.createRangeInput(title, config, value);

    const output = document.createElement('output');
    output.textContent = `${value}${suffix}`;
    output.setAttribute('role', 'button');
    output.setAttribute('tabindex', '0');
    output.setAttribute('aria-label', `Kembalikan ${title} ke nilai bawaan`);
    output.title = 'Klik untuk mengembalikan nilai bawaan';

    const resetValue = () => {
      input.value = String(config.default);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    output.addEventListener('click', resetValue);
    output.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      resetValue();
    });

    const decrease = document.createElement('button');
    decrease.type = 'button';
    decrease.className = 'settings-range-step';
    decrease.textContent = '<';
    decrease.setAttribute('aria-label', `Kurangi ${title}`);

    const increase = document.createElement('button');
    increase.type = 'button';
    increase.className = 'settings-range-step';
    increase.textContent = '>';
    increase.setAttribute('aria-label', `Tambah ${title}`);

    const adjust = amount => {
      input.value = String(clamp(Number(input.value) + amount * config.langkah, config.minimum, config.maksimum));
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    decrease.addEventListener('click', () => adjust(-1));
    increase.addEventListener('click', () => adjust(1));

    group.append(decrease, input, increase, output);
    panel.appendChild(group);
    return { input, output };
  }
,
      addStyles,
      resetStorage(config) {
        const defaults = {
          "istighosah-pc-shortcut-shor-men": window.IstighosahMenuCore.isEnabled(config.pc?.default?.["s-men"]),
          "istighosah-pc-shortcut-shor-tat": window.IstighosahMenuCore.isEnabled(config.pc?.default?.["s-tat"]),
          "istighosah-pc-shortcut-shor-fon": window.IstighosahMenuCore.isEnabled(config.pc?.default?.["s-fon"]),
          "istighosah-pc-menu-pinned": window.IstighosahMenuCore.isEnabled(config.shared?.default?.pin)
        };
        for (const [key, value] of Object.entries(defaults)) {
          try { localStorage.setItem(key, String(value)); }
          catch (error) { console.warn("Pengaturan PC tidak dapat direset:", error); }
        }
      }
    })
  };
})();
