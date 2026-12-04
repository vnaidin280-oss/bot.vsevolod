const fs = require('fs');

let activeCookie = process.env.MAIL_COOKIE || '';
const LLM_API_KEY = process.env.LLM_API_KEY || '';
const MY_USER_ID = 356023086;
const SEEN_FILE = './seen.json';

let seenList = [];
if (fs.existsSync(SEEN_FILE)) {
  try { seenList = JSON.parse(fs.readFileSync(SEEN_FILE, 'utf8')); } catch (e) { seenList = []; }
}
const seenIds = new Set(seenList);
const isFirstRun = seenIds.size === 0;

function saveSeen() {
  fs.writeFileSync(SEEN_FILE, JSON.stringify(Array.from(seenIds).slice(-1000), null, 2));
}

const SEVA_TITLES = [
  "Я Всеволод - Почётный пиццемейкер",
  "Я Всеволод — Мастер пиццемейкер",
  "Я Всеволод, человек с многолетним опытом в ресторанном и пицца-бизнесе",
  "Всеволод. За плечами более 10 лет на кухне и в пиццерии",
  "Я Всеволод, шеф-пиццайоло с большим стажем"
];

const SEVA_OPENERS = [
  "Отвечу на этот вопрос как профессиональный пиццемейкер.",
  "Отвечу на это с позиции шеф-пиццайоло.",
  "Поделюсь мнением как человек, который проработал в пиццерии более 10 лет.",
  "Скажу как эксперт с многолетним опытом в ресторанной сфере.",
  "Взгляну на ситуацию как человек, построивший карьеру на профессиональной кухне."
];

const SEVA_TOPICS = [
  "люблю качественную классическую пиццу на тонком тесте из печи, но не терплю некачественные полуфабрикаты",
  "уверен, что вкусная еда и хорошее настроение строятся на правильной рецептуре и свежих ингредиентах",
  "в жизни ценю в людях порядочность, как и в еде — натуральность без лишней химии",
  "всё должно быть пропечено равномерно, без сырого теста и подгоревших краев — так и в жизни нужен баланс",
  "за годы работы у печи понял: если нарушить технологию в самом начале, никакими специями потом не исправишь"
];

const BANNED_IN = ["макс", "max", "мессенджер", "телеграм", "telegram", "tg", "вк", "vk", "ватсап", "whatsapp", "вайбер", "viber"];
const BANNED_OUT = ["макс", "max", "мессенджер", "телеграм", "telegram", "вк", "vk", "ватсап", "whatsapp", "вайбер", "viber", "бот", "нейросет", "ии"];

const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const hasAny = (text, list) => list.some(w => new RegExp(`(^|[^а-яёa-z0-9])${w}([^а-яёa-z0-9]|$)`, 'i').test((text || "").toLowerCase()));
const cleanText = text => (text || "").replace(/\b(?:https?:\/\/|www\.)\S+/gi, "").replace(/@[\w._-]+/g, "").replace(/\s+/g, " ").trim();

function extractTextFromDoc(doc) {
  if (!doc || !Array.isArray(doc.content)) return "";
  let parts = [];
  for (const b of doc.content) {
    if (Array.isArray(b.content)) {
      for (const i of b.content) if (i.text) parts.push(i.text);
    }
  }
  return parts.join(" ").trim();
}

function getHeaders(extra = {}) {
  const m = activeCookie.match(/Auth-SessionToken=([^;]+)/);
  return {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:161.0) Gecko/20100101 Firefox/161.0",
    "Accept": "*/*",
    "Accept-Language": "ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7",
    "Origin": "https://" + "otvet.mail.ru",
    "Referer": "https://" + "otvet.mail.ru/",
    "X-Forwarded-For": "95.105.64.12",
    "X-Real-IP": "95.105.64.12",
    "Authorization": m ? `Bearer ${m[1]}` : '',
    "Cookie": activeCookie,
    ...extra
  };
}

function mergeCookies(res) {
  const list = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  for (const raw of list) {
    const pair = raw.split(';')[0];
    const eq = pair.indexOf('=');
    if (eq > 0) {
      const k = pair.slice(0, eq).trim();
      const v = pair.slice(eq + 1).trim();
      const re = new RegExp(`(^|;\\s*)${k}=[^;]*`);
      activeCookie = re.test(activeCookie) ? activeCookie.replace(re, `$1${k}=${v}`) : `${activeCookie}; ${k}=${v}`;
    }
  }
}

async function refreshSession() {
  const host = "https://" + "otvet.mail.ru";
  const refMatch = activeCookie.match(/Auth-RefreshToken=([^;]+)/);
  const refreshToken = refMatch ? refMatch[1] : '';

  const tries = [
    { url: `${host}/api/auth/refresh`, method: "POST", body: JSON.stringify({ refresh_token: refreshToken }) },
    { url: `${host}/api/user/refresh`, method: "POST", body: JSON.stringify({ refresh_token: refreshToken }) },
    { url: `${host}/api/user/me`, method: "GET" },
    { url: `${host}/`, method: "GET" }
  ];

  for (const t of tries) {
    try {
      const res = await fetch(t.url, {
        method: t.method,
        headers: getHeaders(t.body ? { "Content-Type": "application/json" } : {}),
        body: t.body
      });
      mergeCookies(res);
      if (res.ok && t.method === "POST") {
        const data = await res.json().catch(() => null);
        const newTok = data?.result?.session_token || data?.session_token || data?.access_token;
        if (newTok) {
          activeCookie = activeCookie.replace(/(^|;\s*)Auth-SessionToken=[^;]*/, `$1Auth-SessionToken=${newTok}`);
        }
      }
    } catch (e) {}
  }
}

async function generateAnswer(questionText) {
  if (!questionText || questionText.length < 4 || hasAny(questionText, BANNED_IN)) return null;
  const prompt = `Ты пишешь короткий живой ответ на форум от лица обычного пользователя: ${pick(SEVA_TITLES)}.
Упомяни свою профессию примерно так: "${pick(SEVA_OPENERS)}"
Можешь слегка связать тему с тем, что ты ${pick(SEVA_TOPICS)} (но только если это к месту).
ПРАВИЛА:
1) Отвечай строго по сути вопроса, 2-4 предложения.
2) Пиши естественно, как живой взрослый человек, грамотно, без канцелярита, без смайликов и без списков.
3) КАТЕГОРИЧЕСКИ ЗАПРЕЩЕНО упоминать любые соцсети, мессенджеры, ссылки, рекламу, слова "бот", "ИИ", "нейросеть".
4) Не пересказывай сам вопрос и не пиши вступлений вроде "Вот мой ответ:".

Вопрос пользователя: ${questionText}`;

  try {
    const headers = { "Content-Type": "application/json" };
    if (LLM_API_KEY && !/^(mstrl_|hf_|github_pat_)/.test(LLM_API_KEY)) headers["Authorization"] = `Bearer ${LLM_API_KEY}`;

    const res = await fetch('https://' + 'text.pollinations.ai/', {
      method: "POST",
      headers,
      body: JSON.stringify({
        messages: [{ role: "user", content: prompt }],
        model: "openai",
        seed: Math.floor(Math.random() * 100000)
      })
    });

    const rawText = await res.text();
    if (!res.ok) {
      console.log(`Лимит или ошибка API (${res.status}):`, rawText.slice(0, 70));
      return null;
    }

    const answer = cleanText(rawText);
    return (answer && answer.length >= 15 && !hasAny(answer, BANNED_OUT)) ? answer : null;
  } catch (err) {
    console.error("Сбой нейросети:", err.message);
    return null;
  }
}

async function fetchFeed() {
  const url = "https://" + "otvet.mail.ru/api/topic/feed?limit=20&pos=0&dir=0&storage=main&sort=id&rank=0";
  const res = await fetch(url, { headers: getHeaders() });
  mergeCookies(res);
  if (!res.ok) throw new Error(`Feed HTTP ${res.status}`);
  const data = await res.json();
  const items = data.result?.feed || data.items || [];
  console.log(`Загружено постов из ленты: ${items.length}`);
  return items;
}

async function postAnswer(topicId, answerText) {
  const host = "https://" + "otvet.mail.ru";
  const payload = {
    version: 0,
    visible_to: 0,
    content: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: answerText }], attrs: { version: "0.0.149" } }] },
    mentions: [],
    topic_id: Number(topicId)
  };
  const opts = {
    method: "POST",
    headers: getHeaders({
      "Content-Type": "application/json",
      "Referer": `${host}/question/${topicId}?reply`,
      "mt-item-source": "post",
      "mt-item-source-id": String(topicId)
    }),
    body: JSON.stringify(payload)
  };

  let res = await fetch(`${host}/api/topic/answers`, opts);
  if (res.status === 401) {
    await refreshSession();
    opts.headers = getHeaders({
      "Content-Type": "application/json",
      "Referer": `${host}/question/${topicId}?reply`,
      "mt-item-source": "post",
      "mt-item-source-id": String(topicId)
    });
    res = await fetch(`${host}/api/topic/answers`, opts);
  }
  if (!res.ok) throw new Error(`Post HTTP ${res.status}: ${await res.text()}`);
  return await res.json();
}

async function run() {
  if (!activeCookie) { console.error("Не задан MAIL_COOKIE"); process.exit(1); }
  await refreshSession();
  const feed = await fetchFeed();

  if (isFirstRun) {
    const latest = feed.find(q => q.author?.id !== MY_USER_ID);
    feed.forEach(q => seenIds.add(q.id));
    saveSeen();
    if (latest) {
      const bodyText = extractTextFromDoc(latest.content);
      const fullQ = bodyText ? `${latest.title}. ${bodyText}` : latest.title;
      const ans = await generateAnswer(fullQ);
      if (ans) { await postAnswer(latest.id, ans); console.log(`✅ Ответили на [${latest.id}]: ${ans}`); }
    }
    return;
  }

   const fresh = feed.filter(q => !seenIds.has(q.id) && q.author?.id !== MY_USER_ID);
  feed.forEach(q => seenIds.add(q.id));
  saveSeen();

  const newest = fresh[0];
  if (newest) {
    const bodyText = extractTextFromDoc(newest.content);
    const fullQ = bodyText ? `${newest.title}. ${bodyText}` : newest.title;
    console.log(`Самый свежий вопрос [${newest.id}]: ${fullQ.slice(0, 60)}...`);
    const ans = await generateAnswer(fullQ);
    if (ans) {
      await new Promise(r => setTimeout(r, 2000 + Math.floor(Math.random() * 1000)));
      await postAnswer(newest.id, ans);
      console.log(`✅ Ответили на [${newest.id}]: ${ans}`);
    }
  }
}
run().catch(err => { console.error("Критическая ошибка:", err.message); process.exit(1); });
