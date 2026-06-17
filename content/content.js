(() => {
  console.log("=== CF MODE BUILD 001 ===");
  console.log("Loaded:", location.href);

  const LOG_PREFIX = "[CF Mode]";
  const FEATURE_ATTRIBUTE = "data-cfmode-feature";
  const HIDDEN_BY_ATTRIBUTE = "data-cfmode-hidden-by";
  const HIDDEN_CLASS = "cfmode-hidden";
  const PROBLEM_PATH_PATTERN = /^\/problems\/[^/]+/;

  window.__cfObserverCount = 0;
  window.__cfApplyFeaturesCount = 0;
  window.__cfDifficultyReplaceCount = 0;

  setTimeout(() => {
    const managedNodes = document.querySelectorAll(
      `[${FEATURE_ATTRIBUTE}="replaceDifficulty"]`,
    ).length;
    console.log("=== 30 SEC METRICS ===");
    console.log("observer count:", window.__cfObserverCount);
    console.log("applyFeatures count:", window.__cfApplyFeaturesCount);
    console.log(
      "replaceDifficultyWithRating count:",
      window.__cfDifficultyReplaceCount,
    );
    console.log("current URL:", location.href);
    console.log("last processed slug:", state.lastProblemSlug);
    console.log("managed difficulty nodes:", managedNodes);
    console.log("======================");
  }, 30000);

  const state = {
    observer: null,
    scheduled: false,
    lastUrl: location.href,
    lastProblemSlug: null,
    lastLoggedProblemSlug: null,
    waitingLoggedForUrl: null,
    topicsFoundForUrl: null,
    topicsHiddenForUrl: null,
  };

  let ratingsMap = null;

  function getSlug() {
    const match = location.pathname.match(/^\/problems\/([^/]+)/);
    return match ? match[1] : null;
  }

  function getRatingForSlug(slug) {
    if (!slug || !ratingsMap) return null;

    const rating = ratingsMap[slug];
    return rating === 0 || rating ? rating : null;
  }

  function getRatingsMapSize() {
    return ratingsMap ? Object.keys(ratingsMap).length : 0;
  }

  function getProblemSlugFromLink(link) {
    const href = link?.getAttribute("href") || link?.href || "";
    const match = href.match(/\/problems\/([^/?#]+)/);
    return match ? match[1] : null;
  }

  function findDifficultyTextElements(root) {
    const difficulties = ["Easy", "Medium", "Hard", "Med.", "Med"];
    const elements = [];
    const seen = new Set();
    
    // First, pick up elements we already replaced
    const replacedElements = Array.from(root.querySelectorAll('[data-original-text]'));
    replacedElements.forEach((el) => {
      const originalText = el.getAttribute("data-original-text").trim();
      if (difficulties.includes(originalText)) {
        seen.add(el);
        elements.push(el);
      }
    });

    const allElements = root.querySelectorAll('*');
    for (const el of allElements) {
      if (el.children.length > 5) continue; // Only check deep leaves
      
      const text = el.textContent.trim();
      if (difficulties.includes(text)) {
        if (!seen.has(el)) {
          seen.add(el);
          elements.push(el);
        }
      }
    }
    
    return elements;
  }

  function isVisibleElement(el) {
    if (!(el instanceof HTMLElement)) {
      return false;
    }

    return true; // Bypass layout checks to prevent race conditions with React rendering
  }

  function findProblemsetRows() {
    const roleRows = Array.from(document.querySelectorAll('div[role="row"]'));

    if (roleRows.length > 0) {
      return roleRows;
    }

    const links = Array.from(
      document.querySelectorAll('a[href*="/problems/"]'),
    );
    const rows = new Set();

    links.forEach((link) => {
      let candidate = link.parentElement;
      let depth = 0;

      while (candidate && candidate !== document.body && depth < 25) {
        const problemLinks = candidate.querySelectorAll(
          'a[href*="/problems/"]',
        );

        if (problemLinks.length > 5) {
          break; // Stop searching if we hit a list container
        }

        const difficultyElements = findDifficultyTextElements(candidate);

        if (problemLinks.length >= 1 && difficultyElements.length >= 1) {
          rows.add(candidate);
          break;
        }

        candidate = candidate.parentElement;
        depth++;
      }
    });

    return Array.from(rows);
  }

  function getBestProblemLink(container) {
    const links = Array.from(
      container.querySelectorAll('a[href*="/problems/"]'),
    );

    if (links.length === 0 || links.length > 5) {
      return null;
    }

    return links.find((link) => {
      const href = link.getAttribute("href") || link.href || "";
      return (
        link.textContent.trim().length > 0 &&
        !href.includes("/solution") &&
        !href.includes("/editorial")
      );
    }) || links[0] || null;
  }

  function findProblemContainerForElement(element) {
    let candidate = element.parentElement;
    let depth = 0;

    while (candidate && candidate !== document.body && depth < 25) {
      if (getBestProblemLink(candidate)) {
        return candidate;
      }

      candidate = candidate.parentElement;
      depth++;
    }

    return null;
  }

  function findPercentageElements(root) {
    const elements = [];
    const seen = new Set();

    const allElements = root.querySelectorAll('*');
    for (const el of allElements) {
      if (el.children.length > 5) continue; // Optimization: only check deep leaves

      // Remove all non-numeric characters to reliably extract percentage
      // even if there's hidden text like `<span class="sr-only">Acceptance</span>`
      const text = el.textContent.replace(/[^0-9.%]/g, '');
      if (/^\d+(?:\.\d+)?%$/.test(text)) {
        if (!seen.has(el)) {
          seen.add(el);
          elements.push(el);
        }
      }
    }

    return elements;
  }

  function isSkippablePercentageElement(el) {
    if (!isVisibleElement(el)) {
      return true;
    }

    if (el.closest("button, nav, header, footer")) {
      return true;
    }

    return false;
  }

  function getProblemLinkForElement(element) {
    // Heuristic to detect sidebar progress cards: they display fractions like 63/97
    let checkParent = element.parentElement;
    let checkDepth = 0;
    while (checkParent && checkDepth < 3) {
      if (/\d+\/\d+/.test(checkParent.textContent)) {
        return null; // This is a progress metric, not a problem list row
      }
      checkParent = checkParent.parentElement;
      checkDepth++;
    }

    let candidate = element.parentElement;
    let depth = 0;

    while (candidate && candidate !== document.body && depth < 25) {
      const allLinks = Array.from(candidate.querySelectorAll('a[href*="/problems/"]'));

      const links = allLinks.filter((link) => {
        const href = link.getAttribute("href") || link.href || "";
        return (
          link.textContent.trim().length > 0 &&
          !href.includes("/solution") &&
          !href.includes("/editorial")
        );
      });

      if (links.length === 1) {
        return links[0];
      }

      if (links.length > 1) {
        const precedingLinks = links.filter((link) => {
          return Boolean(link.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING);
        });

        if (precedingLinks.length > 0) {
          return precedingLinks[precedingLinks.length - 1];
        }

        return links[0];
      }

      candidate = candidate.parentElement;
      depth++;
    }

    return null;
  }

  function log(message) {
    console.log(`${LOG_PREFIX} ${message}`);
  }

  function isProblemPage() {
    return PROBLEM_PATH_PATTERN.test(location.pathname);
  }

  function isProblemsetPage() {
    return /^\/(problemset|problem-list|study-plan|tag|company)/.test(window.location.pathname);
  }

  // --- Core Utilities ---
  function hideByExactText(matcher, featureName) {
    const candidates = document.body.querySelectorAll(
      'div, button, a, [role="button"]',
    );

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
        // Prevent tagging child nodes if a parent container was already matched and hidden
        if (el.closest(`[${FEATURE_ATTRIBUTE}]`)) {
          continue;
        }

        if (!el.hasAttribute(FEATURE_ATTRIBUTE)) {
          el.setAttribute(FEATURE_ATTRIBUTE, featureName);
          el.classList.add(HIDDEN_CLASS);
        }
      }
    }
  }

  function hideElementForFeature(el, featureName) {
    if (!el || el.hasAttribute(FEATURE_ATTRIBUTE)) {
      return false;
    }

    el.setAttribute(FEATURE_ATTRIBUTE, featureName);
    el.classList.add(HIDDEN_CLASS);
    el.style.setProperty("display", "none", "important");
    el.style.setProperty("visibility", "hidden", "important");
    el.style.setProperty("opacity", "0", "important");
    console.log(
      "[CF Debug] DOM elements modified",
      featureName,
      el.textContent.trim(),
    );
    return true;
  }

  function restoreByFeatureName(featureName) {
    const elements = document.querySelectorAll(
      `[${FEATURE_ATTRIBUTE}="${featureName}"]`,
    );
    elements.forEach((el) => {
      el.classList.remove(HIDDEN_CLASS);
      el.removeAttribute(FEATURE_ATTRIBUTE);
      el.style.removeProperty("display");
      el.style.removeProperty("visibility");
      el.style.removeProperty("opacity");
    });
  }

  function findAcceptanceElements() {
    const results = [];
    const seen = new Set();
    const walk = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
      null,
      false,
    );
    let node;

    while ((node = walk.nextNode())) {
      const text = node.nodeValue.trim();

      if (text !== "Acceptance" && text !== "Acceptance Rate") {
        continue;
      }

      const label = node.parentElement;
      if (!label) {
        continue;
      }

      let candidate = label;
      let depth = 0;
      let foundAcceptanceValue = false;

      while (candidate && candidate !== document.body && depth < 5) {
        const candidateText = candidate.textContent.trim();
        const hasAcceptanceLabel = /\bAcceptance(?: Rate)?\b/.test(
          candidateText,
        );
        const hasPercentValue = /\d+(?:\.\d+)?%/.test(candidateText);

        if (hasAcceptanceLabel && hasPercentValue) {
          foundAcceptanceValue = true;
          break;
        }

        candidate = candidate.parentElement;
        depth++;
      }

      if (!foundAcceptanceValue) {
        continue;
      }

      const target =
        candidate && candidate !== document.body ? candidate : label;

      if (!seen.has(target)) {
        seen.add(target);
        results.push(target);
      }
    }

    findPercentageElements(document.body).forEach((percentageEl) => {
      if (!isSkippablePercentageElement(percentageEl) && !seen.has(percentageEl)) {
        seen.add(percentageEl);
        results.push(percentageEl);
      }
    });

    return results;
  }

  function applyDifficultyReplacement(el, rating, context) {
    if (!isVisibleElement(el)) {
      console.log(
        "[CF Debug] replacement skipped",
        context,
        "reason skipped:",
        "element not visible",
      );
      return false;
    }

    const currentFeature = el.getAttribute(FEATURE_ATTRIBUTE);

    if (currentFeature && currentFeature !== "replaceDifficulty") {
      console.log(
        "[CF Debug] replacement skipped",
        context,
        "reason skipped:",
        `owned by ${currentFeature}`,
      );
      return false;
    }

    if (!el.hasAttribute("data-original-text")) {
      el.setAttribute("data-original-text", el.textContent.trim());
    }

    el.setAttribute(FEATURE_ATTRIBUTE, "replaceDifficulty");
    // Store the context (which problem this rating belongs to) for later reference
    el.setAttribute("data-problem-context", context);
    el.textContent = rating;
    console.log("[CF Debug] replacement applied", context, "rating:", rating);
    return true;
  }

  function replaceDifficultyFromListingDifficultyElements() {
    const difficultyElements = findDifficultyTextElements(document.body).filter((el) => {
      const originalText = el.getAttribute("data-original-text");
      const currentText = el.textContent.trim();
      return ["Easy", "Medium", "Hard", "Med.", "Med"].includes(originalText || currentText);
    });
    let appliedCount = 0;

    console.log("[CF Debug] listing difficulty elements detected", difficultyElements.length);

    difficultyElements.forEach((diffEl, index) => {
      const link = getProblemLinkForElement(diffEl);
      const slug = getProblemSlugFromLink(link);
      const rating = getRatingForSlug(slug);

      console.log("[CF Debug] listing row slug", slug);
      console.log("[CF Debug] listing row rating", rating);

      if (!slug) {
        console.log("[CF Debug] replacement skipped (missing slug), using '?'", `listing:${index}`);
        if (applyDifficultyReplacement(diffEl, "?", `listing:unknown_${index}`)) {
          appliedCount++;
        }
        return;
      }

      const displayRating = rating !== null ? rating : "?";

      if (applyDifficultyReplacement(diffEl, displayRating, `listing:${slug}`)) {
        appliedCount++;
      }
    });

    console.log("[CF Debug] listing replacements applied", appliedCount);
  }

  // --- Feature Implementations ---
  function replaceDifficultyWithRating() {
    window.__cfDifficultyReplaceCount++;
    if (!ratingsMap) return; // Wait for ratings to load
    restoreHardnessTag(false);

    if (isProblemsetPage()) {
      // 1. Identify virtualized rows dynamically without relying on brittle inner classes
      const rows = findProblemsetRows();

      console.log(`[CF Debug] Found ${rows.length} problemset rows`);

      let visibleCount = 0;

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];

        // 2. Find the anchor to extract the slug
        const linksInRow = Array.from(
          row.querySelectorAll('a[href*="/problems/"]'),
        );

        console.log(
          `[CF Debug Row ${i}] Found ${linksInRow.length} links in row`,
        );

        // LeetCode rows might have solution links or other generic links.
        // The main problem link usually exactly matches /problems/slug/
        let link = null;
        for (const l of linksInRow) {
          const href = l.getAttribute("href") || l.href || "";
          const text = l.textContent.trim();
          console.log(
            `[CF Debug Row ${i}]   Link: href="${href}", text="${text}"`,
          );

          // Check if the link has text and does not contain /solution/ or /editorial/
          if (
            text.length > 0 &&
            !href.includes("/solution") &&
            !href.includes("/editorial")
          ) {
            link = l;
            console.log(`[CF Debug Row ${i}]   ✓ Selected this link`);
            break;
          }
        }

        // Fallback to first text-containing link if none matched the strict criteria
        if (!link) {
          for (const l of linksInRow) {
            if (l.textContent.trim().length > 0) {
              link = l;
              console.log(
                `[CF Debug Row ${i}]   Selected first text-containing link (fallback)`,
              );
              break;
            }
          }
        }

        // Absolute fallback
        if (!link && linksInRow.length > 0) {
          link = linksInRow[0];
          console.log(
            `[CF Debug Row ${i}]   Selected first link (absolute fallback)`,
          );
        }

        if (!link) {
          console.log(`[CF Debug Row ${i}]   No link found, skipping row`);
          continue;
        }

        const href = link.getAttribute("href") || link.href || "";
        const rowSlug = getProblemSlugFromLink(link);
        const rowRating = getRatingForSlug(rowSlug);

        console.log(
          `[CF Debug Row ${i}] href="${href}" -> slug="${rowSlug}" -> rating=${rowRating}`,
        );

        if (rowSlug) {
          const displayRating = rowRating !== null ? rowRating : "?";
          // 3. Robustly find the difficulty element using exact text matching via TreeWalker
          const difficultyElements = findDifficultyTextElements(row);

          // Only log and process if there are unmanaged elements
          const unmanagedCount = difficultyElements.filter(
            (el) => !el.hasAttribute(FEATURE_ATTRIBUTE),
          ).length;

          if (unmanagedCount > 0) {
            if (isVisibleElement(row) && visibleCount < 20) {
              console.log(`[CF Debug] row ${i}`);
              // Provide snippet of the row HTML
              const snippet = row.outerHTML
                ? row.outerHTML.substring(0, 200)
                : "";
              console.log(`row HTML snippet: ${snippet}...`);

              const allLinksInfo = linksInRow.map((l) => {
                const h = l.getAttribute("href") || l.href || "";
                const t = l.textContent.trim();
                return `[href: ${h}, text: "${t}"]`;
              });
              console.log(`all problem links: ${allLinksInfo.join(", ")}`);

              console.log(`chosen link: ${link.textContent.trim()}`);
              console.log(`chosen href: ${href}`);
              console.log(`extracted slug: ${rowSlug}`);
              console.log(`rating: ${rowRating}`);

              console.log(`${rowSlug} -> ${rowRating}`);
              visibleCount++;
            }

            difficultyElements.forEach((diffEl) => {
              applyDifficultyReplacement(
                diffEl,
                displayRating,
                `problemset:${rowSlug}`,
              );
            });
          }
        }
      }
      replaceDifficultyFromListingDifficultyElements();
      return;
    }

    const slug = getSlug();
    const rating = getRatingForSlug(slug);

    // Page-level throttle: Check if we actually have work to do
    const difficultyElements = findDifficultyTextElements(document.body).filter(
      (el) => {
        const originalText = el.getAttribute("data-original-text");
        const currentText = el.textContent.trim();
        return ["Easy", "Medium", "Hard", "Med."].includes(
          originalText || currentText,
        );
      },
    );

    const unmanagedDifficulties = difficultyElements.filter(
      (el) => !el.hasAttribute(FEATURE_ATTRIBUTE),
    );

    // Only log once per unique slug or if new elements appeared
    if (
      state.lastLoggedProblemSlug !== slug ||
      unmanagedDifficulties.length > 0
    ) {
      console.log("[CF Debug] page URL:", location.href);
      console.log("[CF Debug] slug:", slug);
      console.log("[CF Debug] lookup key:", slug);
      console.log("[CF Debug] rating value:", rating);
      console.log(
        "[CF Debug] whether value came from cache:",
        ratingsMap !== null,
      );
      console.log("[CF Debug] whether value came from fallback:", false); // We don't have a fallback mechanism right now, it returns null
      state.lastLoggedProblemSlug = slug;
    }

    if (slug && state.lastProblemSlug && state.lastProblemSlug !== slug) {
      restoreDifficulty();
    }

    state.lastProblemSlug = slug;

    const pageDisplayRating = rating !== null ? rating : "?";

    // --- PROBLEM PAGE PROCESSING ---
    // Key Fix: Do not reuse page rating for every element.
    // Each difficulty element must have its own slug looked up independently.

    // 1. Update previously managed difficulty elements ONLY if they belong to the CURRENT problem page
    // (This is for when page slug changes and we need to update the main problem's difficulty)
    const mainProblemDifficultyElements = [];

    // The main problem's difficulty is typically near the top in the problem statement
    // We need to be careful not to include related problems here
    // For now, we'll assume difficulty elements within the first visible problem container
    // or those that appear before any problem link rows are the main problem

    // 2. Find related problems and process each one individually
    let relatedProblemsProcessed = 0;

    if (unmanagedDifficulties.length > 0) {
      console.log(
        `[CF Debug] problem page: processing ${unmanagedDifficulties.length} unmanaged difficulty elements`,
      );
      console.log(`[CF Debug] page slug: ${slug}, page rating: ${rating}`);

      // For each unmanaged difficulty element, find its associated problem link
      unmanagedDifficulties.forEach((diffEl, diffIndex) => {
        // Strategy: Find the problem link that's in the same row/immediate container as this difficulty element.
        // We need to find the CORRECT link for THIS difficulty, not just any link in an ancestor.
        let nearestLink = null;

        // First, try the immediate parent and siblings
        let currentParent = diffEl.parentElement;
        if (currentParent) {
          const parentLinks = Array.from(
            currentParent.querySelectorAll('a[href*="/problems/"]'),
          ).filter((link) => {
            const href = link.getAttribute("href") || link.href || "";
            return (
              !href.includes("/solution") &&
              !href.includes("/editorial") &&
              link.textContent.trim().length > 0
            );
          });

          if (parentLinks.length > 0) {
            nearestLink = parentLinks[0];
            console.log(
              `[CF Debug LINK SEARCH] Found link in immediate parent: ${nearestLink.href} for diffEl ${diffIndex}`,
            );
          }
        }

        // If not found in immediate parent, search upward but look for links that appear BEFORE the difficulty element
        if (!nearestLink) {
          let searchRoot = diffEl.parentElement;
          let searchDepth = 0;

          while (searchRoot && searchDepth < 6 && !nearestLink) {
            const allProblemLinks = Array.from(
              searchRoot.querySelectorAll('a[href*="/problems/"]'),
            ).filter((link) => {
              const href = link.getAttribute("href") || link.href || "";
              return (
                !href.includes("/solution") &&
                !href.includes("/editorial") &&
                link.textContent.trim().length > 0
              );
            });

            if (allProblemLinks.length > 0) {
              // Find links that appear before this difficulty element in DOM order
              // This helps us find the right link even in a table with multiple rows
              let linksBeforeDiffEl = [];
              for (const link of allProblemLinks) {
                // Check if link comes before diffEl in DOM order
                const comparison = link.compareDocumentPosition(diffEl);
                if (comparison & Node.DOCUMENT_POSITION_FOLLOWING) {
                  // link comes BEFORE diffEl
                  linksBeforeDiffEl.push(link);
                }
              }

              // If we found links before the difficulty, take the LAST one (closest to difficulty)
              if (linksBeforeDiffEl.length > 0) {
                nearestLink = linksBeforeDiffEl[linksBeforeDiffEl.length - 1];
                console.log(
                  `[CF Debug LINK SEARCH] Found link before diffEl at depth ${searchDepth}: ${nearestLink.href} for diffEl ${diffIndex}`,
                );
              } else if (allProblemLinks.length > 0) {
                // Fallback: if no link before, take the first one
                nearestLink = allProblemLinks[0];
                console.log(
                  `[CF Debug LINK SEARCH] Found link (fallback) at depth ${searchDepth}: ${nearestLink.href} for diffEl ${diffIndex}`,
                );
              }
            }

            searchRoot = searchRoot.parentElement;
            searchDepth++;
          }
        }

        if (!nearestLink) {
          console.log(
            `[CF Debug LINK SEARCH] No link found for diffEl ${diffIndex}`,
          );
        }

        let effectiveSlug = null;
        let effectiveRating = null;

        // If we found an associated link, extract slug and rating from IT (not from page)
        if (nearestLink) {
          const linkedSlug = getProblemSlugFromLink(nearestLink);
          console.log(
            `[CF Debug LINK SEARCH] nearestLink href: ${nearestLink.href}, extracted linkedSlug: ${linkedSlug}`,
          );

          if (linkedSlug && linkedSlug !== slug) {
            // This is a related problem (different slug)
            const linkedRating = getRatingForSlug(linkedSlug);
            console.log(
              `[CF Debug LINK SEARCH] linkedSlug ${linkedSlug} != pageSlug ${slug}, getRatingForSlug returned: ${linkedRating}`,
            );

            effectiveSlug = linkedSlug;
            effectiveRating = linkedRating !== null ? linkedRating : "?";
            relatedProblemsProcessed++;

            console.log(
              `[CF Debug] related problem found | index: ${diffIndex} | row slug: ${linkedSlug} | row rating: ${linkedRating} | page slug: ${slug} | page rating: ${rating}`,
            );
          } else if (linkedSlug === slug) {
            // This difficulty belongs to the main problem
            effectiveSlug = slug;
            effectiveRating = pageDisplayRating;
            mainProblemDifficultyElements.push(diffEl);
            console.log(
              `[CF Debug] main problem difficulty | index: ${diffIndex} | slug: ${slug} | rating: ${rating}`,
            );
          } else {
            // Found a link, but couldn't parse slug. It's a row, but unknown.
            effectiveSlug = "unknown";
            effectiveRating = "?";
            console.log(
              `[CF Debug LINK SEARCH] linkedSlug is null, cannot parse slug`,
            );
          }
        } else {
          // No link found - assume this is for the main problem
          if (mainProblemDifficultyElements.length === 0) {
            effectiveSlug = slug;
            effectiveRating = pageDisplayRating;
            mainProblemDifficultyElements.push(diffEl);
            console.log(
              `[CF Debug] main problem difficulty (no link found) | index: ${diffIndex} | slug: ${slug} | rating: ${rating}`,
            );
          } else {
            console.log(`[CF Debug] replacing stray label with ? | index: ${diffIndex}`);
            effectiveSlug = "unknown";
            effectiveRating = "?";
          }
        }

        // === DIAGNOSTIC LOGGING ===
        const rowHref = nearestLink
          ? nearestLink.getAttribute("href") || nearestLink.href || ""
          : "NO_LINK";
        console.log(
          `[CF Debug ROW] pageSlug: ${slug}, pageRating: ${rating}, rowIndex: ${diffIndex}, rowHref: ${rowHref}, rowSlug: ${effectiveSlug}, rowRating: ${effectiveRating}`,
        );

        // Apply the CORRECT rating for this specific element
        applyDifficultyReplacement(
          diffEl,
          effectiveRating,
          `problem:${effectiveSlug}`,
        );
      });

      if (relatedProblemsProcessed > 0) {
        console.log(
          `[CF Debug] processed ${relatedProblemsProcessed} related problems individually`,
        );
      }
    }

    // 3. Update previously managed difficulty elements
    // Only update managed elements that still belong to the current page
    document
      .querySelectorAll(`[${FEATURE_ATTRIBUTE}="replaceDifficulty"]`)
      .forEach((el) => {
        const originalText = el.getAttribute("data-original-text");

        if (!["Easy", "Medium", "Hard", "Med."].includes(originalText)) {
          return;
        }

        // Only update if this element belongs to the main problem page
        // Check the stored context to see which problem this was for
        const storedContext = el.getAttribute("data-problem-context") || "";

        if (storedContext.startsWith(`problem:${slug}`)) {
          // This element belongs to the current page's main problem, update it
          el.textContent = rating;
          el.setAttribute("data-problem-context", `problem:${slug}`);
        }
        // Elements for related problems keep their individual ratings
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
      el.removeAttribute("data-problem-context");
    });
  }

  function hideTopics() {
    hideByExactText("Topics", "hideTopics");
  }
  function restoreTopics() {
    restoreByFeatureName("hideTopics");
  }

  function hideCompanies() {
    hideByExactText("Companies", "hideCompanies");
  }
  function restoreCompanies() {
    restoreByFeatureName("hideCompanies");
  }

  function hideHints() {
    hideByExactText(/^Hint(\s+\d+)?$/, "hideHints");
  }
  function restoreHints() {
    restoreByFeatureName("hideHints");
  }

  function hideAcceptanceRate() {
    const elements = findAcceptanceElements();

    // Only log if there's an actual unmanaged element to process to prevent observer loop spam
    const unmanagedCount = elements.filter(
      (el) => (
        el.getAttribute(FEATURE_ATTRIBUTE) !== "hideAcceptanceRate" &&
        el.getAttribute(HIDDEN_BY_ATTRIBUTE) !== "hideAcceptanceRate"
      ),
    ).length;

    if (unmanagedCount > 0) {
      console.log("[CF Debug] feature activation", "hideAcceptanceRate");
      console.log(
        "[CF Debug] hideAcceptanceRate detected unmanaged elements",
        unmanagedCount,
      );

      elements.forEach((el) => {
        if (hideElementForFeature(el, "hideAcceptanceRate")) {
          console.log("[CF Debug] acceptance hidden", el.textContent.trim());
        }
      });
    }
  }

  function restoreAcceptanceRate() {
    const elements = document.querySelectorAll(
      `[${FEATURE_ATTRIBUTE}="hideAcceptanceRate"], [${HIDDEN_BY_ATTRIBUTE}="hideAcceptanceRate"]`,
    );
    console.log("[CF Debug] feature deactivation", "hideAcceptanceRate");
    console.log(
      "[CF Debug] hideAcceptanceRate elements to restore",
      elements.length,
    );

    elements.forEach((el) => {
      el.classList.remove(HIDDEN_CLASS);
      el.removeAttribute(FEATURE_ATTRIBUTE);
      el.removeAttribute(HIDDEN_BY_ATTRIBUTE);
      el.style.removeProperty("display");
      el.style.removeProperty("visibility");
      el.style.removeProperty("opacity");
      console.log(
        "[CF Debug] DOM elements restored",
        "hideAcceptanceRate",
        el.textContent.trim(),
      );
      console.log("[CF Debug] acceptance restored", el.textContent.trim());
    });
  }

  function hideHardnessTag() {
    // Hide all difficulty badge elements
    // This hides original difficulty text only. Numeric ratings created by
    // replaceDifficulty should remain visible.

    const elements = [];

    // Find unmanaged difficulty text elements
    const difficulties = ["Easy", "Medium", "Hard", "Med."];
    const walk = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
      null,
      false,
    );
    let node;

    while ((node = walk.nextNode())) {
      const text = node.nodeValue.trim();
      if (difficulties.includes(text)) {
        const parent = node.parentElement;
        if (parent && !elements.includes(parent)) {
          elements.push(parent);
        }
      }
    }

    // Hide all found elements
    let hidCount = 0;
    elements.forEach((el) => {
      // Skip if already hidden by hideHardnessTag
      if (el.getAttribute(HIDDEN_BY_ATTRIBUTE) === "hideHardnessTag") {
        return;
      }

      const currentFeature = el.getAttribute(FEATURE_ATTRIBUTE);

      if (!currentFeature) {
        el.setAttribute(FEATURE_ATTRIBUTE, "hideHardnessTag");
      } else if (currentFeature !== "replaceDifficulty") {
        return;
      }

      el.classList.add(HIDDEN_CLASS);
      el.setAttribute(HIDDEN_BY_ATTRIBUTE, "hideHardnessTag");
      hidCount++;
    });

    if (hidCount > 0) {
      console.log("[CF Debug] hideHardnessTag hid", hidCount, "elements");
    }
  }

  function restoreHardnessTag(shouldSchedule = true) {
    const elements = document.querySelectorAll(
      `[${HIDDEN_BY_ATTRIBUTE}="hideHardnessTag"], [${FEATURE_ATTRIBUTE}="hideHardnessTag"]`,
    );
    console.log(
      "[CF Debug] restoreHardnessTag showing",
      elements.length,
      "elements",
    );

    let restoredCount = 0;

    elements.forEach((el) => {
      el.classList.remove(HIDDEN_CLASS);
      el.removeAttribute(HIDDEN_BY_ATTRIBUTE);

      // If this was originally a replaceDifficulty element, restore that attribute
      if (el.hasAttribute("data-original-text")) {
        el.setAttribute(FEATURE_ATTRIBUTE, "replaceDifficulty");
      } else {
        el.removeAttribute(FEATURE_ATTRIBUTE);
      }
      restoredCount++;
    });

    if (shouldSchedule && restoredCount > 0 && currentSettings.replaceDifficulty) {
      scheduleApplyFeatures();
    }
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
    {
      settingKey: "hideAcceptanceRate",
      run: hideAcceptanceRate,
      restore: restoreAcceptanceRate,
    },
    {
      settingKey: "hideHardnessTag",
      run: hideHardnessTag,
      restore: restoreHardnessTag,
    },
  ];

  // --- Core Engine ---
  let currentSettings = {};
  let applyTimeout = null;

  function applyFeatures() {
    window.__cfApplyFeaturesCount++;
    if (!isProblemPage() && !isProblemsetPage()) return;
    featureRegistry.forEach((feature) => {
      if (currentSettings[feature.settingKey]) {
        feature.run();
      } else {
        feature.restore();
      }
    });
  }

  function scheduleApplyFeatures() {
    if (applyTimeout !== null) {
      clearTimeout(applyTimeout);
    }

    applyTimeout = setTimeout(onMutation, 150);
  }

  function scheduleListingRefresh() {
    if (!isProblemsetPage()) {
      return;
    }

    scheduleApplyFeatures();
    setTimeout(scheduleApplyFeatures, 350);
    setTimeout(scheduleApplyFeatures, 900);
  }

  function handleUrlChange() {
    if (state.lastUrl === location.href) {
      return;
    }

    console.log("[CF Debug] page URL", location.href);
    state.lastUrl = location.href;
    scheduleApplyFeatures();
  }

  function patchHistoryMethod(methodName) {
    const original = history[methodName];

    history[methodName] = function patchedHistoryMethod(...args) {
      const result = original.apply(this, args);
      handleUrlChange();
      return result;
    };
  }

  function onMutation() {
    applyTimeout = null;
    handleUrlChange();
    applyFeatures();
  }

  // --- Initialization ---
  async function loadRatings() {
    try {
      const url = chrome.runtime.getURL("ratings/ratings.json");
      const response = await fetch(url);
      ratingsMap = await response.json();
      console.log("[CF Mode Debug] Ratings loaded successfully.");
    } catch (e) {
      console.error("[CF Mode] Failed to load ratings.json", e);
      ratingsMap = {};
    }
  }

  loadRatings()
    .then(() => {
      // Use a try-catch to handle any errors with CFModeSettings
      try {
        if (!window.CFModeSettings) {
          throw new Error("CFModeSettings not defined");
        }

        // chrome.storage.sync.get() expects an object with defaults, not an array
        const defaults = window.CFModeSettings.DEFAULT_SETTINGS;

        chrome.storage.sync.get(defaults, (settings) => {
          console.log("[CF Mode Debug] Storage loaded:", settings);
          currentSettings = {
            ...window.CFModeSettings.DEFAULT_SETTINGS,
            ...settings,
          };
          console.log("[CF Mode Debug] Effective settings:", currentSettings);

          state.observer = new MutationObserver((mutations) => {
            window.__cfObserverCount++;

            let shouldTrigger = false;

            if (state.lastUrl !== location.href) {
              shouldTrigger = true;
            }

            if (!shouldTrigger) {
              for (const mutation of mutations) {
                let targetEl = mutation.target;
                if (targetEl && targetEl.nodeType !== Node.ELEMENT_NODE) {
                  targetEl = targetEl.parentElement;
                }

                const isManaged =
                  targetEl &&
                  targetEl.closest &&
                  targetEl.closest(`[${FEATURE_ATTRIBUTE}]`);

                // Log the mutation specifics as requested
                console.log(
                  `[CF Debug] observer event | type: ${mutation.type} | target: ${targetEl ? targetEl.tagName : "unknown"} | attr: ${mutation.attributeName || "none"} | CF managed: ${!!isManaged}`,
                );

                // Ignore mutations on nodes managed by CF Mode
                if (isManaged) {
                  continue;
                }

                if (mutation.type === "childList") {
                  let hasUnmanagedNodes = false;

                  for (let i = 0; i < mutation.addedNodes.length; i++) {
                    const node = mutation.addedNodes[i];
                    const el =
                      node.nodeType === Node.ELEMENT_NODE
                        ? node
                        : node.parentElement;
                    if (
                      !el ||
                      (el.closest && !el.closest(`[${FEATURE_ATTRIBUTE}]`))
                    ) {
                      hasUnmanagedNodes = true;
                      break;
                    }
                  }

                  if (!hasUnmanagedNodes) {
                    for (let i = 0; i < mutation.removedNodes.length; i++) {
                      const node = mutation.removedNodes[i];
                      const el =
                        node.nodeType === Node.ELEMENT_NODE
                          ? node
                          : node.parentElement;
                      if (
                        !el ||
                        (el.closest && !el.closest(`[${FEATURE_ATTRIBUTE}]`))
                      ) {
                        hasUnmanagedNodes = true;
                        break;
                      }
                    }
                  }

                  if (hasUnmanagedNodes) {
                    shouldTrigger = true;
                    break;
                  }
                } else if (mutation.type === "characterData") {
                  // Ignore characterData on unrelated things like timers
                  // Only trigger if text matches a difficulty or acceptance keyword
                  const text = mutation.target.nodeValue
                    ? mutation.target.nodeValue.trim()
                    : "";
                  const isRelevantText =
                    ["Easy", "Medium", "Hard", "Med.", "Acceptance"].some((t) =>
                      text.includes(t),
                    ) || /^\d+(?:\.\d+)?%$/.test(text);

                  if (isRelevantText) {
                    shouldTrigger = true;
                    break;
                  }
                }
              }
            }

            if (shouldTrigger) {
              scheduleApplyFeatures();
            }
          });

          patchHistoryMethod("pushState");
          patchHistoryMethod("replaceState");
          window.addEventListener("popstate", handleUrlChange);
          document.addEventListener("click", scheduleListingRefresh, true);
          document.addEventListener("change", scheduleListingRefresh, true);
          document.addEventListener("input", scheduleListingRefresh, true);

          state.observer.observe(document.body, {
            childList: true,
            subtree: true,
            characterData: true,
          });
          applyFeatures();
        });
      } catch (error) {
        console.error("[CF Mode] Error during initialization:", error);
        // Fall back to default settings
        currentSettings = window.CFModeSettings
          ? window.CFModeSettings.DEFAULT_SETTINGS
          : {
              hideTopics: true,
              hideHints: true,
              hideCompanies: true,
              replaceDifficulty: true,
              hideAcceptanceRate: true,
            };
        console.log(
          "[CF Mode Debug] Using fallback settings:",
          currentSettings,
        );
        applyFeatures();
      }
    })
    .catch((error) => {
      console.error("[CF Mode] Failed to load ratings:", error);
      ratingsMap = {};
      currentSettings = window.CFModeSettings
        ? window.CFModeSettings.DEFAULT_SETTINGS
        : {
            hideTopics: true,
            hideHints: true,
            hideCompanies: true,
            replaceDifficulty: true,
            hideAcceptanceRate: true,
          };
      applyFeatures();
    });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "sync") {
      for (let [key, { newValue }] of Object.entries(changes)) {
        console.log("[CF Debug] setting value changed", key, newValue);
        currentSettings[key] = newValue;
      }
      applyFeatures();
    }
  });
})();
