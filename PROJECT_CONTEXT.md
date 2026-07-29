# CF Mode — Project Context

## Vision

CF Mode is a Chrome Extension for LeetCode that removes problem-solving bias by hiding metadata and distractions.

The goal is to make LeetCode feel closer to:

- Codeforces
- ICPC
- Online Assessments
- Technical Interviews

Instead of seeing:

```
[Medium] [Topics] [Companies] [Discussion] [Hint] [70.55% Acceptance]
```

Users see:

```
[1612]
```

or a clean interface with all distractions removed.

---

## Architecture

### Chrome Extension — Manifest V3

```
leetblind/
├── manifest.json           # Extension manifest (Manifest V3)
├── content/
│   ├── content.js          # Core logic — DOM scanning, feature registry, MutationObserver
│   └── content.css         # Hiding styles (.cfmode-hidden)
├── popup/
│   ├── popup.html          # Extension popup UI with toggle switches
│   ├── popup.css           # Popup styling
│   └── popup.js            # Popup toggle logic, reads/writes settings
├── background/
│   └── background.js       # Service worker (install event logging)
├── shared/
│   └── settings.js         # Settings API — chrome.storage.sync wrapper
├── ratings/
│   └── ratings.json        # Contest rating data keyed by problem slug
└── assets/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

### Page Coverage

The extension injects into all relevant LeetCode pages:

- `https://leetcode.com/problems/*` — Individual problem pages
- `https://leetcode.com/problemset*` — Main problem set
- `https://leetcode.com/problem-list/*` — Curated lists (Blind 75, etc.)
- `https://leetcode.com/explore/*` — Explore cards such as Top Interview Questions
- `https://leetcode.com/studyplan/*` and `https://leetcode.com/study-plan/*` — Study plans
- `https://leetcode.com/tag/*` — Tag-filtered listings
- `https://leetcode.com/company/*` — Company-specific listings

Page type is detected at runtime via `isProblemsetPage()` which uses regex matching against `location.pathname`.

---

## Implemented Features

### 1. Replace Difficulty (`replaceDifficulty`)

Replaces "Easy", "Medium", "Hard" (and abbreviated "Med.", "Med") labels with the problem's actual Codeforces-style contest rating.

- **Problem pages:** Extracts slug from URL, looks up rating in `ratings.json`.
- **Problem lists / problemset:** Finds each row's problem link, extracts slug, looks up individual rating.
- **Sidebar metrics:** Detects progress cards (containing `n/n` fractions) and replaces difficulty labels with `?` since they are not tied to a specific problem.
- **Unrated problems:** Displayed as `?`.

### 2. Hide Topics (`hideTopics`)

Hides the "Topics" chip and related topic tags (Array, DP, Graph, etc.) that reveal the solution approach.

### 3. Hide Hints (`hideHints`)

Hides the hint section on problem pages.

### 4. Hide Companies (`hideCompanies`)

Hides the "Companies" chip showing which companies have asked this problem.

### 5. Hide Discussion (`hideDiscussion`)

Hides the problem discussion tab/link so users cannot peek at community solutions while solving.

### 6. Hide Acceptance Rate (`hideAcceptanceRate`)

Hides acceptance rate percentages from both problem pages and problem list rows. Uses aggressive inline style hiding (`display: none !important`) to override LeetCode's React-managed styles.

### 7. Hide Hardness Tag (`hideHardnessTag`)

Completely hides the difficulty label instead of replacing it with a rating. Off by default — useful for users who want zero difficulty information.

---

## Settings System

Settings are stored and synced via `chrome.storage.sync`.

```js
DEFAULT_SETTINGS = {
  hideTopics: true,
  hideHints: true,
  hideCompanies: true,
  hideDiscussion: true,
  replaceDifficulty: true,
  hideAcceptanceRate: true,
  hideHardnessTag: false,
};
```

Settings are:
- Loaded on page load and on each `chrome.storage.onChanged` event.
- Applied instantly (no page reload required).
- Persisted across browser restarts.

---

## Feature Registry

All features are configuration-driven via a `featureRegistry` array:

```js
featureRegistry = [
  {
    settingKey: "replaceDifficulty",
    run: replaceDifficultyWithRating,
    restore: restoreDifficulty,
  },
  {
    settingKey: "hideTopics",
    run: hideTopics,
    restore: restoreTopics,
  },
  // ... etc
];
```

On each DOM mutation:
1. For each feature in the registry, check if its setting is enabled.
2. If enabled, call `run()`.
3. If disabled (toggled off), call `restore()` to clean up.

---

## Key Technical Details

### DOM Scanning Strategy

- **No CSS class selectors.** LeetCode class names are generated and change frequently.
- **Text-based matching.** Difficulty labels are found by scanning for elements whose `textContent` is exactly "Easy", "Medium", "Hard", "Med.", or "Med".
- **`data-original-text` attribute.** Once a difficulty element is modified, the original text is stored so it can be restored later.
- **`data-cfmode-feature` attribute.** Tags elements managed by a specific feature for clean restoration.

### SPA Navigation Handling

- LeetCode is a React SPA. Page changes don't trigger full reloads.
- A `MutationObserver` on `document.body` detects DOM changes.
- Mutations are debounced to avoid excessive processing during React re-renders.

### Problem Link Resolution

For problem lists, the extension must associate each difficulty label with the correct problem link:

1. Walk up the DOM from the difficulty element.
2. Look for `a[href*="/problems/"]` links in parent containers.
3. Use `compareDocumentPosition()` to find the link closest to (and preceding) the difficulty element.
4. A heuristic detects sidebar progress cards (containing `\d+/\d+` fractions) and prevents them from being treated as problem rows.

### Rating Lookup

- `ratings.json` maps problem slugs to contest ratings.
- If a slug has no rating entry, the display shows `?`.
- The page-level rating is never used as a fallback for list rows — each row must have its own independent lookup.

---

## Engineering Principles

- Avoid LeetCode-generated class names.
- Prefer semantic selectors and text-based matching.
- Handle React re-renders gracefully.
- Handle SPA navigation (URL changes without page reload).
- Use MutationObserver — never poll.
- Keep features configuration-driven via the Feature Registry.
- Minimize DOM scanning — skip already-managed elements.
- Build maintainable, modular architecture.

---

## Roadmap

- [ ] Chrome Web Store release
- [ ] Reveal buttons (click to temporarily show hidden content)
- [ ] Blind Mode (hide problem title and description)
- [ ] Dark/light theme for popup
- [ ] Rating color coding (green/yellow/red based on rating range)
- [ ] Firefox support

---

## Instructions for AI Agents

Before modifying code:

1. Read the entire codebase.
2. Read `PROJECT_CONTEXT.md` (this file).
3. Explain the current architecture.
4. Explain the intended change and identify risks.
5. Then implement.

**Do not rewrite architecture without justification.**
Preserve the existing settings infrastructure.
Preserve the Feature Registry design.
