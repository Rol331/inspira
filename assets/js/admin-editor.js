/* =========================================================
   Inspira · vista previa del administrador
   Lo carga cms.js solo cuando la página se abre dentro de
   admin.html. Describe al administrador qué textos e imágenes
   tiene la página, aplica el borrador en vivo y, al hacer clic
   en un elemento, le indica al panel qué campo abrir.
   ========================================================= */
(function () {
  "use strict";

  var CMS = window.INSPIRA_CMS;
  if (!CMS || window.parent === window) return;

  var byId = {}, byEl = new Map();
  CMS.units.forEach(function (u) {
    u.id = u.scope + "|" + u.key;
    byId[u.id] = u;
    if (u.kind === "text") byEl.set(u.el, u);
  });
  var imgUnits = CMS.units.filter(function (u) { return u.kind === "img" || u.kind === "bg"; });
  var detailBox = document.querySelector("[data-step-detail]");

  function send(msg) { msg.inspira = true; window.parent.postMessage(msg, "*"); }
  function clean(s) { return (s || "").replace(/\s+/g, " ").trim(); }
  function indexIn(el, sel) {
    var item = el.closest(sel);
    return item ? Array.prototype.indexOf.call(document.querySelectorAll(sel), item) + 1 : 0;
  }

  /* ---------- Descripción de cada campo ---------- */
  var REGION_NAMES = { header: "Encabezado y menú", menu: "Menú móvil", footer: "Pie de página", flotante: "Botón flotante de WhatsApp" };
  var sections = [];
  function groupOf(u) {
    if (u.scope === "global") return REGION_NAMES[u.key.split("/")[0]] || "General";
    var sec = u.el.closest("section") || u.el.closest("main > *");
    if (!sec) return "Otros textos";
    var i = sections.indexOf(sec);
    if (i < 0) { sections.push(sec); i = sections.length - 1; }
    if (!sec.__cmsName) {
      var h = sec.querySelector("h1, h2");
      sec.__cmsName = sec.classList.contains("hero") ? "Portada (carrusel)"
        : clean(h && h.textContent) || sec.getAttribute("aria-label") || "Sección";
    }
    return (i + 1) + ". " + sec.__cmsName;
  }
  function labelOf(u) {
    var el = u.el, c = el.classList, pre = "", n;
    if ((n = indexIn(el, ".hero__slide"))) pre = "Diapositiva " + n + " · ";
    else if ((n = indexIn(el, ".step"))) pre = "Paso " + n + " · ";
    else if ((n = indexIn(el, ".ba-card"))) pre = "Comparador " + n + " · ";
    else if ((n = indexIn(el, ".gallery__item"))) pre = "Foto " + n + " · ";
    var name;
    if (u.kind === "bg") name = "Imagen de fondo";
    else if (u.kind === "detail") name = "Detalle";
    else if (u.kind === "img") {
      name = c.contains("ba__before") ? "Foto «Antes»" : el.closest(".ba") ? "Foto «Después»" : c.contains("logo__img") ? "Logo" : "Imagen";
    }
    else if (/^H[12]$/.test(el.tagName)) name = "Título";
    else if (/^H[3-6]$/.test(el.tagName)) name = "Subtítulo";
    else if (c.contains("eyebrow")) name = "Antetítulo";
    else if (el.tagName === "BUTTON" || c.contains("btn")) name = "Botón";
    else if (el.tagName === "A") name = "Enlace";
    else if (el.tagName === "LI") name = "Elemento de lista";
    else if (el.tagName === "FIGCAPTION") name = "Pie de foto";
    else if (el.tagName === "LABEL" || el.tagName === "LEGEND") name = "Etiqueta de formulario";
    else name = "Texto";
    return pre + name;
  }
  var described = CMS.units.map(function (u) {
    return {
      id: u.id, scope: u.scope, key: u.key, kind: u.kind, group: groupOf(u), label: labelOf(u),
      original: u.kind === "img" || u.kind === "bg" ? { src: u.original.src, alt: u.original.alt || "" } : u.original
    };
  });

  /* ---------- Estilos ---------- */
  var css = document.createElement("style");
  css.textContent =
    ".reveal{opacity:1!important;transform:none!important}" +
    "[data-cms]{outline:1px dashed transparent;outline-offset:3px;cursor:pointer}" +
    "[data-cms]:hover{outline-color:rgba(17,112,210,.8)}" +
    ".cms-flash{outline:3px solid #1170d2!important;outline-offset:4px;box-shadow:0 0 0 9px rgba(17,112,210,.2)}" +
    ".cms-layer{position:fixed;inset:0;pointer-events:none;z-index:2147483000}" +
    ".cms-imgbtn{position:absolute;pointer-events:auto;display:none;align-items:center;gap:6px;padding:7px 12px;border:0;border-radius:999px;" +
    "background:#1170d2;color:#fff;font:600 13px/1.2 Montserrat,system-ui,sans-serif;white-space:nowrap;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.35)}" +
    ".cms-imgbtn:hover{background:#0b56a4}" +
    ".cms-imgbtn svg{width:15px;height:15px;flex:none}";
  document.head.appendChild(css);

  byEl.forEach(function (u, el) { el.setAttribute("data-cms", ""); });
  if (detailBox) detailBox.setAttribute("data-cms", "");

  function refreshDetail() {
    var active = document.querySelector(".step.is-active");
    if (detailBox && active) detailBox.innerHTML = active.getAttribute("data-detail");
  }
  function detailUnitOf(step) {
    return CMS.units.filter(function (u) { return u.kind === "detail" && u.el === step; })[0];
  }

  /* ---------- Clic en la vista previa → abrir su campo en el panel ---------- */
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!t.closest || t.closest(".cms-layer")) return;
    if (t.closest("a")) e.preventDefault();                       // los enlaces no navegan
    if (t.closest(".gallery__item")) { e.preventDefault(); e.stopPropagation(); } // ni se abre el visor
    var h = t.closest("[data-cms]"), u = null;
    if (h === detailBox && h) u = detailUnitOf(document.querySelector(".step.is-active"));
    else if (h) u = byEl.get(h);
    if (u) { e.preventDefault(); send({ type: "pick", id: u.id }); }
  }, true);
  document.addEventListener("submit", function (e) { e.preventDefault(); e.stopPropagation(); }, true);

  /* ---------- Botón sobre cada imagen ---------- */
  var layer = document.createElement("div");
  layer.className = "cms-layer";
  document.body.appendChild(layer);
  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-8 8"/></svg>';
  imgUnits.forEach(function (u, i) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "cms-imgbtn";
    b.innerHTML = ICON + "<span>" + labelOf(u).split(" · ").pop() + "</span>";
    b.addEventListener("click", function () { send({ type: "pick", id: u.id }); });
    layer.appendChild(b);
    u.btn = b;
  });

  function visible(el) {
    if (!el.checkVisibility) return true;
    return el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true, opacityProperty: true, visibilityProperty: true });
  }
  function frameOf(u) {
    // el fondo parallax se mueve con el scroll: se usa el marco de su sección
    return u.kind === "bg" ? (u.el.closest("section") || u.el) : u.el;
  }
  function place() {
    var vw = window.innerWidth, vh = window.innerHeight, used = [];
    imgUnits.forEach(function (u) {
      var r = frameOf(u).getBoundingClientRect();
      var x = Math.max(r.left, 0) + 8, y = Math.max(r.top, 0) + 8;
      var ok = r.width > 40 && r.height > 30 && r.right > 60 && r.left < vw - 60 && r.top < vh - 30 && visible(u.el);
      if (ok) {
        while (used.some(function (p) { return Math.abs(p[0] - x) < 170 && Math.abs(p[1] - y) < 32; })) y += 34;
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

  /* ---------- Mostrar en la vista previa el campo que se está editando ---------- */
  var flashed = null, flashTimer;
  function locate(u) {
    var el = u.el;
    var slide = el.closest(".hero__slide");
    if (slide && !slide.classList.contains("is-active")) {
      var dot = document.querySelectorAll(".hero__dot")[indexIn(el, ".hero__slide") - 1];
      if (dot) dot.click();
    }
    var step = el.closest(".step");
    if (step && !step.classList.contains("is-active")) step.click();
    if (el.closest(".gallery__item.is-hidden")) {
      var all = document.querySelector('.filter[data-filter="todos"]');
      if (all) all.click();
    }
    var target = u.kind === "detail" ? (detailBox || el) : frameOf(u);
    if (!visible(target) && target.parentElement) target = target.parentElement;
    var r = target.getBoundingClientRect();
    target.scrollIntoView({ block: r.height > window.innerHeight * 0.8 ? "start" : "center", behavior: "smooth" });
    if (flashed) flashed.classList.remove("cms-flash");
    flashed = target;
    target.classList.add("cms-flash");
    clearTimeout(flashTimer);
    flashTimer = setTimeout(function () { target.classList.remove("cms-flash"); }, 1600);
  }

  /* ---------- Mensajes del administrador ---------- */
  window.addEventListener("message", function (e) {
    if (e.source !== window.parent || !e.data || !e.data.inspira) return;
    var m = e.data, u = byId[m.id];
    if (m.type === "draft") {
      CMS.applyAll(m.global, m.pagina);
      refreshDetail();
    } else if (m.type === "set" && u) {
      if (m.value == null) CMS.reset(u); else CMS.apply(u, m.value);
      if (u.kind === "detail" && u.el.classList.contains("is-active")) refreshDetail();
    } else if (m.type === "locate" && u) {
      locate(u);
    }
    place();
  });

  send({ type: "ready", page: CMS.page, units: described });
})();
