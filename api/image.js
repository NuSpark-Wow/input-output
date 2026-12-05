// Learn...Wow! Input → Output — pictures
// Sends the picture prompt from /api/make (plus the person's photo, if they asked to be in it)
// straight to Gemini and hands the picture back to the page.
// Nothing is saved: no WordPress, no storage. The person downloads it themselves.
//
// Environment variables:
//   GEMINI_API_KEY      required (your Google AI Studio key)
//   Optional: GEMINI_IMAGE_MODEL (default gemini-2.5-flash-image),
//             IMAGE_DAILY_GLOBAL (default 300), ALLOWED_HOSTS

const IMAGE_MODEL = process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image";
const IMAGE_DAILY_GLOBAL = parseInt(process.env.IMAGE_DAILY_GLOBAL || "300", 10);
const ALLOWED_HOSTS = (process.env.ALLOWED_HOSTS ||
  "nusparklearnwow.com,nusparkpublishing.com,nusparkmarketing.com")
  .split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
const R_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const R_TOK = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

async function redis(cmd) {
  if (!R_URL || !R_TOK) return null;
  try {
    const r = await fetch(R_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${R_TOK}`, "Content-Type": "application/json" },
      body: JSON.stringify(cmd),
    });
    const j = await r.json();
    return j.result ?? null;
  } catch { return null; }
}
function originAllowed(req) {
  const origin = req.headers.origin;
  if (!origin) return false;
  let host;
  try { host = new URL(origin).hostname.toLowerCase(); } catch { return false; }
  const selfHost = String(req.headers.host || "").split(":")[0].toLowerCase();
  if (host === selfHost) return true;
  return ALLOWED_HOSTS.some((h) => host === h || host.endsWith("." + h));
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!originAllowed(req)) return res.status(403).json({ error: "Not allowed" });
  if (!process.env.GEMINI_API_KEY) return res.status(500).json({ error: "Pictures aren't set up yet." });

  const body = req.body || {};
  const prompt = String(body.prompt || "").trim().slice(0, 3000);
  if (prompt.length < 5) return res.status(400).json({ error: "No picture description was given." });
  const photo = body.photo && /^image\/(png|jpeg|webp)$/.test(String(body.photo.type || "")) && body.photo.data ? body.photo : null;
  // "Tweak It": the picture already made, plus what to change
  const edit = body.edit && /^image\/(png|jpeg|webp)$/.test(String(body.edit.type || "")) && body.edit.data ? body.edit : null;
  const change = String(body.change || "").trim().slice(0, 800);

  const day = new Date().toISOString().slice(0, 10);
  const gKey = `lwio:img:${day}`;
  if (Number(await redis(["GET", gKey]) || 0) >= IMAGE_DAILY_GLOBAL) {
    return res.status(429).json({ error: "We've made a lot of pictures today! Please come back tomorrow." });
  }

  let parts;
  if (edit && change) {
    parts = [
      { text: `Edit this picture. Make this change: ${change}\nKeep everything else the same (same style, lighting and subjects) unless the change says otherwise. The original idea was: ${prompt}\nFamily-friendly. No logos or watermarks.` },
      { inline_data: { mime_type: edit.type, data: edit.data } },
    ];
  } else {
    parts = [{ text: prompt + "\n\nFollow the placement and details exactly as described. Family-friendly. No text or words in the picture unless asked. No logos or watermarks." }];
    if (photo) parts.push({ inline_data: { mime_type: photo.type, data: photo.data } });
  }

  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${IMAGE_MODEL}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": process.env.GEMINI_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
      }),
    });
    const data = await r.json();
    if (!r.ok) {
      console.error("gemini error:", JSON.stringify(data).slice(0, 400));
      return res.status(502).json({ error: "The picture couldn't be made this time. Please try again." });
    }
    const outParts = data?.candidates?.[0]?.content?.parts || [];
    const img = outParts.map((p) => p.inlineData || p.inline_data).find((d) => d && d.data);
    if (!img) {
      // Gemini sometimes declines (for example some photos of people or children)
      return res.status(200).json({ declined: true, error: "The picture AI couldn't make that one. Try describing it a little differently, or without a photo." });
    }
    const n = await redis(["INCR", gKey]); if (n === 1) await redis(["EXPIRE", gKey, 90000]);
    return res.status(200).json({ type: img.mimeType || img.mime_type || "image/png", data: img.data });
  } catch (e) {
    console.error("image error:", e && e.message);
    return res.status(502).json({ error: "The picture couldn't be made this time. Please try again." });
  }
}
