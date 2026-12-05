# Xonar Quants landing page

Static site (no build step) plus two small Vercel functions in `landing/api`. Deploy the `landing` folder to Vercel.

- `/api/config` gives browsers the public tracking IDs.
- `/api/lead` checks the form, writes the lead to the Google Sheet and returns the WhatsApp invite. The Sheet webhook and the invite link never appear in the page source.

## Deploy on Vercel
1. Vercel dashboard → Add New → Project → upload or connect the repo.
2. Set **Root Directory** to `landing`. Framework preset: **Other**. No build command.
3. Add the environment variables below under Settings → Environment Variables (Production and Preview).
4. Deploy, then add your domain under Settings → Domains.
5. Turn on **Analytics** (Web Analytics) for the project.

After changing an environment variable, redeploy (Deployments → ⋯ → Redeploy) so the functions pick it up.

## Environment variables
`.env.example` lists them all.

| Name | Required | What it is |
|---|---|---|
| `SHEET_WEBHOOK` | yes | Google Apps Script web app URL that writes leads to the Sheet. Server only. |
| `WHATSAPP_URL` | yes | Default WhatsApp group invite. Server only, given out only after a valid form. |
| `WHATSAPP_URL_OPTIONS_BUYER`, `_EQUITY_TRADER`, `_OPTIONS_SELLER`, `_BEGINNER` | no | A separate group per trader type. Falls back to `WHATSAPP_URL`. |
| `META_PIXEL_ID` | for ads | Meta Events Manager → Data sources → your Pixel |
| `GA4_ID` | no | Google Analytics → Admin → Data streams → Measurement ID (`G-…`) |
| `CLARITY_ID` | no | clarity.microsoft.com → New project → Settings → Project ID |
| `VERCEL_ANALYTICS` | no | Set to `false` to turn off Vercel Web Analytics. |

Tracking IDs are public by nature (every visitor's browser needs them); they live in env vars so you can change them without editing code. `/api/config` is cached for 5 minutes at Vercel's edge, so a new ID takes up to 5 minutes to show.

If the Sheet can't be reached, the visitor still gets the invite and the error appears in Vercel → Logs (`sheet error` / `sheet status`). If `WHATSAPP_URL` is missing, the form shows "The invite link isn't set up yet".

The function also blocks the hidden bot field, rechecks name, mobile and consent, and limits each IP to 5 joins per 10 minutes.

## Tracking
In Meta Ads Manager, optimise the campaign for the **Lead** event. In GA4, mark `generate_lead` as a key event.

### Events sent
| Event | When |
|---|---|
| `lead` (Meta **Lead**, GA4 `generate_lead`) | Thank-you page after a real form submit |
| `whatsapp_open` (Meta **Contact**) | WhatsApp invite opened |
| `view_join` (Meta **ViewContent**) | Join form scrolled into view |
| `form_start`, `form_step`, `form_error`, `form_back`, `trader_type` | Every step of the form, with which field failed |
| `cta_click` | Any Join button, with its location (`hero`, `nav`, `sticky_mobile`…) |
| `scroll_depth` | 25 / 50 / 75 / 90 % |
| `section_view` | Each section seen |
| `engaged_time` | 15 / 30 / 60 / 120 s of active reading |
| `chart_replay`, `chart_scrub` | Hero chart used |
| `calculator_use`, `calculator_result` | Risk calculator used |
| `faq_open` | FAQ question opened |
| `nudge_show`, `nudge_click`, `nudge_close` | Slide-in card shown (with trigger: `chart_done`, `scroll_50`, `engaged_40s`, `exit_intent`), clicked, or closed |
| `js_error` | Page script error |

Add `?debug_track=1` to the URL to see events in the browser console.

### Ad source on every lead
Use UTM links in your ads, for example:
`https://yourdomain/?utm_source=meta&utm_medium=paid&utm_campaign=stoploss_trap&utm_content=light_video`
In Meta you can use dynamic values: `utm_campaign={{campaign.name}}&utm_content={{ad.name}}`.

Each lead row has `timestamp, name, mobile, traderType, redirectUrl, contactConsent, consentTimestamp, consentVersion, country` (from Vercel's IP lookup) and also: `utm_source, utm_medium, utm_campaign, utm_content, utm_term, fbclid, gclid, referrer, landingPage, sourcePage, device, secondsOnPage, secondsToComplete, eventId`. Your Apps Script must write these. If it writes fixed columns, use this version:

```js
function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Leads") || SpreadsheetApp.getActiveSheet();
  var data = JSON.parse(e.postData.contents);
  var headers = sheet.getLastRow() ? sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0] : [];
  Object.keys(data).forEach(function (k) { if (headers.indexOf(k) === -1) { headers.push(k); sheet.getRange(1, headers.length).setValue(k); } });
  sheet.appendRow(headers.map(function (h) { return data[h] !== undefined ? data[h] : ""; }));
  return ContentService.createTextOutput("ok");
}
```
After editing the script: Deploy → Manage deployments → edit → New version, so the URL stays the same.

## Consent (India DPDP Act)
GA4, Meta Pixel and Clarity load only after the visitor taps **Allow**. Events from before that tap are held and sent once they allow. Vercel Web Analytics is cookieless and always on.

## Local preview
1. Copy `.env.example` to `.env.local` and fill in what you want to test. Leave `SHEET_WEBHOOK` empty unless you want test leads in the real Sheet.
2. Run `python3 tools/serve.py` and open http://localhost:4173.

It applies the same clean URLs and headers as Vercel and runs the real `api/*.js` files with Node. (Locally each request is a fresh process, so the rate limit doesn't apply.) The `vercel dev` command from the Vercel CLI works too.
