document.addEventListener("DOMContentLoaded", async () => {
    const form = document.querySelector("#settingsForm");
    const checkboxes = Array.from(document.querySelectorAll("[data-setting-key]"));

    function setBusy(isBusy) {
        form.setAttribute("aria-busy", String(isBusy));
        checkboxes.forEach((checkbox) => {
            checkbox.disabled = isBusy;
        });
    }

    function renderSettings(settings) {
        checkboxes.forEach((checkbox) => {
            const key = checkbox.dataset.settingKey;
            checkbox.checked = Boolean(settings[key]);
        });
    }

    async function init() {
        console.log("[CF Mode] Popup Opened");
        setBusy(true);

        try {
            const settings = await window.CFModeSettings.getSettings();
            renderSettings(settings);
        } catch (error) {
            console.error("[CF Mode] Failed to load settings", error);
        } finally {
            setBusy(false);
        }
    }

    checkboxes.forEach((checkbox) => {
        checkbox.addEventListener("change", async () => {
            const key = checkbox.dataset.settingKey;

            try {
                await window.CFModeSettings.setSetting(key, checkbox.checked);
            } catch (error) {
                console.error("[CF Mode] Failed to save setting", error);
                const settings = await window.CFModeSettings.getSettings();
                renderSettings(settings);
            }
        });
    });

    chrome.storage.onChanged.addListener((changes, areaName) => {
        const changedSettings = window.CFModeSettings.getChangedSettings(changes, areaName);

        if (changedSettings) {
            checkboxes.forEach((checkbox) => {
                const key = checkbox.dataset.settingKey;

                if (Object.prototype.hasOwnProperty.call(changedSettings, key)) {
                    checkbox.checked = Boolean(changedSettings[key]);
                }
            });
        }
    });

    await init();
});
