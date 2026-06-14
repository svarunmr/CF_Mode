(() => {
    const DEFAULT_SETTINGS = Object.freeze({
        hideTopics: true,
        hideHints: true,
        hideCompanies: true,
        replaceDifficulty: true,
        hideAcceptanceRate: true,
        blindMode: false,
    });

    const SETTINGS_KEYS = Object.freeze(Object.keys(DEFAULT_SETTINGS));

    function normalizeSettings(settings = {}) {
        return SETTINGS_KEYS.reduce((normalized, key) => {
            normalized[key] = typeof settings[key] === "boolean"
                ? settings[key]
                : DEFAULT_SETTINGS[key];

            return normalized;
        }, {});
    }

    async function getSettings() {
        const storedSettings = await chrome.storage.sync.get(DEFAULT_SETTINGS);
        return normalizeSettings(storedSettings);
    }

    async function setSetting(key, value) {
        if (!SETTINGS_KEYS.includes(key)) {
            throw new Error(`Unknown CF Mode setting: ${key}`);
        }

        await chrome.storage.sync.set({
            [key]: Boolean(value),
        });
    }

    function getChangedSettings(changes, areaName) {
        if (areaName !== "sync") {
            return null;
        }

        const changedValues = SETTINGS_KEYS.reduce((settings, key) => {
            if (changes[key]) {
                settings[key] = changes[key].newValue;
            }

            return settings;
        }, {});

        if (Object.keys(changedValues).length === 0) {
            return null;
        }

        return changedValues;
    }

    window.CFModeSettings = {
        DEFAULT_SETTINGS,
        SETTINGS_KEYS,
        getSettings,
        setSetting,
        normalizeSettings,
        getChangedSettings,
    };
})();
