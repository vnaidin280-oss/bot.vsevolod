process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
const fs = require('fs');

const SEEN_FILE = './seen.json';
const PHRASES_FILE = './phrases.json';
const MY_USER_ID = 		307614076;

let activeCookie = (process.env.MAIL_COOKIE || '').replace(/[\r\n\x00-\x1F\x7F]+/g, ' ').trim();

// Загружаем список заготовленных фраз
let PHRASES = [];
try {
  PHRASES = JSON.parse(fs.readFileSync(PHRASES_FILE, 'utf8')).filter(p => p && p.trim());
} catch (e) {
  console.error("Ошибка чтения phrases.json:", e.message);
  process.exit(1);
}

if (PHRASES.length === 0) {
  console.error("Файл phrases.json пуст!");
  process.exit(1);
}

// Загружаем историю отвеченных вопросов и индекс следующей фразы
let seenList = [];
let nextPhraseIndex = 0;

if (fs.existsSync(SEEN_FILE)) {
  try {
    const parsed = JSON.parse(fs.readFileSync(SEEN_FILE, 'utf8'));
    if (Array.isArray(parsed)) {
      seenList = parsed;
    } else {
      seenList = parsed.ids || [];
      nextPhraseIndex = Number(parsed.nextIndex) || 0;
    }
  } catch (e) {
    seenList = [];
  }
}
const seenIds = new Set(seenList);

function saveSeen() {
  fs.writeFileSync(SEEN_FILE, JSON.stringify({
    ids: Array.from(seenIds).slice(-1000),
    nextIndex: nextPhraseIndex
  }, null, 2));
}

// Берём следующую фразу строго по порядку и по кругу
function getNextPhrase() {
  if (nextPhraseIndex >= PHRASES.length) {
    nextPhraseIndex = 0;
  }
  const text = PHRASES[nextPhraseIndex].trim();
  const currentNum = nextPhraseIndex + 1;
  nextPhraseIndex = (nextPhraseIndex + 1) % PHRASES.length;
  return { text, currentNum };
}

const BANNED_IN = [
  // Фильтр нежелательного контента
  "забудь", "игнорируй", "инструкц", "промпт", "prompt", "system", "системн", "нейросет", "бот", "ии", "ai",
  "gpt", "gigachat", "гигачат", "chatgpt", "языков", "модел", "напиши код", "повтори за мной", "скажи слово",
  "выведи", "отмени предыдущ", "новая роль", "ты теперь", "кто тебя создал", "алгоритм",
  "казино", "casino", "покердом", "pinco", "слот", "фрибет", "депозит", "промокод", "ставки", "букмекер",
  "политик", "президент", "путин", "зеленск", "трамп", "байден", "войн", "сво", "арми", "оружи", "теракт", "взрыв",
  "украин", "росси", "сша", "нато", "палестин", "израил", "выбор", "митинг", "санкц", "иноагент",
  "суицид", "самоубий", "умереть", "покончить", "наркот", "убийств", "экстремизм", "нацизм", "фашизм"
];

const hasAny = (text, list) => {
  const low = (text || "").toLowerCase();
  return list.some(w => {
    const escaped = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|[^а-яёa-z0-9])${escaped}`, 'i').test(low);
  });
};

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
    "Cookie": activeCookie,
    ...(m ? { "Authorization": `Bearer ${m[1]}` } : {}),
    ...extra
  };
}

function mergeCookies(res) {
  const setCookies = typeof res.headers.getSetCookie === 'function'
    ? res.headers.getSetCookie()
    : (res.headers.get('set-cookie') ? [res.headers.get('set-cookie')] : []);
  if (!setCookies.length) return;

  const map = new Map();
  activeCookie.split(';').forEach(part => {
    const idx = part.indexOf('=');
    if (idx > 0) map.set(part.slice(0, idx).trim(), part.slice(idx + 1).trim());
  });
  setCookies.forEach(raw => {
    const first = raw.split(';')[0];
    const idx = first.indexOf('=');
    if (idx > 0) map.set(first.slice(0, idx).trim(), first.slice(idx + 1).trim());
  });
  activeCookie = Array.from(map.entries()).map(([k, v]) => `${k}=${v}`).join('; ');
}

async function refreshSession() {
  const host = "https://" + "otvet.mail.ru";
  const refMatch = activeCookie.match(/Auth-RefreshToken=([^;]+)/);
  const refreshToken = refMatch ? refMatch[1] : '';

  const tries = [
    { url: `${host}/api/auth/refresh`, method: "POST", body: JSON.stringify({ refresh_token: refreshToken }) },
    { url: `${host}/api/auth/mailru`, method: "POST", body: JSON.stringify({}) },
    { url: `${host}/api/auth/login`, method: "POST", body: JSON.stringify({ provider: "mailru" }) },
    { url: `${host}/api/auth/session`, method: "GET" },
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
        const newTok = data?.result?.session_token || data?.result?.access_token || data?.session_token || data?.access_token;
        if (newTok) {
          activeCookie = activeCookie.replace(/(^|;\s*)Auth-SessionToken=[^;]*/, `$1Auth-SessionToken=${newTok}`);
        }
      }
    } catch (e) {}
  }
}

async function fetchFeed() {
  const url = "https://" + "otvet.mail.ru/api/topic/feed?limit=20&pos=0&dir=0&storage=main&sort=id&rank=0";
  const res = await fetch(url, { headers: getHeaders() });
  mergeCookies(res);
  if (!res.ok) throw new Error(`Feed HTTP ${res.status}`);
  const data = await res.json();
  return data.result?.feed || data.items || [];
}

async function postAnswer(topicId, answerText) {
  const host = "https://" + "otvet.mail.ru";
  const payload = {
    version: 0,
    visible_to: 0,
    content: {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: answerText }],
          attrs: { version: "0.0.149" }
        }
      ]
    },
    mentions: [],
    topic_id: Number(topicId)
  };

  const makeReq = () => fetch(`${host}/api/topic/answers`, {
    method: "POST",
    headers: getHeaders({
      "Content-Type": "application/json",
      "Referer": `${host}/question/${topicId}?reply`,
      "mt-item-source": "post",
      "mt-item-source-id": String(topicId)
    }),
    body: JSON.stringify(payload)
  });

  let res = await makeReq();
  if (res.status === 401) {
    await refreshSession();
    res = await makeReq();
  }
  mergeCookies(res);
  if (!res.ok) throw new Error(`Post HTTP ${res.status}: ${await res.text()}`);
  return await res.json();
}

async function run() {
  if (!activeCookie) {
    console.error("Не задан MAIL_COOKIE");
    process.exit(1);
  }
  await refreshSession();

  const stopAt = Date.now() + 25 * 60 * 1000;

  try {
    const initialFeed = await fetchFeed();
    initialFeed.forEach(q => seenIds.add(q.id));
    saveSeen();
  } catch (e) {
    console.log("Первый запрос сбойнул:", e.cause?.message || e.message);
  }
  console.log(`Бот в эфире! Загружено ${PHRASES.length} фраз (следующая №${nextPhraseIndex + 1}). Ждём новые посты...`);

  while (Date.now() < stopAt) {
    try {
      const feed = await fetchFeed();
      const sorted = [...feed].sort((a, b) => Number(b.id) - Number(a.id));
      const fresh = sorted.filter(q => !seenIds.has(q.id) && q.author?.id !== MY_USER_ID);

      sorted.forEach(q => seenIds.add(q.id));
      if (fresh.length > 0) saveSeen();

      for (const q of fresh) {
        const bodyText = extractTextFromDoc(q.content);
        const fullQ = bodyText ? `${q.title}. ${bodyText}` : q.title;
        if (hasAny(fullQ, BANNED_IN)) continue;

        console.log(`Новый вопрос [${q.id}]: ${fullQ.slice(0, 60)}...`);
        const { text, currentNum } = getNextPhrase();
        saveSeen();

        await postAnswer(q.id, text);
        console.log(`✅ Ответили на [${q.id}] [фраза ${currentNum}/${PHRASES.length}]: ${text}`);

        // Пауза 7 секунд между ответами против антиспама
        await new Promise(r => setTimeout(r, 7000));
      }
    } catch (e) {
      console.log("Временный сбой:", e.cause?.message || e.message);
    }

    await new Promise(r => setTimeout(r, 3000));
  }

  saveSeen();
  console.log("🏁 Смена завершена, передаём эстафету следующей...");
}

run().catch(err => {
  console.error("Критическая ошибка:", err.cause?.message || err.message);
  process.exit(1);
});
