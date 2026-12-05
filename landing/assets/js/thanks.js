/* Thank-you page: records the lead conversion, then opens the WhatsApp invite. */
(function () {
  "use strict";
  var lead = null;
  try { lead = JSON.parse(sessionStorage.getItem("xq_lead") || "null"); } catch (e) {}
  var btn = document.getElementById("waBtn");

  if (!lead || !lead.wa) {
    // Landed here directly (refresh or shared link): the invite is only given after the form, so send them there.
    document.getElementById("thanksMsg").textContent = "Fill in the short form to get the WhatsApp invite.";
    btn.href = "/#join";
    btn.textContent = "Join the group";
    return;
  }
  var wa = lead.wa;
  btn.href = wa;
  btn.addEventListener("click", function () { if (window.XQ) XQ.track("whatsapp_open", { from: "thanks_button" }); });

  function fire() {
    if (!window.XQ) return;
    XQ.identify({ phone: lead.phone, firstName: lead.firstName, traderType: lead.type });
    XQ.track("lead", { event_id: lead.eventId, trader_type: lead.type, content_name: "whatsapp_learning_group", currency: "INR", value: 0 });
    try { sessionStorage.removeItem("xq_lead"); } catch (e) {}
  }
  // give the consented ad tags a moment to load, then send the lead and open WhatsApp
  setTimeout(fire, 600);
  setTimeout(function () {
    if (window.XQ) XQ.track("whatsapp_open", { from: "auto_redirect" });
    location.href = wa;
  }, 1800);
})();
