// POST /api/lead -> validates a join request, logs it to the Google Sheet, returns the WhatsApp invite.
// Secrets live only in Vercel environment variables:
//   SHEET_WEBHOOK   Google Apps Script web app URL
//   WHATSAPP_URL    default WhatsApp group invite
//   WHATSAPP_URL_OPTIONS_BUYER / _EQUITY_TRADER / _OPTIONS_SELLER / _BEGINNER  (optional, per trader type)

const TYPES = {
  "Options Buyer": "OPTIONS_BUYER",
  "Equity Trader": "EQUITY_TRADER",
  "Options Seller": "OPTIONS_SELLER",
  "Beginner": "BEGINNER"
};
// attribution fields the browser may send, with max lengths
const EXTRA = {
  utm_source: 100, utm_medium: 100, utm_campaign: 150, utm_content: 150, utm_term: 100,
  fbclid: 300, gclid: 300, referrer: 300, landingPage: 200, sourcePage: 300,
  device: 10, secondsOnPage: 8, secondsToComplete: 8, eventId: 40, consentVersion: 40
};

// best-effort limit per server instance: 5 submissions per IP per 10 minutes
const hits = new Map();
function limited(ip) {
  const now = Date.now(), win = 10 * 60 * 1000;
  const list = (hits.get(ip) || []).filter((t) => now - t < win);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > 5;
}

const clean = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, max);

function inviteFor(type) {
  const key = TYPES[type];
  return (key && process.env["WHATSAPP_URL_" + key]) || process.env.WHATSAPP_URL || "";
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "method" });

  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch (e) { body = null; } }
  if (!body || typeof body !== "object") return res.status(400).json({ ok: false, error: "body" });

  // honeypot filled: answer like a success, but log nothing and hand out no invite
  if (body.website) return res.status(200).json({ ok: true, wa: "" });

  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (limited(ip)) return res.status(429).json({ ok: false, error: "rate", message: "Too many tries. Wait a few minutes and try again." });

  const name = clean(body.name, 60);
  let mobile = String(body.mobile || "").replace(/\D/g, "");
  if (mobile.length === 12 && mobile.startsWith("91")) mobile = mobile.slice(2);
  const traderType = clean(body.traderType, 30);

  if (name.length < 2) return res.status(400).json({ ok: false, error: "name", message: "Enter your name." });
  if (!/^[6-9]\d{9}$/.test(mobile)) return res.status(400).json({ ok: false, error: "mobile", message: "Enter a 10-digit Indian mobile number, like 98765 43210." });
  if (!TYPES[traderType]) return res.status(400).json({ ok: false, error: "type", message: "Choose how you trade." });
  if (body.contactConsent !== true) return res.status(400).json({ ok: false, error: "consent", message: "Tick the box to agree to be contacted, then tap Join." });

  const wa = inviteFor(traderType);
  const now = new Date().toISOString();
  const row = {
    timestamp: now, name, mobile, traderType, redirectUrl: wa,
    contactConsent: true, consentTimestamp: now,
    country: clean(req.headers["x-vercel-ip-country"], 4)
  };
  for (const k of Object.keys(EXTRA)) row[k] = clean(body[k], EXTRA[k]);

  let logged = false;
  if (process.env.SHEET_WEBHOOK) {
    try {
      const r = await fetch(process.env.SHEET_WEBHOOK, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(row),
        redirect: "follow",
        signal: AbortSignal.timeout(6000)
      });
      logged = r.ok;
      if (!r.ok) console.error("sheet status", r.status);
    } catch (e) {
      console.error("sheet error", e && e.message);
    }
  } else {
    console.error("SHEET_WEBHOOK is not set");
  }

  if (!wa) return res.status(500).json({ ok: false, error: "config", message: "The invite link isn't set up yet. Please try again later." });
  // the visitor still gets the invite if logging failed; the error shows in Vercel's function logs
  return res.status(200).json({ ok: true, wa, logged });
};
