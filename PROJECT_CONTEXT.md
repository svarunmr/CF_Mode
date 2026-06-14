# CF Mode

## Vision

CF Mode is a Chrome Extension for LeetCode that removes problem-solving bias by hiding metadata and distractions.

The goal is to make LeetCode feel closer to:

* Codeforces
* ICPC
* Online Assessments
* Technical Interviews

Instead of seeing:

[Medium] [Topics] [Companies] [Hint]

Users see:

[1700]

or a clean interface with distractions removed.

---

## Current Architecture

### Chrome Extension

Manifest V3

### Folder Structure

leetblind/
├── manifest.json
├── content/
├── popup/
├── background/
├── shared/
├── ratings/
└── assets/

---

## Implemented Features

### Extension Infrastructure

* Manifest V3
* Content script injection
* Popup UI
* Background service worker

### LeetCode Integration

* DOM access
* DOM modification
* React rerender support
* MutationObserver support
* SPA navigation support

### Difficulty Replacement

Current proof of concept:

Easy -> 1700
Medium -> 1700
Hard -> 1700

This will later be replaced by real ratings.

### Topics Hiding

Topics chip is automatically hidden.

Implementation uses:

* text matching
* MutationObserver
* SPA-safe rerender handling

### Settings System

Stored using:

chrome.storage.sync

Current settings:

{
hideTopics: true,
hideHints: true,
hideCompanies: true,
replaceDifficulty: true
}

### Feature Registry

Features are configuration-driven.

Example:

featureRegistry = [
{
settingKey: "replaceDifficulty",
run: replaceDifficultyWithRating,
restore: ...
},
{
settingKey: "hideTopics",
run: hideTopics,
restore: ...
}
];

---

## Current State

Working:

* Replace Difficulty
* Hide Topics
* Hide Hints
* Hide Companies
* Popup Settings
* Persistent Settings
* Live Updates
* Restore Support

Not Yet Implemented:

* Blind Mode
* Acceptance Rate Hiding
* Real Ratings Dataset
* Reveal Buttons
* Chrome Store Release

---

## Engineering Principles

* Avoid LeetCode generated class names
* Prefer semantic selectors
* Handle React rerenders
* Handle SPA navigation
* Use MutationObserver
* Keep features configuration-driven
* Minimize DOM scanning
* Build maintainable architecture

---

## Immediate Roadmap

Priority 1:

* Real LeetCode Ratings

Priority 2:

* Reveal Buttons

Priority 3:

* Chrome Web Store Release

---

## Instructions For AI Agent

Before modifying code:

1. Read the entire codebase.
2. Read PROJECT_CONTEXT.md.
3. Explain current architecture.
4. Explain intended change.
5. Identify risks.
6. Then implement.

Do not rewrite architecture without justification.
Preserve existing settings infrastructure.
Preserve feature registry design.
structure.
Preserve feature registry design.
