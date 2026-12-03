/* =========================================================
   Inspira · editor en página
   Lo carga cms.js solo cuando la página se abre dentro de
   admin.html. Vuelve editables los textos, añade un botón
   sobre cada imagen y avisa de cada cambio al administrador.
   ========================================================= */
(function () {
  "use strict";

  var CMS = window.INSPIRA_CMS;
  if (!CMS || window.parent === window) return;

  var byEl = new Map(), byId = {};
  CMS.units.forEach(function (u) { byId[u.scope + "|" + u.key] = u; });
  var textUnits = CMS.units.filter(function (u) { return u.kind === "text"; });
  var detailUnits = CMS.units.filter(function (u) { return u.kind === "detail"; });
  var imgUnits = CMS.units.filter(function (u) { return u.kind === "img" || u.kind === "bg"; });
  textUnits.forEach(function (u) { byEl.set(u.el, u); });
  var detailByEl = new Map();
  detailUnits.forEach(function (u) { detailByEl.set(u.el, u); });

  function send(msg) { msg.inspira = true; window.parent.postMessage(msg, "*"); }

  /* ---------- Estilos del modo edición ---------- */
  var css = document.createElement("style");
  css.textContent =
    ".reveal{opacity:1!important;transform:none!important}" +
    "[data-cms-t],[data-cms-d]{outline:1px dashed transparent;outline-offset:3px;cursor:text;border-radius:2px;-webkit-user-select:text;user-select:text}" +
    "[data-cms-t]:hover,[data-cms-d]:hover{outline-color:rgba(17,112,210,.75)}" +
    "[data-cms-t]:focus,[data-cms-d]:focus{outline:2px solid #1170d2;box-shadow:0 0 0 5px rgba(17,112,210,.14)}" +
    ".cms-layer{position:fixed;inset:0;pointer-events:none;z-index:2147483000}" +
    ".cms-imgbtn{position:absolute;pointer-events:auto;display:none;align-items:center;gap:6px;padding:6px 11px;border:0;border-radius:999px;" +
    "background:#1170d2;color:#fff;font:600 12px/1.2 Montserrat,system-ui,sans-serif;white-space:nowrap;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.35)}" +
    ".cms-imgbtn:hover{background:#0b56a4}" +
    ".cms-imgbtn svg{width:14px;height:14px;flex:none}";
  document.head.appendChild(css);

  /* ---------- Textos ---------- */
  textUnits.forEach(function (u) {
    u.el.setAttribute("contenteditable", "true");
    u.el.setAttribute("data-cms-t", "");
    u.el.setAttribute("spellcheck", "true");
    if (u.el.tagName === "A") u.el.setAttribute("draggable", "false");
  });
  // El detalle de "4 pasos" vive en un atributo del paso activo
  var detailBox = document.querySelector("[data-step-detail]");
  if (detailBox && detailUnits.length) {
    detailBox.setAttribute("contenteditable", "true");
    detailBox.setAttribute("data-cms-d", "");
  }
  function refreshDetail() {
    var active = document.querySelector(".step.is-active");
    if (detailBox && active) detailBox.innerHTML = active.getAttribute("data-detail");
  }

  function host(t) { return t && t.closest ? t.closest("[data-cms-t],[data-cms-d]") : null; }

  document.addEventListener("input", function (e) {
    var h = host(e.target);
    if (!h) return;
    var html = h.innerHTML, u;
    if (h.hasAttribute("data-cms-d")) {
      var active = document.querySelector(".step.is-active");
      u = active && detailByEl.get(active);
      if (!u) return;
      active.setAttribute("data-detail", html);
    } else {
      u = byEl.get(h);
      if (!u) return;
    }
    send({ type: "change", scope: u.scope, key: u.key, value: html === u.original ? null : html });
  });

  document.addEventListener("keydown", function (e) {
    if (!host(e.target)) return;
    if (e.key === "Enter") {
      e.preventDefault();
      document.execCommand("insertLineBreak");
    } else if (e.key === " " && e.target.closest("button")) {
      // dentro de un <button> el espacio dispararía un clic
      e.preventDefault();
      document.execCommand("insertText", false, " ");
    }
    e.stopPropagation();
  }, true);
  document.addEventListener("keyup", function (e) {
    if (!host(e.target)) return;
    if (e.key === " " || e.key === "Enter") e.preventDefault();
    e.stopPropagation();
  }, true);
  document.addEventListener("paste", function (e) {
    if (!host(e.target)) return;
    e.preventDefault();
    var text = (e.clipboardData || window.clipboardData).getData("text/plain").replace(/\s*\n\s*/g, " ");
    document.execCommand("insertText", false, text);
  }, true);
  document.addEventListener("drop", function (e) { if (host(e.target)) e.preventDefault(); }, true);

  // En edición los enlaces no navegan, los formularios no se envían y la galería no abre el visor
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!t.closest || t.closest(".cms-layer")) return;
    var h = host(t);
    if (h) {
      e.preventDefault();
      if (h.closest(".gallery__item")) e.stopPropagation();
      return;
    }
    if (t.closest("a")) e.preventDefault();
    if (t.closest(".gallery__item")) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  document.addEventListener("submit", function (e) { e.preventDefault(); e.stopPropagation(); }, true);

  /* ---------- Imágenes: botón flotante sobre cada una ---------- */
  var layer = document.createElement("div");
  layer.className = "cms-layer";
  document.body.appendChild(layer);
  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-8 8"/></svg>';

  function labelOf(u) {
    var el = u.el;
    if (u.kind === "bg") return "fondo";
    if (el.classList.contains("ba__before")) return "foto «Antes»";
    if (el.closest(".ba")) return "foto «Después»";
    if (el.classList.contains("logo__img")) return "logo";
    return "imagen";
  }

  imgUnits.forEach(function (u) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "cms-imgbtn";
    u.label = labelOf(u);
    b.innerHTML = ICON + "<span>Cambiar " + u.label + "</span>";
    b.addEventListener("click", function () {
      send({
        type: "image", scope: u.scope, key: u.key, kind: u.kind, label: u.label,
        origSrc: u.original.src, origAlt: u.original.alt || ""
      });
    });
    layer.appendChild(b);
    u.btn = b;
  });

  function visible(el) {
    if (!el.checkVisibility) return true;
    return el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true, opacityProperty: true, visibilityProperty: true });
  }

  function place() {
    var vw = window.innerWidth, vh = window.innerHeight, used = [];
    imgUnits.forEach(function (u) {
      // el fondo parallax se mueve con el scroll: se usa el marco de su sección
      var ref = u.kind === "bg" ? (u.el.closest("section") || u.el) : u.el;
      var r = ref.getBoundingClientRect();
      var x = Math.max(r.left, 0) + 8, y = Math.max(r.top, 0) + 8;
      var ok = r.width > 40 && r.height > 30 && r.right > 60 && r.left < vw - 60 && r.top < vh - 30 && visible(u.el);
      if (ok) {
        while (used.some(function (p) { return Math.abs(p[0] - x) < 170 && Math.abs(p[1] - y) < 30; })) y += 32;
        if (y > r.bottom - 12 && r.height > 80) ok = false;
      }
      if (!ok) { u.btn.style.display = "none"; return; }
      used.push([x, y]);
      u.btn.style.display = "inline-flex";
      u.btn.style.left = x + "px";
      u.btn.style.top = y + "px";
    });
  }
  var queued = false;
  function queue() { if (!queued) { queued = true; requestAnimationFrame(function () { queued = false; place(); }); } }
  window.addEventListener("scroll", queue, { passive: true, capture: true });
  window.addEventListener("resize", queue);
  setInterval(place, 400); // sliders, filtros y cargas diferidas cambian el diseño
  place();

  /* ---------- Mensajes del administrador ---------- */
  window.addEventListener("message", function (e) {
    if (e.source !== window.parent || !e.data || !e.data.inspira) return;
    var m = e.data;
    if (m.type === "draft") {
      CMS.applyAll(m.global, m.pagina);
      refreshDetail();
    } else if (m.type === "set") {
      var u = byId[m.scope + "|" + m.key];
      if (!u) return;
      if (m.value == null) CMS.reset(u); else CMS.apply(u, m.value);
    }
    place();
  });

  send({ type: "ready", page: CMS.page });
})();
