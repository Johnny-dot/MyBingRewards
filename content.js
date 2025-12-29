// ================= ⚙️ 基础配置区 =================
const MIN_WAIT_MS = 5000;   // 最小阅读时间
const MAX_WAIT_MS = 12000;  // 最大阅读时间
const MIN_TYPE_SPEED = 80;  // 打字速度 (快)
const MAX_TYPE_SPEED = 200; // 打字速度 (慢)
const LOG_PREFIX = "[Rewards]";
const QUERY_PREFIXES = ["怎么", "为什么", "附近", "最新", "快速", "简单", "实用", "免费"];
const QUERY_SUFFIXES = ["方法", "攻略", "指南", "价格", "排行", "教程", "技巧", "推荐"];
const QUERY_EN = "abcdefghijklmnopqrstuvwxyz";
const QUERY_NUM = "1234567890";

// 防重复注入
let shouldRun = true;
if (window.__bingRewardsInjected) {
    console.log(LOG_PREFIX, "已存在实例，跳过重复启动");
    shouldRun = false;
} else {
    window.__bingRewardsInjected = true;
}
let stopRequested = false;
let currentMode = null;
const stopMode = { pc: false, mobile: false };

// 汉字库 (保持不变)
const charBase = "的一是在不了有和人这中大为上个国我以要他时来用们生到作地于出就分对成会可主发年动同工也能下过子说产种面而方后多定行学法所民得经十三之进着等部度家电力里如水化高自二理起小物现实加量都两体制机当使点从业本去把性好应开它合还因由其些然前外天政四日那社义事平形相全表间样与关各重新线内数正心反你明看原又么利比或但质气第向道命此变条只没结解问意建月公无系军很情者最立代想已通并提直题党程展五果料象员革位入常文总次品式活设及管特件长求老头基资边流路级少图山统接知较将组见计别她手角期根论运农指几九区强放决西被干做必战先回则任取据处队南给色光门即保治北造百规热领七海口东导器压志世金增争济阶油思术极交受联什认六共权收证改张演安统给色光门即保治北造百规热领七海口东导器压志世金增争济阶油思术极交受联什认六共权收证改张演安很情者最立代想已通并提直题党程展五果料象员革位入常文总次品式活设及管特件长求老头基资边流路级少图山统接知较将组见计别她手角期根论运农指几九区强放决西被干做必战先回则任取据处队南给色光门即保治北造百规热领七海口东导器压志世金增争济阶油思术极交受联什认六共权收证改张演安很情者最立代想已通并提直题党程展五果料象员革位入常文总次品式活设及管特件长求老头基资边流路级少图山统接知较将组见计别她手角期根论运农指几九区强放决西被干做必战先回则任取据处队南给色光门即保治北造百规热领七海口东导器压志世金增争济阶油思术极交受联什认六共权收证改张演安";

// 内置图标 (Base64)
const BING_ICON_BASE64 = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCI+PHBhdGggZmlsbD0iIzAwNzhkNCIgZD0iTTEwLjYsMi41bC02LjYsMi40djE0LjJsNi42LDMuM2w5LjYtNS40VjYuNEwxMC42LDIuNXogTTEwLjIsMTguNHYtNi4ybDUuNy0zLjR2NC41TDEwLjIsMTguNHoiLz48L3N2Zz4=";

// ================= 🛠️ 辅助工具函数 =================

function getRandomInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function logInfo(msg, data) { console.log(LOG_PREFIX, msg, data || ""); }
function logError(msg, err) { console.error(LOG_PREFIX, msg, err); }
function pickOne(list) { return list[getRandomInt(0, list.length - 1)]; }
function maybe(prob) { return Math.random() < prob; }
function requestStop(reason) {
    stopRequested = true;
    window.__bingRewardsRunning = false;
    logInfo("收到停止信号", reason || "");
}

function shouldAbortCurrent() {
    return stopRequested || (currentMode && stopMode[currentMode]);
}

function updateStopModeFromData(data) {
    stopMode.pc = data.mrs_stop_pc === true;
    stopMode.mobile = data.mrs_stop_mobile === true;
}

function chooseNextMode(pcCount, mobileCount, lastMode) {
    const pcAvailable = pcCount > 0 && !stopMode.pc;
    const mobileAvailable = mobileCount > 0 && !stopMode.mobile;
    if (!pcAvailable && !mobileAvailable) return null;
    if (pcAvailable && mobileAvailable) {
        if (lastMode === 'pc') return 'mobile';
        if (lastMode === 'mobile') return 'pc';
        return Math.random() < 0.5 ? 'pc' : 'mobile';
    }
    return pcAvailable ? 'pc' : 'mobile';
}

async function setUaMode(mode) {
    return new Promise((resolve) => {
        if (!chrome?.runtime?.sendMessage) {
            resolve(false);
            return;
        }
        chrome.runtime.sendMessage({ type: 'set-ua-mode', mode }, (resp) => {
            if (chrome.runtime.lastError) {
                logError("设置UA失败", chrome.runtime.lastError.message);
                resolve(false);
                return;
            }
            if (!resp || resp.ok !== true) {
                logError("设置UA失败", resp?.error || "未知错误");
                resolve(false);
                return;
            }
            resolve(true);
        });
    });
}

function generateChineseQuery() {
    const parts = [];
    if (maybe(0.35)) parts.push(pickOne(QUERY_PREFIXES));

    const keywordCount = getRandomInt(1, 3);
    for (let k = 0; k < keywordCount; k++) {
        const wordLength = getRandomInt(2, 4);
        let word = "";
        for (let i = 0; i < wordLength; i++) {
            word += charBase[getRandomInt(0, charBase.length - 1)];
        }
        parts.push(word);
    }

    if (maybe(0.3)) parts.push(pickOne(QUERY_SUFFIXES));
    if (maybe(0.25)) {
        const en = pickOne(QUERY_EN) + (maybe(0.5) ? pickOne(QUERY_NUM) : "");
        parts.splice(getRandomInt(0, parts.length), 0, en);
    }

    return parts.join(" ").trim();
}

// 智能寻找搜索框
function findSearchInput() {
    const selectors = [
        '#sb_form_q',          // 标准ID
        'textarea[name="q"]',  // 新版搜索页可能是textarea
        'input[name="q"]',     // 通用Name属性
        '.b_searchbox',        // 类名
        '[type="search"]'      // 属性
    ];
    for (let sel of selectors) {
        const el = document.querySelector(sel);
        if (el) return el;
    }
    return null;
}

// 模拟打字并提交
async function typeAndSubmitSearch(queryText) {
    if (shouldAbortCurrent()) return;
    const searchBox = findSearchInput();
    const searchForm = document.getElementById('sb_form') || document.querySelector('form[action="/search"]');

    if (!searchBox) {
        // 如果实在是找不到框，直接用 URL 跳转作为保底
        console.warn("[Plugin] 找不到输入框，使用 URL 跳转保底");
        window.location.href = `https://cn.bing.com/search?q=${encodeURIComponent(queryText)}`;
        return;
    }

    // 聚焦并清空
    searchBox.focus();
    searchBox.value = '';
    searchBox.innerText = ''; 

    // 逐字输入
    let buffer = "";
    for (let i = 0; i < queryText.length; i++) {
        if (shouldAbortCurrent()) return;
        const char = queryText[i];
        buffer += char;
        searchBox.value = buffer;
        const inputEvent = new Event('input', { bubbles: true });
        searchBox.dispatchEvent(inputEvent);
        // 偶尔停顿
        if (maybe(0.25)) await sleep(getRandomInt(120, 350));
        // 偶尔回删一两个字符再继续
        if (buffer.length > 2 && maybe(0.12)) {
            buffer = buffer.slice(0, -1);
            searchBox.value = buffer;
            searchBox.dispatchEvent(new Event('input', { bubbles: true }));
            await sleep(getRandomInt(150, 300));
        }
        await sleep(getRandomInt(MIN_TYPE_SPEED, MAX_TYPE_SPEED));
    }

    await sleep(getRandomInt(400, 900));

    // 提交搜索
    const submitBtn = document.getElementById('sb_form_go') || document.querySelector('label[for="sb_form_go"]') || document.querySelector('input[type="submit"]');
    if (submitBtn) {
        submitBtn.click();
    } else if (searchForm) {
        searchForm.submit();
    } else {
        searchBox.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', which: 13, bubbles: true }));
    }
}

// 模拟滚动
async function simulateHumanScroll(availableTime) {
    if (shouldAbortCurrent()) return;
    if (availableTime < 2000) return;
    const maxScrollTime = availableTime * 0.8;
    const startTime = Date.now();
    while (Date.now() - startTime < maxScrollTime) {
        if (shouldAbortCurrent()) break;
        const direction = Math.random() > 0.2 ? 1 : -1;
        const distance = getRandomInt(120, 480) * direction;
        window.scrollBy({ top: distance, behavior: 'smooth' });
        await sleep(getRandomInt(800, 2200));
        // 偶尔小幅回滚或停顿
        if (maybe(0.2)) {
            window.scrollBy({ top: getRandomInt(-80, 80), behavior: 'smooth' });
            await sleep(getRandomInt(400, 900));
        }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// 偶尔在结果区悬停，避免真实点击跳走
async function maybeHoverResult() {
    if (!maybe(0.35) || shouldAbortCurrent()) return;
    const links = Array.from(document.querySelectorAll('li.b_algo h2 a, #b_results a[href*="http"]'));
    if (!links.length) return;
    const target = links[getRandomInt(0, Math.min(links.length - 1, 4))]; // 前几条
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    await sleep(getRandomInt(500, 1200));
    target.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    await sleep(getRandomInt(400, 900));
}

// 统一状态更新
function updateStatus(span, text, color) {
    if (!span) return;
    span.textContent = text;
    if (color) span.style.color = color;
}

function getOrCreateStatus(initialText) {
    const existing = document.getElementById("bing-rewards-status-text");
    if (existing) {
        existing.textContent = initialText;
        existing.style.color = "#0078d4";
        return existing;
    }
    return createStatusUI(initialText);
}

async function getStorage(keys) {
    const data = await chrome.storage.local.get(keys);
    if (chrome.runtime.lastError) {
        throw new Error("storage 读取失败: " + chrome.runtime.lastError.message);
    }
    return data;
}

async function setStorage(obj) {
    await chrome.storage.local.set(obj);
    if (chrome.runtime.lastError) {
        throw new Error("storage 写入失败: " + chrome.runtime.lastError.message);
    }
}

// ================= 🎨 UI 界面构建 =================
// 只有在脚本运行时才显示 UI，避免平时干扰
function createStatusUI(initialText) {
    const div = document.createElement('div');
    const img = document.createElement('img');
    const span = document.createElement('span');

    div.appendChild(img);
    div.appendChild(span);

    img.src = BING_ICON_BASE64;
    img.style.cssText = 'width: 24px; height: 24px;';

    div.style.cssText = `
        position: fixed; top: 120px; left: 20px; z-index: 999999;
        background-color: rgba(255,255,255,0.95); padding: 8px 12px;
        border-radius: 20px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        display: flex; align-items: center; border: 1px solid #ddd;
        font-family: sans-serif; transition: transform 0.2s;
    `;
    
    span.style.cssText = "color: #0078d4; margin-left: 8px; font-size: 13px; font-weight: 600;";
    span.textContent = initialText;
    span.id = "bing-rewards-status-text"; // 给个ID方便更新

    document.body.appendChild(div);
    return span;
}

// ================= 🚀 核心逻辑入口 (Plugin V3) =================

async function runLoop() {
    if (window.__bingRewardsRunning) {
        logInfo("已有任务循环在跑，跳过本次启动");
        return;
    }
    window.__bingRewardsRunning = true;
    logInfo("内容脚本已注入/启动", { url: location.href });

    try {
        while (true) {
            const data = await getStorage([
                'mrs_count_pc',
                'mrs_count_mobile',
                'mrs_stop',
                'mrs_stop_pc',
                'mrs_stop_mobile',
                'mrs_last_mode',
                'mrs_mode',
                'mrs_count'
            ]);

            if (stopRequested || data.mrs_stop) {
                requestStop({ reason: "存储标记停止" });
                updateStatus(getOrCreateStatus("⏹ 已停止"), "⏹ 已停止", "#d13438");
                await setUaMode('pc');
                break;
            }

            updateStopModeFromData(data);

            let pcCount = Number.isFinite(data.mrs_count_pc) ? data.mrs_count_pc : 0;
            let mobileCount = Number.isFinite(data.mrs_count_mobile) ? data.mrs_count_mobile : 0;

            if (pcCount === 0 && mobileCount === 0 && Number.isFinite(data.mrs_count) && data.mrs_count > 0) {
                if (data.mrs_mode === 'mobile') {
                    mobileCount = data.mrs_count;
                } else {
                    pcCount = data.mrs_count;
                }
                await setStorage({ 'mrs_count_pc': pcCount, 'mrs_count_mobile': mobileCount, 'mrs_count': 0 });
            }

            const nextMode = chooseNextMode(pcCount, mobileCount, data.mrs_last_mode);
            if (!nextMode) {
                logInfo("任务终止，次数已用完或已停止", { pcCount, mobileCount });
                updateStatus(document.getElementById("bing-rewards-status-text"), "✅ 任务完成", "green");
                await setUaMode('pc');
                break;
            }

            currentMode = nextMode;
            const modeText = nextMode === 'mobile' ? '📱手机模式' : '💻PC模式';
            const modeLabel = nextMode === 'mobile' ? '手机' : 'PC';

            await setUaMode(nextMode);

            let nextPcCount = pcCount;
            let nextMobileCount = mobileCount;
            if (nextMode === 'pc') nextPcCount = Math.max(pcCount - 1, 0);
            if (nextMode === 'mobile') nextMobileCount = Math.max(mobileCount - 1, 0);

            await setStorage({
                'mrs_count_pc': nextPcCount,
                'mrs_count_mobile': nextMobileCount,
                'mrs_last_mode': nextMode,
                'mrs_mode': nextMode
            });

            logInfo("读取到剩余次数并更新", {
                pcBefore: pcCount,
                mobileBefore: mobileCount,
                pcAfter: nextPcCount,
                mobileAfter: nextMobileCount,
                mode: nextMode
            });

            const queryStr = generateChineseQuery();

            const waitMs = getRandomInt(MIN_WAIT_MS, MAX_WAIT_MS);
            const waitSec = Math.round(waitMs / 1000);
            const statusSpan = getOrCreateStatus(`${modeText} | 模拟阅读 ${waitSec}s (PC${pcCount}/手机${mobileCount})`);

            let remainingTime = waitSec;
            let countdownInterval = setInterval(() => {
                if (shouldAbortCurrent()) {
                    clearInterval(countdownInterval);
                    return;
                }
                remainingTime--;
                if (remainingTime > 0) {
                    statusSpan.textContent = `${modeText} | 模拟阅读 ${remainingTime}s (PC${pcCount}/手机${mobileCount})`;
                } else {
                    clearInterval(countdownInterval);
                    updateStatus(statusSpan, `正在输入: ${queryStr}`, "green");
                }
            }, 1000);

            await simulateHumanScroll(waitMs);
            await maybeHoverResult();

            if (stopRequested) {
                clearInterval(countdownInterval);
                updateStatus(getOrCreateStatus("⏹ 已停止"), "⏹ 已停止", "#d13438");
                await setUaMode('pc');
                break;
            }

            if (stopMode[currentMode]) {
                clearInterval(countdownInterval);
                updateStatus(getOrCreateStatus("⏹ 已停止当前模式"), `⏹ 已停止${modeLabel}`, "#d13438");
                currentMode = null;
                await sleep(300);
                continue;
            }

            await sleep(500); // 缓冲

            clearInterval(countdownInterval);

            if (shouldAbortCurrent()) {
                updateStatus(getOrCreateStatus("⏹ 已停止当前模式"), `⏹ 已停止${modeLabel}`, "#d13438");
                currentMode = null;
                continue;
            }

            await typeAndSubmitSearch(queryStr);

            if (shouldAbortCurrent()) {
                updateStatus(getOrCreateStatus("⏹ 已停止当前模式"), `⏹ 已停止${modeLabel}`, "#d13438");
                currentMode = null;
                continue;
            }

            updateStatus(statusSpan, `✅ 完成搜索: ${queryStr}`, "green");
            logInfo("单次任务完成", {
                query: queryStr,
                remainingAfterThis: nextMode === 'pc' ? nextPcCount : nextMobileCount,
                mode: nextMode
            });

            await sleep(getRandomInt(1200, 2600));
        }
    } catch (err) {
        logError("运行出错", err);
        updateStatus(getOrCreateStatus("❌ 运行出错，任务已停止"), "❌ 运行出错，任务已停止", "#d13438");
    } finally {
        window.__bingRewardsRunning = false;
        currentMode = null;
    }
}

// 首次进入立即启动
if (shouldRun) {
    runLoop();
}

// 看门狗：如果循环意外退出且还有次数，尝试重启
if (shouldRun) {
    setInterval(async () => {
        try {
            const data = await getStorage(['mrs_count_pc', 'mrs_count_mobile', 'mrs_stop', 'mrs_stop_pc', 'mrs_stop_mobile', 'mrs_count', 'mrs_mode']);
            let pcCount = Number.isFinite(data.mrs_count_pc) ? data.mrs_count_pc : 0;
            let mobileCount = Number.isFinite(data.mrs_count_mobile) ? data.mrs_count_mobile : 0;

            if (pcCount === 0 && mobileCount === 0 && Number.isFinite(data.mrs_count) && data.mrs_count > 0) {
                if (data.mrs_mode === 'mobile') mobileCount = data.mrs_count;
                else pcCount = data.mrs_count;
            }

            const pcActive = pcCount > 0 && data.mrs_stop_pc !== true;
            const mobileActive = mobileCount > 0 && data.mrs_stop_mobile !== true;
            if (!data.mrs_stop && (pcActive || mobileActive) && !window.__bingRewardsRunning && !stopRequested) {
                logInfo("检测到未运行且仍有次数，尝试重启循环", { pcCount, mobileCount });
                runLoop();
            }
        } catch (err) {
            logError("看门狗读取存储失败", err);
        }
    }, 7000);
}

// 监听外部停止信号
if (shouldRun) {
    chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local') return;
        if (changes.mrs_stop && changes.mrs_stop.newValue === true) {
            requestStop({ reason: "mrs_stop=true" });
            updateStatus(getOrCreateStatus("⏹ 已停止"), "⏹ 已停止", "#d13438");
        }
        if (changes.mrs_stop && changes.mrs_stop.newValue === false) {
            stopRequested = false;
            logInfo("检测到重新启动信号 mrs_stop=false");
            runLoop();
        }
        if (changes.mrs_stop_pc) {
            stopMode.pc = changes.mrs_stop_pc.newValue === true;
        }
        if (changes.mrs_stop_mobile) {
            stopMode.mobile = changes.mrs_stop_mobile.newValue === true;
        }
        if ((changes.mrs_count_pc && changes.mrs_count_pc.newValue > 0) ||
            (changes.mrs_count_mobile && changes.mrs_count_mobile.newValue > 0)) {
            if (!window.__bingRewardsRunning && !stopRequested) {
                runLoop();
            }
        }
    });
}
