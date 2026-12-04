const fs = require('fs');

const MAIL_COOKIE = process.env.MAIL_COOKIE || '';
const LLM_API_KEY = process.env.LLM_API_KEY || '';
const apiHost = 'models.' + 'github.ai';
const apiPath = '/inference/chat/completions';
const LLM_API_URL = 'https://' + apiHost + apiPath;

const LLM_MODEL = 'openai/gpt-4o-mini';
const MY_USER_ID = 356023086;
const SEEN_FILE = './seen.json';

let seenList = [];
if (fs.existsSync(SEEN_FILE)) {
  try {
    seenList = JSON.parse(fs.readFileSync(SEEN_FILE, 'utf8'));
  } catch (e) {
    seenList = [];
  }
}
const seenIds = new Set(seenList);
const isFirstRun = seenIds.size === 0;

function saveSeen() {
  const arr = Array.from(seenIds).slice(-1000);
  fs.writeFileSync(SEEN_FILE, JSON.stringify(arr, null, 2));
}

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
  return list.some(w => new RegExp(`(^|[^а-яёa-z0-9])${w}([^а-яёa-z0-9]|$)`, 'i').test(low));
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

let cachedHfModel = null;

async function getWorkingModel() {
  if (cachedHfModel) return cachedHfModel;
  try {
    const res = await fetch('https://' + 'router.huggingface.co/v1/models', {
      headers: { "Authorization": `Bearer ${LLM_API_KEY}` }
    });
    const data = await res.json();
    const list = (data.data || []).map(m => m.id);
    cachedHfModel = list.find(id => /qwen|llama|gemma|mistral/i.test(id)) || list[0];
    console.log("Выбрана рабочая модель HF:", cachedHfModel);
    return cachedHfModel;
  } catch (e) {
    return "Qwen/Qwen3-32B";
  }
}

async function generateAnswer(questionText) {
  if (!LLM_API_KEY) {
    console.error("Ошибка: не задан LLM_API_KEY");
    return null;
  }
  if (!questionText || questionText.length < 4) return null;
  if (hasAny(questionText, BANNED_IN)) {
    console.log("Пропущено (стоп-слово):", questionText.slice(0, 40));
    return null;
  }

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
    const modelId = await getWorkingModel();
    const apiUrl = 'https://' + 'router.huggingface.co/v1/chat/completions';
    const res = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${LLM_API_KEY}`
      },
      body: JSON.stringify({
        model: modelId,
        messages: [{ role: "user", content: prompt }],
        temperature: 0.75,
        max_tokens: 220
      })
    });

    const rawText = await res.text();
    if (!res.ok) {
      console.error("Ошибка API:", res.status, rawText.slice(0, 150));
      return null;
    }

    const data = JSON.parse(rawText);
    let answer = cleanText(data.choices?.[0]?.message?.content || "");

    if (!answer || answer.length < 15 || hasAny(answer, BANNED_OUT)) {
      console.log("Ответ отфильтрован");
      return null;
    }
    return answer;
  } catch (err) {
    console.error("Сбой нейросети:", err.message);
    return null;
  }
}



const COMMON_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:161.0) Gecko/20100101 Firefox/161.0",
  "Accept": "*/*",
  "Accept-Language": "ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7",
  "Origin": "https://otvet.mail.ru",
  "Cookie": MAIL_COOKIE
};
async function fetchFeed() {
  const host = "https://" + "otvet.mail.ru";
  const res = await fetch(host + "/api/topic/feed?limit=20&pos=0&dir=0&storage=main&sort=id&rank=0", {
    method: "GET",
    headers: { ...COMMON_HEADERS, "Referer": host + "/" }
  });
  if (!res.ok) throw new Error(`Feed HTTP ${res.status}`);
  const json = await res.json();
  return json?.result?.feed || [];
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

  const res = await fetch(host + "/api/topic/answers", {
    method: "POST",
    headers: {
      ...COMMON_HEADERS,
      "Content-Type": "application/json",
      "Referer": `${host}/question/${topicId}?reply`,
      "mt-item-source": "post",
      "mt-item-source-id": String(topicId)
    },
    body: JSON.stringify(payload)
  });

  if (!res.ok) throw new Error(`Post HTTP ${res.status}: ${await res.text()}`);
  return await res.json();
}

async function run() {
  if (!MAIL_COOKIE) {
    console.error("Ошибка: не задан секрет MAIL_COOKIE");
    process.exit(1);
  }

  const feed = await fetchFeed();
  if (isFirstRun) {
    const latest = feed.find(q => q.author?.id !== MY_USER_ID);
    feed.forEach(q => seenIds.add(q.id));
    saveSeen();

    if (latest) {
      const bodyText = extractTextFromDoc(latest.content);
      const fullQ = bodyText ? `${latest.title}. ${bodyText}` : latest.title;
      console.log(`Первый запуск. Тестовый ответ на [${latest.id}]: ${fullQ.slice(0, 60)}...`);
      const ans = await generateAnswer(fullQ);
      if (ans) {
        await postAnswer(latest.id, ans);
        console.log(`✅ Успешно ответили на [${latest.id}]: ${ans}`);
      }
    }
    return;
  }

    const fresh = feed.filter(q => !seenIds.has(q.id) && q.author?.id !== MY_USER_ID).reverse();
  feed.forEach(q => seenIds.add(q.id));
  saveSeen();

  for (const q of fresh) {
    const bodyText = extractTextFromDoc(q.content);
    const fullQuestion = bodyText ? `${q.title}. ${bodyText}` : q.title;
    console.log(`Новый вопрос [${q.id}]: ${fullQuestion.slice(0, 60)}...`);

    const answer = await generateAnswer(fullQuestion);
    if (answer) {
      await new Promise(r => setTimeout(r, 2000 + Math.floor(Math.random() * 1500)));
      await postAnswer(q.id, answer);
      console.log(`✅ Ответили на [${q.id}]: ${answer}`);
    }
  }
}

run().catch(err => {
  console.error("Критическая ошибка:", err.message);
  process.exit(1);
});
