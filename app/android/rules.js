(() => {
  "use strict";
  window.IstighosahSettings = {
    init: options => window.IstighosahSettingsCore.init(options, {
      isMenu: window.AndroidMenu?.isMenu === true,
      storageKey: "istighosah-pengaturan-android-v1",
      createControl: function createControl(panel, title, config, value, suffix, settingId) {
    const group = document.createElement('div');
    group.className = 'settings-control';
    if (settingId) group.dataset.settingId = settingId;

    const heading = document.createElement('div');
    heading.className = 'settings-control__heading';

    const label = document.createElement('label');
    label.textContent = title;

    const output = document.createElement('output');
    output.textContent = `${value}${suffix}`;

    const input = window.IstighosahSettingsCore.createRangeInput(title, config, value);

      heading.append(label, output);
      group.append(heading, input);
    panel.appendChild(group);

    return { input, output };
  }
,
      resetStorage(config) {
        const defaults = {
          "istighosah-android-keep-menu": window.IstighosahMenuCore.isEnabled(config.shared?.default?.pin),
          "istighosah-gesture-enabled": window.IstighosahMenuCore.isEnabled(config.android?.default?.ges),
          "istighosah-ukuranmenu-plus": String(config.android?.default?.["u-men"] ?? 2)
        };
        for (const [key, value] of Object.entries(defaults)) {
          try { localStorage.setItem(key, String(value)); }
          catch (error) { console.warn("Pengaturan Android tidak dapat direset:", error); }
        }
      }
    })
  };
})();
