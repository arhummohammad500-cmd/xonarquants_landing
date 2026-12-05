/* Xonar Quants landing interactions: trap chart, risk calculator, 3-step join form, sticky CTA. */
(function () {
  "use strict";
  var C = window.XQ_CONFIG || {};
  var T = function (n, p) { if (window.XQ) window.XQ.track(n, p); };
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (s) { return document.querySelector(s); };
  var inr = function (n) { return "₹" + Math.round(n).toLocaleString("en-IN"); };

  /* ---------- header + year ---------- */
  var nav = $("#nav");
  window.addEventListener("scroll", function () { nav.classList.toggle("scrolled", window.scrollY > 8); }, { passive: true });
  var yr = $("#year"); if (yr) yr.textContent = new Date().getFullYear();

  /* ---------- trap chart ---------- */
  (function trap() {
    var svg = $("#trapSvg"); if (!svg) return;
    var NS = "http://www.w3.org/2000/svg";
    var W = 600, X0 = 24, X1 = 560, Y_T = 62, Y_E = 188, Y_S = 252;
    function el(tag, a, parent) { var e = document.createElementNS(NS, tag); for (var k in a) e.setAttribute(k, a[k]); (parent || svg).appendChild(e); return e; }
    function ease(x) { return x * x * (3 - 2 * x); }
    // price as a function of progress 0..1
    function yAt(t) {
      var y;
      if (t < 0.3) y = 226 - 52 * (t / 0.3);
      else if (t < 0.5) y = 174 + 100 * Math.pow((t - 0.3) / 0.2, 1.3);
      else y = 274 - 214 * ease((t - 0.5) / 0.5);
      return y + 5 * Math.sin(t * 46) * (1 - t * 0.6);
    }
    var N = 220, pts = [];
    for (var i = 0; i <= N; i++) { var t = i / N; pts.push([X0 + t * (X1 - X0), yAt(t)]); }
    var tEntry = 0.2, tStop = 0;
    for (i = 0; i <= N; i++) if (pts[i][1] >= Y_S && i / N > 0.3) { tStop = i / N; break; }

    // grid + levels
    var g = el("g", { stroke: "rgba(238,240,234,.07)" });
    [90, 150, 210, 270, 320].forEach(function (y) { el("line", { x1: 0, x2: W, y1: y, y2: y }, g); });
    el("rect", { x: X0, y: Y_S - 10, width: X1 - X0, height: 26, fill: "rgba(200,55,45,.16)" });
    el("text", { x: X0 + 6, y: Y_S + 30, class: "lvl-label", fill: "#ff9b92" }).textContent = "Where most stop losses sit";
    [[Y_T, "#5fd39c", "TARGET"], [Y_E, "#e3c26a", "ENTRY"], [Y_S, "#ff7d73", "STOP LOSS"]].forEach(function (l) {
      el("line", { x1: X0, x2: X1, y1: l[0], y2: l[0], stroke: l[1], class: "lvl" });
      el("text", { x: X0, y: l[0] - 8, class: "lvl-label", fill: l[1] }).textContent = l[2];
    });
    var path = el("path", { class: "price" });
    var head = el("circle", { r: 7, fill: "#e3c26a" });

    function marker(t, color, label, dy) {
      var p = pts[Math.round(t * N)];
      var m = el("g", { class: "marker" });
      el("circle", { cx: p[0], cy: p[1], r: 15, fill: "none", stroke: color, "stroke-width": 2.5 }, m);
      el("text", { x: p[0], y: p[1] + dy, "text-anchor": "middle", class: "lvl-label", fill: color }, m).textContent = label;
      return m;
    }
    var mEntry = marker(tEntry, "#e3c26a", "You buy", -24);
    var mStop = marker(tStop, "#ff7d73", "Stopped out", 34);
    var mTgt = marker(1, "#5fd39c", "Target, without you", -24);
    mTgt.querySelector("text").setAttribute("text-anchor", "end");

    var cap = $("#trapCaption");
    var lines = [
      [0, "Price drifts up toward a level everyone is watching."],
      [tEntry, "<b>You buy.</b> Stop loss goes just under the obvious level, where everyone else put theirs."],
      [tStop, "<b>Stop loss hit.</b> You're out with a loss, along with most other retail traders."],
      [0.62, "With those stop losses cleared, price turns and climbs."],
      [0.97, "<b>It reaches your target, without you.</b> Lesson 1 in the group: where stop losses cluster."]
    ];
    var curLine = -1;
    function render(t) {
      var k = Math.max(1, Math.round(t * N)), d = "M" + pts[0][0] + " " + pts[0][1];
      for (var j = 1; j <= k; j++) d += " L" + pts[j][0].toFixed(1) + " " + pts[j][1].toFixed(1);
      path.setAttribute("d", d);
      head.setAttribute("cx", pts[k][0]); head.setAttribute("cy", pts[k][1]);
      mEntry.classList.toggle("on", t >= tEntry);
      mStop.classList.toggle("on", t >= tStop);
      mTgt.classList.toggle("on", t >= 0.99);
      var li = 0; lines.forEach(function (l, n) { if (t >= l[0]) li = n; });
      if (li !== curLine) { curLine = li; cap.innerHTML = lines[li][1]; }
    }

    var range = $("#trapRange"), replay = $("#trapReplay"), raf = 0, played = false;
    function play() {
      cancelAnimationFrame(raf);
      var t0 = performance.now(), dur = 7000;
      (function step(now) {
        var t = Math.min(1, (now - t0) / dur);
        render(t); range.value = Math.round(t * 1000);
        if (t < 1) raf = requestAnimationFrame(step);
        else document.dispatchEvent(new Event("xq:chart-done"));
      })(t0);
    }
    range.addEventListener("input", function () { cancelAnimationFrame(raf); render(range.value / 1000); });
    range.addEventListener("change", function () { T("chart_scrub", { at: Math.round(range.value / 10) }); });
    replay.addEventListener("click", function () { T("chart_replay"); play(); });

    if (reduce) { render(1); range.value = 1000; return; }
    render(0);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (e, o) { if (e[0].isIntersecting && !played) { played = true; o.disconnect(); setTimeout(play, 350); } }, { threshold: 0.4 }).observe(svg);
    } else play();
  })();

  /* ---------- risk calculator ---------- */
  (function calc() {
    var f = $("#calc"); if (!f) return;
    f.addEventListener("submit", function (e) { e.preventDefault(); });
    var cap = $("#cCapital"), risk = $("#cRisk"), riskOut = $("#cRiskOut"), en = $("#cEntry"), sl = $("#cStop"), lot = $("#cLot");
    var oLoss = $("#oLoss"), oQty = $("#oQty"), oLots = $("#oLots"), oWarn = $("#oWarn");
    var num = function (el) { return parseFloat(String(el.value).replace(/[^\d.]/g, "")) || 0; };
    var used = false, debounce = 0;
    function run(fromUser) {
      var c = num(cap), r = parseFloat(risk.value), e = num(en), s = num(sl), l = Math.floor(num(lot));
      riskOut.textContent = r + "%";
      var maxLoss = c * r / 100, per = Math.abs(e - s), warn = "";
      oLoss.textContent = c ? inr(maxLoss) : "–";
      [cap, en, sl].forEach(function (x) { x.setAttribute("aria-invalid", num(x) ? "false" : "true"); });
      if (!c || !e || !s) { oQty.textContent = "–"; oLots.textContent = "–"; oWarn.textContent = "Enter capital, entry and stop loss."; return; }
      if (!per) { oQty.textContent = "–"; oLots.textContent = "–"; oWarn.textContent = "Entry and stop loss can't be the same price."; return; }
      var qty = Math.floor(maxLoss / per), lots = "–";
      if (l > 0) {
        var n = Math.floor(qty / l); lots = String(n); qty = n * l;
        if (n === 0) warn = "Even 1 lot would risk " + inr(per * l) + ", more than your limit. Use a closer stop loss, or skip this trade.";
      }
      if (!warn && qty * e > c) warn = "This position needs " + inr(qty * e) + ", more than your capital.";
      if (!warn && r > 2) warn = "Above 2% a trade, a short losing streak hurts fast.";
      oQty.textContent = qty.toLocaleString("en-IN"); oLots.textContent = lots; oWarn.textContent = warn;
      if (fromUser) {
        if (!used) { used = true; T("calculator_use"); }
        clearTimeout(debounce);
        debounce = setTimeout(function () { T("calculator_result", { risk_pct: r, has_lot: l > 0 ? 1 : 0, warned: warn ? 1 : 0 }); }, 1500);
      }
    }
    [cap, risk, en, sl, lot].forEach(function (x) { x.addEventListener("input", function () { run(true); }); });
    cap.addEventListener("blur", function () { var v = num(cap); if (v) cap.value = v.toLocaleString("en-IN"); });
    run(false);
  })();

  /* ---------- 3-step join form ---------- */
  (function form() {
    var form = $("#leadForm"); if (!form) return;
    var steps = form.querySelectorAll(".form-step"), bars = document.querySelectorAll(".progress i");
    var err = $("#formError"), submitBtn = $("#submitBtn");
    var state = { step: 1, type: "", started: false, t0: 0 };

    function start() { if (!state.started) { state.started = true; state.t0 = Date.now(); T("form_start"); document.dispatchEvent(new Event("xq:form-start")); } }
    function go(n) {
      state.step = n; err.textContent = "";
      steps.forEach(function (s) { s.classList.toggle("active", +s.dataset.step === n); });
      bars.forEach(function (b, i) { b.classList.toggle("on", i < n); });
      T("form_step", { step: n });
      var first = form.querySelector('.form-step[data-step="' + n + '"] input, .form-step[data-step="' + n + '"] .choice');
      if (first && n > 1) setTimeout(function () { first.focus(); }, 60);
    }
    function fail(field, msg, el) { err.textContent = msg; T("form_error", { field: field, step: state.step }); if (el) { el.setAttribute("aria-invalid", "true"); el.focus(); } }
    form.querySelectorAll(".input").forEach(function (i) { i.addEventListener("input", function () { i.removeAttribute("aria-invalid"); start(); }); });

    form.querySelectorAll(".choice").forEach(function (b) {
      b.addEventListener("click", function () {
        start();
        form.querySelectorAll(".choice").forEach(function (o) { o.setAttribute("aria-pressed", o === b ? "true" : "false"); });
        state.type = b.dataset.value;
        T("trader_type", { type: state.type });
        setTimeout(function () { go(2); }, reduce ? 0 : 220);
      });
    });
    form.querySelectorAll("[data-back]").forEach(function (b) { b.addEventListener("click", function () { T("form_back", { from: state.step }); go(state.step - 1); }); });

    var name = $("#fullName"), mobile = $("#mobile"), consent = $("#consent");

    function cleanMobile(v) { var d = v.replace(/\D/g, ""); if (d.length === 12 && d.indexOf("91") === 0) d = d.slice(2); if (d.length === 11 && d[0] === "0") d = d.slice(1); return d; }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (state.step !== 2) return;
      if (name.value.trim().length < 2) return fail("name", "Enter your name.", name);
      var m = cleanMobile(mobile.value);
      if (!/^[6-9]\d{9}$/.test(m)) return fail("mobile", "Enter a 10-digit Indian mobile number, like 98765 43210.", mobile);
      if (!consent.checked) return fail("consent", "Tick the box to agree to be contacted, then tap Join.", consent);
      if (!state.type) { go(1); return fail("type", "Choose how you trade."); }

      submitBtn.disabled = true; submitBtn.textContent = "Opening WhatsApp…";
      var eventId = "lead_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      var a = window.XQ ? window.XQ.attribution() : {};
      var payload = {
        name: name.value.trim(), mobile: m, traderType: state.type,
        contactConsent: true, consentVersion: C.CONSENT_VERSION || "",
        website: $("#hpWebsite").value, // honeypot, checked on the server
        sourcePage: location.href.split("#")[0], eventId: eventId,
        utm_source: a.utm_source || "", utm_medium: a.utm_medium || "", utm_campaign: a.utm_campaign || "",
        utm_content: a.utm_content || "", utm_term: a.utm_term || "", fbclid: a.fbclid || "", gclid: a.gclid || "",
        referrer: a.referrer || "", landingPage: a.landing_page || "",
        device: /Mobi|Android|iPhone/i.test(navigator.userAgent) ? "mobile" : "desktop",
        secondsOnPage: window.XQ ? window.XQ.sessionSeconds() : 0,
        secondsToComplete: state.t0 ? Math.round((Date.now() - state.t0) / 1000) : 0
      };
      function retry(msg, field) {
        submitBtn.disabled = false; submitBtn.textContent = "Join on WhatsApp";
        err.textContent = msg; T("form_error", { field: field, step: 2 });
      }
      fetch("/api/lead", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { status: r.status, d: d }; }); })
        .then(function (res) {
          var d = res.d || {};
          if (!d.ok) return retry(d.message || "Something went wrong. Check your connection and tap Join again.", d.error || "server_" + res.status);
          if (d.wa) {
            try {
              sessionStorage.setItem("xq_lead", JSON.stringify({ eventId: eventId, type: state.type, wa: d.wa, phone: "91" + m, firstName: payload.name.split(" ")[0].toLowerCase() }));
            } catch (x) {}
          }
          location.href = "/thanks";
        })
        .catch(function () { retry("Couldn't reach the server. Check your connection and tap Join again.", "network"); });
    });
  })();

  /* ---------- interest-based slide-in (once per visit, never blocks the page) ---------- */
  (function nudge() {
    var box = $("#nudge"); if (!box) return;
    var KEY = "xq_nudge", joinIn = false, formStarted = false, shown = false, pending = null, shownAt = 0, lastTrigger = "", seenTimer = 0;
    // already heading to the form (tapped a Join button, or arrived on #join): no need to nudge
    var heading = location.hash === "#join";
    document.addEventListener("click", function (e) { var a = e.target.closest && e.target.closest('a[href="#join"]'); if (a && a.id !== "nudgeJoin") heading = true; }, true);
    var mobile = window.matchMedia("(max-width: 820px)").matches;
    try { if (sessionStorage.getItem(KEY) || sessionStorage.getItem("xq_lead")) return; } catch (e) {}
    function blocked() { return shown || formStarted || heading || joinIn || document.getElementById("cookie").classList.contains("show"); }
    function show(trigger) {
      if (shown || formStarted || heading) return;
      if (blocked()) { pending = pending || trigger; return; } // retry when the blocker clears
      shown = true; pending = null; shownAt = Date.now(); lastTrigger = trigger;
      box.hidden = false;
      requestAnimationFrame(function () { requestAnimationFrame(function () { box.classList.add("show"); }); });
      document.dispatchEvent(new Event("xq:nudge"));
      // count it only once it has really been seen, and only then use up the one showing per visit
      clearTimeout(seenTimer);
      seenTimer = setTimeout(function () {
        if (box.hidden) return;
        try { sessionStorage.setItem(KEY, "shown"); } catch (e) {}
        T("nudge_show", { trigger: trigger });
      }, 1200);
    }
    function hide(reason) {
      if (box.hidden) return;
      box.classList.remove("show");
      setTimeout(function () { box.hidden = true; document.dispatchEvent(new Event("xq:nudge")); }, 300);
      if (reason) T(reason === "join" ? "nudge_click" : "nudge_close", { how: reason });
    }
    function retry() { if (pending && !blocked()) show(pending); }

    // trigger 1: the hero chart finished playing (they watched the story)
    document.addEventListener("xq:chart-done", function () { setTimeout(function () { show("chart_done"); }, 2500); });
    // trigger 2: scrolled past half the page
    window.addEventListener("scroll", function () {
      var h = document.documentElement, max = h.scrollHeight - h.clientHeight;
      if (max > 0 && h.scrollTop / max >= 0.5) show("scroll_50");
    }, { passive: true });
    // trigger 3: 40 seconds of active reading
    var active = 0, last = Date.now();
    var iv = setInterval(function () {
      var now = Date.now(); if (document.visibilityState === "visible") active += now - last; last = now;
      if (active >= 40000) { clearInterval(iv); show("engaged_40s"); }
    }, 1000);
    // trigger 4 (desktop only): mouse heads for the tabs or close button
    if (!mobile) document.addEventListener("mouseout", function (e) { if (!e.relatedTarget && e.clientY <= 8) show("exit_intent"); });

    // never over the join form, and never after they've started it
    if ("IntersectionObserver" in window) new IntersectionObserver(function (en) {
      joinIn = en[0].isIntersecting;
      if (joinIn && !box.hidden) {
        var brief = Date.now() - shownAt < 3000;
        hide();
        if (brief) { shown = false; pending = lastTrigger; clearTimeout(seenTimer); try { sessionStorage.removeItem(KEY); } catch (e) {} }
      } else if (!joinIn) retry();
    }, { threshold: 0.05 }).observe($("#join"));
    document.addEventListener("xq:form-start", function () { formStarted = true; hide(); });
    document.addEventListener("xq:consent", function () { setTimeout(retry, 600); });

    $("#nudgeClose").addEventListener("click", function () { hide("close_button"); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !box.hidden) hide("escape"); });
    $("#nudgeJoin").addEventListener("click", function (e) {
      e.preventDefault(); hide("join");
      $("#join").scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
      setTimeout(function () { var c = document.querySelector(".choice"); if (c) c.focus({ preventScroll: true }); }, reduce ? 0 : 700);
    });
  })();

  /* ---------- sticky mobile CTA ---------- */
  (function sticky() {
    var bar = $("#stickyCta"), hero = $("#top"), join = $("#join"); if (!bar || !("IntersectionObserver" in window)) return;
    var heroIn = true, joinIn = false;
    function upd() { var n = document.getElementById("nudge"); bar.classList.toggle("show", !heroIn && !joinIn && !document.getElementById("cookie").classList.contains("show") && !(n && !n.hidden)); }
    new IntersectionObserver(function (e) { heroIn = e[0].isIntersecting; upd(); }, { threshold: 0.1 }).observe(hero);
    new IntersectionObserver(function (e) { joinIn = e[0].isIntersecting; upd(); }, { threshold: 0.05 }).observe(join);
    document.addEventListener("xq:consent", upd);
    document.addEventListener("xq:nudge", upd);
  })();
})();
