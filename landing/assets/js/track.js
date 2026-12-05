/* Xonar Quants tracking: consent, vendors (GA4, Meta Pixel, Clarity, Vercel), attribution, engagement. */
(function () {
  "use strict";
  var C = window.XQ_CONFIG || {};
  var CONSENT_KEY = "xq_consent";
  var queue = [];
  var loaded = false;
  var startTs = Date.now();

  function store(kind) { try { return window[kind]; } catch (e) { return null; } }
  var LS = store("localStorage"), SS = store("sessionStorage");
  function get(s, k) { try { return s && s.getItem(k); } catch (e) { return null; } }
  function set(s, k, v) { try { s && s.setItem(k, v); } catch (e) {} }

  /* ---------- attribution (ad source) ---------- */
  var KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid"];
  var qs = new URLSearchParams(location.search);
  var touch = {};
  KEYS.forEach(function (k) { if (qs.get(k)) touch[k] = qs.get(k).slice(0, 200); });
  if (Object.keys(touch).length) {
    touch.landing_page = location.pathname;
    touch.referrer = document.referrer || "";
    touch.ts = new Date().toISOString();
    set(SS, "xq_last_touch", JSON.stringify(touch));
  } else if (!get(SS, "xq_last_touch")) {
    set(SS, "xq_last_touch", JSON.stringify({ referrer: document.referrer || "", landing_page: location.pathname, ts: new Date().toISOString() }));
  }
  function attribution() {
    var out = {};
    try { Object.assign(out, JSON.parse(get(SS, "xq_last_touch") || "{}")); } catch (e) {}
    try { var ft = JSON.parse(get(LS, "xq_first_touch") || "null"); if (ft) Object.keys(ft).forEach(function (k) { out["first_" + k] = ft[k]; }); } catch (e) {}
    return out;
  }

  /* ---------- vendors ---------- */
  function addScript(src, attrs) {
    var s = document.createElement("script"); s.async = true; s.src = src;
    if (attrs) Object.keys(attrs).forEach(function (k) { s.setAttribute(k, attrs[k]); });
    document.head.appendChild(s); return s;
  }

  function loadVercel() {
    if (!C.VERCEL_ANALYTICS || location.protocol === "file:" || /^(localhost|127\.)/.test(location.hostname)) return;
    window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
    addScript("/_vercel/insights/script.js");
  }

  function loadMarketing() {
    if (loaded) return; loaded = true;
    var a = attribution();
    // first-touch attribution is kept across visits only with consent
    if (!get(LS, "xq_first_touch")) set(LS, "xq_first_touch", get(SS, "xq_last_touch") || "{}");

    if (C.GA4_ID) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      gtag("js", new Date());
      gtag("config", C.GA4_ID, { send_page_view: true });
      addScript("https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(C.GA4_ID));
    }
    if (C.META_PIXEL_ID) {
      /* Meta Pixel base code */
      !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
      fbq("init", C.META_PIXEL_ID);
      fbq("track", "PageView");
    }
    if (C.CLARITY_ID) {
      (function (c, l, a2, r, i, t, y) { c[a2] = c[a2] || function () { (c[a2].q = c[a2].q || []).push(arguments); }; t = l.createElement(r); t.async = 1; t.src = "https://www.clarity.ms/tag/" + i; y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y); })(window, document, "clarity", "script", C.CLARITY_ID);
      clarity("consent");
      if (a.utm_source) clarity("set", "utm_source", a.utm_source);
      if (a.utm_campaign) clarity("set", "utm_campaign", a.utm_campaign);
      if (a.utm_content) clarity("set", "utm_content", a.utm_content);
    }
    var q = queue; queue = [];
    q.forEach(function (e) { send(e[0], e[1]); });
  }

  /* Meta standard events for the ones ads can optimise on */
  var META_STD = { lead: "Lead", whatsapp_open: "Contact", view_join: "ViewContent" };

  function send(name, params) {
    params = params || {};
    try {
      if (window.gtag && C.GA4_ID) gtag("event", name === "lead" ? "generate_lead" : name, params);
      if (window.fbq && C.META_PIXEL_ID) {
        var opts = params.event_id ? { eventID: params.event_id } : undefined;
        if (META_STD[name]) fbq("track", META_STD[name], params, opts);
        else fbq("trackCustom", name, params);
      }
      if (window.clarity && C.CLARITY_ID) clarity("event", name);
    } catch (e) {}
  }

  function track(name, params) {
    params = params || {};
    try { if (window.va) window.va("event", { name: name, data: params }); } catch (e) {}
    var c = consent();
    // before a choice is made, hold events so they can be sent if the visitor allows tracking
    if (c === "yes" && loaded) send(name, params);
    else if (c !== "no" && queue.length < 100) queue.push([name, params]);
    if (/[?&]debug_track=1/.test(location.search)) console.log("[track]", name, params);
  }

  /* ---------- consent ---------- */
  function consent() {
    var v = get(LS, CONSENT_KEY);
    if (!v) return null;
    try { var o = JSON.parse(v); return o.version === C.COOKIE_VERSION ? o.choice : null; } catch (e) { return null; }
  }
  function setConsent(choice) {
    set(LS, CONSENT_KEY, JSON.stringify({ choice: choice, version: C.COOKIE_VERSION, ts: new Date().toISOString() }));
    hideBanner();
    if (choice === "yes") loadMarketing();
    document.dispatchEvent(new CustomEvent("xq:consent", { detail: choice }));
  }
  function banner() { return document.getElementById("cookie"); }
  function showBanner() { var b = banner(); if (b) b.classList.add("show"); }
  function hideBanner() { var b = banner(); if (b) b.classList.remove("show"); }

  /* ---------- engagement ---------- */
  function engagement() {
    // scroll depth
    var marks = [25, 50, 75, 90], hit = {};
    function onScroll() {
      var h = document.documentElement, max = h.scrollHeight - h.clientHeight;
      if (max <= 0) return;
      var pct = Math.round((h.scrollTop / max) * 100);
      marks.forEach(function (m) { if (pct >= m && !hit[m]) { hit[m] = 1; track("scroll_depth", { percent: m }); } });
    }
    window.addEventListener("scroll", onScroll, { passive: true });

    // section views
    if ("IntersectionObserver" in window) {
      var seen = {};
      var io = new IntersectionObserver(function (ents) {
        ents.forEach(function (en) {
          var id = en.target.getAttribute("data-section");
          if (en.isIntersecting && !seen[id]) {
            seen[id] = 1;
            track("section_view", { section: id });
            if (id === "join") track("view_join", { content_name: "join_form" });
          }
        });
      }, { threshold: 0.35 });
      document.querySelectorAll("[data-section]").forEach(function (el) { io.observe(el); });
    }

    // engaged time (only counts while the tab is visible)
    var active = 0, last = Date.now(), timeMarks = [15, 30, 60, 120], tHit = {};
    setInterval(function () {
      var now = Date.now();
      if (document.visibilityState === "visible") active += (now - last) / 1000;
      last = now;
      timeMarks.forEach(function (m) { if (active >= m && !tHit[m]) { tHit[m] = 1; track("engaged_time", { seconds: m }); } });
    }, 1000);

    // CTA, nav and outbound clicks
    document.addEventListener("click", function (e) {
      var el = e.target.closest && e.target.closest("a,button");
      if (!el) return;
      if (el.dataset.cta) track("cta_click", { location: el.dataset.cta });
      else if (el.dataset.track) track("nav_click", { target: el.dataset.track });
      if (el.tagName === "A" && el.hostname && el.hostname !== location.hostname) {
        track(/whatsapp\.com$/.test(el.hostname) ? "whatsapp_open" : "outbound_click", { url: el.href.split("?")[0] });
      }
    }, true);

    // FAQ opens
    document.querySelectorAll("details").forEach(function (d) {
      d.addEventListener("toggle", function () { if (d.open) track("faq_open", { question: d.querySelector("summary").textContent.trim().slice(0, 80) }); });
    });

    // errors, so broken pages show up in analytics
    window.addEventListener("error", function (e) { track("js_error", { message: String(e.message).slice(0, 120) }); });
  }

  /* ---------- public API ---------- */
  window.XQ = {
    track: track,
    attribution: attribution,
    consent: consent,
    sessionSeconds: function () { return Math.round((Date.now() - startTs) / 1000); },
    // Meta advanced matching for a lead (Meta hashes these in the browser before sending)
    identify: function (u) {
      if (consent() !== "yes") return;
      try { if (window.fbq && C.META_PIXEL_ID) fbq("init", C.META_PIXEL_ID, { ph: u.phone, fn: u.firstName, country: "in" }); } catch (e) {}
      try { if (window.gtag && C.GA4_ID) gtag("set", "user_properties", { trader_type: u.traderType }); } catch (e) {}
      try { if (window.clarity && C.CLARITY_ID) clarity("set", "trader_type", u.traderType); } catch (e) {}
    }
  };

  function init() {
    loadVercel();
    var c = consent();
    if (c === "yes") loadMarketing();
    else if (!c) setTimeout(showBanner, 900);
    var y = document.getElementById("cookieYes"), n = document.getElementById("cookieNo"), o = document.getElementById("openConsent");
    if (y) y.addEventListener("click", function () { setConsent("yes"); });
    if (n) n.addEventListener("click", function () { setConsent("no"); });
    if (o) o.addEventListener("click", showBanner);
    engagement();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
