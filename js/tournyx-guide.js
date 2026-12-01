/**
 * Tournyx Esports — Per-Page Interactive Spotlight Feature Guide (v11.4)
 * - Runs automatically the FIRST time a player opens each page (Home, Explore,
 *   Matches, Reels, Clans, Profile) inside the dedicated mobile or desktop app.
 * - Highlights real UI buttons & sections at 100% FULL BRIGHTNESS using a clean
 *   outer-shadow cutout (never dims the highlighted button!).
 * - Zero overlap with main Shell Tour, modals, or hidden background tabs.
 */
(() => {
  "use strict";

  if (window.__txPageGuideLoaded) return;
  window.__txPageGuideLoaded = true;

  const GUIDE_PREFIX = "tx_page_guide_v114_";
  const SKIP_ALL_KEY = "tx_page_guide_v114_skip_all";
  const SHELL_TOUR_KEY = "tx_app_tour_v1_done";

  function isDedicatedApp() {
    return Boolean(
      window.__TX_IS_DEDICATED_APP ||
      window.TournyxNative?.isNative ||
      document.documentElement.dataset.txNative === "true" ||
      (window.parent && window.parent !== window)
    );
  }

  function currentPageKey() {
    const rawPath = (window.location.pathname || "/").replace(/\/+$/, "");
    const seg = (rawPath.split("/").pop() || "index.html").toLowerCase();
    const file = !seg || seg === "/" ? "index.html" : (seg.includes(".") ? seg : `${seg}.html`);
    return file.replace(/\.html$/i, "");
  }

  function hasLoggedInUser() {
    try {
      const raw = localStorage.getItem("tournyx_user");
      if (!raw || raw === "undefined" || raw === "null") return false;
      const u = JSON.parse(raw);
      return Boolean(u?.email && String(u.email).toLowerCase() !== "guest@tournyx.com");
    } catch (e) {
      return false;
    }
  }

  function persistKey(key, val) {
    try { localStorage.setItem(key, String(val)); } catch (e) {}
    try {
      const cap = window.Capacitor || window.top?.Capacitor;
      cap?.Plugins?.Preferences?.set?.({ key, value: String(val) });
    } catch (e) {}
  }

  // Per-page guided feature steps with multi-selector fallbacks for existing pages
  const PAGE_GUIDES = {
    index: [
      {
        selectors: ["#tx-festival-spotlight", "#tx-gaming-hero-stage"],
        emoji: "🔥⚡",
        title: "Live Festival & Featured Drop",
        body: "Swipe through daily featured cups, ₹0 practice scrims, and quick search right at the top of your Home Arena."
      },
      {
        selectors: ["#dailyCheckinCard", "#btnClaimStreak"],
        emoji: "🪙🎯",
        title: "7-Day Streak & Daily Check-In",
        body: "Tap Claim every day to collect free TX Points—hit Day 7 for a massive +100 PTS bonus for tournament entries."
      },
      {
        selectors: ["#hdrWalletPill"],
        emoji: "🎟️💰",
        title: "Instant Points & Ticket Vault",
        body: "Track your live TX Points and Arena Passes anytime here. Tap to buy passes or open your wallet."
      },
      {
        selectors: ["#openScrimsStripTrack", "#homeReelsTrack"],
        emoji: "🏆🎬",
        title: "Open Lobbies & Clutch Previews",
        body: "Filter open Free Fire MAX, BGMI & CODM lobbies or tap any portrait clutch reel to jump straight into full-screen Reels."
      }
    ],
    explore: [
      {
        selectors: ['input[type="search"]', "#searchInput", "#exploreSearch", '[placeholder*="Search" i]'],
        emoji: "🔍🏆",
        title: "Search Cups & Scrims Fast",
        body: "Find tournaments by game name, map, squad format, or ₹0 free entry instantly."
      },
      {
        selectors: [".game-pill", ".filter-pill", '[role="tablist"]', "[data-game]", "[data-filter]"],
        emoji: "🎮⚡",
        title: "Game & Mode Filters",
        body: "Switch between Free Fire MAX, BGMI, CODM, Valorant, and Daily Scrims with a single tap."
      },
      {
        selectors: [".tournament-card", "[data-tournament-card]", "#tournamentsGrid", "#tournamentList", "main section"],
        emoji: "🚀🎟️",
        title: "Tap Any Card to Register or Boost",
        body: "Open any tournament card to see prize breakdown, slot fill bar, rules, and book your squad slot securely."
      }
    ],
    matches: [
      {
        selectors: ['[role="tablist"]', "#matchTabs", ".match-tab", ".filter-tab"],
        emoji: "📋🔑",
        title: "Track Active & Past Matches",
        body: "Switch between Upcoming Slots, Live Rooms, and Completed Match Results here."
      },
      {
        selectors: ["#matchesList", "#registeredMatches", ".match-card", "main section"],
        emoji: "🛡️🎮",
        title: "Private Room ID & 60s Password Vault",
        body: "When the host publishes Room ID & Password, tap Launch Game to auto-copy the ID and pin the Password for 60 seconds—even offline!"
      }
    ],
    reels: [
      {
        selectors: ["#reelsHeader", ".reels-top-bar", "header"],
        emoji: "🎬✨",
        title: "For You, Search & Watch History",
        body: "Filter by game, search clutches by #tag or creator, or revisit reels in your Watch History & Saved Vault."
      },
      {
        selectors: ['[onclick*="openUploadReelModal"]', 'button[aria-label*="Upload" i]', ".fa-plus"],
        emoji: "📤🎥",
        title: "Built-In Video Trim, FX & Cover Studio",
        body: "Upload gameplay clips in any format, trim highlights, apply 8 color filters, design a custom cover, and earn +25 TX PTS per 1K views!"
      },
      {
        selectors: [".reel-action-btn", "[data-rlike-btn]", "[data-rmore-open]"],
        emoji: "❤️💬",
        title: "Engage, Share & Mini-Player",
        body: "Double-tap to like, open rich sticker comments, tune your For You feed, or pop out a floating Mini-Player while browsing other tabs."
      }
    ],
    clans: [
      {
        selectors: ['[role="tablist"]', "#clanTabs", ".clan-tab", "main nav"],
        emoji: "🛡️⚔️",
        title: "My Clans, Find & Scrim Challenges",
        body: "Manage your squad roster, discover active clans, accept 4v4 scrim challenges, and track clan leaderboards."
      },
      {
        selectors: ['button[onclick*="create" i]', "#createClanBtn", "#btnCreateClan", 'button[onclick*="voice" i]', "#voiceRoomsList"],
        emoji: "🎙️📺",
        title: "Background Opus Voice & 720p Share",
        body: "Start a Clan Voice room that stays live while you play Free Fire or BGMI, and stream crisp 720p–1080p gameplay with Privacy Shield."
      }
    ],
    profile: [
      {
        selectors: ["#profileCard", ".profile-header", "#profileAvatar", "main section"],
        emoji: "👑🪪",
        title: "Your Competitive Esports Dossier",
        body: "Edit your In-Game Name (IGN), Game UID, bio, and share your verified Athlete Card & E-Certificates."
      },
      {
        selectors: ['a[href*="withdraw"]', 'a[href*="tickets"]', 'a[href*="redeem"]', 'button[onclick*="withdraw" i]'],
        emoji: "💸🎁",
        title: "0% Fee UPI Payouts & Rewards Store",
        body: "Withdraw skill tournament winnings straight to UPI at 0% platform fee, or redeem TX Points for passes & rewards."
      },
      {
        selectors: ['a[href*="settings"]', 'button[onclick*="logout" i]', "#logoutBtn", "#btnLogout"],
        emoji: "⚙️🔐",
        title: "App Engine, Graphics & Account Control",
        body: "Switch Graphics Tiers (Ultra / Balanced / Lite), change among 24 Indian languages, switch accounts, or sign out cleanly anytime."
      }
    ]
  };

  let activeSteps = [];
  let stepIdx = 0;
  let isGuideOpen = false;
  let autoStartTimer = null;

  function isElementVisibleOnScreen(el) {
    if (!el || !el.isConnected) return false;
    const st = window.getComputedStyle(el);
    if (st.display === "none" || st.visibility === "hidden" || Number(st.opacity) < 0.1) return false;
    const r = el.getBoundingClientRect();
    return r.width >= 20 && r.height >= 20;
  }

  function findFirstVisibleTarget(selectors) {
    if (!Array.isArray(selectors)) return null;
    for (const sel of selectors) {
      try {
        const list = document.querySelectorAll(sel);
        for (const el of list) {
          const host = el.tagName === "I" ? (el.closest("button, a") || el) : el;
          if (isElementVisibleOnScreen(host)) return host;
        }
      } catch (e) {}
    }
    return null;
  }

  function hasBlockingModalOpen() {
    if (document.body?.classList.contains("modal-open")) return true;
    const active = document.querySelector(
      ".sheet-overlay.active, .modal.active, .modal.show, #tx-yt-player-overlay.is-active, #commandDrawer.active"
    );
    return Boolean(active);
  }

  function injectGuideStyles() {
    if (document.getElementById("tx-page-guide-css")) return;
    const st = document.createElement("style");
    st.id = "tx-page-guide-css";
    st.textContent = `
      /* Transparent root overlay so the highlighted target stays 100% BRIGHT (never dimmed!) */
      #tx-page-guide-overlay {
        position: fixed;
        inset: 0;
        z-index: 99970;
        background: transparent !important;
        display: none;
        pointer-events: auto;
        font-family: "Plus Jakarta Sans", "Inter", -apple-system, BlinkMacSystemFont, sans-serif;
      }
      #tx-page-guide-overlay.is-active { display: block; }

      #tx-pg-skip-wrap {
        position: fixed;
        top: calc(env(safe-area-inset-top, 0px) + 14px);
        right: 14px;
        z-index: 99975;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .tx-pg-top-btn {
        min-height: 36px;
        padding: 0 13px;
        border-radius: 9999px;
        background: rgba(12, 15, 30, 0.96);
        border: 1px solid rgba(56, 189, 248, 0.48);
        color: #F8FAFC;
        font-size: 11.5px;
        font-weight: 800;
        cursor: pointer;
        box-shadow: 0 10px 24px rgba(0, 0, 0, 0.78);
      }
      .tx-pg-top-btn.is-muted {
        border-color: rgba(255, 255, 255, 0.20);
        color: #94A3B8;
      }

      /* Bright Cutout Spotlight: ONLY darkens outside the highlighted rectangle */
      #tx-pg-spotlight {
        position: fixed;
        z-index: 99972;
        border-radius: 18px;
        background: transparent;
        border: 2.5px solid #38BDF8;
        box-shadow:
          0 0 0 9999px rgba(3, 4, 10, 0.74),
          0 0 28px rgba(56, 189, 248, 0.92),
          inset 0 0 12px rgba(56, 189, 248, 0.24);
        pointer-events: none;
        transition: left 0.26s cubic-bezier(0.22, 1, 0.36, 1), top 0.26s cubic-bezier(0.22, 1, 0.36, 1), width 0.26s ease, height 0.26s ease;
      }

      #tx-pg-card {
        position: fixed;
        z-index: 99974;
        width: min(calc(100vw - 24px), 366px);
        padding: 16px 17px;
        border-radius: 22px;
        background: linear-gradient(155deg, #171C36 0%, #0A0D1A 100%);
        border: 1px solid rgba(56, 189, 248, 0.60);
        box-shadow: 0 24px 56px rgba(0, 0, 0, 0.94), inset 0 1px 0 rgba(255, 255, 255, 0.24);
        color: #F8FAFC;
        transition: top 0.24s cubic-bezier(0.22, 1, 0.36, 1), left 0.24s cubic-bezier(0.22, 1, 0.36, 1);
      }

      .tx-pg-btn-next {
        min-height: 38px;
        padding: 0 16px;
        border-radius: 12px;
        border: none;
        background: linear-gradient(135deg, #8B5CF6, #38BDF8);
        color: #FFFFFF;
        font-size: 12px;
        font-weight: 900;
        cursor: pointer;
      }
      .tx-pg-btn-back {
        min-height: 38px;
        padding: 0 12px;
        border-radius: 12px;
        border: 1px solid rgba(255, 255, 255, 0.18);
        background: rgba(255, 255, 255, 0.06);
        color: #CBD5E1;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
      }
    `;
    (document.head || document.documentElement).appendChild(st);
  }

  function ensureGuideDom() {
    injectGuideStyles();
    let ov = document.getElementById("tx-page-guide-overlay");
    if (ov) return ov;

    ov = document.createElement("div");
    ov.id = "tx-page-guide-overlay";
    ov.setAttribute("role", "dialog");
    ov.setAttribute("aria-modal", "true");
    ov.setAttribute("aria-label", "Page Feature Guide");
    ov.innerHTML = `
      <div id="tx-pg-skip-wrap">
        <button id="txPgSkipAllBtn" type="button" class="tx-pg-top-btn is-muted">Mute All Tips</button>
        <button id="txPgSkipBtn" type="button" class="tx-pg-top-btn">Skip ✕</button>
      </div>
      <div id="tx-pg-spotlight" aria-hidden="true"></div>
      <div id="tx-pg-card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
          <span id="txPgBadge" style="font-family:JetBrains Mono,monospace;font-size:10px;font-weight:900;letter-spacing:0.12em;color:#38BDF8;text-transform:uppercase;">TIP 1 / 3</span>
          <span id="txPgEmoji" style="font-size:19px;">⚡</span>
        </div>
        <div id="txPgTitle" style="font-size:15.5px;font-weight:900;color:#FFFFFF;margin-bottom:5px;line-height:1.25;"></div>
        <div id="txPgBody" style="font-size:12.5px;color:#CBD5E1;line-height:1.5;margin-bottom:14px;"></div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div id="txPgDots" style="display:flex;gap:5px;align-items:center;"></div>
          <div style="display:flex;align-items:center;gap:7px;">
            <button id="txPgBackBtn" type="button" class="tx-pg-btn-back">Back</button>
            <button id="txPgNextBtn" type="button" class="tx-pg-btn-next">Next →</button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(ov);

    ov.querySelector("#txPgSkipBtn").addEventListener("click", () => closeGuide(true, false));
    ov.querySelector("#txPgSkipAllBtn").addEventListener("click", () => closeGuide(true, true));
    ov.querySelector("#txPgBackBtn").addEventListener("click", () => {
      if (stepIdx > 0) renderStep(stepIdx - 1);
    });
    ov.querySelector("#txPgNextBtn").addEventListener("click", () => {
      if (stepIdx >= activeSteps.length - 1) closeGuide(true, false);
      else renderStep(stepIdx + 1);
    });

    return ov;
  }

  function notifyParentDock(hidden) {
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: "TX_OVERLAY_STATE", hidden: Boolean(hidden) }, window.location.origin);
      }
    } catch (e) {}
  }

  function positionSpotlightAndCard(targetEl) {
    const spot = document.getElementById("tx-pg-spotlight");
    const card = document.getElementById("tx-pg-card");
    if (!spot || !card) return;

    const vw = window.innerWidth || 390;
    const vh = window.innerHeight || 800;
    const cardW = Math.min(vw - 24, 366);
    const cardH = Math.max(176, card.offsetHeight || 184);

    if (!targetEl || !isElementVisibleOnScreen(targetEl)) {
      spot.style.display = "none";
      card.style.left = `${Math.round((vw - cardW) / 2)}px`;
      card.style.top = `${Math.round((vh - cardH) / 2)}px`;
      return;
    }

    const r = targetEl.getBoundingClientRect();
    const pad = 6;
    const sx = Math.max(6, Math.round(r.left - pad));
    const sy = Math.max(6, Math.round(r.top - pad));
    const sw = Math.min(vw - sx - 6, Math.round(r.width + pad * 2));
    const sh = Math.min(vh - sy - 6, Math.round(r.height + pad * 2));

    spot.style.display = "block";
    spot.style.left = `${sx}px`;
    spot.style.top = `${sy}px`;
    spot.style.width = `${Math.max(40, sw)}px`;
    spot.style.height = `${Math.max(36, sh)}px`;

    // Place bubble below target if space fits, otherwise cleanly above target
    const spaceBelow = vh - (sy + sh) - 16;
    const spaceAbove = sy - 64;
    let cy;
    if (spaceBelow >= cardH + 12) {
      cy = sy + sh + 12;
    } else if (spaceAbove >= cardH + 12) {
      cy = sy - cardH - 12;
    } else {
      cy = Math.max(64, Math.min(vh - cardH - 16, Math.round((vh - cardH) / 2)));
    }

    const targetCenterX = sx + sw / 2;
    const cx = Math.max(12, Math.min(vw - cardW - 12, Math.round(targetCenterX - cardW / 2)));

    card.style.left = `${cx}px`;
    card.style.top = `${cy}px`;
  }

  function renderStep(idx) {
    if (!activeSteps.length) return;
    stepIdx = Math.max(0, Math.min(activeSteps.length - 1, idx));
    const step = activeSteps[stepIdx];
    const pageLabel = currentPageKey().toUpperCase();

    document.getElementById("txPgBadge").textContent = `${pageLabel} GUIDE • ${stepIdx + 1} / ${activeSteps.length}`;
    document.getElementById("txPgEmoji").textContent = step.emoji || "⚡";
    document.getElementById("txPgTitle").textContent = step.title || "Quick Feature Tip";
    document.getElementById("txPgBody").textContent = step.body || "";

    const backBtn = document.getElementById("txPgBackBtn");
    const nextBtn = document.getElementById("txPgNextBtn");
    if (backBtn) backBtn.style.display = stepIdx > 0 ? "inline-flex" : "none";
    if (nextBtn) nextBtn.textContent = stepIdx === activeSteps.length - 1 ? "Got It ✓" : "Next →";

    const dotsEl = document.getElementById("txPgDots");
    if (dotsEl) {
      dotsEl.innerHTML = activeSteps.map((_, i) => `
        <span style="width:${i === stepIdx ? "16px" : "6px"};height:6px;border-radius:9999px;background:${i === stepIdx ? "#38BDF8" : "rgba(255,255,255,0.22)"};transition:width 0.2s ease;"></span>
      `).join("");
    }

    const target = findFirstVisibleTarget(step.selectors);
    if (target) {
      try {
        const r = target.getBoundingClientRect();
        const outOfView = r.top < 72 || r.bottom > (window.innerHeight - 90);
        if (outOfView && typeof target.scrollIntoView === "function") {
          target.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
          setTimeout(() => positionSpotlightAndCard(target), 300);
          return;
        }
      } catch (e) {}
    }
    positionSpotlightAndCard(target);
  }

  function startGuide(force = false) {
    const page = currentPageKey();
    const rawSteps = PAGE_GUIDES[page];
    if (!rawSteps || !rawSteps.length) return false;
    if (!force) {
      if (!isDedicatedApp() || !hasLoggedInUser()) return false;
      if (localStorage.getItem(SKIP_ALL_KEY) === "1") return false;
      if (localStorage.getItem(GUIDE_PREFIX + page) === "1") return false;
      if (localStorage.getItem(SHELL_TOUR_KEY) !== "1") return false;
      if (document.hidden || document.documentElement.classList.contains("tx-tab-frozen")) return false;
      if (hasBlockingModalOpen()) return false;
    }

    // Keep steps whose target exists (plus always keep at least 1 step so page guide still educates)
    const matched = rawSteps.filter((s) => Boolean(findFirstVisibleTarget(s.selectors)));
    activeSteps = matched.length > 0 ? matched : rawSteps.slice(0, 2);

    const ov = ensureGuideDom();
    isGuideOpen = true;
    ov.classList.add("is-active");
    notifyParentDock(true);
    renderStep(0);
    return true;
  }

  function closeGuide(markSeen = true, muteAll = false) {
    isGuideOpen = false;
    document.getElementById("tx-page-guide-overlay")?.classList.remove("is-active");
    notifyParentDock(false);
    if (markSeen) persistKey(GUIDE_PREFIX + currentPageKey(), "1");
    if (muteAll) persistKey(SKIP_ALL_KEY, "1");
  }

  function scheduleAutoStart(delayMs = 900) {
    clearTimeout(autoStartTimer);
    autoStartTimer = setTimeout(() => {
      if (!isGuideOpen) startGuide(false);
    }, delayMs);
  }

  // Hardware back button & Escape support
  window.__txHandleGuideBack = function () {
    if (!isGuideOpen) return false;
    closeGuide(true, false);
    return true;
  };

  document.addEventListener("keydown", (e) => {
    if (!isGuideOpen) return;
    if (e.key === "Escape") { e.preventDefault(); closeGuide(true, false); }
    else if (e.key === "ArrowRight" || e.key === "Enter") {
      e.preventDefault();
      if (stepIdx >= activeSteps.length - 1) closeGuide(true, false);
      else renderStep(stepIdx + 1);
    } else if (e.key === "ArrowLeft" && stepIdx > 0) {
      e.preventDefault();
      renderStep(stepIdx - 1);
    }
  });

  window.addEventListener("resize", () => {
    if (isGuideOpen && activeSteps[stepIdx]) {
      positionSpotlightAndCard(findFirstVisibleTarget(activeSteps[stepIdx].selectors));
    }
  }, { passive: true });

  // Trigger automatically when Shell Tab activates or right after Main Shell Tour finishes
  window.addEventListener("message", (e) => {
    const t = e?.data?.type;
    if (t === "TX_TAB_ACTIVATED" || t === "TX_SHELL_TOUR_DONE") {
      scheduleAutoStart(750);
    } else if (t === "TX_REPLAY_PAGE_GUIDE") {
      startGuide(true);
    } else if (t === "TX_TAB_STATE" && e?.data?.frozen && isGuideOpen) {
      closeGuide(false, false);
    }
  });

  window.TournyxGuide = {
    start: (force = true) => startGuide(force),
    close: () => closeGuide(true, false),
    resetAll: () => {
      Object.keys(PAGE_GUIDES).forEach((k) => {
        try { localStorage.removeItem(GUIDE_PREFIX + k); } catch (e) {}
      });
      try { localStorage.removeItem(SKIP_ALL_KEY); } catch (e) {}
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => scheduleAutoStart(1100), { once: true });
  } else {
    scheduleAutoStart(1100);
  }
})();
