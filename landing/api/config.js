// GET /api/config -> public browser settings, built from Vercel environment variables.
// Only IDs that browsers must see go here. The Sheet webhook and WhatsApp invite never do.
const ID = /^[A-Za-z0-9_-]{1,40}$/;
const pick = (name) => {
  const v = (process.env[name] || "").trim();
  return ID.test(v) ? v : "";
};

module.exports = (req, res) => {
  const cfg = {
    GA4_ID: pick("GA4_ID"),
    META_PIXEL_ID: pick("META_PIXEL_ID"),
    CLARITY_ID: pick("CLARITY_ID"),
    VERCEL_ANALYTICS: process.env.VERCEL_ANALYTICS !== "false",
    CONSENT_VERSION: "contact_v2_2026-12-05",
    COOKIE_VERSION: "analytics_v1_2026-12-05"
  };
  res.setHeader("Content-Type", "application/javascript; charset=utf-8");
  // cached at Vercel's edge for 5 minutes, so this runs rarely
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=300, stale-while-revalidate=86400");
  res.status(200).send("window.XQ_CONFIG = " + JSON.stringify(cfg) + ";\n");
};
