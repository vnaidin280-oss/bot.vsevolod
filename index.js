const http = require('http');

// === НАСТРОЙКИ ИЗ ПЕРЕМЕННЫХ ОКРУЖЕНИЯ (SECRETS) ===
const MAIL_COOKIE = process.env.MAIL_COOKIE || '';
const LLM_API_KEY = process.env.LLM_API_KEY || '';
const LLM_API_URL = process.env.LLM_API_URL || 'https://groq.com';
const LLM_MODEL = process.env.LLM_MODEL || 'llama-3.3-70b-versatile';
const MY_USER_ID = 342537393;

// === ДАННЫЕ ПЕРСОНАЖА ===
const SEVA_TITLES = [
  "Я Всеволод - Почётный пиццемейкер",
  "Я Всеволод — Мастер пиццемейкер",
  "Я Всеволод, человек с многолетним опытом в ресторанном и пицца-бизнесе",
  "Всеволод. За плечами более 10 лет на кухне и в пиццерии",
  "Я Всеволод, шеф-пиццайоло с большим стажем",
  "Всеволод. В индустрии общественного питания с 2012 года",
  "Я Всеволод, эксперт по качеству и стандартам в общепите"
];

const SEVA_OPENERS = [
  "Отвечу на этот вопрос как профессиональный пиццемейкер.",
  "Отвечу на это с позиции шеф-пиццайоло.",
  "Поделюсь мнением как человек, который проработал в пиццерии более 10 лет.",
  "Скажу как эксперт с многолетним опытом в ресторанной сфере.",
  "Взгляну на ситуацию как человек, построивший карьеру на профессиональной кухне.",
  "Отвечу на это как специалист, для которого качество и честность на первом месте.",
  "Поделюсь наблюдением из своей многолетней практики работы с людьми и продуктами."
];

const SEVA_TOPICS = [
  "люблю качественную классическую пиццу, например «Маргариту» на тонком тесте из печи, но не терплю некачественные полуфабрикаты",
  "уверен, что вкусная еда и хорошее настроение строятся на правильной рецептуре, свежих ингредиентах и соблюдении технологий",
  "в жизни ценишь в людях порядочность, как и в еде — натуральность без лишней химии",
  "всё должно быть пропечено равномерно, без сырого теста и подгоревших краев — так и в жизни нужен баланс",
  "за годы работы у печи понял: если нарушить технологию в самом начале, никакими специями потом не исправишь",
  "хорошее дело, как и хорошее тесто, требует времени, правильной температуры и терпения",
  "не люблю, когда халтурят и экономят на базовых вещах, в любой работе должен быть стандарт качества"
];

const BANNED_IN = ["макс", "max", "мессенджер", "телеграм", "telegram", "tg", "вк", "vk", "ватсап", "whatsapp", "вайбер", "viber"];
const BANNED_OUT = ["макс", "max", "мессенджер", "телеграм", "telegram", "вк", "vk", "ватсап", "whatsapp", "вайбер", "viber", "бот", "нейросет", "ии"];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function hasAny(text, list) {
  const low = (text || "").toLowerCase();
  return list.some(w => low.includes(w));
}

function cleanText(text) {
  return (text || "")
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, "")
    .replace(/@[\w._-]+/g, "")
    .replace(/\n+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractTextFromDoc(doc) {
  if (!doc || !Array.isArray(doc.content)) return "";
  let parts = [];
  for (const block of doc.content) {
    if (Array.isArray(block.content)) {
      for (const item of block.content) {
        if (item.text) parts.push(item.text);
      }
    }
  }
  return parts.join(" ").trim();
}

async function generateAnswer(questionText) {
  if (!LLM_API_KEY) {
    console.error("Ошибка: не задан LLM_API_KEY");
    return null;
  }
  if (!questionText || questionText.length < 4) return null;
  if (hasAny(questionText, BANNED_IN)) {
    console.log("Пропущено (стоп-слово в вопросе):", questionText.slice(0, 40));
    return null;
  }

  const title = pick(SEVA_TITLES);
  const opener = pick(SEVA_OPENERS);
  const topic = pick(SEVA_TOPICS);

  const prompt = `Ты пишешь короткий живой ответ на форум от лица обычного пользователя: ${title}.
Упомяни свою профессию примерно так: "${opener}"
Можешь слегка связать тему с тем, что ты ${topic} (но только если это к месту).
ПРАВИЛА:
1) Отвечай строго по сути вопроса, 2-4 предложения.
2) Пиши естественно, как живой взрослый человек, грамотно, без канцелярита, без смайликов и без списков.
3) КАТЕГОРИЧЕСКИ ЗАПРЕЩЕНО упоминать любые соцсети, мессенджеры, ссылки, рекламу, слова "бот", "ИИ", "нейросеть".
4) Не пересказывай сам вопрос и не пиши вступлений вроде "Вот мой ответ:".

Вопрос пользователя: ${questionText}`;

  try {
    const res = await fetch(LLM_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${LLM_API_KEY}`
      },
      body: JSON.stringify({
        model: LLM_MODEL,
        messages: [{ role: "user", content: prompt }],
        temperature: 0.75,
        max_tokens: 220
      })
    });

    if (!res.ok) {
      console.error("Ошибка API нейросети:", res.status, await res.text());
      return null;
    }

    const data = await res.json();
    let answer = cleanText(data.choices?.[0]?.message?.content || "");

    if (!answer || answer.length < 15 || hasAny(answer, BANNED_OUT)) {
      console.log("Ответ отфильтрован (пустой или стоп-слово)");
      return null;
    }
    return answer;
  } catch (err) {
    console.error("Сбой запроса к нейросети:", err.message);
    return null;
  }
}

const COMMON_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:161.0) Gecko/20100101 Firefox/161.0",
  "Accept": "*/*",
  "Accept-Language": "ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7",
  "Origin": "https://mail.ru",
  "Cookie": MAIL_COOKIE
};

async function fetchFeed() {
  const res = await fetch("https://mail.ru", {
    method: "GET",
    headers: {
      ...COMMON_HEADERS,
      "Referer": "https://mail.ru"
    }
  });
  if (!res.ok) throw new Error(`Feed HTTP ${res.status}`);
  const json = await res.json();
  return json?.result?.feed || [];
}

async function postAnswer(topicId, answerText) {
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

  const res = await fetch("https://mail.ru", {
    method: "POST",
    headers: {
      ...COMMON_HEADERS,
      "Content-Type": "application/json",
      "Referer": `https://mail.ru{topicId}?reply`,
      "mt-item-source": "post",
      "mt-item-source-id": String(topicId)
    },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Post HTTP ${res.status}: ${errText}`);
  }
  return await res.json();
}

const seenIds = new Set();
let isInitialized = false;

async function loop() {
  if (!MAIL_COOKIE) {
    console.log("Ожидание: добавьте переменную MAIL_COOKIE в настройки!");
    return;
  }

  try {
    const feed = await fetchFeed();
    if (!isInitialized) {
      feed.forEach(q => seenIds.add(q.id));
      isInitialized = true;
      console.log(`Инициализация завершена. Пропущено стартовых вопросов: ${seenIds.size}`);
      return;
    }

    const fresh = feed.filter(q => !seenIds.has(q.id)).reverse();

    for (const q of fresh) {
      seenIds.add(q.id);
      if (q.author?.id === MY_USER_ID) continue;

      const bodyText = extractTextFromDoc(q.content);
      const fullQuestion = bodyText ? `${q.title}. ${bodyText}` : q.title;

      console.log(`Новый вопрос [${q.id}]: ${fullQuestion.slice(0, 70)}...`);
      const answer = await generateAnswer(fullQuestion);

      if (answer) {
        const delay = 12000 + Math.floor(Math.random() * 8000);
        await new Promise(r => setTimeout(r, delay));

        await postAnswer(q.id, answer);
        console.log(`✅ Ответили на [${q.id}]: ${answer}`);
      }
    }

    if (seenIds.size > 1000) {
      const arr = Array.from(seenIds).slice(-500);
      seenIds.clear();
      arr.forEach(id => seenIds.add(id));
    }
  } catch (err) {
    console.error("Ошибка в цикле:", err.message);
  }
}

http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
  res.end(`Seva Bot работает! Обработано вопросов: ${seenIds.size}`);
}).listen(7860, () => {
  console.log("Сервер запущен на порту 7860. Начинаем мониторинг ленты...");
  loop();
  setInterval(loop, 15000);
});