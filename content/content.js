(() => {
  console.log("=== CF MODE BUILD 001 ===");
  console.log("Loaded:", location.href);

  const LOG_PREFIX = "[CF Mode]";
  const FEATURE_ATTRIBUTE = "data-cfmode-feature";
  const HIDDEN_CLASS = "cfmode-hidden";
  const PROBLEM_PATH_PATTERN = /^\/problems\/[^/]+/;

  const state = {
    observer: null,
    scheduled: false,
    lastUrl: location.href,
    waitingLoggedForUrl: null,
    topicsFoundForUrl: null,
    topicsHiddenForUrl: null,
  };

  function log(message) {
    console.log(`${LOG_PREFIX} ${message}`);
  }

  function isProblemPage() {
    return PROBLEM_PATH_PATTERN.test(location.pathname);
  }

  // --- Core Utilities ---
  function hideByExactText(matcher, featureName) {
    console.log(
      `[CF Mode Debug] hideByExactText called for ${featureName} with matcher:`,
      matcher,
    );
    const candidates = document.body.querySelectorAll(
      'div, button, a, [role="button"]',
    );
    console.log(
      `[CF Mode Debug] Found ${candidates.length} candidates for ${featureName}`,
    );

    let visibleMatches = 0;
    for (let i = 0; i < candidates.length; i++) {
      const el = candidates[i];

      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;

      const text = el.textContent.trim();
      if (!text) continue;

      let isMatch = false;
      if (typeof matcher === "string") {
        isMatch = text === matcher;
      } else if (matcher instanceof RegExp) {
        isMatch = matcher.test(text);
      }

      if (isMatch) {
        visibleMatches++;
        // Prevent tagging child nodes if a parent container was already matched and hidden
        if (el.closest(`[${FEATURE_ATTRIBUTE}]`)) {
          continue;
        }

        if (!el.hasAttribute(FEATURE_ATTRIBUTE)) {
          el.setAttribute(FEATURE_ATTRIBUTE, featureName);
          el.classList.add(HIDDEN_CLASS);

          // Temporary runtime CSS check
          console.log(
            "CFMODE CSS DISPLAY:",
            getComputedStyle(document.querySelector(".cfmode-hidden")).display,
          );
        }
      }
    }
    console.log(
      `[CF Mode Debug] Visible matches for ${featureName}:`,
      visibleMatches,
    );
  }

  function restoreByFeatureName(featureName) {
    const elements = document.querySelectorAll(
      `[${FEATURE_ATTRIBUTE}="${featureName}"]`,
    );
    elements.forEach((el) => {
      el.classList.remove(HIDDEN_CLASS);
      el.removeAttribute(FEATURE_ATTRIBUTE);
    });
  }

  // --- Feature Implementations ---
  function replaceDifficultyWithRating() {
    const difficulties = ["Easy", "Medium", "Hard"];
    difficulties.forEach((diff) => {
      const xpath = `//*[text()="${diff}"]`;
      const elements = document.evaluate(
        xpath,
        document,
        null,
        XPathResult.UNORDERED_NODE_SNAPSHOT_TYPE,
        null,
      );
      for (let i = 0; i < elements.snapshotLength; i++) {
        const el = elements.snapshotItem(i);
        if (!el.hasAttribute(FEATURE_ATTRIBUTE)) {
          el.setAttribute(FEATURE_ATTRIBUTE, "replaceDifficulty");
          el.setAttribute("data-original-text", el.textContent);
          el.textContent = "1700";
        }
      }
    });
  }

  function restoreDifficulty() {
    const elements = document.querySelectorAll(
      `[${FEATURE_ATTRIBUTE}="replaceDifficulty"]`,
    );
    elements.forEach((el) => {
      if (el.hasAttribute("data-original-text")) {
        el.textContent = el.getAttribute("data-original-text");
        el.removeAttribute("data-original-text");
      }
      el.removeAttribute(FEATURE_ATTRIBUTE);
    });
  }

  function hideTopics() {
    console.log("[CF Mode Debug] hideTopics called");
    hideByExactText("Topics", "hideTopics");
  }
  function restoreTopics() {
    restoreByFeatureName("hideTopics");
  }

  function hideCompanies() {
    console.log("[CF Mode Debug] hideCompanies called");
    hideByExactText("Companies", "hideCompanies");
  }
  function restoreCompanies() {
    restoreByFeatureName("hideCompanies");
  }

  function hideHints() {
    console.log("[CF Mode Debug] hideHints called");
    hideByExactText(/^Hint(\s+\d+)?$/, "hideHints");
  }
  function restoreHints() {
    restoreByFeatureName("hideHints");
  }

  // --- Feature Registry ---
  const featureRegistry = [
    {
      settingKey: "replaceDifficulty",
      run: replaceDifficultyWithRating,
      restore: restoreDifficulty,
    },
    { settingKey: "hideTopics", run: hideTopics, restore: restoreTopics },
    {
      settingKey: "hideCompanies",
      run: hideCompanies,
      restore: restoreCompanies,
    },
    {
      settingKey: "hideHints",
      run: hideHints,
      restore: restoreHints,
    },
  ];

  // --- Core Engine ---
  let currentSettings = {};

  function applyFeatures() {
    if (!isProblemPage()) return;
    console.log(
      "[CF Mode Debug] applyFeatures running, currentSettings:",
      currentSettings,
    );
    featureRegistry.forEach((feature) => {
      console.log(
        `[CF Mode Debug] Feature ${feature.settingKey} is ${currentSettings[feature.settingKey] ? "ENABLED" : "DISABLED"}`,
      );
      if (currentSettings[feature.settingKey]) {
        feature.run();
      } else {
        feature.restore();
      }
    });
  }

  function onMutation() {
    if (state.lastUrl !== location.href) {
      state.lastUrl = location.href;
      // URL changed: React handles route change. We just let applyFeatures re-evaluate.
    }
    applyFeatures();
    state.scheduled = false;
  }

  // --- Initialization ---
  chrome.storage.sync.get(
    window.CFModeSettings.SETTINGS_KEYS,
    (settings) => {
      console.log("[CF Mode Debug] Storage loaded:", settings);
      currentSettings = { ...window.CFModeSettings.DEFAULT_SETTINGS, ...settings };
      console.log("[CF Mode Debug] Effective settings:", currentSettings);

      state.observer = new MutationObserver(() => {
        if (!state.scheduled) {
          state.scheduled = true;
          requestAnimationFrame(onMutation);
        }
      });

      state.observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
      });
      applyFeatures();
    },
  );

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "sync") {
      for (let [key, { newValue }] of Object.entries(changes)) {
        currentSettings[key] = newValue;
      }
      applyFeatures();
    }
  });
})();
