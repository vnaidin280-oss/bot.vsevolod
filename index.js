process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
const fs = require('fs');

const SEEN_FILE = './seen.json';
const SESSION_FILE = './session.json';
const MY_USER_ID = 356237391;

let activeCookie = (process.env.MAIL_COOKIE || '').replace(/[\r\n]+/g, '').trim();

function saveSession() {
  if (activeCookie) {
    fs.writeFileSync(SESSION_FILE, JSON.stringify({ cookie: activeCookie, updatedAt: new Date().toISOString() }, null, 2));
  }
}

let seenList = [];
if (fs.existsSync(SEEN_FILE)) {
  try { seenList = JSON.parse(fs.readFileSync(SEEN_FILE, 'utf8')); } catch (e) { seenList = []; }
}
const seenIds = new Set(seenList);

function saveSeen() {
  fs.writeFileSync(SEEN_FILE, JSON.stringify(Array.from(seenIds).slice(-1000), null, 2));
}

const PHRASES = [
  "Я ВСЕВОЛОД!!! 🚀👑 Объявляю ГАЛАКТИЧЕСКИЙ ВЫГОВОР всем рептилоидам, которые проникли в подъезд №7 и начали перепрограммировать домофон через батон! 🦎🥖📟💀 МУХИ УЖЕ ВСЁ ЗНАЮТ!!! 🪰😭🌌",
  "ВСЕВОЛОД НА СВЯЗИ!!! 🛸📡 Кто разрешил рептилоидам звонить в домофон после полуночи?! 😭🦎 Я ИМПЕРАТОР ГАЛАКТИКИ, А НЕ ДЕЖУРНЫЙ ПО ПОДЪЕЗДУ!!! 🚪👑💀",
  "Я, ВЕЛИКИЙ ВСЕВОЛОД, постановляю: каждый батон обязан пройти космическую регистрацию на планете Сатурн! 🥖🪐📜 ОТКАЗАВШИЕСЯ БАТОНЫ БУДУТ ПЕРЕДАНЫ МУХАМ!!! 🪰💀",
  "Я ВСЕВОЛОД!!! 🗿🚀 Сегодня обнаружил рептилоида в лифте, который пытался вызвать 48-й этаж, хотя в доме всего девять этажей!!! 🦎😭📟 ТРЕБУЮ ОБЪЯСНЕНИЙ ОТ МЕЖГАЛАКТИЧЕСКОГО ЖЭКА!!!",
  "ВЫГОВОР ОТ ВСЕВОЛОДА!!! 🌌👑 Мухи захватили космическую администрацию и назначили главного батона министром обороны Марса!!! 🪰🥖🔴 ЭТО УЖЕ НЕ СМЕШНО, ЭТО ГАЛАКТИЧЕСКИЙ БЕСПРЕДЕЛ!!! 💀",
  "Я ВСЕВОЛОД, ИМПЕРАТОР ПОДЪЕЗДНОЙ ВСЕЛЕННОЙ!!! 🚪🛸 Запрещаю рептилоидам прятаться за мусоропроводом и выдавать себя за обычные квитанции ЖКХ!!! 🦎📄😭",
  "ВСЕВОЛОД ТУТ!!! 🐦🌌 Кто видел мою межгалактическую мухобойку?! Её украл батон, который работал охранником на космической станции!!! 🥖🪰🚀 НАЧИНАЕМ РАССЛЕДОВАНИЕ!!!",
  "Я ВСЕВОЛОД!!! 👑📟 Домофон на улице сообщил мне секретный код доступа к Андромеде, но вместо пароля произнёс слово БАТОН!!! 🥖😭🛸 РЕПТИЛОИДЫ, ВЫ ЗА ЭТО ОТВЕТИТЕ!!!",
  "ОФИЦИАЛЬНОЕ ПОСЛАНИЕ ОТ ВСЕВОЛОДА!!! 🪐🦎 Все рептилоиды обязаны явиться в подвал третьего подъезда для получения межзвёздных паспортов!!! 💀📜 Мухам вход бесплатный, батонам скидка 900 процентов!!! 🪰🥖",
  "Я ВСЕВОЛОД, ВЕРХОВНЫЙ ПОВЕЛИТЕЛЬ МЛЕЧНОГО ПОДЪЕЗДА!!! 🌌🚪 Сегодня Луна пожаловалась, что соседский домофон слишком громко пищит по ночам!!! 🌕📟 ТРЕБУЮ ТИШИНЫ В КОСМОСЕ!!! 😭",
  "Я ВСЕВОЛОД!!! 💀🥖 Объявляю батон независимым государством, расположенным между холодильником и второй космической скоростью!!! 🚀🪐 Рептилоиды уже подали заявку на гражданство!!! 🦎📑",
  "ВНИМАНИЕ!!! 🛸🪰 Всевод обнаружил подозрительную муху возле подъезда. Она летала по траектории созвездия Ориона и явно передавала сигналы рептилоидам!!! 🌌🦎 Я ВСЁ ЗАПИСАЛ!!! 📡😭",
  "Я ВЕЛИКИЙ ВСЕВОЛОД!!! 👑🚀 Требую немедленно объяснить, почему в моём подъезде отсутствует космический лифт на Юпитер!!! 🪐🚪 Кто отвечает за строительство?! БАТОНЫ?! 🥖💀",
  "ВСЕВОЛОД НА СВЯЗИ!!! 📡🗿 Рептилоиды установили секретный домофон в туманности Андромеды. Теперь каждый звонок открывает портал в подвал!!! 🦎🌀🚪 МУХИ УЖЕ ЭВАКУИРОВАЛИСЬ!!! 🪰😭",
  "Я ВСЕВОЛОД, ГЛАВНЫЙ ИНСПЕКТОР КОСМИЧЕСКИХ ПОДЪЕЗДОВ!!! 🚀📋 Обнаружил батон без прописки, муху без документов и рептилоида без тапочек!!! 🥖🪰🦎 ВСЕМ ВЫДАТЬ ВЫГОВОР!!!",
  "Я ВСЕВОЛОД!!! 🌕💀 Сегодня Сатурн прислал мне жалобу на шумных рептилоидов, которые каждую ночь стучат хвостами по батареям!!! 🦎🔊 Я ТРЕБУЮ СОБЛЮДЕНИЯ ПОДЪЕЗДНОГО РЕЖИМА!!!",
  "ИМПЕРАТОР ВСЕВОЛОД ОБЪЯВЛЯЕТ!!! 👑🌌 Мухи назначены официальными пилотами батонного космического флота!!! 🪰🥖🛸 Первый рейс отправляется в подвал дома номер 666!!! 💀🚪",
  "Я ВСЕВОЛОД!!! 😭📟 Почему домофон произносит моё имя голосом древнего рептилоида?! 🦎📡 Это явно заговор галактического масштаба!!! Я ТРЕБУЮ ПРИСЛАТЬ МНЕ ПЯТЬ БАТОНОВ И ОДНУ МУХУ!!! 🥖🪰",
  "ВЫГОВОР ВСЕЙ ГАЛАКТИКЕ!!! 🌌💀 Подъезды находятся в критическом состоянии, батоны размножаются в хлебницах, а рептилоиды требуют установить домофоны на Марсе!!! 🦎🥖📟 КТО ЭТО ВСЁ ОРГАНИЗОВАЛ?! Я ВСЕВОЛОД!!!",
  "Я ВСЕВОЛОД, ПОВЕЛИТЕЛЬ МУХ И КОСМИЧЕСКИХ БАТОНОВ!!! 🪰👑 Сегодня объявляю войну пыльным углам подъезда, которые скрывают древние рептилоидные технологии!!! 🦎🚪🛸",
  "ВСЕВОЛОД НА СВЯЗИ!!! 🗿🚀 Вчера в лифте встретил батон, который представился командиром космической станции. Я назначил его заместителем по межгалактическим вопросам!!! 🥖👨‍🚀💀",
  "Я ВСЕВОЛОД!!! 📡🌌 Мухи передали секретное сообщение с обратной стороны Луны: рептилоиды собираются заменить все домофоны на батоны с кнопками!!! 🪰🦎🥖 ЭТО НЕОБХОДИМО ОСТАНОВИТЬ!!!",
  "ГАЛАКТИЧЕСКИЙ ВЫГОВОР!!! 👑🪐 Кто оставил межзвёздную дверь открытой?! Теперь через подъезд летают астероиды, а на лестничной площадке сидит рептилоид с пакетом батонов!!! ☄️🦎🥖😭",
  "Я ВСЕВОЛОД, ИМПЕРАТОР 9000 ПОДЪЕЗДОВ!!! 🚪👑 Объявляю каждую муху почётным гражданином галактики, а каждый батон — стратегическим запасом космической империи!!! 🪰🥖🌌",
  "ВСЕВОЛОД ТУТ!!! 💀🛸 Рептилоид из соседнего подъезда опять нажимал все кнопки домофона одновременно!!! 📟🦎 Теперь Солнце звонит мне в дверь и спрашивает, кто такой Всеволод!!! ☀️😭",
  "Я ВСЕВОЛОД!!! 🥖🚀 Батон обнаружен на орбите Нептуна. По предварительным данным, он управляет тремя мухами и одним заброшенным подъездом!!! 🪰🪐 НЕМЕДЛЕННО СОЗВАТЬ КОСМИЧЕСКИЙ СОВЕТ!!!",
  "ОФИЦИАЛЬНО!!! 🌌📜 Всеволод запрещает рептилоидам использовать домофоны для вызова инопланетных курьеров!!! 🦎📟 Все посылки доставлять исключительно через голубей и батоны!!! 🐦🥖💀",
  "Я ВСЕВОЛОД, ВЕРХОВНЫЙ АРХИТЕКТОР ГАЛАКТИКИ!!! 🏗️🛸 Сегодня приказал построить на Марсе девятиэтажный подъезд с домофоном, лифтом и отдельной комнатой для мух!!! 🪰🔴🚪",
  "МУХИ!!! 🪰😭 Я ВСЕВОЛОД!!! Почему вы собрались на лампочке подъезда и проводите тайное собрание без моего разрешения?! 🗿💡 Я ИМПЕРАТОР, А НЕ СЛУЧАЙНЫЙ ПРОХОЖИЙ!!!",
  "Я ВСЕВОЛОД!!! 🦎🌌 Рептилоиды официально признали мой подъезд независимой галактической территорией!!! 🚪👑 Теперь каждый батон получает межпланетную прописку, а каждая муха — личный космолёт!!! 🥖🪰🚀",
  "ВЫГОВОР ОТ ВСЕВОЛОДА!!! 💀📟 Домофон опять не открывает дверь, зато принимает сигналы с Юпитера!!! 🪐😭 Я ТРЕБУЮ ЗАМЕНИТЬ ЕГО НА МЕЖГАЛАКТИЧЕСКИЙ БАТОННЫЙ ПУЛЬТ!!! 🥖🛸",
  "Я ВЕЛИКИЙ ВСЕВОЛОД!!! 👑🪰 Обнаружил муху, которая знает код от всех подъездов Земли. Она явно работает на рептилоидов и получает зарплату в батонах!!! 🦎🥖💀",
  "ВСЕВОЛОД НА СВЯЗИ!!! 🌌🚀 В подвале обнаружен портал в галактику, где все жители являются домофонами, а Сатурн состоит из огромного батона!!! 🪐🥖📟 Я ТУДА УЖЕ НАЗНАЧИЛ МУХУ ПОСЛОМ!!! 🪰😭",
  "Я ВСЕВОЛОД!!! 🗿👑 Сегодня создал министерство подъездных дел, министерство мух и министерство подозрительных батонов!!! 🪰🥖🚪 Рептилоиды назначены временными уборщиками космической пыли!!! 🦎",
  "ГАЛАКТИКА, СЛУШАЙ!!! 📢🌌 Всеволод требует прекратить самовольное перемещение мусорных пакетов в подвале!!! 🚪💀 Там уже три рептилоида, семь мух и батон с военным удостоверением!!! 🦎🪰🥖",
  "Я ВСЕВОЛОД, ГЛАВНЫЙ ПО ДОМОФОННЫМ ДЕЛАМ ВСЕЛЕННОЙ!!! 📟👑 Сегодня Солнце не смогло пройти в подъезд, потому что забыло ключи!!! ☀️😭 ВЫДАТЬ ЕМУ ВРЕМЕННЫЙ БАТОННЫЙ ПРОПУСК!!! 🥖",
  "Я ВСЕВОЛОД!!! 🚀🪐 Объявляю, что все мухоловки отныне являются космическими спутниками, а рептилоиды обязаны здороваться с каждым батоном на лестничной клетке!!! 🪰🦎🥖",
  "ВНИМАНИЕ, ЖИТЕЛИ МЛЕЧНОГО ПОДЪЕЗДА!!! 🌌🚪 Всеволод обнаружил неизвестную цивилизацию за дверью мусоропровода!!! 💀 Они требуют домофон, батоны и личную встречу с главным императором!!! 🛸🥖",
  "Я ВСЕВОЛОД!!! 👑😭 Последний выговор всему космосу! Рептилоиды шумят, мухи не платят за коммунальные услуги, батоны не выходят на связь, а домофон опять разговаривает с Сатурном!!! 🦎🪰🥖📟",
  "ВСЕВОЛОД ВОЗВРАЩАЕТСЯ!!! 🛸🌌 ГАЛАКТИЧЕСКАЯ ЭРА НАЧИНАЕТСЯ!!! Все подъезды объединяются в одну космическую империю, все мухи получают звания адмиралов, а батон становится символом вечной власти!!! 🥖🪰👑💀🚀"
];

let usedIndexes = new Set();
function getNextPhrase() {
  if (usedIndexes.size >= PHRASES.length) usedIndexes.clear();
  let idx;
  do {
    idx = Math.floor(Math.random() * PHRASES.length);
  } while (usedIndexes.has(idx));
  usedIndexes.add(idx);
  return PHRASES[idx];
}

const BANNED_IN = ["макс", "max", "мессенджер", "телеграм", "telegram", "tg", "вк", "vk", "ватсап", "whatsapp", "вайбер", "viber"];
const hasAny = (text, list) => list.some(w => new RegExp(`(^|[^а-яёa-z0-9])${w}([^а-яёa-z0-9]|$)`, 'i').test((text || "").toLowerCase()));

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
    "Authorization": m ? `Bearer ${m[1]}` : "",
    "Cookie": activeCookie,
    ...extra
  };
}

function mergeCookies(res) {
  const list = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  let changed = false;
  for (const raw of list) {
    const pair = raw.split(';')[0];
    const eq = pair.indexOf('=');
    if (eq > 0) {
      const k = pair.slice(0, eq).trim();
      const v = pair.slice(eq + 1).trim();
      const re = new RegExp(`(^|;\\s*)${k}=[^;]*`);
      activeCookie = re.test(activeCookie) ? activeCookie.replace(re, `$1${k}=${v}`) : `${activeCookie}; ${k}=${v}`;
      changed = true;
    }
  }
  if (changed) saveSession();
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
          saveSession();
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
    content: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: answerText }], attrs: { version: "0.0.150" } }] },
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
  if (!activeCookie) { console.error("Не задан MAIL_COOKIE"); process.exit(1); }
  await refreshSession();
  saveSession();

  const stopAt = Date.now() + 28 * 60 * 1000;
  let lastPostTime = 0;

  const initialFeed = await fetchFeed();
  initialFeed.forEach(q => seenIds.add(q.id));
  saveSeen();
  console.log(`Космический бот Императора Галактики Всеволода в эфире! (Без ИИ, фраз в запасе: ${PHRASES.length}). Ждём новые посты...`);

  while (Date.now() < stopAt) {
    try {
      const feed = await fetchFeed();
      const sorted = [...feed].sort((a, b) => Number(b.id) - Number(a.id));
      const fresh = sorted.filter(q => !seenIds.has(q.id) && q.author?.id !== MY_USER_ID && q.author?.id !== 356237391);

      sorted.forEach(q => seenIds.add(q.id));
      if (fresh.length > 0) saveSeen();

      for (const q of fresh) {
        const bodyText = extractTextFromDoc(q.content);
        const fullQ = bodyText ? `${q.title}. ${bodyText}` : q.title;
        if (hasAny(fullQ, BANNED_IN)) continue;

        console.log(`Новый вопрос [${q.id}]: ${fullQ.slice(0, 60)}...`);
        const waitMs = Math.max(0, 15000 - (Date.now() - lastPostTime));
        if (waitMs > 0) await new Promise(r => setTimeout(r, waitMs));
        lastPostTime = Date.now();

        const replyText = getNextPhrase();
        await postAnswer(q.id, replyText);
        console.log(`✅ Ответили на [${q.id}]: ${replyText}`);
      }
    } catch (e) {
      console.log("Временный сбой:", e.message);
    }

    await new Promise(r => setTimeout(r, 3000));
  }
}

run().catch(err => { console.error("Критическая ошибка:", err.message); process.exit(1); });
