/**
 * Tournyx Esports — Per-Page Interactive Spotlight Feature Guide (v12.2)
 * - Runs automatically on first visit to core pages on Mobile & Desktop apps.
 * - Zero idle scroll/resize/keydown overhead when closed (listeners bind only while active).
 * - Topmost isolated stacking layer (never paints under headers, banners, or cards).
 * - Clamped bright outer-shadow spotlight cutout with tall-section & safe-area protection.
 * - Header-aware scrolling + 2-row zero-overflow CSS Grid footer.
 * - Automatically hides mobile bottom dock while open and restores scroll cleanly on close.
 */
(() => {
  "use strict";

  if (window.__txPageGuideLoaded) return;
  window.__txPageGuideLoaded = true;

  const GUIDE_PREFIX = "tx_page_guide_v12_";
  const SKIP_ALL_KEY = "tx_page_guide_v12_skip_all";

  function isDedicatedApp() {
    return Boolean(
      window.__TX_IS_DEDICATED_APP ||
      window.TournyxNative?.isNative ||
      document.documentElement.dataset.txNative === "true" ||
      document.documentElement.dataset.txDedicatedApp === "1" ||
      document.documentElement.classList.contains("is-native-app") ||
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

  const PAGE_GUIDES = {
    index: [
      {
        selectors: ["#tx-festival-spotlight", "#tx-gaming-hero-stage", "main section"],
        emoji: "🔥⚡",
        title: "Live Festival & Featured Drop",
        body: "Swipe through seasonal championships, daily ₹0 practice scrims, and live featured events right at the top of Home."
      },
      {
        selectors: ["#dailyCheckinCard", "#btnClaimStreak"],
        emoji: "🪙🎯",
        title: "7-Day Streak & Daily Check-In",
        body: "Tap Claim every day to earn free TX Points—hit Day 7 for a +100 PTS bonus toward tournament entries."
      },
      {
        selectors: ["#hdrWalletPill"],
        emoji: "🎟️💰",
        title: "Instant Points & Ticket Vault",
        body: "Track your live TX Points and Arena Passes anytime here. Tap to buy passes or inspect your transaction ledger."
      },
      {
        selectors: ["#openScrimsStripTrack", "#homeReelsTrack"],
        emoji: "🏆🎬",
        title: "Open Lobbies & Clutch Previews",
        body: "Jump straight into open Free Fire MAX, BGMI & CODM lobbies or tap any portrait clip to open Clutch Reels."
      }
    ],
    explore: [
      {
        selectors: ["#tabBtnArena", ".exp-main-tab"],
        emoji: "🗺️⚔️",
        title: "Arena, Brackets & Discord Servers",
        body: "Switch seamlessly between live tournaments, connected knockout bracket trees, and real-time Discord-style community servers."
      },
      {
        selectors: ["#searchInput", "#gameFilterPills"],
        emoji: "🔍🎮",
        title: "Fast Game & Prize Filters",
        body: "Filter Free Fire MAX, BGMI, CODM, and Valorant lobbies by Open Slots, Free Entry, or ₹5K+ Mega Pools."
      },
      {
        selectors: [".tourney-card", "#tournamentContainer", "main section"],
        emoji: "🚀🎟️",
        title: "Tap Any Card to Inspect & Join",
        body: "View full prizes, rulebooks, and live squads. Pressing Back closes the card and keeps you right here on Explore."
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
        body: "When the host publishes Room ID & Password, tap Launch Game to auto-copy the ID and pin the Password for 60 seconds."
      }
    ],
    reels: [
      {
        selectors: ["#reelsSnapContainer", ".reels-viewport-frame"],
        emoji: "🎬✨",
        title: "9:16 Clutch Reels",
        body: "Swipe up/down to browse clutches. Double-tap to like, hold the right edge for 2× speed, or drag the bottom scrubber."
      },
      {
        selectors: ['[onclick*="openUploadReelModal"]', 'button[aria-label*="Upload" i]', ".fa-wand-magic-sparkles"],
        emoji: "📤🎥",
        title: "Built-In Trim, FX & Cover Studio",
        body: "Upload gameplay clips, trim highlights, apply 8 esports color LUTs, capture cover frames, and earn +25 TX PTS per 1K views."
      },
      {
        selectors: [".reel-action-btn", "[data-rlike-btn]", "[data-rmore-open]"],
        emoji: "❤️💬",
        title: "Engage, Share & Mini-Player",
        body: "Drop sticker comments, tune your For You feed, or pop out a floating Mini-Player while switching tabs."
      }
    ],
    clans: [
      {
        selectors: ["#tabBtnMyClans", ".clan-main-tab"],
        emoji: "🛡️⚔️",
        title: "My Clans, Find, Ranks & Inbox",
        body: "Manage your squad roster, scout recruiting clans, climb State & District leaderboards, and accept 4v4 scrim challenges."
      },
      {
        selectors: ['button[onclick*="showCreateForm"]', "#hubClansGrid", "#mainContent"],
        emoji: "🎙️📺",
        title: "Background Opus Voice & HD Share",
        body: "Open any clan hub to start a background-safe Squad Voice room with smooth gameplay screen sharing & game audio."
      }
    ],
    profile: [
      {
        selectors: ["#profileHeroCard", "#btnHeroEdit"],
        emoji: "👑🪪",
        title: "Your Competitive Scouting Dossier",
        body: "Update your IGN, device specs, verified mobile OTP, and export your official A4 Esports Resume & Certificate PDF."
      },
      {
        selectors: ["#headerWalletLink", "#btnHeroWithdraw"],
        emoji: "💸🏆",
        title: "0% Fee UPI Winnings Vault",
        body: "Withdraw verified tournament winnings directly to UPI at 0% platform fee—kept strictly separate from Arena Passes."
      },
      {
        selectors: ["#settingsContainer", 'button[onclick*="openAccountSwitcherModal"]'],
        emoji: "⚙️🔐",
        title: "Direct Account Switch & Privacy",
        body: "Switch saved Tournyx IDs in 1 tap, enable Streamer Privacy Shield, or customize themes across all pages."
      }
    ],
    withdraw: [
      {
        selectors: ["#withdrawTerminalCard", "#withdrawAmount"],
        emoji: "💸⚡",
        title: "0% Platform Fee UPI & IMPS Payouts",
        body: "Withdraw verified tournament winnings straight to UPI or Bank IMPS with real-time 5-stage finance tracking."
      },
      {
        selectors: ["#hdrVaultStatusBtn", "#savedVaultCountBadge"],
        emoji: "🔐🏦",
        title: "4-Digit PIN Encrypted Vault",
        body: "Save up to 5 verified UPI or Bank accounts protected by a server-hashed 4-digit security PIN."
      }
    ],
    tickets: [
      {
        selectors: ["#passStoreSection", "#walletHeroCard", "main section"],
        emoji: "🎟️⚡",
        title: "Arena Passes & Entry Tickets",
        body: "Store tournament entry passes and bonus TX Points separately from withdrawable match winnings."
      }
    ],
    settings: [
      {
        selectors: ["#prefPerfTier", "#secDisplay"],
        emoji: "⚡🔋",
        title: "Adaptive Graphics & Smooth Engine",
        body: "Choose Ultra, Balanced, or Lite Power Saver mode. Your refresh rate and visual quality adjust immediately."
      },
      {
        selectors: ["#prefLanguageSelect", "#secStorageDanger"],
        emoji: "🌐🛡️",
        title: "24 Indian Languages & Cloud Sync",
        body: "All preferences sync automatically across your phone and desktop apps."
      }
    ]
  };

  let activeSteps = [];
  let stepIdx = 0;
  let isGuideOpen = false;
  let activeListenersBound = false;
  let autoStartTimer = null;
  let settleTimer = null;
  let repositionRaf = null;
  let currentTargetEl = null;

  function getViewportMetrics() {
    const vv = window.visualViewport;
    const vw = Math.round(vv?.width || document.documentElement.clientWidth || window.innerWidth || 390);
    const vh = Math.round(vv?.height || document.documentElement.clientHeight || window.innerHeight || 800);
    return { vw, vh };
  }

  function getStickyHeaderHeight() {
    try {
      const hdr = document.querySelector("header");
      if (!hdr) return 0;
      const st = window.getComputedStyle(hdr);
      if (st.display === "none" || st.visibility === "hidden") return 0;
      if (st.position === "fixed" || st.position === "sticky") {
        const r = hdr.getBoundingClientRect();
        if (r.top <= 12 && r.height > 24 && r.height < 120) return Math.ceil(r.height);
      }
    } catch (e) {}
    return 0;
  }

  function isElementVisibleOnScreen(el) {
    if (!el || !el.isConnected) return false;
    if (el.offsetWidth < 20 || el.offsetHeight < 20) return false;
    const st = window.getComputedStyle(el);
    if (st.display === "none" || st.visibility === "hidden" || Number(st.opacity) < 0.1) return false;
    return true;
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

  function isParentShellOverlayBusy() {
    try {
      if (window.parent && window.parent !== window) {
        const pDoc = window.parent.document;
        if (pDoc.getElementById("tx-tour-overlay")?.classList.contains("is-active")) return true;
        if (pDoc.getElementById("tx-welcome-modal")?.classList.contains("is-active")) return true;
        if (pDoc.getElementById("tx-tab-boot-skeleton")?.classList.contains("is-active")) return true;
        const sp = pDoc.getElementById("tx-animated-splash");
        if (sp && !sp.classList.contains("is-hiding")) return true;
      }
    } catch (e) {}
    return false;
  }

  function hasBlockingModalOpen() {
    if (isParentShellOverlayBusy()) return true;
    const active = document.querySelector(
      ".sheet-overlay.active, .cmd-modal-overlay.active, .tourney-detail-overlay.active, .modal.active, .modal.show, #tx-yt-player-overlay.is-active, #commandDrawer.active"
    );
    return Boolean(active);
  }

  function injectGuideStyles() {
    if (document.getElementById("tx-page-guide-css")) return;
    const st = document.createElement("style");
    st.id = "tx-page-guide-css";
    st.textContent = `
      #tx-page-guide-overlay {
        position: fixed !important;
        inset: 0 !important;
        width: 100vw !important;
        height: 100dvh !important;
        z-index: 2147483000 !important;
        isolation: isolate !important;
        contain: layout paint !important;
        overflow: hidden !important;
        background: transparent !important;
        display: none;
        pointer-events: none !important;
        font-family: "Plus Jakarta Sans", "Inter", -apple-system, BlinkMacSystemFont, sans-serif;
        box-sizing: border-box !important;
      }
      #tx-page-guide-overlay.is-active {
        display: block !important;
        pointer-events: auto !important;
        touch-action: none !important;
      }

      #tx-pg-dim-fallback {
        position: fixed !important;
        inset: 0 !important;
        z-index: 2147483001 !important;
        background: rgba(3, 4, 10, 0.74) !important;
        display: none;
        pointer-events: none;
      }

      #tx-pg-skip-wrap {
        position: fixed !important;
        top: calc(env(safe-area-inset-top, 0px) + 12px) !important;
        right: 12px !important;
        z-index: 2147483005 !important;
        display: flex !important;
        align-items: center;
        gap: 6px;
        max-width: calc(100vw - 24px) !important;
      }
      .tx-pg-top-btn {
        min-height: 34px;
        padding: 0 12px;
        border-radius: 9999px;
        background: rgba(12, 15, 30, 0.96);
        border: 1px solid rgba(56, 189, 248, 0.52);
        color: #F8FAFC;
        font-size: 11px;
        font-weight: 800;
        cursor: pointer;
        white-space: nowrap;
        box-shadow: 0 10px 24px rgba(0, 0, 0, 0.82);
      }
      .tx-pg-top-btn.is-muted {
        border-color: rgba(255, 255, 255, 0.22);
        color: #CBD5E1;
      }

      #tx-pg-spotlight {
        position: fixed !important;
        z-index: 2147483001 !important;
        border-radius: 16px;
        background: transparent !important;
        border: 2.5px solid #38BDF8;
        box-shadow:
          0 0 0 9999px rgba(3, 4, 10, 0.74),
          0 0 24px rgba(56, 189, 248, 0.88),
          inset 0 0 12px rgba(56, 189, 248, 0.20);
        pointer-events: none !important;
        box-sizing: border-box !important;
        transition: left 0.20s cubic-bezier(0.22, 1, 0.36, 1), top 0.20s cubic-bezier(0.22, 1, 0.36, 1), width 0.20s ease, height 0.20s ease;
      }

      #tx-pg-card {
        position: fixed !important;
        z-index: 2147483003 !important;
        width: min(calc(100vw - 24px), 348px) !important;
        max-width: calc(100vw - 24px) !important;
        max-height: calc(100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px) - 88px) !important;
        overflow-y: auto !important;
        overflow-x: hidden !important;
        overscroll-behavior: contain;
        box-sizing: border-box !important;
        padding: 15px 16px !important;
        border-radius: 20px !important;
        background: linear-gradient(155deg, #171C36 0%, #0A0D1A 100%) !important;
        border: 1.5px solid rgba(56, 189, 248, 0.65) !important;
        box-shadow: 0 24px 56px rgba(0, 0, 0, 0.96), inset 0 1px 0 rgba(255, 255, 255, 0.24) !important;
        color: #F8FAFC !important;
        touch-action: pan-y !important;
        word-wrap: break-word;
        overflow-wrap: break-word;
        transition: top 0.20s cubic-bezier(0.22, 1, 0.36, 1), left 0.20s cubic-bezier(0.22, 1, 0.36, 1);
      }

      .tx-pg-dots-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 10px;
      }

      .tx-pg-actions {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr);
        gap: 8px;
        width: 100%;
        box-sizing: border-box;
      }
      .tx-pg-actions.is-first {
        grid-template-columns: minmax(0, 1fr);
      }

      .tx-pg-btn-next,
      .tx-pg-btn-back {
        width: 100%;
        min-width: 0;
        min-height: 38px;
        padding: 0 10px;
        border-radius: 12px;
        font-size: 12px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        cursor: pointer;
        box-sizing: border-box;
      }
      .tx-pg-btn-next {
        border: none;
        background: linear-gradient(135deg, #8B5CF6, #38BDF8);
        color: #FFFFFF;
        font-weight: 900;
      }
      .tx-pg-btn-back {
        border: 1px solid rgba(255, 255, 255, 0.20);
        background: rgba(255, 255, 255, 0.08);
        color: #E2E8F0;
        font-weight: 700;
      }
      .tx-pg-btn-next:active,
      .tx-pg-btn-back:active {
        transform: scale(0.96);
      }
    `;
    (document.head || document.documentElement).appendChild(st);
  }

  function ensureGuideDom() {
    injectGuideStyles();
    let ov = document.getElementById("tx-page-guide-overlay");
    if (ov) {
      if (document.body && ov.parentElement === document.body && document.body.lastElementChild !== ov) {
        document.body.appendChild(ov);
      }
      return ov;
    }

    ov = document.createElement("div");
    ov.id = "tx-page-guide-overlay";
    ov.setAttribute("role", "dialog");
    ov.setAttribute("aria-modal", "true");
    ov.setAttribute("aria-label", "Page Feature Guide");
    ov.innerHTML = `
      <div id="tx-pg-dim-fallback" aria-hidden="true"></div>
      <div id="tx-pg-skip-wrap">
        <button id="txPgSkipAllBtn" type="button" class="tx-pg-top-btn is-muted">Mute All</button>
        <button id="txPgSkipBtn" type="button" class="tx-pg-top-btn">Skip ✕</button>
      </div>
      <div id="tx-pg-spotlight" aria-hidden="true"></div>
      <div id="tx-pg-card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
          <span id="txPgBadge" style="font-family:JetBrains Mono,monospace;font-size:10px;font-weight:900;letter-spacing:0.10em;color:#38BDF8;text-transform:uppercase;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">TIP 1 / 3</span>
          <span id="txPgEmoji" style="font-size:18px;flex-shrink:0;">⚡</span>
        </div>
        <div id="txPgTitle" style="font-size:15px;font-weight:900;color:#FFFFFF;margin-bottom:5px;line-height:1.28;"></div>
        <div id="txPgBody" style="font-size:12.5px;color:#CBD5E1;line-height:1.48;margin-bottom:12px;"></div>
        <div class="tx-pg-dots-row">
          <div id="txPgDots" style="display:flex;gap:5px;align-items:center;"></div>
          <span id="txPgStepText" style="font-family:JetBrains Mono,monospace;font-size:10px;color:#94A3B8;font-weight:700;">1 / 3</span>
        </div>
        <div id="txPgActions" class="tx-pg-actions">
          <button id="txPgBackBtn" type="button" class="tx-pg-btn-back">← Back</button>
          <button id="txPgNextBtn" type="button" class="tx-pg-btn-next">Next →</button>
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

    ov.addEventListener("click", (e) => {
      if (e.target === ov) {
        if (stepIdx >= activeSteps.length - 1) closeGuide(true, false);
        else renderStep(stepIdx + 1);
      }
    });

    return ov;
  }

  function notifyParentDock(hidden) {
    try {
      if (window.parent && window.parent !== window) {
        const targetOrigin = (window.location.origin && window.location.origin !== "null") ? window.location.origin : "*";
        window.parent.postMessage({ type: "TX_OVERLAY_STATE", hidden: Boolean(hidden) }, targetOrigin);
      }
    } catch (e) {}
  }

  function positionSpotlightAndCard(targetEl) {
    const spot = document.getElementById("tx-pg-spotlight");
    const dimFallback = document.getElementById("tx-pg-dim-fallback");
    const card = document.getElementById("tx-pg-card");
    const skipWrap = document.getElementById("tx-pg-skip-wrap");
    if (!spot || !card) return;

    const { vw, vh } = getViewportMetrics();
    const skipBottom = skipWrap ? Math.ceil(skipWrap.getBoundingClientRect().bottom) : 50;
    const safeTop = Math.max(56, skipBottom + 10);
    const safeBottom = 14;
    const sidePad = 12;

    const cardRect = card.getBoundingClientRect();
    const cardW = Math.min(vw - sidePad * 2, Math.round(cardRect.width || 344));
    const cardH = Math.min(vh - safeTop - safeBottom, Math.max(172, Math.ceil(cardRect.height || card.offsetHeight || 196)));

    if (!targetEl || !isElementVisibleOnScreen(targetEl)) {
      spot.style.display = "none";
      if (dimFallback) dimFallback.style.display = "block";
      const cx = Math.max(sidePad, Math.round((vw - cardW) / 2));
      const cy = Math.max(safeTop, Math.min(vh - cardH - safeBottom, Math.round((vh - cardH) / 2)));
      card.style.left = `${cx}px`;
      card.style.top = `${cy}px`;
      return;
    }

    const r = targetEl.getBoundingClientRect();
    const pad = 6;
    const headerH = getStickyHeaderHeight();
    const isHeaderTarget = Boolean(targetEl.closest("header"));
    const minSpotTop = isHeaderTarget ? 6 : Math.max(6, headerH + 4);

    const rawLeft = r.left - pad;
    const rawRight = r.right + pad;
    const rawTop = r.top - pad;
    const rawBottom = r.bottom + pad;

    const sx = Math.max(6, Math.min(vw - 46, Math.round(rawLeft)));
    const sx2 = Math.min(vw - 6, Math.max(sx + 40, Math.round(rawRight)));
    const sy = Math.max(minSpotTop, Math.min(vh - 46, Math.round(rawTop)));
    const sy2 = Math.min(vh - 6, Math.max(sy + 36, Math.round(rawBottom)));

    const sw = Math.max(40, sx2 - sx);
    const sh = Math.max(36, sy2 - sy);

    if (dimFallback) dimFallback.style.display = "none";
    spot.style.display = "block";
    spot.style.left = `${sx}px`;
    spot.style.top = `${sy}px`;
    spot.style.width = `${sw}px`;
    spot.style.height = `${sh}px`;

    const gap = 12;
    const spaceBelow = vh - (sy + sh) - safeBottom;
    const spaceAbove = sy - safeTop;

    let cy;
    if (spaceBelow >= cardH + gap) {
      cy = sy + sh + gap;
    } else if (spaceAbove >= cardH + gap) {
      cy = sy - cardH - gap;
    } else {
      const targetMidY = sy + sh / 2;
      if (targetMidY > vh * 0.58 && vh - safeTop >= cardH + safeBottom) {
        cy = safeTop;
      } else {
        cy = Math.max(safeTop, vh - cardH - safeBottom);
      }
    }

    cy = Math.max(safeTop, Math.min(vh - cardH - safeBottom, Math.round(cy)));
    const targetCenterX = sx + sw / 2;
    const cx = Math.max(sidePad, Math.min(vw - cardW - sidePad, Math.round(targetCenterX - cardW / 2)));

    card.style.left = `${cx}px`;
    card.style.top = `${cy}px`;
  }

  function scrollTargetIntoSafeView(target) {
    if (!target || target.closest("header")) return false;
    const { vh } = getViewportMetrics();
    const headerH = getStickyHeaderHeight();
    const r = target.getBoundingClientRect();
    const topClear = Math.max(64, headerH + 16);
    const bottomClear = vh - 120;

    if (r.top >= topClear && r.bottom <= bottomClear) return false;

    try {
      const targetDocTop = (window.scrollY || document.documentElement.scrollTop || 0) + r.top;
      const desiredTop = Math.max(0, Math.round(targetDocTop - topClear - 8));
      window.scrollTo({ top: desiredTop, behavior: "smooth" });
      return true;
    } catch (e) {
      try { target.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (err) {}
      return true;
    }
  }

  function scheduleReposition() {
    if (!isGuideOpen) return;
    if (repositionRaf) cancelAnimationFrame(repositionRaf);
    repositionRaf = requestAnimationFrame(() => {
      repositionRaf = null;
      if (!isGuideOpen || !activeSteps[stepIdx]) return;
      const target = currentTargetEl && currentTargetEl.isConnected
        ? currentTargetEl
        : findFirstVisibleTarget(activeSteps[stepIdx].selectors);
      currentTargetEl = target;
      positionSpotlightAndCard(target);
    });
  }

  function onGuideKeyDown(e) {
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
  }

  function bindActiveListeners() {
    if (activeListenersBound) return;
    activeListenersBound = true;
    window.addEventListener("resize", scheduleReposition, { passive: true });
    window.addEventListener("scroll", scheduleReposition, { passive: true });
    window.visualViewport?.addEventListener("resize", scheduleReposition, { passive: true });
    document.addEventListener("keydown", onGuideKeyDown);
  }

  function unbindActiveListeners() {
    if (!activeListenersBound) return;
    activeListenersBound = false;
    window.removeEventListener("resize", scheduleReposition);
    window.removeEventListener("scroll", scheduleReposition);
    window.visualViewport?.removeEventListener("resize", scheduleReposition);
    document.removeEventListener("keydown", onGuideKeyDown);
  }

  function renderStep(idx) {
    if (!activeSteps.length) return;
    stepIdx = Math.max(0, Math.min(activeSteps.length - 1, idx));
    const step = activeSteps[stepIdx];
    const pageLabel = currentPageKey().toUpperCase();

    document.getElementById("txPgBadge").textContent = `${pageLabel} GUIDE`;
    document.getElementById("txPgStepText").textContent = `${stepIdx + 1} / ${activeSteps.length}`;
    document.getElementById("txPgEmoji").textContent = step.emoji || "⚡";
    document.getElementById("txPgTitle").textContent = step.title || "Quick Feature Tip";
    document.getElementById("txPgBody").textContent = step.body || "";

    const actionsWrap = document.getElementById("txPgActions");
    const backBtn = document.getElementById("txPgBackBtn");
    const nextBtn = document.getElementById("txPgNextBtn");
    const isFirst = stepIdx === 0;
    if (actionsWrap) actionsWrap.classList.toggle("is-first", isFirst);
    if (backBtn) backBtn.style.display = isFirst ? "none" : "inline-flex";
    if (nextBtn) nextBtn.textContent = stepIdx === activeSteps.length - 1 ? "Got It ✓" : "Next →";

    const dotsEl = document.getElementById("txPgDots");
    if (dotsEl) {
      dotsEl.innerHTML = activeSteps.map((_, i) => `
        <span style="width:${i === stepIdx ? "16px" : "6px"};height:6px;border-radius:9999px;background:${i === stepIdx ? "#38BDF8" : "rgba(255,255,255,0.22)"};transition:width 0.2s ease;"></span>
      `).join("");
    }

    const target = findFirstVisibleTarget(step.selectors);
    currentTargetEl = target;

    const didScroll = scrollTargetIntoSafeView(target);
    clearTimeout(settleTimer);

    requestAnimationFrame(() => {
      positionSpotlightAndCard(target);
      settleTimer = setTimeout(() => {
        if (isGuideOpen) positionSpotlightAndCard(target);
      }, didScroll ? 340 : 120);
    });
  }

  function startGuide(force = false) {
    const page = currentPageKey();
    const rawSteps = PAGE_GUIDES[page];
    if (!rawSteps || !rawSteps.length) return false;

    if (!force) {
      if (!isDedicatedApp() || !hasLoggedInUser()) return false;
      if (localStorage.getItem(SKIP_ALL_KEY) === "1") return false;
      if (localStorage.getItem(GUIDE_PREFIX + page) === "1") return false;
      if (document.hidden || document.documentElement.classList.contains("tx-tab-frozen")) return false;
      if (hasBlockingModalOpen()) {
        scheduleAutoStart(1600);
        return false;
      }
    }

    const matched = rawSteps.filter((s) => Boolean(findFirstVisibleTarget(s.selectors)));
    activeSteps = matched.length > 0 ? matched : rawSteps.slice(0, 2);

    const ov = ensureGuideDom();
    isGuideOpen = true;
    ov.classList.add("is-active");
    bindActiveListeners();
    notifyParentDock(true);
    renderStep(0);
    return true;
  }

  function closeGuide(markSeen = true, muteAll = false) {
    clearTimeout(settleTimer);
    if (repositionRaf) { cancelAnimationFrame(repositionRaf); repositionRaf = null; }
    isGuideOpen = false;
    currentTargetEl = null;
    unbindActiveListeners();
    document.getElementById("tx-page-guide-overlay")?.classList.remove("is-active");
    notifyParentDock(false);

    if (typeof window.TournyxNative?.ensureScrollUnlocked === "function") {
      try { window.TournyxNative.ensureScrollUnlocked(); } catch (e) {}
    } else if (!hasBlockingModalOpen()) {
      document.body.classList.remove("modal-open", "overflow-hidden");
      document.body.style.overflow = "";
    }

    if (markSeen) persistKey(GUIDE_PREFIX + currentPageKey(), "1");
    if (muteAll) persistKey(SKIP_ALL_KEY, "1");
  }

  function scheduleAutoStart(delayMs = 900) {
    clearTimeout(autoStartTimer);
    autoStartTimer = setTimeout(() => {
      if (!isGuideOpen) startGuide(false);
    }, delayMs);
  }

  window.__txHandleGuideBack = function() {
    if (!isGuideOpen) return false;
    closeGuide(true, false);
    return true;
  };

  window.addEventListener("message", (e) => {
    const t = e?.data?.type;
    if (t === "TX_TAB_ACTIVATED" || t === "TX_SHELL_TOUR_DONE") {
      scheduleAutoStart(700);
    } else if (t === "TX_REPLAY_PAGE_GUIDE") {
      startGuide(true);
    } else if (t === "TX_TAB_STATE" && e?.data?.frozen && isGuideOpen) {
      closeGuide(false, false);
    }
  });

  window.addEventListener("pagehide", () => {
    clearTimeout(autoStartTimer);
    clearTimeout(settleTimer);
    if (repositionRaf) cancelAnimationFrame(repositionRaf);
    unbindActiveListeners();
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
    document.addEventListener("DOMContentLoaded", () => scheduleAutoStart(1050), { once: true });
  } else {
    scheduleAutoStart(1050);
  }
})();
