(() => {
  "use strict";

  async function loadSettings(platform) {
    if (window.IstighosahSettings) return;
    await window.IstighosahSettingsCore.loadAdapter(platform);
  }

  async function loadConfig(options = {}) {
    const response = await fetch(new URL(window.PATH.data.settings, window.PATH_ROOT), options);
    if (!response.ok) throw new Error('Konfigurasi menu gagal dimuat (' + response.status + ')');
    return response.json();
  }

  function isEnabled(value) {
    return value === 1;
  }

  function isMenuEnabled(config) {
    return isEnabled(config?.shared?.["is-menu"]);
  }

  function getMenuOrder(config, platform) {
    const catalog = config.katalog || [];
    return (config[platform]?.order || []).map(orderId => {
      const isSubOrder = orderId.endsWith("-sub");
      const parentId = isSubOrder ? orderId.slice(0, -4) : orderId;
      const parent = catalog.find(item => item.id === parentId);
      if (!parent) return null;
      const entries = isSubOrder
        ? (Array.isArray(parent[orderId]) ? parent[orderId] : []).map(entry => ({
            ...entry,
            parentId,
            isSubOrder: true
          }))
        : [{ ...parent, parentId: null, isSubOrder: false }];
      return {
        orderId,
        isSubOrder,
        rows: entries.map(entry => ({
          ...entry,
          id: entry.id,
          label: entry.nama || entry.id,
          type: entry.jenis,
          source: entry.source || (entry.id === "ban" ? "help" : entry.id === "ten" ? "about" : null)
        })).filter(entry => !entry.platforms || entry.platforms.includes(platform))
      };
    }).filter(Boolean);
  }

  function getMenuItems(config, platform) {
    return getMenuOrder(config, platform).flatMap(group => group.rows);
  }

  async function loadInfoContent(item) {
    const sourceKey = item.source || (item.id === "ban" ? "help" : item.id === "ten" ? "about" : null);
    const source = sourceKey && window.PATH?.data?.[sourceKey];
    if (!source) throw new Error("Sumber konten " + (item.label || item.id) + " tidak ditemukan.");
    const response = await fetch(new URL(source, window.PATH_ROOT));
    if (!response.ok) throw new Error("Konten " + (item.label || item.id) + " gagal dimuat (" + response.status + ").");
    let markdown = await response.text();
    if (sourceKey === "about") {
      const timestamp = await getLastInfoUpdate();
      const date = timestamp
        ? new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeStyle: "short" }).format(new Date(timestamp))
        : "Belum tersedia";
      markdown = markdown.replace(/\{\{lastUpdated\}\}/g, date);
    }
    return { markdown, sourceKey };
  }

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
  }

  function renderMarkdown(markdown, target) {
    target.replaceChildren();
    let list = null;
    const inline = value => escapeHTML(value)
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/\x60([^\x60]+)\x60/g, '<code>$1</code>');
    for (const line of String(markdown).split(/\r?\n/)) {
      const heading = /^(#{1,3})\s+(.+)$/.exec(line);
      const bullet = /^\s*[-*]\s+(.+)$/.exec(line);
      const numbered = /^\s*\d+\.\s+(.+)$/.exec(line);
      if (!line.trim()) { list = null; continue; }
      if (heading) {
        list = null;
        const node = document.createElement('h' + heading[1].length);
        node.innerHTML = inline(heading[2]);
        target.appendChild(node);
      } else if (bullet || numbered) {
        const type = bullet ? 'ul' : 'ol';
        if (!list || list.tagName.toLowerCase() !== type) {
          list = document.createElement(type);
          target.appendChild(list);
        }
        const item = document.createElement('li');
        item.innerHTML = inline((bullet || numbered)[1]);
        list.appendChild(item);
      } else {
        list = null;
        const paragraph = document.createElement('p');
        paragraph.innerHTML = inline(line);
        target.appendChild(paragraph);
      }
    }
  }

  async function getLastInfoUpdate() {
    if (!('caches' in window)) return null;
    try {
      const url = new URL(window.PATH.serviceWorker.reload.manifest, window.PATH_ROOT).href;
      const response = await caches.match(url);
      if (!response) return null;
      const manifest = await response.json();
      return manifest._meta?.lastUpdated || null;
    } catch {
      return null;
    }
  }

  window.IstighosahMenuCore = { loadSettings, loadConfig, isEnabled, isMenuEnabled, getMenuOrder, getMenuItems, loadInfoContent, escapeHTML, renderMarkdown, getLastInfoUpdate };
})();
