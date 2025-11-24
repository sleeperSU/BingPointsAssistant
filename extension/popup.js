const startButton = document.getElementById("start");
const statusText = document.getElementById("status");

function updateStatus(text) {
  statusText.textContent = text;
}

startButton.addEventListener("click", async () => {
  startButton.disabled = true;
  updateStatus("正在启动……");

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id) {
      throw new Error("未找到活动标签页");
    }

    const response = await chrome.tabs.sendMessage(tab.id, { action: "startSearchLoop" });
    if (response && response.started) {
      updateStatus("任务已启动，等待完成……");
    } else if (response && response.error) {
      updateStatus(response.error);
      startButton.disabled = false;
    } else {
      updateStatus("无法与页面通信，请确保已打开 cn.bing.com。");
      startButton.disabled = false;
    }
  } catch (error) {
    console.error(error);
    updateStatus("启动失败，请在 cn.bing.com 页面重试。");
    startButton.disabled = false;
  }
});

chrome.runtime.onMessage.addListener((message) => {
  if (message.type === "search-progress") {
    updateStatus(message.text);
  } else if (message.type === "search-complete") {
    updateStatus("搜索已完成 35 次，可以关闭弹窗。");
    startButton.disabled = false;
  } else if (message.type === "search-error") {
    updateStatus(message.text || "搜索过程中出错。");
    startButton.disabled = false;
  }
});
