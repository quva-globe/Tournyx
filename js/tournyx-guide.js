/**
 * Tournyx Esports — Per-Page Interactive Spotlight Feature Guide (v13.1.0)
 * - Runs once per core page on Mobile & Desktop apps after the Shell Tour finishes.
 * - Zero idle scroll/resize/keydown overhead when closed (listeners bind only while active).
 * - Scroll-settled spotlight measurement + header/skip-pill anti-collision + tall-element clamping.
 * - Role/VIP-aware tips (1,000 Views = 1,000 TX PTS for Organizers & VIP; voice-only Clans).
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

  function getLoggedInUser() {
    try {
      const raw = localStorage.getItem("tournyx_user");
      if (!raw || raw === "undefined" || raw === "null") return null;
      const u = JSON.parse(raw);
      if (u?.email && String(u.email).toLowerCase() !== "guest@tournyx.com") return u;
    } catch (e) {}
    return null;
  }

  function hasLoggedInUser() {
    return Boolean(getLoggedInUser());
  }

  function canUploadReelsNow() {
    const u = getLoggedInUser();
    if (!u) return false;
    const role = String(u.role || "").trim().toLowerCase();
    if (role === "organizer" || role === "admin" || role === "superadmin") return true;
    return String(u.is_premium).toLowerCase() === "true" || u.is_vip === true;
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
        selectors: ["#hdrWalletPill", "#headerWalletPill", 'header a[href*="tickets"]'],
        emoji: "🎟️💰",
        title: "Points & Arena Pass Vault",
        body: "Track your live TX Points and Arena Passes anytime here. Tap to buy passes or view your transaction ledger."
      },
      {
        selectors: ["#tx-festival-spotlight", "#tx-gaming-hero-stage"],
        emoji: "🔥⚡",
        title: "Live Festival & Featured Drops",
        body: "Swipe seasonal championships, daily ₹0 practice scrims, and limited-time Arena Pass offers right at the top."
      },
      {
        selectors: ["#dailyCheckinCard", "#btnClaimStreak"],
        emoji: "🪙🎯",
        title: "7-Day Streak & Daily Check-In",
        body: "Tap Claim every day to earn free TX Points—reach Day 7 for a +100 PTS bonus toward tournament entries."
      },
      {
        selectors: ["#openScrimsStripTrack", "#homeReelsTrack", "#socialFeedContainer"],
        emoji: "🏆🎬",
        title: "Open Lobbies & Clutch Clips",
        body: "Jump straight into open Free Fire MAX, BGMI & CODM lobbies or tap any portrait highlight to open Clutch Reels."
      }
    ],
    explore: [
      {
        selectors: ["#tabBtnArena", ".exp-main-tab"],
        emoji: "🗺️⚔️",
        title: "Arena, Brackets & Community",
        body: "Switch cleanly between live tournaments, connected knockout bracket trees, and community lobbies."
      },
      {
        selectors: ["#searchInput", "#gameFilterPills"],
        emoji: "🔍🎮",
        title: "Fast Game & Prize Filters",
        body: "Filter Free Fire MAX, BGMI, CODM, and Valorant cups by Open Slots, ₹0 Scrims, or Mega Prize Pools."
      },
      {
        selectors: [".tourney-card", "#tournamentContainer > div:first-child"],
        emoji: "🚀🎟️",
        title: "Tap Any Card to Inspect & Join",
        body: "Open full prize breakdowns, rulebooks, and rosters. Pressing Back closes the sheet and keeps you on Explore."
      }
    ],
    matches: [
      {
        selectors: ['[role="tablist"]', "#matchTabs", ".match-tab", ".filter-tab"],
        emoji: "📋🔑",
        title: "Upcoming, Live & Past Matches",
        body: "Switch between your booked slots, live custom rooms, and verified match results here."
      },
      {
        selectors: [".match-vault-card", ".match-card", "#activeMatchesContainer > div:first-child", "#matchesList"],
        emoji: "🛡️🎮",
        title: "Private Room ID & 60s Password Pin",
        body: "When the host publishes Room ID & Password, tap Launch Game to copy the ID and pin the Password for 60 seconds."
      }
    ],
    reels: [
      {
        selectors: [],
        centerOnly: true,
        emoji: "🎬✨",
        title: "9:16 Clutch Reels & Timeline Seek",
        body: "Swipe up/down to browse clutches. Double-tap to like, hold the right edge for 2× speed, or tap/drag the bottom progress bar to skip. Watching full sponsor videos earns +15 TX PTS!"
      },
      {
        selectors: ['[data-tx-reel-upload="1"]', '[onclick*="openUploadReelModal"]'],
        condition: () => canUploadReelsNow(),
        emoji: "📤🎥",
        title: "VIP & Organizer Creator Studio",
        body: "Upload HD clips, trim highlights, apply 8 esports color LUTs, capture cover frames, and earn 1,000 TX PTS per 1,000 verified views."
      },
      {
        selectors: [".reel-action-btn", "[data-rlike-btn]", "[data-rmore-open]"],
        emoji: "❤️💬",
        title: "Engage, Share & Mini-Player",
        body: "Drop sticker comments, tune your For You feed, or pop out a floating Mini-Player while browsing other tabs."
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
        selectors: ['button[onclick*="showCreateForm"]', "#hubClansGrid > div:first-child", "#noClanState"],
        emoji: "🎙️⚡",
        title: "HD Background Opus Squad Voice",
        body: "Open any clan hub to launch low-latency Opus Squad Voice rooms with Push-to-Talk, live polls, drop-maps, and instant squad alerts."
      }
    ],
    profile: [
      {
        selectors: ["#profileHeroCard", "#btnHeroEdit"],
        emoji: "👑🪪",
        title: "Your Competitive Scouting Dossier",
        body: "Update your IGN, device specs, verified mobile OTP, and export your official A4 Esports Resume PDF."
      },
      {
        selectors: ["#headerWalletLink", "#btnHeroWithdraw"],
        emoji: "💸🏆",
        title: "0% Fee UPI Winnings Vault",
        body: "Withdraw verified tournament winnings directly to UPI at 0% platform fee—kept strictly separate from Arena Passes."
      },
      {
        selectors: ['button[onclick*="openAccountSwitcherModal"]', "#settingsContainer"],
        emoji: "⚙️🔐",
        title: "1-Tap Account Switch & Privacy",
        body: "Switch accounts cleanly on the first try, toggle Streamer Privacy Shield, or customize graphics & themes."
      }
    ],
    redeem: [
      {
        selectors: ["#btnClaimDailyStreak", ".redeem-streak-card", "main section"],
        emoji: "🎁🔥",
        title: "7-Day Check-In & Mystery Crate",
        body: "Claim daily free TX Points and open Mystery Supply Crates for Universal Arena Passes and bonus points."
      },
      {
        selectors: ["#rewardsGrid > div:first-child", "#rewardSearchInput"],
        emoji: "💎💳",
        title: "Live Rewards Store & Calculator",
        body: "Filter UPI Cash, Free Fire Diamonds, BGMI UC, or Gift Cards and track verified order codes below."
      }
    ],
    withdraw: [
      {
        selectors: ["#withdrawTerminalCard", "#withdrawAmount"],
        emoji: "💸⚡",
        title: "0% Platform Fee UPI & IMPS Payouts",
        body: "Withdraw verified tournament winnings straight to UPI or Bank IMPS with real-time 5-stage tracking."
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
        body: "Choose Ultra, Balanced, or Lite Power Saver mode. Refresh rate and visual quality adjust immediately."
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
  let scrollWatchRaf = null;
  let repositionRaf = null;
  let currentTargetEl = null;

  function getViewportMetrics() {
    const vv = window.visualViewport;
    const vw = Math.round(vv?.width || document.documentElement.clientWidth || window.innerWidth || 390);
    const vh = Math.round(vv?.height || document.documentElement.clientHeight || window.innerHeight || 800);
    return { vw, vh };
  }

  function getSafeAreaPx(side) {
    try {
      const rootStyle = window.getComputedStyle(document.documentElement);
      const v = parseFloat(rootStyle.getPropertyValue(side === "top" ? "--tx-native-safe-top" : "--tx-native-safe-bottom"));
      if (Number.isFinite(v) && v >= 0) return Math.round(v);
    } catch (e) {}
    return 0;
  }

  function getStickyHeaderHeight() {
    try {
      const hdr = document.querySelector("header");
      if (!hdr) return 0;
      const st = window.getComputedStyle(hdr);
      if (st.display === "none" || st.visibility === "hidden") return 0;
      if (st.position === "fixed" || st.position === "sticky") {
        const r = hdr.getBoundingClientRect();
        if (r.top <= 24 && r.height > 24 && r.height < 120) return Math.ceil(r.bottom);
      }
    } catch (e) {}
    return 0;
  }

  function isElementVisibleOnScreen(el) {
    if (!el || !el.isConnected) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 18 || r.height < 18) return false;
    const st = window.getComputedStyle(el);
    if (st.display === "none" || st.visibility === "hidden" || Number(st.opacity) < 0.1) return false;
    return true;
  }

  function findFirstVisibleTarget(selectors) {
    if (!Array.isArray(selectors) || selectors.length === 0) return null;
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
    if (window.__txShellTourActive === true) return true;
    try {
      if (window.parent && window.parent !== window) {
        const pDoc = window.parent.document;
        if (pDoc.getElementById("tx-tour-overlay")?.classList.contains("is-active")) return true;
        if (pDoc.getElementById("tx-welcome-modal")?.classList.contains("is-active")) return true;
        if (pDoc.getElementById("tx-tab-boot-skeleton")?.classList.contains("is-active")) return true;
        if (pDoc.getElementById("tx-app-update-modal")?.classList.contains("is-active")) return true;
        const sp = pDoc.getElementById("tx-animated-splash");
        if (sp && !sp.classList.contains("is-hiding")) return true;
      }
    } catch (e) {}
    return false;
  }

  function hasBlockingModalOpen() {
    if (isParentShellOverlayBusy()) return true;
    // On Home, wait until the first-time Shell Bottom-Dock Tour is completed so they never stack
    if (currentPageKey() === "index" && window.parent && window.parent !== window) {
      if (localStorage.getItem("tx_app_tour_v1_done") !== "1") return true;
    }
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
        background: rgba(3, 4, 10, 0.76) !important;
        display: none;
        pointer-events: none;
      }

      #tx-pg-skip-wrap {
        position: fixed !important;
        top: calc(max(var(--tx-native-safe-top, 0px), env(safe-area-inset-top, 0px)) + 12px) !important;
        right: 12px !important;
        bottom: auto !important;
        z-index: 2147483005 !important;
        display: flex !important;
        align-items: center;
        gap: 6px;
        max-width: calc(100vw - 24px) !important;
      }
      #tx-pg-skip-wrap.is-bottom-docked {
        top: auto !important;
        bottom: calc(max(var(--tx-native-safe-bottom, 0px), env(safe-area-inset-bottom, 0px)) + 14px) !important;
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
          0 0 0 9999px rgba(3, 4, 10, 0.76),
          0 0 24px rgba(56, 189, 248, 0.88),
          inset 0 0 12px rgba(56, 189, 248, 0.20);
        pointer-events: none !important;
        box-sizing: border-box !important;
        transition: left 0.18s cubic-bezier(0.22, 1, 0.36, 1), top 0.18s cubic-bezier(0.22, 1, 0.36, 1), width 0.18s ease, height 0.18s ease;
      }

      #tx-pg-card {
        position: fixed !important;
        z-index: 2147483003 !important;
        width: min(calc(100vw - 24px), 348px) !important;
        max-width: calc(100vw - 24px) !important;
        max-height: calc(100dvh - max(var(--tx-native-safe-top, 0px), env(safe-area-inset-top, 0px)) - max(var(--tx-native-safe-bottom, 0px), env(safe-area-inset-bottom, 0px)) - 96px) !important;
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
        transition: top 0.18s cubic-bezier(0.22, 1, 0.36, 1), left 0.18s cubic-bezier(0.22, 1, 0.36, 1);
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
          <span id="txPgBadge" style="font-family:JetBrains Mono,monospace;font-size:10px;font-weight:900;letter-spacing:0.10em;color:#38BDF8;text-transform:uppercase;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">GUIDE</span>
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

  function positionSpotlightAndCard(targetEl, forceCenter = false) {
    const spot = document.getElementById("tx-pg-spotlight");
    const dimFallback = document.getElementById("tx-pg-dim-fallback");
    const card = document.getElementById("tx-pg-card");
    const skipWrap = document.getElementById("tx-pg-skip-wrap");
    if (!spot || !card) return;

    const { vw, vh } = getViewportMetrics();
    const safeTopInset = getSafeAreaPx("top");
    const safeBotInset = getSafeAreaPx("bottom");
    const sidePad = 12;

    const isHeaderTarget = Boolean(targetEl && targetEl.closest("header"));
    if (skipWrap) {
      // Never cover header targets like Wallet Pill with the top-right Skip buttons
      skipWrap.classList.toggle("is-bottom-docked", isHeaderTarget);
    }

    const safeTop = isHeaderTarget ? (safeTopInset + 10) : Math.max(58, safeTopInset + 54);
    const safeBottom = isHeaderTarget ? (safeBotInset + 60) : (safeBotInset + 16);

    const cardRect = card.getBoundingClientRect();
    const cardW = Math.min(vw - sidePad * 2, Math.round(cardRect.width || 344));
    const cardH = Math.min(vh - safeTop - safeBottom, Math.max(176, Math.ceil(cardRect.height || card.offsetHeight || 204)));

    if (forceCenter || !targetEl || !isElementVisibleOnScreen(targetEl)) {
      spot.style.display = "none";
      if (dimFallback) dimFallback.style.display = "block";
      const cx = Math.max(sidePad, Math.round((vw - cardW) / 2));
      const cy = Math.max(safeTop, Math.min(vh - cardH - safeBottom, Math.round((vh - cardH) / 2)));
      card.style.left = `${cx}px`;
      card.style.top = `${cy}px`;
      return;
    }

    const r = targetEl.getBoundingClientRect();
    const headerH = getStickyHeaderHeight();
    const minSpotTop = isHeaderTarget ? (safeTopInset + 4) : Math.max(safeTopInset + 6, headerH + 4);
    const maxSpotHeight = Math.max(120, vh - minSpotTop - safeBottom - cardH - 28);

    // If element fills almost the entire viewport (e.g., full feed), clamp spotlight height so card NEVER overlaps it
    const pad = 6;
    const rawLeft = r.left - pad;
    const rawRight = r.right + pad;
    const rawTop = r.top - pad;
    const rawBottom = Math.min(r.bottom + pad, rawTop + Math.min(r.height + pad * 2, maxSpotHeight));

    const sx = Math.max(6, Math.min(vw - 46, Math.round(rawLeft)));
    const sx2 = Math.min(vw - 6, Math.max(sx + 40, Math.round(rawRight)));
    const sy = Math.max(minSpotTop, Math.min(vh - 52, Math.round(rawTop)));
    const sy2 = Math.min(vh - safeBottom - 6, Math.max(sy + 36, Math.round(rawBottom)));

    const sw = Math.max(40, sx2 - sx);
    const sh = Math.max(36, sy2 - sy);

    // If element is still off-screen vertically, fall back cleanly to centered dim card
    if (r.bottom < minSpotTop || r.top > vh - safeBottom) {
      spot.style.display = "none";
      if (dimFallback) dimFallback.style.display = "block";
      card.style.left = `${Math.max(sidePad, Math.round((vw - cardW) / 2))}px`;
      card.style.top = `${Math.max(safeTop, Math.round((vh - cardH) / 2))}px`;
      return;
    }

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
    } else if (spaceBelow >= spaceAbove) {
      cy = vh - cardH - safeBottom;
    } else {
      cy = safeTop;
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
    const topClear = Math.max(66, headerH + 14);
    const bottomClear = vh - 235; // Reserve clear space below for the guide card

    if (r.top >= topClear && r.bottom <= Math.max(topClear + 80, bottomClear)) return false;

    try {
      const targetDocTop = (window.scrollY || document.documentElement.scrollTop || 0) + r.top;
      const desiredTop = Math.max(0, Math.round(targetDocTop - topClear - 6));
      window.scrollTo({ top: desiredTop, behavior: "smooth" });
      return true;
    } catch (e) {
      try { target.scrollIntoView({ behavior: "auto", block: "start" }); } catch (err) {}
      return true;
    }
  }

  function watchScrollSettleAndPosition(target, forceCenter) {
    if (scrollWatchRaf) { cancelAnimationFrame(scrollWatchRaf); scrollWatchRaf = null; }
    clearTimeout(settleTimer);

    let lastY = window.scrollY || 0;
    let stableFrames = 0;
    let elapsedFrames = 0;

    const tick = () => {
      if (!isGuideOpen) { scrollWatchRaf = null; return; }
      positionSpotlightAndCard(target, forceCenter);
      const curY = window.scrollY || 0;
      if (Math.abs(curY - lastY) < 1) stableFrames++;
      else stableFrames = 0;
      lastY = curY;
      elapsedFrames++;

      if (stableFrames >= 4 || elapsedFrames >= 38) {
        scrollWatchRaf = null;
        positionSpotlightAndCard(target, forceCenter);
        return;
      }
      scrollWatchRaf = requestAnimationFrame(tick);
    };
    scrollWatchRaf = requestAnimationFrame(tick);
  }

  function scheduleReposition() {
    if (!isGuideOpen) return;
    if (repositionRaf) cancelAnimationFrame(repositionRaf);
    repositionRaf = requestAnimationFrame(() => {
      repositionRaf = null;
      if (!isGuideOpen || !activeSteps[stepIdx]) return;
      const step = activeSteps[stepIdx];
      const target = step.centerOnly
        ? null
        : (currentTargetEl && currentTargetEl.isConnected ? currentTargetEl : findFirstVisibleTarget(step.selectors));
      currentTargetEl = target;
      positionSpotlightAndCard(target, Boolean(step.centerOnly));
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

    const forceCenter = Boolean(step.centerOnly);
    const target = forceCenter ? null : findFirstVisibleTarget(step.selectors);
    currentTargetEl = target;

    const didScroll = target ? scrollTargetIntoSafeView(target) : false;
    if (didScroll) {
      watchScrollSettleAndPosition(target, forceCenter);
    } else {
      requestAnimationFrame(() => positionSpotlightAndCard(target, forceCenter));
    }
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

    // Only include steps whose role condition passes AND whose target actually exists on screen (or centerOnly)
    const eligible = rawSteps.filter((s) => {
      if (typeof s.condition === "function" && !s.condition()) return false;
      if (s.centerOnly) return true;
      return Boolean(findFirstVisibleTarget(s.selectors));
    });

    if (!eligible.length) return false;
    activeSteps = eligible;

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
    if (scrollWatchRaf) { cancelAnimationFrame(scrollWatchRaf); scrollWatchRaf = null; }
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
    if (t === "TX_SHELL_TOUR_ACTIVE") {
      window.__txShellTourActive = Boolean(e.data.active);
      if (e.data.active && isGuideOpen) closeGuide(false, false);
    } else if (t === "TX_SHELL_TOUR_DONE") {
      window.__txShellTourActive = false;
      scheduleAutoStart(750);
    } else if (t === "TX_TAB_ACTIVATED") {
      scheduleAutoStart(750);
    } else if (t === "TX_REPLAY_PAGE_GUIDE") {
      startGuide(true);
    } else if (t === "TX_TAB_STATE" && e?.data?.frozen && isGuideOpen) {
      closeGuide(false, false);
    }
  });

  window.addEventListener("pagehide", () => {
    clearTimeout(autoStartTimer);
    clearTimeout(settleTimer);
    if (scrollWatchRaf) cancelAnimationFrame(scrollWatchRaf);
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
    document.addEventListener("DOMContentLoaded", () => scheduleAutoStart(1100), { once: true });
  } else {
    scheduleAutoStart(1100);
  }
})();
