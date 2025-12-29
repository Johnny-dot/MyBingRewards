const statusEl = document.getElementById('status');
const pcCountInput = document.getElementById('pcCount');
const mobileCountInput = document.getElementById('mobileCount');
const btnPC = document.getElementById('btnPC');
const btnMobile = document.getElementById('btnMobile');
const stopBtn = document.getElementById('stop');
const stopPCBtn = document.getElementById('stopPC');
const stopMobileBtn = document.getElementById('stopMobile');
const chipButtons = document.querySelectorAll('.chip');
const DEFAULT_PC_COUNT = 30;
const DEFAULT_MOBILE_COUNT = 20;
const LANDING_POOL = [
  'https://cn.bing.com/',
  'https://www.bing.com/',
  'https://cn.bing.com/?form=BRLHP',
  'https://www.bing.com/?form=BRLHP'
];
const SEED_QUERIES = ['新闻', '天气', '热点', '视频', '图片', '附近', '百科', '推荐'];

function buildLandingUrl() {
  // 60% 带随机 query，40% 直接主页，避免固定 start_pc/start_mobile
  if (Math.random() < 0.6) {
    const seed = SEED_QUERIES[getRandom(SEED_QUERIES.length)];
    const noise = Math.random().toString(36).slice(2, 6);
    return `https://cn.bing.com/search?q=${encodeURIComponent(seed)}+${noise}`;
  }
  return LANDING_POOL[getRandom(LANDING_POOL.length)];
}

function getRandom(n) { return Math.floor(Math.random() * n); }

async function openOrReusePinned(url) {
  // 先找已有的 Bing 固定标签页
  const existing = await chrome.tabs.query({ pinned: true, url: '*://*.bing.com/*' });
  if (existing && existing.length) {
    const tab = existing[0];
    await chrome.tabs.update(tab.id, { url, active: false });
    return tab.id;
  }
  const created = await chrome.tabs.create({ url, pinned: true, active: false });
  return created.id;
}

function setStatus(text, state = 'idle') {
  statusEl.textContent = text;
  statusEl.dataset.state = state;
}

function setBusy(isBusy) {
  btnPC.disabled = isBusy;
  btnMobile.disabled = isBusy;
}

function getCount(inputEl, fallback) {
  const val = parseInt(inputEl.value, 10);
  if (Number.isFinite(val) && val > 0) return Math.min(val, 200);
  inputEl.value = fallback;
  return fallback;
}

function highlightChips(targetId, value) {
  chipButtons.forEach((btn) => {
    const sameTarget = btn.dataset.target === targetId;
    const isActive = sameTarget && String(btn.dataset.value) === String(value);
    btn.classList.toggle('active', isActive);
  });
}

async function refreshStatus() {
  const data = await chrome.storage.local.get([
    'mrs_count_pc',
    'mrs_count_mobile',
    'mrs_stop',
    'mrs_stop_pc',
    'mrs_stop_mobile',
    'mrs_mode',
    'mrs_count'
  ]);

  let pc = Number.isFinite(data.mrs_count_pc) ? data.mrs_count_pc : 0;
  let mobile = Number.isFinite(data.mrs_count_mobile) ? data.mrs_count_mobile : 0;

  if (pc === 0 && mobile === 0 && Number.isFinite(data.mrs_count) && data.mrs_count > 0) {
    if (data.mrs_mode === 'mobile') mobile = data.mrs_count;
    else pc = data.mrs_count;
  }

  const stopped = data.mrs_stop === true;
  const pcActive = pc > 0 && data.mrs_stop_pc !== true;
  const mobileActive = mobile > 0 && data.mrs_stop_mobile !== true;

  if (stopped) {
    setStatus('已停止', 'idle');
  } else if (pcActive || mobileActive) {
    const modeLabel = data.mrs_mode === 'mobile' ? '手机' : 'PC';
    setStatus(`运行中: ${modeLabel} · PC${pc} / 手机${mobile}`, 'running');
  } else {
    setStatus('准备就绪', 'idle');
  }
}

(async () => {
  const data = await chrome.storage.local.get(['mrs_pc_default', 'mrs_mobile_default']);
  if (data.mrs_pc_default) pcCountInput.value = data.mrs_pc_default;
  if (data.mrs_mobile_default) mobileCountInput.value = data.mrs_mobile_default;
  highlightChips('pcCount', pcCountInput.value);
  highlightChips('mobileCount', mobileCountInput.value);
  refreshStatus();
})();

function injectContent(tabId) {
  if (!tabId) return;
  chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] }, () => {
    if (chrome.runtime.lastError) {
      console.error('[Popup] 注入内容脚本失败', chrome.runtime.lastError);
      setStatus('注入内容脚本失败，请重试', 'error');
    }
  });
}

btnPC.addEventListener('click', async () => {
  try {
    setBusy(true);
    const count = getCount(pcCountInput, DEFAULT_PC_COUNT);
    await chrome.declarativeNetRequest.updateEnabledRulesets({ disableRulesetIds: ['mobile_ua_rules'] });
    await chrome.storage.local.set({
      'mrs_mode': 'pc',
      'mrs_count_pc': count,
      'mrs_pc_default': count,
      'mrs_stop': false,
      'mrs_stop_pc': false
    });
    setStatus(`PC 任务已启动：${count} 次`, 'running');
    const tabId = await openOrReusePinned(buildLandingUrl());
    injectContent(tabId);
  } catch (err) {
    console.error('[Popup] 设置 PC 任务失败', err);
    setStatus('设置 PC 任务失败，请重试', 'error');
  } finally {
    setBusy(false);
  }
});

btnMobile.addEventListener('click', async () => {
  try {
    setBusy(true);
    const count = getCount(mobileCountInput, DEFAULT_MOBILE_COUNT);
    await chrome.declarativeNetRequest.updateEnabledRulesets({ enableRulesetIds: ['mobile_ua_rules'] });
    await chrome.storage.local.set({
      'mrs_mode': 'mobile',
      'mrs_count_mobile': count,
      'mrs_mobile_default': count,
      'mrs_stop': false,
      'mrs_stop_mobile': false
    });
    setStatus(`手机任务已启动：${count} 次`, 'running');
    const tabId = await openOrReusePinned(buildLandingUrl());
    injectContent(tabId);
  } catch (err) {
    console.error('[Popup] 设置手机任务失败', err);
    setStatus('设置手机任务失败，请重试', 'error');
  } finally {
    setBusy(false);
  }
});

stopBtn.addEventListener('click', async () => {
  try {
    await chrome.storage.local.set({
      'mrs_count_pc': 0,
      'mrs_count_mobile': 0,
      'mrs_count': 0,
      'mrs_stop': true,
      'mrs_stop_pc': true,
      'mrs_stop_mobile': true
    });
    await chrome.declarativeNetRequest.updateEnabledRulesets({ disableRulesetIds: ['mobile_ua_rules'] });
    setStatus("已停止任务并恢复 PC 模式", 'idle');
  } catch (err) {
    console.error('[Popup] 停止任务失败', err);
    setStatus('停止任务失败，请重试', 'error');
  }
});

stopPCBtn.addEventListener('click', async () => {
  try {
    await chrome.storage.local.set({ 'mrs_count_pc': 0, 'mrs_stop_pc': true });
    setStatus('已停止 PC 搜索', 'idle');
    refreshStatus();
  } catch (err) {
    console.error('[Popup] 停止 PC 失败', err);
    setStatus('停止 PC 失败，请重试', 'error');
  }
});

stopMobileBtn.addEventListener('click', async () => {
  try {
    await chrome.storage.local.set({ 'mrs_count_mobile': 0, 'mrs_stop_mobile': true });
    setStatus('已停止 手机 搜索', 'idle');
    refreshStatus();
  } catch (err) {
    console.error('[Popup] 停止 手机 失败', err);
    setStatus('停止 手机 失败，请重试', 'error');
  }
});

chipButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const targetId = btn.dataset.target;
    const value = btn.dataset.value;
    const input = document.getElementById(targetId);
    if (!input) return;
    input.value = value;
    highlightChips(targetId, value);
  });
});

pcCountInput.addEventListener('input', () => highlightChips('pcCount', pcCountInput.value));
mobileCountInput.addEventListener('input', () => highlightChips('mobileCount', mobileCountInput.value));

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.mrs_count || changes.mrs_count_pc || changes.mrs_count_mobile || changes.mrs_stop || changes.mrs_mode || changes.mrs_stop_pc || changes.mrs_stop_mobile) {
    refreshStatus();
  }
});
