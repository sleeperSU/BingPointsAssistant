let isRunning = false;

const HOME_URL = "https://cn.bing.com/";
const SEARCH_INPUT_SELECTOR = "#sb_form_q";
const SEARCH_FORM_SELECTOR = "#sb_form";
const LOOP_COUNT = 35;
const MIN_DELAY = 500;
const MAX_DELAY = 1000;

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function randomDelay() {
  return MIN_DELAY + Math.floor(Math.random() * (MAX_DELAY - MIN_DELAY));
}

function randomQuery(index) {
  const keywords = [
    "自动化任务",
    "日常搜索",
    "Bing 积分",
    "Edge 插件",
    "随机关键词",
    "技术资讯",
    "今日新闻",
    "天气预报",
    "电影排行榜",
    "音乐推荐"
  ];
  const base = keywords[index % keywords.length];
  return `${base} ${Date.now().toString(36)}-${index + 1}`;
}

function sendPopupUpdate(type, text) {
  chrome.runtime.sendMessage({ type, text }).catch(() => {
    // Popup may be closed; ignore errors.
  });
}

async function waitForElement(selector, timeout = 5000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const el = document.querySelector(selector);
    if (el) return el;
    await delay(100);
  }
  throw new Error(`未能在 ${timeout}ms 内找到元素 ${selector}`);
}

async function ensureOnHome() {
  if (location.origin + "/" === HOME_URL) {
    return;
  }
  location.href = HOME_URL;
  await waitForElement(SEARCH_INPUT_SELECTOR, 8000);
}

async function performSingleSearch(index) {
  await ensureOnHome();

  const input = await waitForElement(SEARCH_INPUT_SELECTOR, 8000);
  const form = document.querySelector(SEARCH_FORM_SELECTOR) || input.closest("form");
  const query = randomQuery(index);

  input.focus();
  input.value = "";
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.value = query;
  input.dispatchEvent(new Event("input", { bubbles: true }));

  if (form) {
    form.submit();
  } else {
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  }

  sendPopupUpdate("search-progress", `正在执行第 ${index + 1} 次搜索…`);

  await delay(randomDelay() + 1500);

  if (location.href.startsWith("https://cn.bing.com/search")) {
    // Already on result page, do nothing.
  } else {
    await waitForElement("[aria-label=结果]", 5000).catch(() => {});
  }

  location.href = HOME_URL;
  await delay(randomDelay());
  await waitForElement(SEARCH_INPUT_SELECTOR, 8000);
}

async function startLoop() {
  if (isRunning) {
    return { started: false, error: "任务已在运行中" };
  }

  if (!location.href.startsWith(HOME_URL) && !location.href.startsWith("https://cn.bing.com/search")) {
    return { started: false, error: "请在 cn.bing.com 页面上启动" };
  }

  isRunning = true;

  (async () => {
    try {
      for (let i = 0; i < LOOP_COUNT; i += 1) {
        await performSingleSearch(i);
      }
      sendPopupUpdate("search-complete", "完成");
    } catch (error) {
      console.error(error);
      sendPopupUpdate("search-error", error.message);
    } finally {
      isRunning = false;
    }
  })();

  return { started: true };
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "startSearchLoop") {
    startLoop().then(sendResponse);
    return true; // Keep channel open for async sendResponse
  }
  return undefined;
});
