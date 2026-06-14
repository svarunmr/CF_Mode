console.log("[CF Mode] Background Service Worker Started");

chrome.runtime.onInstalled.addListener(() => {
    console.log("[CF Mode] Installed Successfully");
});