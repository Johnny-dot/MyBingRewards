// Background worker to toggle UA rules for PC/mobile modes.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || message.type !== 'set-ua-mode') return;
  const enableMobile = message.mode === 'mobile';
  const update = enableMobile
    ? { enableRulesetIds: ['mobile_ua_rules'], disableRulesetIds: [] }
    : { enableRulesetIds: [], disableRulesetIds: ['mobile_ua_rules'] };

  chrome.declarativeNetRequest.updateEnabledRulesets(update, () => {
    if (chrome.runtime.lastError) {
      sendResponse({ ok: false, error: chrome.runtime.lastError.message });
      return;
    }
    sendResponse({ ok: true });
  });

  return true;
});
