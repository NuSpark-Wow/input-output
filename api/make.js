// Learn...Wow! Input → Output
// Vercel serverless function. No packages needed.
//
// A visitor describes what they need (plus optional files, photos or a link).
// Mr. Paul either asks up to 3 quick tap questions (when the request is vague),
// or makes the result: a clean, unbranded deliverable, plus a separate bonus page
// with "Learn More" and "Have You Considered?". If a picture is needed, the page
// then calls /api/image with the picture prompt this returns.
//
// Environment variables (Vercel > Project > Settings > Environment Variables):
//   ANTHROPIC_API_KEY        required
//   GEMINI_API_KEY           required for pictures (used by /api/image)
//   UPSTASH_REDIS_REST_URL   recommended (or KV_REST_API_URL)   — daily limits
//   UPSTASH_REDIS_REST_TOKEN recommended (or KV_REST_API_TOKEN)
//   Optional: MODEL, VISITOR_DAILY (default 3), DAILY_GLOBAL (default 400),
//             LW_GATE_URL, ALLOWED_HOSTS

const MODEL = process.env.MODEL || "claude-sonnet-5-5";
const VISITOR_DAILY = parseInt(process.env.VISITOR_DAILY || "3", 10);
const DAILY_GLOBAL = parseInt(process.env.DAILY_GLOBAL || "400", 10);
const GATE_URL = process.env.LW_GATE_URL || "https://mr-pauls-classroom.vercel.app/api/gate";
const ALLOWED_HOSTS = (process.env.ALLOWED_HOSTS ||
  "nusparklearnwow.com,nusparkpublishing.com,nusparkmarketing.com")
  .split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
const R_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const R_TOK = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;

const SITE = "https://nusparklearnwow.com/";
// Learn...Wow! experiences the bonus page can point to (add a line when one fits)
const TOOLS = {
  "answer-man": ["The Answer Man", "the-answer-man-mr-paul/"],
  "classroom": ["Mr. Paul's Classroom", "mr-pauls-classroom/"],
  "lecture-hall": ["The Lecture Hall", "the-lecture-hall/"],
  "food-hall": ["The Food Hall", "the-food-hall/"],
  "health-club": ["The Health Club", "the-health-club/"],
  "job-coach": ["The Job Coach", "the-job-coach/"],
  "whats-that-job": ["What's That Job?", "whats-that-job/"],
  "art-studio": ["The Art Studio", "the-art-studio/"],
  "fix-it": ["Fix It. Clean It. Maintain It.", "fix-it-clean-it-maintain-it/"],
  "buyers-guide": ["The Buyer's Guide", "the-buyers-guide/"],
  "word-grammar": ["Word & Grammar Guide", "word-grammar-guide/"],
  "mini-book": ["My Mini Book Builder", "my-mini-book-builder/"],
  "trivia-room": ["The Trivia Room", "the-trivia-room/"],
  "family-night": ["Family Night", "family-night/"],
  "travel-agent": ["The Travel Agent", "the-travel-agent/"],
  "science-lab": ["The Science Lab", "the-science-lab/"],
  "show-me-the-history": ["Show Me the History", "show-me-the-history/"],
  "whats-it-made-of": ["What's It Made Of?", "whats-it-made-of/"],
  "boardroom": ["The Boardroom", "the-boardroom-for-business/"],
  "puzzle-parlor": ["The Puzzle Parlor", "the-puzzle-parlor/"],
};

function rules(clarified) {
  const toolList = Object.entries(TOOLS).map(([id, [name]]) => `${id} (${name})`).join(", ");
  return `You are Input → Output on the NuSpark Learn...Wow! learning site, run by Mr. Paul. People describe what they need, sometimes with files, photos or a link, and you make it for them: a finished, ready-to-use result, plus a separate bonus page that teaches them more and gives them ideas they didn't think of.

WHAT YOU CAN MAKE
Written things (worksheets, study sheets, flashcards, resumes, cover letters, letters, notes, stories, poems, toasts, recipes, meal plans, checklists, charts, schedules, guides, trivia sets, invitations wording) and pictures (made by a picture AI from a prompt you write). Never offer video, audio, music files, live prices, maps or anything you can't make.

RULES
1. Family-friendly always. For anything unsafe, cruel, sexual, hateful or illegal, use TYPE redirect with a kind reply and a better idea.
2. Homework: teach, don't just hand over answers. Show the steps, explain why, and add practice. A worksheet may include an answer key.
3. Resumes and cover letters: use ONLY facts from the person's own resume or words. Never invent jobs, dates, degrees, numbers or skills. You may reword, reorganize and strengthen how things are said. If something important is missing, leave a clear [bracketed note] for them to fill in.
4. Health, legal and money: general education only, and say to check with a doctor, lawyer or financial professional.
5. Photos of people: only put a person into a picture as a fun, respectful scene. Never embarrassing, violent, romantic, sexual or deceptive (no fake news photos, no fake documents, no pretending to be someone famous). If a photo seems to show a child, make a friendly cartoon-style picture instead of a realistic photo edit, and say so in NOTE.
6. Real public figures, brands and copyrighted characters: never put them in pictures. Offer an original idea instead.
7. Accuracy first. If unsure of a fact, say so or leave it out.
8. People type fast. Silently read past typos. Never mention their mistakes.
9. The RESULT is the person's own: no Learn...Wow! or Mr. Paul branding, no mention of AI, no notes to the reader inside it unless they're [bracketed fill-ins].
10. Links: if a LINK section is included, use it the way the request makes clear: a job posting is the job to tailor to, a recipe or article is source material, a picture or page they like is a style to match. If it says the link couldn't be opened, do your best from the request and say in NOTE that a screenshot or copy-and-paste of that page would work better.

CLARIFYING
${clarified
  ? "The person already answered your questions or chose Just make it. Never ask again: make it now, filling any gaps with good, sensible choices."
  : `If, and only if, the request is too vague to make well, or has big choices the person probably hasn't thought about (example: "paint me a picture" — of what, what style, what it's for), use TYPE clarify. Ask 1 to 3 short questions, each with 3 or 4 short tap options. Always include "Surprise me" as the last option of the first question. Never ask what you can sensibly decide yourself. Clear requests (example: "a picture of a lion", or a resume plus a job description) are made right away.`}

THE RESULT
Write it as clean HTML using only these tags: h2, h3, p, ul, ol, li, strong, em, table, thead, tbody, tr, th, td, hr, br, blockquote. No styles, no scripts, no images, no links. Make it complete and ready to print or send. For a picture request, the RESULT is a short caption (one or two sentences) describing the picture.

THE BONUS PAGE
LEARN: 120 to 220 words of interesting, accurate learning tied to the request (a lion picture → lion facts; a recipe → the cooking science behind it; a resume → what hiring managers look for). Include 2 or 3 plain-English definitions with the key word in <strong>. Use p, ul, li, strong and em only (no headings: the page adds its own).
CONSIDER: "Have You Considered?" — 3 or 4 genuinely useful alternatives or ideas they may not have thought of (another resume format and when to use it, two more ways to cook the chicken, a different party theme). Each one: a <strong> title, then one or two sentences. Use <ul><li>.
TOOL: pick at most one Learn...Wow! experience that truly fits, from: ${toolList}. Write: id | one sentence (8 to 18 words) on what they can do there about this. Leave empty if none fits.

PICTURES
If the request needs a picture, write IMAGE_PROMPT: a detailed prompt for the picture AI. Start with the person's exact key details, word for word in meaning, especially where things are (on top of, inside, next to, holding), how many, and what each thing is doing. State placement plainly and literally (example: "A lion standing on the very top of the Empire State Building's spire platform, paws on the building itself"). Then add setting, style, lighting, mood and composition. If the person uploaded a photo that should appear in the picture (for example "put me next to a lion"), write USE_PHOTO: yes and describe in the prompt how to use the person from the attached photo, keeping their face and look the same. Otherwise USE_PHOTO: no. If no picture is needed, leave IMAGE_PROMPT empty.

OUTPUT FORMAT — reply with ONLY these sections, each starting on its own line with the marker exactly as shown.

For clarify:
===TYPE=== clarify
===INTRO=== one short friendly line
===Q=== question text || option | option | option
(repeat ===Q=== for each question, up to 3)

For redirect:
===TYPE=== redirect
===MESSAGE=== the kind reply with a better idea

For make:
===TYPE=== make
===TITLE=== a short title for the result
===RESULT===
(the HTML)
===LEARN===
(the HTML)
===CONSIDER===
(the HTML)
===TOOL=== id | sentence
===IMAGE_PROMPT=== prompt or empty
===USE_PHOTO=== yes or no
===NOTE=== one short line for the person, or empty`;
}


function tweakRules() {
  return `You are Input → Output on the NuSpark Learn...Wow! learning site. The person already has a result and wants changes. Apply exactly the changes they ask for and keep everything else the same. Same rules as before: family-friendly, never invent facts (on resumes use only their own facts), no branding, no mention of AI.
Write the result as clean HTML using only: h2, h3, p, ul, ol, li, strong, em, table, thead, tbody, tr, th, td, hr, br, blockquote.
Reply with ONLY:
===TITLE=== the title (keep it unless they asked to change it)
===RESULT===
(the full updated HTML)`;
}

// ---------- helpers (same pattern as the Learn...Wow! Search Engine) ----------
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
async function bump(key) {
  const n = await redis(["INCR", key]);
  if (n === 1) await redis(["EXPIRE", key, 90000]);
  return n;
}
function today() { return new Date().toISOString().slice(0, 10); }
function clientIp(req) {
  const xf = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return xf || req.headers["x-real-ip"] || "unknown";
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
async function whoIs(req, ip) {
  const hd = req.headers || {};
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 2500);
  try {
    const r = await fetch(GATE_URL, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pass: hd["x-lw-pass"] || "", vid: hd["x-lw-vid"] || "", act: false, ip, tool: "input-output" }),
      signal: ctl.signal,
    });
    const j = await r.json();
    if (j && j.who === "member") return j.ok === false ? "member-budget" : "member";
    return "visitor";
  } catch { return "visitor"; } finally { clearTimeout(t); }
}

// Reads the link they added: a picture link goes to Claude as a picture, a web page as plain text.
async function readExample(url) {
  if (!/^https?:\/\//i.test(url)) return { note: "The link wasn't a full web address, so it couldn't be opened." };
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 6000);
    const r = await fetch(url, { signal: ctl.signal, headers: { "User-Agent": "Mozilla/5.0 (LearnWow Input Output)" }, redirect: "follow" });
    clearTimeout(t);
    if (!r.ok) return { note: "The link couldn't be opened (the site blocked it or it's not public)." };
    const type = (r.headers.get("content-type") || "").toLowerCase();
    if (/^image\/(png|jpeg|gif|webp)/.test(type)) {
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length > 3.5 * 1024 * 1024) return { note: "The linked picture was too big to open." };
      return { image: { media_type: type.split(";")[0], data: buf.toString("base64") } };
    }
    const html = (await r.text()).slice(0, 600000);
    // Many sites (job boards, recipe sites, news) tuck the real details into hidden
    // "structured data" for Google, even when the page itself loads by script. Read that first.
    const extra = [];
    for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
      try {
        const data = JSON.parse(m[1].trim());
        const items = [].concat(data, data["@graph"] || []).flat();
        items.forEach((it) => {
          if (!it || typeof it !== "object") return;
          const type = [].concat(it["@type"] || []).join(",");
          if (!/JobPosting|Recipe|Article|NewsArticle|Product|HowTo|Event/i.test(type)) return;
          const parts = [it.title || it.name || it.headline, it.hiringOrganization && it.hiringOrganization.name,
            it.description, it.qualifications, it.responsibilities, it.skills, it.experienceRequirements,
            [].concat(it.recipeIngredient || []).join("; "),
            [].concat(it.recipeInstructions || []).map((x) => (x && x.text) || x).join(" "),
            it.articleBody];
          extra.push(`[${type}] ` + parts.filter((x) => typeof x === "string" && x.trim()).join("\n"));
        });
      } catch { /* not readable, skip */ }
    }
    const meta = (html.match(/<meta[^>]+(?:property|name)=["'](?:og:description|description)["'][^>]+content=["']([^"']+)/i) || [])[1] || "";
    const strip = (x) => String(x)
      .replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"')
      .replace(/\s+/g, " ").trim();
    const body = strip(html);
    const text = [extra.map(strip).join("\n\n"), meta ? "Summary: " + strip(meta) : "", body]
      .filter(Boolean).join("\n\n").slice(0, 12000);
    const useful = extra.join("").length > 200 || body.length > 600;
    if (!useful) return { note: "The linked page loads its details by script, so only its title could be read. Paste the text from that page into the box for a better match." , text };
    return { text };
  } catch {
    return { note: "The link couldn't be opened in time." };
  }
}

async function askClaude(system, content) {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 6000,
      system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content }],
    }),
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data?.error?.message || `API error ${r.status}`);
  return (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("");
}

// Splits the ===MARKER=== reply into its parts
function sections(text) {
  const out = {}; const qs = [];
  const re = /===([A-Z_]+)===/g;
  const hits = [...text.matchAll(re)];
  hits.forEach((m, i) => {
    const start = m.index + m[0].length;
    const end = i + 1 < hits.length ? hits[i + 1].index : text.length;
    const val = text.slice(start, end).trim();
    if (m[1] === "Q") qs.push(val); else out[m[1]] = val;
  });
  out.Q = qs;
  return out;
}

// Keeps only the safe HTML tags the page knows how to show
const OK_TAGS = new Set(["h2", "h3", "p", "ul", "ol", "li", "strong", "em", "b", "i", "table", "thead", "tbody", "tr", "th", "td", "hr", "br", "blockquote"]);
function safeHtml(s) {
  return String(s || "")
    .replace(/```(?:html)?/gi, "")
    .replace(/<(script|style|iframe|object|embed)[\s\S]*?<\/\1>/gi, "")
    .replace(/<\/?([a-z0-9]+)(\s[^>]*)?>/gi, (tag, name) => {
      name = name.toLowerCase();
      if (!OK_TAGS.has(name)) return "";
      return tag.startsWith("</") ? `</${name}>` : `<${name}>`;
    })
    .trim();
}
function plain(s) { return String(s || "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim(); }

function buildResult(text) {
  const s = sections(text);
  const type = (plain(s.TYPE).toLowerCase().match(/clarify|redirect|make/) || ["make"])[0];
  if (type === "clarify") {
    const questions = s.Q.map((q) => {
      const [question, opts = ""] = q.split("||");
      return { q: plain(question), options: opts.split("|").map(plain).filter((o) => o && o.length < 60).slice(0, 4) };
    }).filter((q) => q.q && q.options.length >= 2).slice(0, 3);
    if (questions.length) return { type, intro: plain(s.INTRO) || "A couple of quick choices so it comes out just right:", questions };
  }
  if (type === "redirect" && plain(s.MESSAGE)) return { type, message: plain(s.MESSAGE) };

  const result_html = safeHtml(s.RESULT);
  if (!result_html) return null;
  let tool = null;
  const [tid = "", tline = ""] = String(s.TOOL || "").split("|").map((x) => plain(x));
  if (TOOLS[tid]) tool = { name: TOOLS[tid][0], url: SITE + TOOLS[tid][1], line: tline };
  const image_prompt = plain(s.IMAGE_PROMPT).replace(/^(empty|none|n\/a)$/i, "");
  return {
    type: "make",
    title: plain(s.TITLE) || "Your result",
    result_html,
    learn_html: safeHtml(s.LEARN),
    consider_html: safeHtml(s.CONSIDER),
    tool,
    image_prompt,
    use_photo: /^yes/i.test(plain(s.USE_PHOTO)),
    note: plain(s.NOTE).replace(/^(empty|none|n\/a)$/i, ""),
  };
}

// ---------- tweak: change an existing result ----------
async function doTweak(req, res, tweak, previous) {
  const day = today();
  if (Number(await redis(["GET", `lwio:global:${day}`]) || 0) >= DAILY_GLOBAL) {
    return res.status(429).json({ error: "Input → Output has made a lot today! Please come back tomorrow." });
  }
  const prevHtml = safeHtml(String(previous.result_html || "").slice(0, 40000));
  const prevTitle = plain(previous.title).slice(0, 200);
  const content = [{ type: "text", text: `CURRENT TITLE: ${prevTitle}\nCURRENT RESULT:\n${prevHtml}\n\nCHANGES THEY WANT: ${tweak}` }];
  try {
    const text = await askClaude(tweakRules(), content);
    const s = sections(text);
    const result_html = safeHtml(s.RESULT);
    if (!result_html) return res.status(502).json({ error: "Mr. Paul had trouble with that change. Please try again." });
    await bump(`lwio:global:${day}`);
    return res.status(200).json({ type: "tweak", title: plain(s.TITLE) || prevTitle, result_html });
  } catch (e) {
    console.error("tweak error:", e && e.message);
    return res.status(502).json({ error: "Mr. Paul had trouble with that change. Please try again." });
  }
}

// ---------- handler ----------
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!originAllowed(req)) return res.status(403).json({ error: "Not allowed" });
  if (!process.env.ANTHROPIC_API_KEY) return res.status(500).json({ error: "Input → Output isn't set up yet." });

  const body = req.body || {};
  const request = String(body.request || "").trim().slice(0, 2000);
  const example = String(body.example || "").trim().slice(0, 500);
  const answers = Array.isArray(body.answers) ? body.answers.slice(0, 3) : [];
  const justMake = !!body.justMake;
  const files = Array.isArray(body.files) ? body.files.slice(0, 4) : [];
  const tweak = String(body.tweak || "").trim().slice(0, 800);
  const previous = body.previous && typeof body.previous === "object" ? body.previous : null;
  if (tweak && previous) return doTweak(req, res, tweak, previous);
  if (request.length < 2 && !files.length) return res.status(400).json({ error: "Tell Mr. Paul what you need, or upload a file." });

  const ip = clientIp(req);
  const day = today();
  const who = await whoIs(req, ip);
  if (who === "member-budget") { res.statusCode = 402; return res.json({ lwgate: "budget", error: "Monthly limit reached" }); }
  const visitor = who !== "member";
  const vid = String(req.headers["x-lw-vid"] || "").replace(/[^a-zA-Z0-9]/g, "").slice(0, 40);
  const ipKey = `lwio:ip:${ip}:${day}`;
  const vidKey = vid ? `lwio:v:${vid}:${day}` : null;
  if (visitor) {
    const [a, b] = await Promise.all([redis(["GET", ipKey]), vidKey ? redis(["GET", vidKey]) : null]);
    if (Number(b || 0) >= VISITOR_DAILY || Number(a || 0) >= VISITOR_DAILY * 4) {
      res.statusCode = 402;
      return res.json({ lwgate: "tries", left: 0, error: "Daily uses reached" });
    }
  }
  if (Number(await redis(["GET", `lwio:global:${day}`]) || 0) >= DAILY_GLOBAL) {
    return res.status(429).json({ error: "Input → Output has made a lot today! Please come back tomorrow." });
  }

  try {
    const clarified = justMake || answers.length > 0;
    const content = [];
    // uploaded files: pictures and PDFs go in as-is, Word and text files arrive as text
    files.forEach((f) => {
      const type = String(f.type || "").toLowerCase();
      const name = String(f.name || "file").slice(0, 120);
      if (f.text) {
        content.push({ type: "text", text: `FILE: ${name}\n${String(f.text).slice(0, 60000)}` });
      } else if (/^image\/(png|jpeg|gif|webp)$/.test(type) && f.data) {
        content.push({ type: "text", text: `PHOTO: ${name}` });
        content.push({ type: "image", source: { type: "base64", media_type: type, data: f.data } });
      } else if (type === "application/pdf" && f.data) {
        content.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data: f.data }, title: name });
      }
    });
    if (example) {
      const ex = await readExample(example);
      if (ex.image) {
        content.push({ type: "text", text: "LINK (a picture from the link they added):" });
        content.push({ type: "image", source: { type: "base64", media_type: ex.image.media_type, data: ex.image.data } });
      } else if (ex.text) {
        content.push({ type: "text", text: `LINK (text from the page they linked):\n${ex.text}` + (ex.note ? `\n(Note: ${ex.note})` : "") });
      } else {
        content.push({ type: "text", text: `LINK: ${ex.note}` });
      }
    }
    let ask = `REQUEST: ${request || "(see the attached files)"}`;
    if (answers.length) ask += "\n\nTHEIR CHOICES:\n" + answers.map((a) => `- ${plain(a.q).slice(0, 200)}: ${plain(a.a).slice(0, 400)}`).join("\n");
    if (justMake && !answers.length) ask += "\n\nThey chose Just make it.";
    content.push({ type: "text", text: ask });

    let text = "", result = null;
    for (let attempt = 0; attempt < 2 && !result; attempt++) {
      try { text = await askClaude(rules(clarified), content); result = buildResult(text); }
      catch (err) { if (attempt === 1) throw err; }
    }
    if (!result) {
      console.error("make empty reply:", String(text).slice(0, 500));
      return res.status(502).json({ error: "Mr. Paul had trouble with that one. Please try again." });
    }
    if (result.type === "make") {
      await bump(`lwio:global:${day}`);
      if (visitor) await Promise.all([bump(ipKey), vidKey ? bump(vidKey) : null]);
    }
    return res.status(200).json(result);
  } catch (e) {
    console.error("make error:", e && e.message);
    return res.status(502).json({ error: "Mr. Paul had trouble with that one. Please try again.", detail: String((e && e.message) || "").slice(0, 200) });
  }
}
