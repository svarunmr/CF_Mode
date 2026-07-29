# CF Mode — Competitive Mode for LeetCode

A Chrome extension that transforms LeetCode into a distraction-free, competition-style environment. Hide difficulty labels, topics, hints, companies, discussions, and acceptance rates — or replace difficulty with real **Codeforces-style ratings** so you can practice without bias.

---

## Why CF Mode?

When you see **"Easy"** or **"Hard"** before solving a problem, you unconsciously adjust your effort. CF Mode removes that bias:

| Without CF Mode | With CF Mode |
|---|---|
| **Easy** / **Medium** / **Hard** | **1612** (actual contest rating) |
| Topics: `Array`, `DP`, `Greedy` | *(hidden)* |
| Acceptance Rate: 70.55% | *(hidden)* |
| Hints available | *(hidden)* |
| Companies: Google, Meta | *(hidden)* |
| Discussion tab | *(hidden)* |

Now you approach every problem like you would in a **Codeforces contest**, an **ICPC round**, or a **real technical interview** — with zero metadata leaking the solution path.

---

## Features

| Feature | Description | Toggle |
|---|---|---|
| **Replace Difficulty** | Replaces Easy/Medium/Hard with the problem's actual contest rating (e.g. `1612`). Shows `?` for unrated problems. | ✅ On by default |
| **Hide Topics** | Hides the topic tags (Array, DP, Graph, etc.) that give away the approach. | ✅ On by default |
| **Hide Hints** | Hides the hints section so you can't peek. | ✅ On by default |
| **Hide Companies** | Hides the companies tag (Google, Meta, etc.). | ✅ On by default |
| **Hide Discussion** | Hides the problem discussion tab/link so you can't peek at community solutions. | ✅ On by default |
| **Hide Acceptance Rate** | Hides acceptance rate percentages from problem pages and lists. | ✅ On by default |
| **Hide Hardness Tag** | Completely hides the difficulty label instead of replacing it with a rating. | ⬜ Off by default |

All features can be toggled independently from the popup. Changes apply instantly — no page reload required.

---

## Works Everywhere on LeetCode

CF Mode is not limited to individual problem pages. It works across:

- `/problems/*` — Individual problem pages
- `/problemset` — The main problem set
- `/problem-list/*` — Curated problem lists (e.g. Blind 75, Neetcode 150)
- `/explore/*` — Explore cards such as Top Interview Questions
- `/studyplan/*` and `/study-plan/*` — Study plan pages
- `/tag/*` — Tag-filtered pages
- `/company/*` — Company-specific lists

Ratings, acceptance rate hiding, and all other features work consistently across all of these pages.

---

## Installation

### From Source (Developer Mode)

1. Clone or download this repository:
   ```bash
   git clone https://github.com/YOUR_USERNAME/leetblind.git
   ```
2. Open Chrome and go to `chrome://extensions/`.
3. Enable **Developer mode** (toggle in the top right).
4. Click **Load unpacked** and select the `leetblind` folder.
5. Navigate to any LeetCode problem page — CF Mode is active!

### From Chrome Web Store

*Coming soon.*

---

## How It Works

CF Mode uses a **MutationObserver** to watch for DOM changes on LeetCode pages. Because LeetCode is a React SPA (Single Page Application), the DOM is constantly being rebuilt. CF Mode handles this seamlessly:

1. **Ratings data** is bundled as a JSON file (`ratings/ratings.json`) containing real contest ratings for thousands of LeetCode problems.
2. On each DOM mutation, the extension scans for difficulty labels, topic chips, hint sections, company tags, discussion links, and acceptance rate elements.
3. Difficulty labels are replaced with the corresponding contest rating. If no rating exists for a problem, it displays `?`.
4. All other hideable elements are tagged with a data attribute and hidden via CSS (`display: none !important`).
5. When a feature is toggled off, the original content is cleanly restored.

### Architecture

```
leetblind/
├── manifest.json          # Chrome Extension Manifest V3
├── content/
│   ├── content.js         # Core logic — DOM scanning, feature registry, MutationObserver
│   └── content.css        # Hiding styles (.cfmode-hidden class)
├── popup/
│   ├── popup.html         # Extension popup UI
│   ├── popup.css          # Popup styling
│   └── popup.js           # Popup toggle logic
├── background/
│   └── background.js      # Service worker (install event)
├── shared/
│   └── settings.js        # Settings API (chrome.storage.sync)
├── ratings/
│   └── ratings.json       # Contest rating data for LeetCode problems
└── assets/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

### Feature Registry

Features are configuration-driven. Each feature registers itself with:

```js
{
  settingKey: "replaceDifficulty",   // Maps to chrome.storage.sync key
  run: replaceDifficultyWithRating,  // Called on each DOM mutation when enabled
  restore: restoreDifficulty         // Called when feature is toggled off
}
```

This makes adding new features straightforward — just define the setting key, the run function, and the restore function.

---

## Settings

Settings are persisted via `chrome.storage.sync` and survive browser restarts. Defaults:

```json
{
  "hideTopics": true,
  "hideHints": true,
  "hideCompanies": true,
  "hideDiscussion": true,
  "replaceDifficulty": true,
  "hideAcceptanceRate": true,
  "hideHardnessTag": false
}
```

---

## Ratings Data

Contest ratings are sourced from LeetCode contest data. The `ratings/ratings.json` file maps problem slugs to their contest ratings. Problems that have never appeared in a contest will show `?` instead of a rating number.

---

## Contributing

1. Fork this repository.
2. Create a feature branch: `git checkout -b feature/your-feature`.
3. Make your changes — **do not rewrite the core architecture without good reason**.
4. Commit: `git commit -m "Add your feature"`.
5. Push: `git push origin feature/your-feature`.
6. Open a Pull Request.

### Development Guidelines

- Avoid using LeetCode-generated CSS class names (they change frequently).
- Prefer semantic selectors and text-based matching.
- All features must handle React re-renders and SPA navigation.
- Use the `MutationObserver` pattern — do not use polling.
- Keep features configuration-driven via the Feature Registry.

---

## License

MIT

---

## Roadmap

- [ ] Chrome Web Store release
- [ ] Reveal buttons (click to temporarily show hidden content)
- [ ] Blind Mode (hide problem title and description)
- [ ] Dark/light theme for popup
- [ ] Rating color coding (green/yellow/red based on difficulty)
- [ ] Firefox support

---

*Built for competitive programmers who want to practice without spoilers.*
