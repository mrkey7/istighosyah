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

  let mermaidLoader = null;
  let markdownLoader = null;
  let mermaidRenderId = 0;

  function loadScript(src, test, label) {
    if (test()) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      script.onload = () => test()
        ? resolve()
        : reject(new Error(label + " dimuat, tetapi API tidak tersedia."));
      script.onerror = () => reject(new Error(label + " tidak dapat dimuat. Periksa koneksi internet."));
      document.head.appendChild(script);
    });
  }

  function loadMarkdownLibraries() {
    if (window.marked?.parse && window.DOMPurify?.sanitize) return Promise.resolve();
    if (!markdownLoader) {
      markdownLoader = (async () => {
        await loadScript(
          "https://cdn.jsdelivr.net/npm/marked@15/marked.min.js",
          () => Boolean(window.marked?.parse),
          "Parser Markdown"
        );
        await loadScript(
          "https://cdn.jsdelivr.net/npm/dompurify@3/dist/purify.min.js",
          () => Boolean(window.DOMPurify?.sanitize),
          "Pembersih HTML"
        );
      })().catch(error => {
        markdownLoader = null;
        throw error;
      });
    }
    return markdownLoader;
  }

  function loadMermaid() {
    if (window.mermaid) return Promise.resolve(window.mermaid);
    if (!mermaidLoader) {
      mermaidLoader = loadScript(
        "https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js",
        () => Boolean(window.mermaid),
        "Library Mermaid"
      ).then(() => {
        window.mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: "neutral"
        });
        return window.mermaid;
      }).catch(error => {
        mermaidLoader = null;
        throw error;
      });
    }
    return mermaidLoader;
  }

  async function renderMermaid(source, target) {
    if (!source.trim()) {
      target.remove();
      return;
    }

    const code = document.createElement("pre");
    code.className = "markdown-code";
    const codeElement = document.createElement("code");
    codeElement.textContent = source;
    code.appendChild(codeElement);

    try {
      const mermaid = await loadMermaid();
      const id = "istighosah-mermaid-" + (++mermaidRenderId);
      const result = await mermaid.render(id, source);
      const diagram = document.createElement("div");
      diagram.className = "markdown-mermaid";
      diagram.setAttribute("role", "img");
      diagram.setAttribute("aria-label", "Diagram Mermaid");
      diagram.innerHTML = result.svg;
      target.replaceWith(diagram);
    } catch (error) {
      console.error("Diagram Mermaid gagal dirender:", error);
      const message = document.createElement("p");
      message.className = "markdown-mermaid-error";
      message.textContent = "Diagram tidak dapat ditampilkan. " + (error?.message || "Periksa sintaks Mermaid dan koneksi internet.");
      target.replaceChildren(message, code);
    }
  }

  async function renderMarkdown(markdown, target) {
    target.replaceChildren();

    try {
      await loadMarkdownLibraries();

      // Marked menangani CommonMark/GFM; DOMPurify mengamankan HTML hasil parsing.
      const parsed = window.marked.parse(String(markdown), {
        gfm: true,
        breaks: false
      });
      const safeHTML = window.DOMPurify.sanitize(parsed, {
        USE_PROFILES: { html: true },
        ADD_ATTR: ["align"]
      });

      const template = document.createElement("template");
      template.innerHTML = safeHTML;
      target.replaceChildren(template.content);

      const diagrams = [];
      target.querySelectorAll("pre > code").forEach(code => {
        const classes = Array.from(code.classList);
        const isMermaid = classes.some(name =>
          name === "language-mermaid" || name === "language-mmd"
        );
        if (!isMermaid) return;

        const pre = code.parentElement;
        const holder = document.createElement("div");
        holder.className = "markdown-mermaid-loading";
        holder.textContent = "Memuat diagram…";
        pre.replaceWith(holder);
        diagrams.push(renderMermaid(code.textContent || "", holder));
      });

      await Promise.all(diagrams);
    } catch (error) {
      console.error("Renderer Markdown gagal:", error);
      const message = document.createElement("p");
      message.className = "markdown-mermaid-error";
      message.textContent = "Konten Markdown gagal dirender. " + (error?.message || "");
      target.replaceChildren(message);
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
