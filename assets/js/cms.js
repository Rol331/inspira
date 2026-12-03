/* =========================================================
   Inspira · contenido editable
   Aplica sobre la página los textos e imágenes guardados en
   assets/js/contenido.js (se edita desde admin.html).
   Debe cargarse al final del <body>, antes de main.js.
   ========================================================= */
(function () {
  "use strict";

  var data = window.INSPIRA_CONTENIDO || {};
  var page = (location.pathname.split("/").pop() || "index.html").replace(/\.html?$/i, "") || "index";
  var editing = window.parent !== window && /[?&]editar=1/.test(location.search);

  // Zonas compartidas por todas las páginas: se guardan una sola vez en "global"
  var REGIONS = { header: ".header", menu: ".mobile-nav", footer: ".footer", flotante: ".wa-float" };
  var SKIP = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEMPLATE: 1, IFRAME: 1, SELECT: 1, DATALIST: 1, TEXTAREA: 1, INPUT: 1 };
  // Un bloque con estos elementos dentro no se edita entero: se editan sus hijos
  var NO_TEXT = "input,select,textarea,button,iframe,img,form,video,datalist";

  var units = [], seen = {};

  function hash(s) {
    var h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }
  function slug(s) {
    return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 28);
  }
  function clean(s) { return (s || "").replace(/\s+/g, " ").trim(); }

  // La clave sale del contenido original del HTML: si luego se añaden o mueven
  // secciones, los cambios guardados siguen apuntando al elemento correcto.
  function add(kind, el, region, base, original) {
    var scope = region ? "global" : page;
    var key = (region ? region + "/" : "") + base;
    var id = scope + "|" + key;
    seen[id] = (seen[id] || 0) + 1;
    if (seen[id] > 1) key += "#" + seen[id];
    units.push({ kind: kind, el: el, scope: scope, key: key, original: original });
  }

  function hasDirectText(el) {
    for (var n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3 && n.nodeValue.trim()) return true;
    }
    return false;
  }

  function regionOf(el) {
    for (var r in REGIONS) if (el.matches(REGIONS[r])) return r;
    return "";
  }

  function scan(parent, region) {
    for (var c = parent.firstElementChild; c; c = c.nextElementSibling) {
      if (SKIP[c.tagName] || c instanceof SVGElement) continue;
      var r = region || regionOf(c);

      if (c.tagName === "IMG") {
        var lazy = c.hasAttribute("data-src");
        var src = c.getAttribute(lazy ? "data-src" : "src") || "";
        var holder = c.closest("[data-full]");
        add("img", c, r, "img:" + src, {
          src: src, alt: c.getAttribute("alt") || "",
          srcset: c.getAttribute("srcset"), sizes: c.getAttribute("sizes"),
          full: holder ? holder.getAttribute("data-full") : null
        });
        continue;
      }
      var bg = /url\(\s*["']?(.*?)["']?\s*\)/.exec(c.style.backgroundImage || "");
      if (bg) add("bg", c, r, "fondo:" + bg[1], { src: bg[1] });

      if (c.hasAttribute("data-detail")) {
        var d = c.getAttribute("data-detail");
        add("detail", c, r, "detalle:" + slug(clean(c.textContent)) + "~" + hash(d).slice(0, 5), d);
      }
      if (hasDirectText(c) && !c.querySelector(NO_TEXT)) {
        var txt = clean(c.textContent);
        add("text", c, r, c.tagName.toLowerCase() + ":" + slug(txt) + "~" + hash(txt).slice(0, 5), c.innerHTML);
        continue;
      }
      scan(c, r);
    }
  }

  function apply(u, v) {
    var el = u.el;
    if (u.kind === "text") { if (typeof v === "string") el.innerHTML = v; return; }
    if (u.kind === "detail") { if (typeof v === "string") el.setAttribute("data-detail", v); return; }
    if (!v || typeof v !== "object") return;
    if (u.kind === "bg") { if (v.src) el.style.backgroundImage = 'url("' + v.src + '")'; return; }
    if (v.src) {
      el.removeAttribute("srcset");
      el.removeAttribute("sizes");
      if (el.hasAttribute("data-src")) el.setAttribute("data-src", v.src); else el.src = v.src;
      var holder = el.closest("[data-full]");
      if (holder) holder.setAttribute("data-full", v.src);
    }
    if (typeof v.alt === "string") el.alt = v.alt;
  }

  function reset(u) {
    var el = u.el, o = u.original;
    if (u.kind === "text") { el.innerHTML = o; return; }
    if (u.kind === "detail") { el.setAttribute("data-detail", o); return; }
    if (u.kind === "bg") { el.style.backgroundImage = 'url("' + o.src + '")'; return; }
    if (o.sizes !== null) el.setAttribute("sizes", o.sizes);
    if (o.srcset !== null) el.setAttribute("srcset", o.srcset);
    if (el.hasAttribute("data-src")) el.setAttribute("data-src", o.src); else el.src = o.src;
    el.alt = o.alt;
    var holder = el.closest("[data-full]");
    if (holder && o.full !== null) holder.setAttribute("data-full", o.full);
  }

  function applyAll(global, pagina) {
    units.forEach(function (u) {
      var store = (u.scope === "global" ? global : pagina) || {};
      if (store[u.key] != null) apply(u, store[u.key]);
    });
  }

  scan(document.body, "");

  if (!editing) {
    applyAll(data.global, (data.paginas || {})[page]);
    return;
  }

  // Modo edición (página abierta dentro de admin.html): el borrador lo envía el
  // administrador y main.js detiene las animaciones automáticas.
  window.INSPIRA_ADMIN = true;
  window.INSPIRA_CMS = { page: page, units: units, apply: apply, reset: reset, applyAll: applyAll };
  var s = document.createElement("script");
  s.src = "assets/js/admin-editor.js";
  document.body.appendChild(s);
})();
