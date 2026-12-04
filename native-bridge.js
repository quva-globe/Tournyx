(() => {
  "use strict";

  const initialPathLower = (window.location.pathname || "").toLowerCase().replace(/\/+$/, "");
  if (initialPathLower.endsWith("app-shell.html") || initialPathLower.endsWith("/app-shell")) return;

  const APP_VERSION = "13.0.0";
  const PUBLIC_ORIGIN = "https://tournyx.in";
  const OAUTH_CALLBACK_URI = "in.tournyx.app://auth/callback";
  const VERSION_CHECK_URL = "https://tournyx.in/app-version.json";
  const SUPABASE_HOST = "zuatrwfrejnwfnldqqgy.supabase.co";
  const SUPABASE_URL = `https://${SUPABASE_HOST}`;
  const SUPABASE_ANON_KEY =
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp1YXRyd2ZyZWpud2ZubGRxcWd5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQwNDE5NjEsImV4cCI6MjA5OTYxNzk2MX0.zcJO4Es-DnuUKR-L_Eu44xIwmz4PxsFVCgs-t492t1g";
  const SUPABASE_AUTH_STORAGE_KEY = "sb-zuatrwfrejnwfnldqqgy-auth-token";
  const MSG_ORIGIN = (window.location.origin && window.location.origin !== "null") ? window.location.origin : "*";

  const PRIMARY_DOCK_PAGES = new Set([
    "index.html", "explore.html", "matches.html", "reels.html", "clans.html", "profile.html"
  ]);

  const KNOWN_PAGES = new Set([
    "index", "explore", "matches", "reels", "clans", "tournament",
    "resolve", "tickets", "withdraw", "redeem", "download", "profile",
    "login", "giveaway", "offer", "refer", "premium", "settings",
    "notifications", "support", "about", "contact", "feedback",
    "leaderboard", "blogs", "discord", "instagram", "youtube",
    "privacy", "terms", "refund", "Globe-support", "maintenance"
  ]);

  const SECURE_PAYMENT_PAGES = new Set(["tickets.html", "withdraw.html", "redeem.html"]);

  const PERSISTED_KEYS = [
    "tournyx_user",
    SUPABASE_AUTH_STORAGE_KEY,
    "tournyx_perf_tier",
    "tournyx_perf_auto",
    "tournyx_low_data",
    "tournyx_theme_config",
    "tournyx_psm",
    "tournyx_game_mode_120hz",
    "tournyx_flag_secure",
    "tournyx_offline_matches_v10",
    "tournyx_stream_device_audio",
    "tx_onboard_v6_done",
    "tx_app_tour_v1_done",
    "tx_perms_boot_v2",
    "tx_fcm_token"
  ];

  const GAME_PACKAGES = {
    freefiremax: "com.dts.freefiremax",
    freefire: "com.dts.freefireth",
    bgmi: "com.pubg.imobile",
    codm: "com.activision.callofduty.shooter",
    clashroyale: "com.supercell.clashroyale"
  };

  const DESKTOP_SIDEBAR_ITEMS = [
    { id: "index", label: "Home Arena", href: "index.html", icon: "fa-house" },
    { id: "explore", label: "Explore Cups", href: "explore.html", icon: "fa-compass" },
    { id: "matches", label: "My Matches", href: "matches.html", icon: "fa-trophy" },
    { id: "reels", label: "Clutch Reels", href: "reels.html", icon: "fa-clapperboard" },
    { id: "clans", label: "Clans & Voice", href: "clans.html", icon: "fa-shield-halved" },
    { id: "profile", label: "Player Profile", href: "profile.html", icon: "fa-user" },
    { id: "tickets", label: "Tickets & Wallet", href: "tickets.html", icon: "fa-ticket" },
    { id: "withdraw", label: "0% UPI Winnings", href: "withdraw.html", icon: "fa-wallet" },
    { id: "redeem", label: "Rewards Store", href: "redeem.html", icon: "fa-gift" },
    { id: "giveaway", label: "Giveaways", href: "giveaway.html", icon: "fa-box-open" },
    { id: "offer", label: "Offers Wall", href: "offer.html", icon: "fa-bullhorn" },
    { id: "refer", label: "Refer & Earn", href: "refer.html", icon: "fa-handshake-angle" },
    { id: "premium", label: "VIP Plans", href: "premium.html", icon: "fa-crown" },
    { id: "tournament", label: "Host Studio", href: "tournament.html", icon: "fa-satellite-dish" },
    { id: "settings", label: "App Engine", href: "settings.html", icon: "fa-sliders" },
    { id: "support", label: "Help & Support", href: "support.html", icon: "fa-headset" }
  ];

  const IGNORED_FIXED_IDS = new Set([
    "tx-desktop-sidebar",
    "tx-shell-sidebar",
    "tx-ptr-pill",
    "tx-update-pill",
    "tx-offline-pill",
    "tx-mini-sync-pill",
    "tx-common-loader",
    "tx-animated-splash",
    "tx-micro-rail",
    "tx-secure-pay-bar",
    "txPageSwitchLine",
    "txPageSwitchPill",
    "toast",
    "customToast",
    "offlineBanner",
    "ambientParticlesCanvas",
    "txParticlesCanvas",
    "gamerParticlesCanvas",
    "bgVideo",
    "auroraWebNav",
    "miniVoiceDock",
    "tx-voice-bar",
    "tournyx-voice-bar",
    "tx-floating-voice-pill"
  ]);

  const FAST_OVERLAY_SELECTOR = [
    "#tourneyDetailModal.active",
    ".tourney-detail-overlay.active",
    "#tx-yt-player-overlay.is-active",
    "#tx-page-guide-overlay.is-active",
    "#appOnboardingStage.is-open",
    "#commandDrawer.active",
    ".command-drawer.active",
    ".sheet-overlay.active",
    ".cmd-modal-overlay.active",
    "#celebrationOverlay.active",
    ".modal.active",
    ".modal.show",
    ".modal-overlay.active",
    ".auth-popup-overlay.active",
    "#ultimateSystemModal.active",
    "#theaterPlayerModal.active",
    "#videoModal.active",
    "#postVideoModal.active",
    "#voiceRoomModal.active",
    "#clanVoiceModal.active",
    "[data-tx-modal='open']"
  ].join(",");

  const topWin = (() => {
    try { return window.top || window; } catch (e) { return window; }
  })();

  const capObj = window.Capacitor || topWin.Capacitor || null;
  const isCapacitor = Boolean(capObj?.isNativePlatform?.());
  const isTauri = Boolean(window.__TAURI_INTERNALS__ || window.__TAURI__ || topWin.__TAURI_INTERNALS__ || topWin.__TAURI__);
  const isNative = isCapacitor || isTauri;
  const shellApi = (() => {
    try { return (window.parent && window.parent !== window && window.parent.TournyxShell) ? window.parent.TournyxShell : null; }
    catch (e) { return null; }
  })();
  const isInShell = Boolean(shellApi);
  const androidBridge = (() => {
    try { return window.TournyxAndroidBridge || topWin.TournyxAndroidBridge || null; }
    catch (e) { return null; }
  })();

  function detectPlatform() {
    if (isCapacitor) return (capObj.getPlatform?.() || "android").toLowerCase();
    if (isTauri) {
      const ua = navigator.userAgent || "";
      if (/Mac/i.test(ua)) return "macos";
      if (/Win/i.test(ua)) return "windows";
      return "linux";
    }
    return "web";
  }

  const platform = detectPlatform();
  const isAppleNative = platform === "ios" || platform === "macos";
  const isMobileNative = platform === "android" || platform === "ios";
  const isDesktopNative = platform === "windows" || platform === "macos" || platform === "linux";

  function currentPageFile() {
    const rawPath = (window.location.pathname || "/").replace(/\/+$/, "");
    const seg = (rawPath.split("/").pop() || "index.html").toLowerCase();
    if (!seg || seg === "/") return "index.html";
    return seg.includes(".") ? seg : `${seg}.html`;
  }

  // Boot top-level native launches inside persistent app-shell.html (preserves cross-tab Voice & Mini-Reel)
  if (isNative && window.self === window.top && !sessionStorage.getItem("tx_shell_bypass")) {
    const file = currentPageFile();
    const target = `${file}${window.location.search || ""}${window.location.hash || ""}`;
    window.location.replace(`app-shell.html?page=${encodeURIComponent(target)}`);
    return;
  }

  document.documentElement.dataset.txPlatform = platform;
  document.documentElement.dataset.txNative = isNative ? "true" : "false";
  if (isNative || isInShell) {
    document.documentElement.classList.add("is-native-app");
    document.documentElement.dataset.txDedicatedApp = "1";
  }

  // Desktop Shell Sidebar Coordination: hides duplicate in-page sidebars
  if (isInShell) {
    const syncDesktopShellClass = () => {
      const isDeskViewport = (topWin?.innerWidth || window.innerWidth) >= 1024;
      document.documentElement.classList.toggle("tx-in-desktop-shell", isDeskViewport);
    };
    syncDesktopShellClass();
    window.addEventListener("resize", syncDesktopShellClass, { passive: true });
  }

  if (isInShell && currentPageFile() === "login.html") {
    try {
      window.parent.postMessage({ type: "TX_AUTH_SCREEN_ACTIVE", active: true }, MSG_ORIGIN);
    } catch (e) {}
  }

  function getGameBoostInfo() {
    try {
      if (androidBridge?.getGameEngineBoostInfo) {
        return JSON.parse(androidBridge.getGameEngineBoostInfo() || "{}");
      }
    } catch (e) {}
    return { refreshRate: 60, gameMode: "60FPS_SMOOTH", hardwareAccelerated: true };
  }

  try {
    const boost = getGameBoostInfo();
    if (boost?.refreshRate) document.documentElement.dataset.txRefreshHz = String(boost.refreshRate);
  } catch (e) {}

  function isLowDataMode() {
    return localStorage.getItem("tournyx_low_data") === "1" ||
      localStorage.getItem("tournyx_data_saver") === "true" ||
      Boolean(navigator.connection?.saveData) ||
      !navigator.onLine;
  }

  // =========================================================================
  // 0. BULLETPROOF TRUSTED-TAP-ONLY HAPTICS GATE
  // =========================================================================
  let lastTrustedTapAt = 0;
  let lastHapticFiredAt = 0;

  function markTrustedTap(ev) {
    if (ev && ev.isTrusted) lastTrustedTapAt = Date.now();
  }
  window.addEventListener("pointerdown", markTrustedTap, { capture: true, passive: true });
  window.addEventListener("touchstart", markTrustedTap, { capture: true, passive: true });

  function canFireHapticNow() {
    if (document.hidden || document.documentElement.classList.contains("tx-tab-frozen")) return false;
    if (document.documentElement.getAttribute("data-perf-tier") === "lite") return false;
    if (localStorage.getItem("tournyx_haptics") === "false") return false;
    const now = Date.now();
    if (now - lastTrustedTapAt > 160) return false;
    if (now - lastHapticFiredAt < 220) return false;
    return true;
  }

  const origVibrate = typeof navigator.vibrate === "function" ? navigator.vibrate.bind(navigator) : null;
  if (origVibrate && !navigator.__txVibrateGuarded) {
    try {
      navigator.vibrate = function guardedVibrate(pattern) {
        if (!canFireHapticNow()) return false;
        lastHapticFiredAt = Date.now();
        try {
          const capped = Array.isArray(pattern)
            ? pattern.slice(0, 2).map((n) => Math.min(18, Math.max(4, Number(n) || 8)))
            : Math.min(16, Math.max(5, Number(pattern) || 8));
          return origVibrate(capped);
        } catch (e) { return false; }
      };
      navigator.__txVibrateGuarded = true;
    } catch (e) {}
  }

  function doNativeHaptic(style = "light") {
    if (!canFireHapticNow()) return;
    lastHapticFiredAt = Date.now();
    try {
      const h = capObj?.Plugins?.Haptics;
      if (h?.impact) {
        h.impact({ style: style === "heavy" ? "MEDIUM" : "LIGHT" });
        return;
      }
      if (origVibrate) origVibrate(style === "heavy" ? 14 : 7);
    } catch (e) {}
  }

  // =========================================================================
  // 1. ZERO-THRASH COMPOSITOR ENGINE + DRAGGABLE VOICE STYLES
  //    (No root <html> scroll-class toggling -> Zero mid-scroll reflows!)
  // =========================================================================
  function injectTurboSmoothnessStyles() {
    if (document.getElementById("tx-turbo-smooth-css")) return;
    const style = document.createElement("style");
    style.id = "tx-turbo-smooth-css";
    style.textContent = `
      html.tx-tab-frozen *,
      html.tx-tab-frozen *::before,
      html.tx-tab-frozen *::after {
        animation-play-state: paused !important;
        transition: none !important;
      }
      html.tx-tab-frozen canvas {
        visibility: hidden !important;
      }

      .clan-card,
      .clan-fast-card,
      .tournament-card,
      .tourney-card,
      .feed-card,
      .tx-fast-card,
      .match-vault-card,
      .reward-sku-card,
      [data-clan-card],
      [data-tournament-card],
      [data-feed-card] {
        content-visibility: auto;
        contain-intrinsic-size: auto 210px;
        contain: layout style paint;
      }

      @media (max-width: 1023px) {
        .clan-card,
        .tournament-card,
        .tourney-card,
        .feed-card,
        [data-clan-card],
        [data-tournament-card] {
          backdrop-filter: none !important;
          -webkit-backdrop-filter: none !important;
          background: linear-gradient(155deg, rgba(22, 26, 46, 0.94) 0%, rgba(10, 12, 22, 0.98) 100%) !important;
        }
      }

      /* Universal Draggable Voice Dock Cursor & Anti-Select */
      [data-tx-voice-draggable="1"] {
        touch-action: none !important;
        user-select: none !important;
        -webkit-user-select: none !important;
        cursor: grab !important;
      }
      [data-tx-voice-draggable="1"].tx-is-dragging {
        cursor: grabbing !important;
        transition: none !important;
        box-shadow: 0 22px 48px rgba(0, 0, 0, 0.90), 0 0 0 1.5px rgba(56, 189, 248, 0.65) !important;
      }

      /* Contain overscroll ONLY inside modal sheets (never on main scroll root!) */
      .sheet-scroll-body, .sheet-body, .cmd-modal-body {
        -webkit-overflow-scrolling: touch;
        overscroll-behavior-y: contain;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }
  injectTurboSmoothnessStyles();

  function initTabFreezeListener() {
    window.addEventListener("message", (e) => {
      if (!isTrustedOrigin(e.origin)) return;
      if (e?.data?.type === "TX_TAB_STATE") {
        const frozen = Boolean(e.data.frozen);
        document.documentElement.classList.toggle("tx-tab-frozen", frozen);
        if (frozen && !hasActiveLocalVoiceOrScreen()) {
          document.querySelectorAll("video").forEach((v) => {
            try { if (!v.paused) v.pause(); } catch (err) {}
          });
        }
      } else if (e?.data?.type === "TX_TAB_HIDDEN" && !hasActiveLocalVoiceOrScreen()) {
        document.querySelectorAll("video").forEach((v) => {
          try { if (!v.paused) v.pause(); } catch (err) {}
        });
      }
    });
  }

  function isHighSpecDevice() {
    const mem = Number(navigator.deviceMemory) || (isDesktopNative ? 8 : 4);
    const cores = Number(navigator.hardwareConcurrency) || 4;
    let flagshipGpu = false;
    try {
      const c = document.createElement("canvas");
      const gl = c.getContext("webgl") || c.getContext("experimental-webgl");
      if (gl) {
        const dbg = gl.getExtension("WEBGL_debug_renderer_info");
        const r = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "").toLowerCase() : "";
        if (/rtx|gtx 16|gtx 2|radeon rx|apple m[1-9]|adreno \(tm\) [78]\d\d|adreno [78]\d\d|mali-g7[89]|immortalis|xclipse/i.test(r)) {
          flagshipGpu = true;
        }
      }
    } catch (e) {}
    return flagshipGpu || (mem >= 8 && cores >= 8);
  }

  function detectHardwareTierAuto() {
    const reduce = Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
    const saveData = Boolean(navigator.connection?.saveData);
    if (reduce || saveData || localStorage.getItem("tournyx_psm") === "true") return "lite";
    const mem = Number(navigator.deviceMemory) || 4;
    const cores = Number(navigator.hardwareConcurrency) || 4;
    if (mem <= 2 || cores <= 4) return "lite";
    return "balanced";
  }

  function isAutoPerfEnabled() {
    return localStorage.getItem("tournyx_perf_auto") !== "0";
  }

  function syncPerfTier(tierOverride, autoOverride) {
    if (typeof autoOverride === "boolean") {
      localStorage.setItem("tournyx_perf_auto", autoOverride ? "1" : "0");
    }
    const autoMode = isAutoPerfEnabled();
    let t = tierOverride || (!autoMode ? localStorage.getItem("tournyx_perf_tier") : "") ||
      (topWin?.document?.documentElement?.getAttribute("data-perf-tier")) || "";
    if (!t || !["ultra", "balanced", "lite"].includes(t)) {
      t = detectHardwareTierAuto();
    }
    document.documentElement.setAttribute("data-perf-tier", t);

    // Let app-shell.html own native refresh rate inside shell (zero 60/120Hz ping-pong!)
    if (!isInShell) {
      try {
        const wantHighHz = t !== "lite" && localStorage.getItem("tournyx_psm") !== "true" && localStorage.getItem("tournyx_game_mode_120hz") !== "false";
        androidBridge?.setHighRefreshRate?.(wantHighHz);
      } catch (e) {}
    }

    updateGraphicsLabelsInDom();
    return t;
  }

  function getGraphicsBadgeText() {
    const t = (document.documentElement.getAttribute("data-perf-tier") || "balanced").toUpperCase();
    const highHz = t !== "LITE" && localStorage.getItem("tournyx_game_mode_120hz") !== "false";
    return highHz ? `${t} • MAX HZ` : `${t} • 60 FPS`;
  }

  function updateGraphicsLabelsInDom() {
    const txt = getGraphicsBadgeText();
    document.querySelectorAll("[data-tx-gfx-label]").forEach((el) => { el.textContent = txt; });
  }

  function cycleGraphicsMode() {
    doNativeHaptic("light");
    const curTier = document.documentElement.getAttribute("data-perf-tier") || "balanced";
    const nextTier = curTier === "balanced" ? "lite" : (curTier === "lite" ? "ultra" : "balanced");

    localStorage.setItem("tournyx_perf_auto", "0");
    localStorage.setItem("tournyx_perf_tier", nextTier);
    syncPerfTier(nextTier, false);
    shellApi?.setPerfTier?.(nextTier, false);
    emitShellToast(
      `Graphics set to ${nextTier.toUpperCase()}`,
      { tag: "GRAPHICS ENGINE", icon: "fa-gauge-high", key: "gfx_mode" }
    );
  }

  let fpsWatchRaf = null;
  function runStartupFpsWatchdog() {
    if (!isAutoPerfEnabled() || sessionStorage.getItem("tx_fps_checked") === "1") return;
    const curTier = document.documentElement.getAttribute("data-perf-tier") || "balanced";
    if (curTier === "lite") return;
    sessionStorage.setItem("tx_fps_checked", "1");

    let frames = 0;
    let startTs = 0;
    const sample = (ts) => {
      if (document.hidden || document.documentElement.classList.contains("tx-tab-frozen")) {
        fpsWatchRaf = null;
        return;
      }
      if (!startTs) startTs = ts;
      frames++;
      const elapsed = ts - startTs;
      if (elapsed >= 1200) {
        fpsWatchRaf = null;
        const fps = (frames * 1000) / Math.max(1, elapsed);
        if (fps < 32 && isAutoPerfEnabled()) {
          const stepped = curTier === "ultra" ? "balanced" : "lite";
          localStorage.setItem("tournyx_perf_tier", stepped);
          syncPerfTier(stepped, true);
          shellApi?.setPerfTier?.(stepped, true);
        }
        return;
      }
      fpsWatchRaf = requestAnimationFrame(sample);
    };
    setTimeout(() => { fpsWatchRaf = requestAnimationFrame(sample); }, 2200);
  }

  syncPerfTier();
  window.addEventListener("tournyx:perf-tier-change", (e) => syncPerfTier(e?.detail?.tier, e?.detail?.auto));
  window.addEventListener("pagehide", () => { if (fpsWatchRaf) cancelAnimationFrame(fpsWatchRaf); });

  function escapeHtml(str) {
    return String(str ?? "").replace(/[&<>"'`=/]/g, (s) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "/": "&#x2F;", "`": "&#x60;", "=": "&#x3D;"
    }[s]));
  }

  function isTrustedOrigin(origin) {
    if (!origin || origin === "null" || origin === window.location.origin) return true;
    try {
      const h = new URL(origin).hostname.toLowerCase();
      return h === "app.tournyx.in" || h === "tournyx.in" || h === "www.tournyx.in" || h === "localhost" || h === "tauri.localhost";
    } catch (e) { return false; }
  }

  function emitShellToast(message, opts = {}) {
    if (isInShell) {
      window.parent.postMessage({ type: "TX_TOAST", message: String(message || ""), opts }, MSG_ORIGIN);
      return;
    }
    if (typeof window.showToast === "function") {
      window.showToast(String(message || ""), Boolean(opts.error || opts.warn));
    }
  }

  // =========================================================================
  // 2. PERSISTENT OS STORAGE MIRROR, ATOMIC SIGN-OUT & SELF-HEALING WATCHDOG
  // =========================================================================
  const origSetItem = Storage.prototype.setItem;
  const origRemoveItem = Storage.prototype.removeItem;
  const origClear = Storage.prototype.clear;
  let signOutBroadcasted = false;

  function triggerAtomicSignOut() {
    if (signOutBroadcasted) return;
    signOutBroadcasted = true;
    try { forceStopLocalVoiceTracks(); } catch (e) {}

    if (isInShell) {
      try {
        window.parent.postMessage({ type: "TX_SIGN_OUT" }, MSG_ORIGIN);
      } catch (e) {}
      setTimeout(() => { signOutBroadcasted = false; }, 1200);
      return;
    }

    const wipeKeys = ["tournyx_user", "tournyx_userData", SUPABASE_AUTH_STORAGE_KEY];
    wipeKeys.forEach((k) => {
      try { origRemoveItem.call(window.localStorage, k); } catch (e) {}
      if (isCapacitor) {
        try { capObj?.Plugins?.Preferences?.remove?.({ key: k }); } catch (e) {}
      }
    });
    window.location.replace("login.html");
  }

  Storage.prototype.setItem = function(key, value) {
    origSetItem.call(this, key, value);
    if (isCapacitor && this === window.localStorage && PERSISTED_KEYS.includes(key)) {
      try { capObj?.Plugins?.Preferences?.set?.({ key, value: String(value) }); } catch (e) {}
    }
  };

  Storage.prototype.removeItem = function(key) {
    origRemoveItem.call(this, key);
    if (this === window.localStorage) {
      if (isCapacitor && PERSISTED_KEYS.includes(key)) {
        try { capObj?.Plugins?.Preferences?.remove?.({ key }); } catch (e) {}
      }
      if (isInShell && (key === "tournyx_user" || key === SUPABASE_AUTH_STORAGE_KEY) && currentPageFile() !== "login.html") {
        triggerAtomicSignOut();
      }
    }
  };

  Storage.prototype.clear = function() {
    origClear.call(this);
    if (this === window.localStorage && isInShell && currentPageFile() !== "login.html") {
      triggerAtomicSignOut();
    }
  };

  function initRuntimeSelfHealer() {
    const jsonKeys = [
      "tournyx_user", "tournyx_theme_config", "tournyx_offline_matches_v10",
      "tournyx_tickets_v90_cache", "tournyx_withdraw_v112_cache",
      "tournyx_refer_v112_cache", "tournyx_redeem_v112_cache"
    ];
    for (const k of jsonKeys) {
      try {
        const raw = localStorage.getItem(k);
        if (raw && raw !== "undefined" && raw !== "null") JSON.parse(raw);
      } catch (e) {
        if (k !== "tournyx_user") {
          try { origRemoveItem.call(window.localStorage, k); } catch (err) {}
        }
      }
    }

    const reported = new Set();
    const reportErrorSilently = (kind, msg) => {
      const sig = `${currentPageFile()}|${kind}|${String(msg || "").slice(0, 90)}`;
      if (!msg || reported.has(sig) || reported.size > 5) return;
      reported.add(sig);
      if (/QuotaExceededError/i.test(String(msg))) {
        ["tournyx_txns", "tournyx_my_clans_cache", "tournyx_tickets_v90_cache"].forEach((k) => {
          try { origRemoveItem.call(window.localStorage, k); } catch (e) {}
        });
      }
    };

    window.addEventListener("error", (ev) => reportErrorSilently("err", ev?.message || ""));
    window.addEventListener("unhandledrejection", (ev) => reportErrorSilently("rej", ev?.reason?.message || String(ev?.reason || "")));
  }
  initRuntimeSelfHealer();

  const TournyxLoader = {
    bar() {},
    show(lbl) { try { shellApi?.showLoader?.(lbl); } catch (e) {} },
    hide() { try { shellApi?.hideLoader?.(); } catch (e) {} }
  };
  window.TournyxLoader = TournyxLoader;

  // =========================================================================
  // 3. SIDEBAR / COMMAND DRAWER APP VERSION & GRAPHICS CARD
  // =========================================================================
  function buildDrawerMetaCardElement() {
    const highHz = localStorage.getItem("tournyx_game_mode_120hz") !== "false" &&
      (document.documentElement.getAttribute("data-perf-tier") || "balanced") !== "lite";
    const platLabel = platform.toUpperCase() + (highHz ? " • MAX HZ" : " • 60 FPS");
    const lowDataOn = localStorage.getItem("tournyx_low_data") === "1";

    const card = document.createElement("div");
    card.className = "tx-drawer-meta-card";
    card.setAttribute("data-tx-meta-card", "1");
    card.innerHTML = `
      <div class="tx-drawer-meta-row">
        <div style="display:flex;align-items:center;gap:8px;min-width:0;">
          <img src="logo-transparent.png" onerror="if(!this.dataset.f1){this.dataset.f1='1';this.src='logo-transpernt.png';}else{this.onerror=null;this.src='favicon.png';}" alt="Tournyx" style="width:24px;height:24px;object-fit:contain;flex-shrink:0;">
          <div style="min-width:0;">
            <div style="font-size:11.5px;font-weight:800;color:#FFFFFF;line-height:1.15;">Tournyx Esports</div>
            <div style="font-family:JetBrains Mono,monospace;font-size:9.5px;color:#38BDF8;font-weight:700;">v${escapeHtml(APP_VERSION)} • ${escapeHtml(platLabel)}</div>
          </div>
        </div>
        <span style="padding:3px 7px;border-radius:9999px;background:rgba(16,185,129,0.16);border:1px solid rgba(16,185,129,0.40);color:#10B981;font-family:JetBrains Mono,monospace;font-size:8.5px;font-weight:800;">LIVE</span>
      </div>

      <div class="tx-drawer-meta-row" style="padding-top:6px;border-top:1px solid rgba(255,255,255,0.08);">
        <span style="font-size:11px;font-weight:700;color:#CBD5E1;"><i class="fa-solid fa-gauge-high" style="color:#8B5CF6;margin-right:6px;"></i>Graphics</span>
        <button type="button" class="tx-drawer-gfx-btn" data-tx-gfx-toggle="1" data-tx-gfx-label="1">${escapeHtml(getGraphicsBadgeText())}</button>
      </div>

      <div class="tx-drawer-meta-row">
        <span style="font-size:11px;font-weight:700;color:#CBD5E1;"><i class="fa-solid fa-wifi" style="color:#FBBF24;margin-right:6px;"></i>Low-Data Saver</span>
        <button type="button" class="tx-drawer-gfx-btn" data-tx-lowdata-toggle="1"
          style="border-color:rgba(251,191,36,0.45);background:${lowDataOn ? "rgba(251,191,36,0.24)" : "rgba(255,255,255,0.08)"};color:#FBBF24;">
          ${lowDataOn ? "ON" : "OFF"}
        </button>
      </div>
    `;

    card.querySelector("[data-tx-gfx-toggle]")?.addEventListener("click", (e) => {
      e.stopPropagation();
      cycleGraphicsMode();
    });

    card.querySelector("[data-tx-lowdata-toggle]")?.addEventListener("click", (e) => {
      e.stopPropagation();
      const next = localStorage.getItem("tournyx_low_data") !== "1";
      window.TournyxNative?.setLowData?.(next);
      e.currentTarget.textContent = next ? "ON" : "OFF";
      e.currentTarget.style.background = next ? "rgba(251,191,36,0.24)" : "rgba(255,255,255,0.08)";
    });

    return card;
  }

  function injectSidebarVersionAndGraphics() {
    const page = currentPageFile();
    if (page === "login.html") return;

    const containers = [
      document.getElementById("commandDrawer"),
      document.querySelector(".command-drawer"),
      document.getElementById("desktopSidebar")
    ].filter(Boolean);

    containers.forEach((box) => {
      if (box.querySelector("[data-tx-meta-card='1']")) return;
      const scrollHost = box.querySelector(".overflow-y-auto, nav") || box;
      scrollHost.appendChild(buildDrawerMetaCardElement());
    });
  }

  function mountDesktopPersistentSidebar() {
    const page = currentPageFile();
    if (page === "login.html" || isInShell) return;
    if (isMobileNative || window.innerWidth < 1024) return;
    if (document.getElementById("desktopSidebar") || document.getElementById("tx-desktop-sidebar")) return;

    const activeId = page.replace(/\.html$/i, "") || "index";
    const kbdShortcut = platform === "macos" || /Mac/i.test(navigator.userAgent) ? "⌘K" : "Ctrl K";

    const aside = document.createElement("aside");
    aside.id = "tx-desktop-sidebar";
    aside.setAttribute("aria-label", "Tournyx Desktop Navigation");
    aside.innerHTML = `
      <a href="index.html" class="tx-sb-brand">
        <img src="logo-transparent.png" onerror="if(!this.dataset.f1){this.dataset.f1='1';this.src='logo-transpernt.png';}else{this.onerror=null;this.src='favicon.png';}" alt="Tournyx">
        <div>
          <div class="tx-sb-brand-name">TOURNYX</div>
          <div style="font-size:9px;letter-spacing:0.18em;color:#38BDF8;font-family:JetBrains Mono,monospace;">v${escapeHtml(APP_VERSION)} • ARENA</div>
        </div>
      </a>
      <button id="txSbCmdBtn" type="button" class="tx-sb-search-btn">
        <span><i class="fa-solid fa-magnifying-glass" style="margin-right:8px;color:#38BDF8;"></i>Quick Jump</span>
        <span style="font-family:JetBrains Mono,monospace;font-size:10px;padding:2px 6px;border-radius:6px;border:1px solid rgba(255,255,255,0.14);">${kbdShortcut}</span>
      </button>
      <nav class="tx-sb-nav">
        ${DESKTOP_SIDEBAR_ITEMS.map((item) => `
          <a href="${item.href}" class="tx-sb-link ${activeId === item.id ? "is-active" : ""}" ${activeId === item.id ? 'aria-current="page"' : ""}>
            <i class="fa-solid ${item.icon}"></i>
            <span>${item.label}</span>
          </a>
        `).join("")}
      </nav>
      <div class="tx-sb-footer"></div>
    `;

    aside.querySelector(".tx-sb-footer")?.appendChild(buildDrawerMetaCardElement());
    document.body.appendChild(aside);
    document.body.classList.add("tx-has-desktop-sidebar");
    aside.querySelector("#txSbCmdBtn")?.addEventListener("click", () => toggleCommandPalette(true));
  }

  // =========================================================================
  // 4. DIRECT NATIVE ANDROID & iOS GEOLOCATION ENGINE
  // =========================================================================
  const pendingLocationQueue = [];

  if (platform === "android" && androidBridge?.requestLocationAndFetch) {
    window.addEventListener("tournyx:native-location", (e) => {
      const d = e?.detail || {};
      const pos = {
        coords: {
          latitude: Number(d.latitude),
          longitude: Number(d.longitude),
          accuracy: Number(d.accuracy) || 25,
          altitude: null, altitudeAccuracy: null, heading: null, speed: null
        },
        timestamp: Number(d.timestamp) || Date.now()
      };
      while (pendingLocationQueue.length > 0) {
        const item = pendingLocationQueue.shift();
        clearTimeout(item.timer);
        try { if (typeof item.successCb === "function") item.successCb(pos); } catch (err) {}
      }
    });

    window.addEventListener("tournyx:native-location-error", (e) => {
      const d = e?.detail || {};
      const errObj = { code: Number(d.code) || 1, message: String(d.message || "Location permission required.") };
      if (d.message) emitShellToast(d.message, { warn: true, key: "loc_err" });
      while (pendingLocationQueue.length > 0) {
        const item = pendingLocationQueue.shift();
        clearTimeout(item.timer);
        try { if (typeof item.errorCb === "function") item.errorCb(errObj); } catch (err) {}
      }
    });

    const nativeAndroidGetCurrentPosition = function(successCb, errorCb, options) {
      const timeoutMs = Math.min(20000, Math.max(9000, Number(options?.timeout) || 14000));
      const entry = {
        successCb,
        errorCb,
        timer: setTimeout(() => {
          const idx = pendingLocationQueue.indexOf(entry);
          if (idx >= 0) pendingLocationQueue.splice(idx, 1);
          if (typeof errorCb === "function") errorCb({ code: 3, message: "Location request timed out. Please retry." });
        }, timeoutMs)
      };
      pendingLocationQueue.push(entry);
      try {
        androidBridge.requestLocationAndFetch();
      } catch (err) {
        clearTimeout(entry.timer);
        const idx = pendingLocationQueue.indexOf(entry);
        if (idx >= 0) pendingLocationQueue.splice(idx, 1);
        if (typeof errorCb === "function") errorCb({ code: 2, message: "Could not start native location." });
      }
    };

    try {
      if (window.Geolocation?.prototype) {
        Object.defineProperty(window.Geolocation.prototype, "getCurrentPosition", {
          configurable: true, writable: true, value: nativeAndroidGetCurrentPosition
        });
      }
      if (navigator.geolocation) navigator.geolocation.getCurrentPosition = nativeAndroidGetCurrentPosition;
    } catch (e) {}

    if (navigator.permissions?.query) {
      const origPermQuery = navigator.permissions.query.bind(navigator.permissions);
      navigator.permissions.query = function(desc) {
        if (desc?.name === "geolocation") {
          return Promise.resolve({ state: androidBridge.hasLocationAccess?.() ? "granted" : "prompt", onchange: null });
        }
        return origPermQuery(desc);
      };
    }
  } else if (platform === "ios" && isCapacitor && navigator.geolocation) {
    const nativeGeo = capObj?.Plugins?.Geolocation;
    const origGetPos = navigator.geolocation.getCurrentPosition.bind(navigator.geolocation);
    if (nativeGeo?.getCurrentPosition) {
      navigator.geolocation.getCurrentPosition = async function(successCb, errorCb, options) {
        try {
          let perm = await nativeGeo.checkPermissions?.();
          if ((perm?.location || perm?.coarseLocation) !== "granted") perm = await nativeGeo.requestPermissions?.();
          if ((perm?.location || perm?.coarseLocation) === "denied") {
            if (typeof errorCb === "function") errorCb({ code: 1, message: "Location permission denied." });
            return;
          }
          const pos = await nativeGeo.getCurrentPosition({
            enableHighAccuracy: Boolean(options?.enableHighAccuracy),
            timeout: Math.min(18000, Math.max(6000, Number(options?.timeout) || 12000)),
            maximumAge: Number(options?.maximumAge) || 60000
          });
          if (typeof successCb === "function") successCb(pos);
        } catch (err) {
          origGetPos(successCb, errorCb, options);
        }
      };
    }
  }

  // =========================================================================
  // 5. 1-TAP NATIVE OAUTH (CAPACITOR 8 + TAURI 2)
  // =========================================================================
  function installSupabaseOAuthHook() {
    if (!isNative) return;

    const wrapCreateClient = (sbObj) => {
      if (!sbObj || typeof sbObj.createClient !== "function" || sbObj.__txWrapped) return;
      const origCreate = sbObj.createClient.bind(sbObj);
      sbObj.__txWrapped = true;

      sbObj.createClient = function(...args) {
        const client = origCreate(...args);
        if (client?.auth && typeof client.auth.signInWithOAuth === "function" && !client.auth.__txOAuthWrapped) {
          const origOAuth = client.auth.signInWithOAuth.bind(client.auth);
          client.auth.__txOAuthWrapped = true;

          client.auth.signInWithOAuth = async function(credentials) {
            if (isCapacitor) {
              try {
                const opts = Object.assign({}, credentials?.options || {}, {
                  redirectTo: `${OAUTH_CALLBACK_URI}?source=app`,
                  skipBrowserRedirect: true
                });
                const res = await origOAuth(Object.assign({}, credentials, { options: opts }));
                if (res?.data?.url) {
                  if (platform === "android" && androidBridge?.openOAuthUrl) {
                    androidBridge.openOAuthUrl(res.data.url);
                  } else if (isInShell) {
                    window.parent.postMessage({ type: "TX_OPEN_OAUTH", url: res.data.url }, MSG_ORIGIN);
                  } else if (capObj?.Plugins?.Browser?.open) {
                    await capObj.Plugins.Browser.open({ url: res.data.url, toolbarColor: "#000000" });
                  }
                }
                return res;
              } catch (err) {
                return origOAuth(credentials);
              }
            }

            if (isTauri) {
              const opts = Object.assign({}, credentials?.options || {}, {
                redirectTo: `${window.location.origin}/login.html?native_oauth=1`
              });
              return origOAuth(Object.assign({}, credentials, { options: opts }));
            }
            return origOAuth(credentials);
          };

          const urlParams = new URLSearchParams(window.location.search);
          const hashParams = new URLSearchParams((window.location.hash || "").replace(/^#/, ""));
          const pkceCode = urlParams.get("code");
          const accTok = hashParams.get("access_token");
          const refTok = hashParams.get("refresh_token");

          if (urlParams.get("native_oauth") === "1" && !client.auth.__txOAuthFinalized) {
            client.auth.__txOAuthFinalized = true;
            const persist = () => {
              const tok = localStorage.getItem(SUPABASE_AUTH_STORAGE_KEY);
              if (tok) capObj?.Plugins?.Preferences?.set?.({ key: SUPABASE_AUTH_STORAGE_KEY, value: tok });
            };
            if (pkceCode && typeof client.auth.exchangeCodeForSession === "function") {
              client.auth.exchangeCodeForSession(pkceCode).then(persist).catch(() => {});
            } else if (accTok && refTok && typeof client.auth.setSession === "function") {
              client.auth.setSession({ access_token: accTok, refresh_token: refTok }).then(persist).catch(() => {});
            }
          }
        }
        return client;
      };
    };

    if (window.supabase) {
      wrapCreateClient(window.supabase);
    } else {
      let _sb;
      try {
        Object.defineProperty(window, "supabase", {
          configurable: true,
          get() { return _sb; },
          set(val) { _sb = val; wrapCreateClient(val); }
        });
      } catch (e) {}
    }
  }
  installSupabaseOAuthHook();

  // =========================================================================
  // 6. ALL-PAGE VOICE + ZERO-FREEZE ANDROID & WINDOWS SCREEN SHARE +
  //    ANDROID INTERNAL GAME AUDIO (PCM16 -> LIVE WEBRTC AUDIO TRACK)
  // =========================================================================
  const liveMicTracks = new Set();
  let voiceHangupCooldownUntil = 0;
  let applyingNativeVoiceSync = false;
  let localSpeakerOn = true;
  let screenSharePending = null;
  let screenCanvas = null;
  let screenCtx = null;
  let screenImgLoader = null;
  let screenBusyResetTimer = null;
  let screenStream = null;
  let screenDrawBusy = false;
  let isScreenSharingNow = false;
  let streamDeviceAudioEnabled = localStorage.getItem("tournyx_stream_device_audio") !== "false";

  let screenAudioCtx = null;
  let screenAudioGain = null;
  let screenAudioDest = null;
  let screenAudioNextPlayTime = 0;
  let screenAudioTrack = null;

  function hasActiveLocalVoiceOrScreen() {
    if (isScreenSharingNow) return true;
    for (const t of liveMicTracks) {
      if (t && t.readyState === "live") return true;
    }
    return false;
  }

  function removeHiddenScreenCanvas() {
    clearTimeout(screenBusyResetTimer);
    screenBusyResetTimer = null;
    if (screenImgLoader) {
      screenImgLoader.onload = null;
      screenImgLoader.onerror = null;
      screenImgLoader = null;
    }
    if (screenCanvas && screenCanvas.parentNode) {
      try { screenCanvas.remove(); } catch (e) {}
    }
    screenCanvas = null;
    screenCtx = null;
    screenDrawBusy = false;
  }

  function createAndroidScreenAudioTrack() {
    teardownAndroidScreenAudioPipeline();
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      screenAudioCtx = new Ctx({ sampleRate: 48000, latencyHint: "interactive" });
      if (screenAudioCtx.state === "suspended") {
        screenAudioCtx.resume().catch(() => {});
      }
      screenAudioGain = screenAudioCtx.createGain();
      screenAudioGain.gain.value = streamDeviceAudioEnabled ? 1.0 : 0.0;

      screenAudioDest = screenAudioCtx.createMediaStreamDestination();
      screenAudioGain.connect(screenAudioDest);

      const keepAliveOsc = screenAudioCtx.createOscillator();
      const keepAliveGain = screenAudioCtx.createGain();
      keepAliveOsc.frequency.value = 180;
      keepAliveGain.gain.value = 0.00001;
      keepAliveOsc.connect(keepAliveGain);
      keepAliveGain.connect(screenAudioGain);
      keepAliveOsc.start();
      screenAudioCtx.__txKeepAliveOsc = keepAliveOsc;

      screenAudioNextPlayTime = screenAudioCtx.currentTime + 0.03;
      screenAudioTrack = screenAudioDest.stream.getAudioTracks()[0] || null;
      if (screenAudioTrack) {
        screenAudioTrack.enabled = Boolean(streamDeviceAudioEnabled);
      }
      return screenAudioTrack;
    } catch (e) {
      teardownAndroidScreenAudioPipeline();
      return null;
    }
  }

  function teardownAndroidScreenAudioPipeline() {
    try { screenAudioCtx?.__txKeepAliveOsc?.stop?.(); } catch (e) {}
    try { screenAudioTrack?.stop?.(); } catch (e) {}
    try { screenAudioCtx?.close?.(); } catch (e) {}
    screenAudioTrack = null;
    screenAudioDest = null;
    screenAudioGain = null;
    screenAudioCtx = null;
    screenAudioNextPlayTime = 0;
  }

  function feedAndroidPcm16Chunk(detail) {
    if (!detail?.pcm || !screenAudioCtx || !screenAudioGain || !streamDeviceAudioEnabled) return;
    try {
      if (screenAudioCtx.state === "suspended") {
        screenAudioCtx.resume().catch(() => {});
      }
      const bin = atob(detail.pcm);
      const byteLen = bin.length;
      const sampleCount = Math.floor(byteLen / 2);
      if (sampleCount <= 0) return;

      const sr = Number(detail.sampleRate) || 48000;
      const audioBuf = screenAudioCtx.createBuffer(1, sampleCount, sr);
      const chData = audioBuf.getChannelData(0);

      for (let i = 0; i < sampleCount; i++) {
        const lo = bin.charCodeAt(i * 2) & 0xff;
        const hi = bin.charCodeAt(i * 2 + 1) & 0xff;
        let sample = (hi << 8) | lo;
        if (sample >= 0x8000) sample -= 0x10000;
        chData[i] = sample / 32768.0;
      }

      const src = screenAudioCtx.createBufferSource();
      src.buffer = audioBuf;
      src.connect(screenAudioGain);

      const now = screenAudioCtx.currentTime;
      if (screenAudioNextPlayTime < now + 0.01 || screenAudioNextPlayTime > now + 0.22) {
        screenAudioNextPlayTime = now + 0.025;
      }
      src.start(screenAudioNextPlayTime);
      screenAudioNextPlayTime += audioBuf.duration;
    } catch (e) {}
  }

  function setLocalStreamDeviceAudio(enabled) {
    streamDeviceAudioEnabled = Boolean(enabled);
    try { localStorage.setItem("tournyx_stream_device_audio", streamDeviceAudioEnabled ? "true" : "false"); } catch (e) {}
    if (screenAudioGain && screenAudioCtx) {
      try { screenAudioGain.gain.setValueAtTime(streamDeviceAudioEnabled ? 1.0 : 0.0, screenAudioCtx.currentTime); } catch (e) {}
    }
    if (screenAudioTrack) {
      screenAudioTrack.enabled = streamDeviceAudioEnabled;
    }
    if (screenStream) {
      screenStream.getAudioTracks().forEach((t) => { t.enabled = streamDeviceAudioEnabled; });
    }
    try { androidBridge?.setStreamDeviceAudio?.(streamDeviceAudioEnabled); } catch (e) {}
  }

  function computeAdaptiveQoSConfig() {
    const conn = navigator.connection || {};
    const eff = String(conn.effectiveType || "4g").toLowerCase();
    const downlink = Number(conn.downlink) || 10;
    const isWifi = conn.type === "wifi" || conn.type === "ethernet" || downlink >= 12;
    const low = isLowDataMode() || eff === "2g" || eff === "slow-2g" || eff === "3g" || downlink < 3.5;

    // Android WebView IPC uses Base64 JPEG bridge -> cap at 540p/15fps so evaluateJavascript never chokes
    const profile = platform === "android"
      ? (low
        ? { maxShortSide: 420, frameIntervalMs: 85, jpegQuality: 55, maxBitrateKbps: 750, maxFps: 15, label: "AUTO 420P" }
        : { maxShortSide: 540, frameIntervalMs: 66, jpegQuality: 62, maxBitrateKbps: 1300, maxFps: 20, label: "540P SMOOTH" })
      : (low
        ? { maxShortSide: 480, frameIntervalMs: 56, jpegQuality: 68, maxBitrateKbps: 900, maxFps: 20, label: "AUTO 480P" }
        : (isWifi
          ? { maxShortSide: 1080, frameIntervalMs: 33, jpegQuality: 82, maxBitrateKbps: 3200, maxFps: 30, label: "1080P HD" }
          : { maxShortSide: 720, frameIntervalMs: 36, jpegQuality: 78, maxBitrateKbps: 2000, maxFps: 28, label: "720P HD" }));

    return {
      dscp: true,
      audio: {
        priority: "high",
        codec: "opus",
        maxBitrateKbps: low ? 32 : 48,
        dtx: true,
        fec: true,
        echoCancellation: true,
        noiseSuppression: localStorage.getItem("tournyx_voice_ns") !== "false",
        autoGainControl: true
      },
      screenShare: profile
    };
  }

  async function applyHighQualityScreenSender(pc, videoTrack) {
    if (!pc || typeof pc.getSenders !== "function") return false;
    const qos = computeAdaptiveQoSConfig().screenShare;
    try {
      if (videoTrack) {
        try { videoTrack.contentHint = "motion"; } catch (e) {}
      }
      const senders = pc.getSenders();
      for (const sender of senders) {
        if (!sender.track || sender.track.kind !== "video") continue;
        if (videoTrack && sender.track !== videoTrack) continue;
        try { sender.track.contentHint = "motion"; } catch (e) {}
        const params = sender.getParameters ? sender.getParameters() : {};
        if (!Array.isArray(params.encodings) || !params.encodings.length) {
          params.encodings = [{}];
        }
        params.encodings[0].maxBitrate = (qos.maxBitrateKbps || 1800) * 1000;
        params.encodings[0].maxFramerate = qos.maxFps || 30;
        params.encodings[0].scaleResolutionDownBy = 1.0;
        params.degradationPreference = "balanced";
        if (typeof sender.setParameters === "function") {
          await sender.setParameters(params).catch(() => {});
        }
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  // Only hint motion — never call sender.setParameters() inside addTrack (fixes Windows WebView2 0.0 Mbps stall)
  function installWebRtcHighQualityHook() {
    if (typeof window.RTCPeerConnection !== "function" || window.RTCPeerConnection.__txHqWrapped) return;
    const OrigPC = window.RTCPeerConnection;
    const origAddTrack = OrigPC.prototype.addTrack;
    if (typeof origAddTrack === "function") {
      OrigPC.prototype.addTrack = function(track, ...streams) {
        if (track && track.kind === "video") {
          try { track.contentHint = "motion"; } catch (e) {}
        }
        return origAddTrack.call(this, track, ...streams);
      };
    }
    OrigPC.__txHqWrapped = true;
  }
  installWebRtcHighQualityHook();

  function applyAutoPrivacyShield(active) {
    isScreenSharingNow = Boolean(active);
    if (isScreenSharingNow) {
      document.documentElement.classList.add("privacy-shield-on");
    } else if (localStorage.getItem("tournyx_profile_privacy") !== "true") {
      document.documentElement.classList.remove("privacy-shield-on");
    }
    if (shellApi) shellApi.setVoiceState({ sharing: isScreenSharingNow, deviceAudio: streamDeviceAudioEnabled });
  }

  function ensureScrollUnlocked() {
    try {
      if (!document.querySelector(FAST_OVERLAY_SELECTOR)) {
        document.documentElement.style.overflow = "";
        document.documentElement.style.pointerEvents = "";
        document.body.classList.remove("modal-open", "overflow-hidden", "tx-voice-locked", "tx-voice-room-open");
        document.body.style.overflow = "";
        document.body.style.pointerEvents = "";
        const mainEl = document.querySelector("main");
        if (mainEl) {
          mainEl.style.pointerEvents = "";
          mainEl.removeAttribute("inert");
        }
        if (isInShell) {
          window.parent.postMessage({ type: "TX_OVERLAY_STATE", hidden: false }, MSG_ORIGIN);
        }
      }
    } catch (e) {}
  }

  function unlockFrozenVoiceUI() {
    try {
      document.documentElement.style.overflow = "";
      document.documentElement.style.pointerEvents = "";
      document.body.classList.remove("modal-open", "overflow-hidden", "tx-voice-locked", "tx-voice-room-open");
      document.body.style.overflow = "";
      document.body.style.pointerEvents = "";
      const mainEl = document.querySelector("main");
      if (mainEl) {
        mainEl.style.pointerEvents = "";
        mainEl.removeAttribute("inert");
      }

      ["voiceRoomModal", "clanVoiceModal", "screenShareModal", "voiceModal"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) {
          el.classList.remove("active", "show", "is-active", "is-open");
          el.style.pointerEvents = "";
        }
      });

      document.querySelectorAll(".modal-backdrop, .sheet-backdrop, .overlay-backdrop").forEach((bd) => {
        if (bd.classList.contains("hidden") || !bd.classList.contains("active")) {
          bd.style.display = "none";
          bd.style.pointerEvents = "none";
        }
      });

      if (isInShell) {
        window.parent.postMessage({ type: "TX_VOICE_DISBANDED" }, MSG_ORIGIN);
        window.parent.postMessage({ type: "TX_OVERLAY_STATE", hidden: false }, MSG_ORIGIN);
      }
    } catch (e) {}
  }

  function detectActiveRoomName() {
    try {
      const explicit = document.querySelector("[data-room-title], #vrTitle, #voiceRoomTitle, #activeRoomTitle, .voice-room-title");
      const t1 = explicit?.textContent?.trim();
      if (t1 && t1.length >= 2) return t1.slice(0, 42);
      const headings = document.querySelectorAll("#voiceRoomModal h2, #voiceRoomModal h3, #clanVoiceModal h2, #clanVoiceModal h3, .voice-room-header span");
      for (const h of headings) {
        const txt = (h.textContent || "").trim();
        if (txt.length >= 3 && txt.length <= 42 && !/^(OPEN|LOCKED|00:|LIVE)$/i.test(txt)) return txt;
      }
    } catch (e) {}
    return "Tournyx Squad Voice";
  }

  function findVoiceControlButton(kind) {
    const btns = Array.from(document.querySelectorAll("button"));
    for (const btn of btns) {
      if (btn.offsetWidth === 0 || btn.offsetHeight === 0) continue;
      const txt = (btn.textContent || "").trim().toLowerCase();
      if (kind === "mute" && (txt === "mute" || txt === "unmute" || txt === "muted")) return btn;
      if (kind === "speaker" && (txt === "speaker" || txt === "earpiece" || txt === "speaker on" || txt === "speaker off")) return btn;
      if (kind === "leave" && (txt === "leave" || txt === "leave room" || txt === "hang up" || txt === "disband" || txt === "end room")) return btn;
    }
    return null;
  }

  function readInPageMuteState() {
    const alive = Array.from(liveMicTracks).filter((t) => t.readyState === "live");
    if (alive.length > 0) return alive.every((t) => !t.enabled);
    const btn = findVoiceControlButton("mute");
    if (btn) {
      const txt = (btn.textContent || "").trim().toLowerCase();
      if (txt === "unmute" || txt === "muted") return true;
    }
    return false;
  }

  function pushVoiceStateToShell() {
    if (currentPageFile() === "login.html") return;
    const alive = Array.from(liveMicTracks).filter((t) => t.readyState === "live");
    const isActive = (alive.length > 0 || isScreenSharingNow) && Date.now() >= voiceHangupCooldownUntil;
    const isMuted = alive.length > 0 ? readInPageMuteState() : false;

    const payload = {
      active: isActive,
      roomName: detectActiveRoomName(),
      muted: isMuted,
      speaker: localSpeakerOn,
      sharing: isScreenSharingNow,
      deviceAudio: streamDeviceAudioEnabled
    };

    if (shellApi) shellApi.setVoiceState(payload);
    else if (androidBridge) {
      try {
        if (isActive) {
          if (!androidBridge.isVoiceServiceActive?.()) androidBridge.startVoiceService(payload.roomName);
          androidBridge.updateVoiceService(payload.roomName, payload.muted, payload.speaker);
        } else {
          androidBridge.stopVoiceService();
        }
      } catch (e) {}
    }

    if (!isActive) setTimeout(unlockFrozenVoiceUI, 160);
  }

  function forceStopLocalVoiceTracks() {
    voiceHangupCooldownUntil = Date.now() + 5000;
    liveMicTracks.forEach((t) => { try { t.stop(); } catch (err) {} });
    liveMicTracks.clear();
    teardownAndroidScreenAudioPipeline();
    if (screenStream) {
      try { screenStream.getTracks().forEach((t) => t.stop()); } catch (err) {}
      screenStream = null;
    }
    removeHiddenScreenCanvas();
    applyAutoPrivacyShield(false);
    try { androidBridge?.stopScreenShare?.(); } catch (err) {}
    try { androidBridge?.stopVoiceService?.(); } catch (err) {}
    if (shellApi) shellApi.setVoiceState({ active: false, muted: false, sharing: false });
    setTimeout(unlockFrozenVoiceUI, 100);
    setTimeout(unlockFrozenVoiceUI, 450);
  }

  function installNativeMediaAndVoiceBridge() {
    if ((!isNative && !isInShell) || !navigator.mediaDevices) return;
    if (currentPageFile() === "login.html") return;

    // 1. ALL-PAGE Mic Audio Guard
    if (typeof navigator.mediaDevices.getUserMedia === "function" && !navigator.mediaDevices.__txGumWrapped) {
      const origGum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.__txGumWrapped = true;

      navigator.mediaDevices.getUserMedia = async function(constraints) {
        let finalConstraints = constraints;
        if (constraints && constraints.audio === true) {
          finalConstraints = Object.assign({}, constraints, {
            audio: {
              echoCancellation: true,
              noiseSuppression: localStorage.getItem("tournyx_voice_ns") !== "false",
              autoGainControl: true,
              sampleRate: 48000
            }
          });
        }
        const stream = await origGum(finalConstraints);
        if (constraints?.audio && stream && Date.now() >= voiceHangupCooldownUntil) {
          stream.getAudioTracks().forEach((track) => {
            liveMicTracks.add(track);
            const onEnd = () => { liveMicTracks.delete(track); pushVoiceStateToShell(); };
            track.addEventListener("ended", onEnd, { once: true });
            const origStop = track.stop.bind(track);
            track.stop = function() { origStop(); onEnd(); };
          });
          setTimeout(pushVoiceStateToShell, 180);
        }
        return stream;
      };
    }

    // 2. Desktop (Windows/macOS) Screen Share + Clean Stop-Sharing Bar Sync
    if (isDesktopNative && typeof navigator.mediaDevices.getDisplayMedia === "function" && !navigator.mediaDevices.__txGdmWrapped) {
      const origGdm = navigator.mediaDevices.getDisplayMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.__txGdmWrapped = true;
      navigator.mediaDevices.getDisplayMedia = async function(constraints) {
        const qos = computeAdaptiveQoSConfig().screenShare;
        const wantDevAudio = constraints?.audio === false ? false : streamDeviceAudioEnabled;
        const hdConstraints = Object.assign({}, constraints || {}, {
          video: Object.assign(
            {
              width: { ideal: qos.maxShortSide >= 1080 ? 1920 : 1280 },
              height: { ideal: qos.maxShortSide >= 1080 ? 1080 : 720 },
              frameRate: { ideal: qos.maxFps || 30, max: 60 }
            },
            typeof constraints?.video === "object" ? constraints.video : {}
          ),
          audio: wantDevAudio
            ? (typeof constraints?.audio === "object" ? constraints.audio : { echoCancellation: false, noiseSuppression: false, autoGainControl: false })
            : false,
          systemAudio: wantDevAudio ? "include" : "exclude"
        });

        const stream = await origGdm(hdConstraints).catch(() => origGdm(constraints));
        screenStream = stream;
        stream.getAudioTracks().forEach((at) => { at.enabled = Boolean(wantDevAudio); });
        applyAutoPrivacyShield(true);

        let desktopCleaned = false;
        const cleanupDesktopShare = () => {
          if (desktopCleaned) return;
          desktopCleaned = true;
          if (screenStream === stream) {
            try { stream.getTracks().forEach((tr) => tr.stop()); } catch (e) {}
            screenStream = null;
          }
          applyAutoPrivacyShield(false);
          window.dispatchEvent(new CustomEvent("tournyx:screen-share-ended"));
          const vrBtn = document.getElementById("vrScreenBtn");
          if (vrBtn && /stop/i.test(vrBtn.textContent || "")) {
            try { vrBtn.click(); } catch (e) {}
          }
          const stage = document.getElementById("voiceScreenStage");
          if (stage && !stage.classList.contains("hidden")) {
            const vid = document.getElementById("voiceScreenVideo");
            if (vid && vid.srcObject === stream) {
              try { vid.srcObject = null; } catch (e) {}
              stage.classList.add("hidden");
            }
          }
        };

        stream.getVideoTracks().forEach((vt) => {
          try { vt.contentHint = "motion"; } catch (e) {}
          vt.addEventListener("ended", cleanupDesktopShare, { once: true });
          const origStop = vt.stop.bind(vt);
          vt.stop = function() {
            origStop();
            cleanupDesktopShare();
          };
        });
        return stream;
      };
    }

    // 3. Android Native Screen Share (On-DOM Hidden Canvas + Reused Image Decoder + Internal Game Audio)
    if (platform === "android" && androidBridge?.requestScreenShare) {
      navigator.mediaDevices.getDisplayMedia = function(constraints) {
        return new Promise((resolve, reject) => {
          if (!navigator.onLine) {
            emitShellToast("Cannot start Screen Share while offline.", { error: true, key: "share_off" });
            reject(new DOMException("Offline", "NetworkError"));
            return;
          }
          if (screenSharePending) {
            reject(new DOMException("Screen share already in progress", "AbortError"));
            return;
          }
          const wantDevAudio = constraints?.audio === false ? false : streamDeviceAudioEnabled;
          streamDeviceAudioEnabled = Boolean(wantDevAudio);
          const qos = computeAdaptiveQoSConfig().screenShare;
          try {
            androidBridge.setStreamDeviceAudio?.(streamDeviceAudioEnabled);
            androidBridge.setScreenShareProfile?.(qos.maxShortSide, qos.frameIntervalMs, qos.jpegQuality);
          } catch (e) {}
          screenSharePending = { resolve, reject, qos };
          androidBridge.requestScreenShare();
        });
      };

      window.addEventListener("tournyx:screen-share-ready", (e) => {
        if (!screenSharePending) return;
        const { resolve, reject, qos } = screenSharePending;
        screenSharePending = null;
        try {
          removeHiddenScreenCanvas();
          const w = Math.max(360, Number(e?.detail?.width) || qos.maxShortSide || 540);
          const h = Math.max(360, Number(e?.detail?.height) || Math.round(w * 1.77));

          // Keep attached to DOM so Android Chromium never throttles captureStream() to 0 FPS
          screenCanvas = document.createElement("canvas");
          screenCanvas.width = w;
          screenCanvas.height = h;
          screenCanvas.style.cssText =
            "position:fixed;left:-9999px;top:0;width:2px;height:2px;opacity:0.01;pointer-events:none;z-index:-1;";
          (document.body || document.documentElement).appendChild(screenCanvas);

          screenCtx = screenCanvas.getContext("2d", { alpha: false });
          screenCtx.fillStyle = "#050508";
          screenCtx.fillRect(0, 0, w, h);

          screenImgLoader = new Image();
          screenStream = screenCanvas.captureStream(qos.maxFps || 20);

          const gameAudioTrack = createAndroidScreenAudioTrack();
          if (gameAudioTrack) {
            screenStream.addTrack(gameAudioTrack);
          }

          applyAutoPrivacyShield(true);
          emitShellToast(
            `Screen Live (${w}×${h})${gameAudioTrack && streamDeviceAudioEnabled ? " + Game Audio ON" : ""}`,
            { key: "share_live" }
          );

          screenStream.getVideoTracks().forEach((vt) => {
            try { vt.contentHint = "motion"; } catch (err) {}
            const origStop = vt.stop.bind(vt);
            vt.stop = function() {
              origStop();
              teardownAndroidScreenAudioPipeline();
              applyAutoPrivacyShield(false);
              try { androidBridge.stopScreenShare(); } catch (err) {}
              screenStream = null;
              removeHiddenScreenCanvas();
            };
          });
          resolve(screenStream);
        } catch (err) {
          teardownAndroidScreenAudioPipeline();
          removeHiddenScreenCanvas();
          reject(err);
        }
      });

      window.addEventListener("tournyx:screen-share-denied", () => {
        if (!screenSharePending) return;
        const { reject } = screenSharePending;
        screenSharePending = null;
        teardownAndroidScreenAudioPipeline();
        removeHiddenScreenCanvas();
        applyAutoPrivacyShield(false);
        reject(new DOMException("Screen sharing permission denied", "NotAllowedError"));
      });

      window.addEventListener("tournyx:screen-audio", (e) => {
        feedAndroidPcm16Chunk(e?.detail);
      });

      window.addEventListener("tournyx:screen-frame", (e) => {
        if (screenDrawBusy || !screenCtx || !screenCanvas || !screenImgLoader || !e?.detail?.jpg) return;
        screenDrawBusy = true;
        clearTimeout(screenBusyResetTimer);
        screenBusyResetTimer = setTimeout(() => { screenDrawBusy = false; }, 350);

        screenImgLoader.onload = () => {
          clearTimeout(screenBusyResetTimer);
          try {
            if (screenCanvas && screenCtx) {
              // Handle live portrait/landscape rotation (e.g., entering Free Fire MAX or BGMI)
              if (screenImgLoader.naturalWidth > 0 && screenImgLoader.naturalHeight > 0 &&
                  (screenCanvas.width !== screenImgLoader.naturalWidth || screenCanvas.height !== screenImgLoader.naturalHeight)) {
                screenCanvas.width = screenImgLoader.naturalWidth;
                screenCanvas.height = screenImgLoader.naturalHeight;
              }
              screenCtx.drawImage(screenImgLoader, 0, 0, screenCanvas.width, screenCanvas.height);
            }
          } catch (err) {}
          screenDrawBusy = false;
        };
        screenImgLoader.onerror = () => {
          clearTimeout(screenBusyResetTimer);
          screenDrawBusy = false;
        };
        screenImgLoader.src = "data:image/jpeg;base64," + e.detail.jpg;
      });
    }

    // 4. All-Page Voice Control Sync
    document.addEventListener("click", (e) => {
      if (applyingNativeVoiceSync || !hasActiveLocalVoiceOrScreen()) return;
      const btn = e.target?.closest?.("button");
      if (!btn) return;
      const txt = (btn.textContent || "").trim().toLowerCase();
      if (txt === "leave" || txt === "leave room" || txt === "hang up" || txt === "disband" || txt === "end room" || txt === "close room") {
        forceStopLocalVoiceTracks();
      } else if (txt === "mute" || txt === "unmute" || txt === "muted") {
        setTimeout(pushVoiceStateToShell, 90);
      } else if (txt === "speaker" || txt === "earpiece" || txt === "speaker on" || txt === "speaker off") {
        localSpeakerOn = !localSpeakerOn;
        try { androidBridge?.setSpeakerphone?.(localSpeakerOn); } catch (err) {}
        setTimeout(pushVoiceStateToShell, 90);
      }
    }, true);

    window.addEventListener("message", (e) => {
      if (!isTrustedOrigin(e.origin)) return;
      const msg = e?.data;
      if (!msg || msg.type !== "TX_SHELL_VOICE_ACTION") return;

      applyingNativeVoiceSync = true;
      try {
        if (msg.action === "mute") {
          const wantMuted = Boolean(msg.state?.muted);
          const currentlyMuted = readInPageMuteState();
          const muteBtn = findVoiceControlButton("mute");
          if (muteBtn && currentlyMuted !== wantMuted) muteBtn.click();
          liveMicTracks.forEach((t) => { if (t.readyState === "live") t.enabled = !wantMuted; });
        } else if (msg.action === "speaker") {
          const wantSpeaker = Boolean(msg.state?.speaker);
          if (localSpeakerOn !== wantSpeaker) {
            localSpeakerOn = wantSpeaker;
            const spkBtn = findVoiceControlButton("speaker");
            if (spkBtn) spkBtn.click();
          }
        } else if (msg.action === "device_audio") {
          setLocalStreamDeviceAudio(Boolean(msg.state?.deviceAudio));
        } else if (msg.action === "leave") {
          forceStopLocalVoiceTracks();
          const leaveBtn = findVoiceControlButton("leave");
          if (leaveBtn) leaveBtn.click();
        }
      } catch (err) {
      } finally {
        setTimeout(() => { applyingNativeVoiceSync = false; }, 140);
      }
    });
  }
  installNativeMediaAndVoiceBridge();
// === END NATIVE-BRIDGE v13.0 PART 1 OF 2 / PASTE PART 2 DIRECTLY BELOW THIS LINE ===

    // =========================================================================
  // 6B. UNIVERSAL DRAGGABLE VOICE LAYOUT ENGINE (WORKS ON EVERY PAGE!)
  // =========================================================================
  const VOICE_DOCK_POS_KEY = "tx_voice_dock_pos_v13";

  function clampVoiceDockPosition(el, x, y) {
    const pad = 8;
    const w = Math.max(120, el.offsetWidth || 280);
    const h = Math.max(44, el.offsetHeight || 56);
    const maxX = Math.max(pad, window.innerWidth - w - pad);
    const maxY = Math.max(pad, window.innerHeight - h - pad);
    return {
      x: Math.max(pad, Math.min(maxX, Math.round(x))),
      y: Math.max(pad, Math.min(maxY, Math.round(y)))
    };
  }

  function applySavedVoiceDockPosition(el) {
    try {
      const saved = JSON.parse(localStorage.getItem(VOICE_DOCK_POS_KEY) || "null");
      if (!saved || typeof saved.x !== "number" || typeof saved.y !== "number") return;
      const pos = clampVoiceDockPosition(el, saved.x, saved.y);
      el.style.left = `${pos.x}px`;
      el.style.top = `${pos.y}px`;
      el.style.right = "auto";
      el.style.bottom = "auto";
      el.style.margin = "0";
      el.style.transform = "none";
    } catch (e) {}
  }

  function makeVoiceElementDraggable(el) {
    if (!el || el.dataset.txVoiceDraggable === "1") return;
    el.dataset.txVoiceDraggable = "1";

    let activePid = null;
    let startX = 0;
    let startY = 0;
    let origLeft = 0;
    let origTop = 0;
    let moved = false;

    const onPointerDown = (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      if (e.target?.closest?.("button, a, input, select, textarea, [data-no-drag]")) return;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      activePid = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      origLeft = r.left;
      origTop = r.top;
      moved = false;
      try { el.setPointerCapture?.(e.pointerId); } catch (err) {}
    };

    const onPointerMove = (e) => {
      if (activePid === null || e.pointerId !== activePid) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (!moved && Math.hypot(dx, dy) < 7) return;
      if (!moved) {
        moved = true;
        el.classList.add("tx-is-dragging");
        el.style.right = "auto";
        el.style.bottom = "auto";
        el.style.margin = "0";
        el.style.transform = "none";
      }
      e.preventDefault();
      const clamped = clampVoiceDockPosition(el, origLeft + dx, origTop + dy);
      el.style.left = `${clamped.x}px`;
      el.style.top = `${clamped.y}px`;
    };

    const onPointerEnd = (e) => {
      if (activePid === null || e.pointerId !== activePid) return;
      try { el.releasePointerCapture?.(e.pointerId); } catch (err) {}
      activePid = null;
      if (moved) {
        el.classList.remove("tx-is-dragging");
        const r = el.getBoundingClientRect();
        try { localStorage.setItem(VOICE_DOCK_POS_KEY, JSON.stringify({ x: Math.round(r.left), y: Math.round(r.top) })); } catch (err) {}
        el.dataset.txJustDragged = "1";
        setTimeout(() => { delete el.dataset.txJustDragged; }, 160);
      }
      moved = false;
    };

    el.addEventListener("pointerdown", onPointerDown, { passive: true });
    el.addEventListener("pointermove", onPointerMove, { passive: false });
    el.addEventListener("pointerup", onPointerEnd, { passive: true });
    el.addEventListener("pointercancel", onPointerEnd, { passive: true });
    el.addEventListener("click", (e) => {
      if (el.dataset.txJustDragged === "1") {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    }, true);

    applySavedVoiceDockPosition(el);
    window.addEventListener("resize", () => {
      if (el.style.left && el.style.top) {
        const clamped = clampVoiceDockPosition(el, parseFloat(el.style.left), parseFloat(el.style.top));
        el.style.left = `${clamped.x}px`;
        el.style.top = `${clamped.y}px`;
      }
    }, { passive: true });
  }

  function initUniversalDraggableVoiceDocks() {
    const VOICE_DOCK_SELECTOR = "#miniVoiceDock, #tx-voice-bar, #tournyx-voice-bar, .tx-voice-float-bar, [data-tx-voice-dock]";
    const bindAll = () => {
      document.querySelectorAll(VOICE_DOCK_SELECTOR).forEach(makeVoiceElementDraggable);
    };
    bindAll();
    setTimeout(bindAll, 600);

    let dragObsTimer = null;
    const dragObs = new MutationObserver(() => {
      if (dragObsTimer || document.documentElement.classList.contains("tx-tab-frozen")) return;
      dragObsTimer = setTimeout(() => {
        dragObsTimer = null;
        bindAll();
      }, 500);
    });
    if (document.body) dragObs.observe(document.body, { childList: true });
  }

  // =========================================================================
  // 6C. HIGH-CONTENT LAZY IMAGE & OFFSCREEN MEDIA ENGINE
  // =========================================================================
  let mediaLazyObserver = null;

  function getMediaLazyObserver() {
    if (mediaLazyObserver || typeof IntersectionObserver === "undefined") return mediaLazyObserver;
    mediaLazyObserver = new IntersectionObserver((entries) => {
      for (let i = 0; i < entries.length; i++) {
        const en = entries[i];
        const el = en.target;
        if (el.tagName === "VIDEO" && !en.isIntersecting && !el.paused) {
          try { el.pause(); } catch (e) {}
        }
      }
    }, { rootMargin: "220px 0px", threshold: 0.01 });
    return mediaLazyObserver;
  }

  function enhanceSingleImage(img) {
    if (!img || img.__txLazyReady) return;
    img.__txLazyReady = true;
    const isPriority = Boolean(
      img.closest("header") ||
      img.classList.contains("tx-splash-emblem-img") ||
      img.id === "headerProfilePic"
    );
    if (isPriority) {
      img.setAttribute("decoding", "sync");
      img.setAttribute("fetchpriority", "high");
      return;
    }
    if (!img.getAttribute("decoding")) img.setAttribute("decoding", "async");
    if (!img.getAttribute("loading")) img.setAttribute("loading", "lazy");
    if (!img.getAttribute("fetchpriority")) img.setAttribute("fetchpriority", "low");
  }

  function applyImgAttrs(node) {
    if (!node || node.nodeType !== 1) return;
    if (node.tagName === "IMG") {
      enhanceSingleImage(node);
      return;
    }
    const imgs = node.querySelectorAll?.("img");
    if (imgs && imgs.length) {
      for (let i = 0; i < imgs.length; i++) enhanceSingleImage(imgs[i]);
    }
    if (isMobileNative && currentPageFile() !== "reels.html") {
      const obs = getMediaLazyObserver();
      const vids = node.querySelectorAll?.("video");
      if (obs && vids && vids.length) {
        for (let i = 0; i < vids.length; i++) {
          if (!vids[i].__txObsBound) {
            vids[i].__txObsBound = true;
            obs.observe(vids[i]);
          }
        }
      }
    }
  }

  function optimizeOffscreenImages() {
    applyImgAttrs(document.body);
    if (!document.body) return;
    const pendingNodes = new Set();
    let batchTimer = null;
    const imgObs = new MutationObserver((mutations) => {
      if (document.documentElement.classList.contains("tx-tab-frozen")) return;
      for (let i = 0; i < mutations.length; i++) {
        const added = mutations[i].addedNodes;
        for (let j = 0; j < added.length; j++) {
          if (added[j].nodeType === 1) pendingNodes.add(added[j]);
        }
      }
      if (!pendingNodes.size || batchTimer) return;
      batchTimer = setTimeout(() => {
        batchTimer = null;
        pendingNodes.forEach(applyImgAttrs);
        pendingNodes.clear();
      }, 280);
    });
    imgObs.observe(document.body, { childList: true, subtree: true });
  }

  // =========================================================================
  // 7. VIDEO SELF-HEAL + WINDOWS WEBVIEW2 RECOVERY + MINI-REEL PIP
  // =========================================================================
  function extractReelMetadataFromVideo(v) {
    const slide = v.closest?.("article, section, [data-reel-id], .reel-slide, .reel-item") || document;
    const titleEl = slide.querySelector?.("h1, h2, h3, .reel-title, [data-reel-title]");
    const creatorEl = slide.querySelector?.(".reel-author, .creator-name, [data-reel-creator]");
    const reelId = slide?.dataset?.reelId || slide?.dataset?.postId || v?.dataset?.reelId || v?.dataset?.postId ||
      new URLSearchParams(window.location.search).get("id") || "";
    return {
      reelId,
      title: (titleEl?.textContent || document.title || "Clutch Reel").trim().slice(0, 68),
      creator: (creatorEl?.textContent || "Tournyx Esports").trim().slice(0, 40)
    };
  }

  function installInAppMiniReelPiP() {
    if (!isInShell || typeof HTMLVideoElement === "undefined") return;
    if (HTMLVideoElement.prototype.__txMiniPipWrapped) return;
    HTMLVideoElement.prototype.__txMiniPipWrapped = true;

    HTMLVideoElement.prototype.requestPictureInPicture = function() {
      const videoUrl = this.currentSrc || this.getAttribute("src") || "";
      if (!videoUrl || !/^https?:\/\//i.test(videoUrl)) {
        return Promise.reject(new Error("No stream available for Mini-Player."));
      }
      const meta = extractReelMetadataFromVideo(this);
      const currentTime = Number(this.currentTime) || 0;
      const muted = Boolean(this.muted);
      try { this.pause(); } catch (e) {}

      window.parent.postMessage({
        type: "TX_OPEN_MINI_REEL",
        payload: {
          videoUrl,
          title: meta.title || "Tournyx Esports",
          creator: meta.creator || "Tournyx Esports",
          reelId: meta.reelId || "",
          currentTime,
          muted
        }
      }, MSG_ORIGIN);

      return Promise.resolve({ width: 240, height: 340 });
    };
  }
  installInAppMiniReelPiP();

  function syncMediaSessionBranding(v) {
    try {
      if (!("mediaSession" in navigator) || !window.MediaMetadata) return;
      const meta = extractReelMetadataFromVideo(v);
      navigator.mediaSession.metadata = new MediaMetadata({
        title: meta.title || "Tournyx Esports",
        artist: meta.creator || "Tournyx Esports",
        album: "tournyx.in",
        artwork: [{ src: "logo-full.png", sizes: "512x512", type: "image/png" }]
      });
    } catch (e) {}
  }

  function showCodecRecoveryCardForVideo(v) {
    if (!v || v.__txCodecBannerShown) return;
    v.__txCodecBannerShown = true;
    const host = v.parentElement;
    if (!host) return;
    if (window.getComputedStyle(host).position === "static") host.style.position = "relative";

    const card = document.createElement("div");
    card.className = "tx-codec-fallback-card";
    card.style.cssText =
      "position:absolute;inset:auto 14px 86px 14px;z-index:45;padding:12px 14px;border-radius:16px;" +
      "background:rgba(10,12,24,0.95);border:1px solid rgba(251,191,36,0.52);color:#F8FAFC;" +
      "box-shadow:0 16px 36px rgba(0,0,0,0.88);display:flex;flex-direction:column;gap:8px;font-family:Inter,sans-serif;";
    card.innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;">
        <i class="fa-solid fa-film" style="color:#FBBF24;font-size:14px;"></i>
        <div style="font-size:12px;font-weight:800;line-height:1.25;">Video Codec Unsupported on This Device</div>
      </div>
      <div style="font-size:11px;color:#CBD5E1;line-height:1.4;">
        This clip uses an HEVC/H.265 codec not decoded by this WebView. Tap Open Video to play externally, or swipe to the next reel.
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" data-codec-ext="1" style="min-height:34px;padding:0 12px;border-radius:10px;border:none;background:linear-gradient(135deg,#8B5CF6,#38BDF8);color:#fff;font-size:11px;font-weight:800;cursor:pointer;">Open Video</button>
        <button type="button" data-codec-close="1" style="min-height:34px;padding:0 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.20);background:rgba(255,255,255,0.06);color:#CBD5E1;font-size:11px;font-weight:700;cursor:pointer;">Dismiss</button>
      </div>
    `;
    card.querySelector("[data-codec-ext]")?.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const url = v.currentSrc || v.getAttribute("src") || "";
      if (url) window.TournyxNative.openExternal(url);
    });
    card.querySelector("[data-codec-close]")?.addEventListener("click", (ev) => {
      ev.stopPropagation();
      card.remove();
    });
    host.appendChild(card);
  }

  function healVideoElement(v) {
    if (!v || v.id === "txYtVideoEl" || v.id === "voiceScreenVideo" || v.__txVideoHealed) return;
    v.__txVideoHealed = true;
    v.__txHealRetries = 0;

    try {
      v.setAttribute("playsinline", "");
      v.setAttribute("webkit-playsinline", "");
      v.playsInline = true;

      if (isDesktopNative && !v.style.transform) {
        v.style.transform = "translateZ(0)";
        v.style.backfaceVisibility = "hidden";
      }

      if (!v.getAttribute("poster")) {
        v.setAttribute("poster", "og-banner.png");
      }

      const rawSrc = v.getAttribute("src") || "";
      if (rawSrc.includes("#t=")) {
        v.setAttribute("src", rawSrc.split("#")[0]);
      }

      if (currentPageFile() === "reels.html") {
        v.preload = "auto";
      } else if (!v.preload || v.preload === "auto") {
        if (v.paused) v.preload = "metadata";
      }

      v.querySelectorAll("source[src]").forEach((srcEl) => {
        const s = srcEl.getAttribute("src") || "";
        if (s.includes("#t=")) srcEl.setAttribute("src", s.split("#")[0]);
      });

      v.addEventListener("playing", () => syncMediaSessionBranding(v));

      v.addEventListener("error", () => {
        if (v.__txHealRetries >= 2) return;
        const curSrc = v.currentSrc || v.getAttribute("src") || "";
        if (!curSrc || !/^https?:\/\//i.test(curSrc)) return;
        v.__txHealRetries++;
        setTimeout(() => {
          try {
            v.src = curSrc;
            v.load();
            v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
          } catch (e) {}
        }, 450);
      });

      v.addEventListener("timeupdate", () => {
        if (v.paused || document.documentElement.classList.contains("tx-tab-frozen")) return;
        const q = typeof v.getVideoPlaybackQuality === "function" ? v.getVideoPlaybackQuality() : null;
        const noVisualFrame = (v.videoWidth === 0 || (q && q.totalVideoFrames === 0 && v.currentTime > 1.4));
        if (!noVisualFrame) return;

        if (v.__txHealRetries < 1) {
          v.__txHealRetries++;
          const resumeAt = Math.max(0, v.currentTime || 0);
          const curSrc = v.currentSrc || v.getAttribute("src") || "";
          if (curSrc && /^https?:\/\//i.test(curSrc)) {
            v.style.transform = "translate3d(0,0,0.01px)";
            v.load();
            v.addEventListener("canplay", () => {
              try { v.currentTime = resumeAt; } catch (err) {}
              v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
            }, { once: true });
          }
        } else if (v.currentTime > 1.8 && v.videoWidth === 0) {
          showCodecRecoveryCardForVideo(v);
        }
      });

      v.addEventListener("click", () => {
        if (currentPageFile() === "reels.html" && v.paused) {
          v.play().catch(() => {
            v.muted = true;
            v.play().catch(() => {});
          });
        }
      });
    } catch (e) {}
  }

  function resumeVisibleReelsVideo() {
    if (currentPageFile() !== "reels.html" || document.documentElement.classList.contains("tx-tab-frozen")) return;
    if (hasFastActiveOverlay()) return;

    const videos = Array.from(document.querySelectorAll("video"));
    let best = null;
    let bestOverlap = 0;
    const vh = window.innerHeight || 800;

    for (const v of videos) {
      healVideoElement(v);
      const r = v.getBoundingClientRect();
      const overlap = Math.max(0, Math.min(vh, r.bottom) - Math.max(0, r.top));
      if (overlap > bestOverlap && overlap > vh * 0.45) {
        bestOverlap = overlap;
        best = v;
      }
    }

    if (best && best.paused && (best.currentSrc || best.getAttribute("src"))) {
      best.play().catch(() => {
        best.muted = true;
        best.play().catch(() => {});
      });
    }
  }

  function initCrossPlatformVideoHeal() {
    const page = currentPageFile();
    if (page === "login.html" || !document.body) return;

    const healSubtree = (node) => {
      if (!node || node.nodeType !== 1) return;
      if (node.tagName === "VIDEO") { healVideoElement(node); return; }
      const vids = node.querySelectorAll?.("video");
      if (vids && vids.length) vids.forEach(healVideoElement);
    };

    healSubtree(document.body);
    if (page === "reels.html") setTimeout(resumeVisibleReelsVideo, 500);

    const pendingNodes = new Set();
    let vBatchTimer = null;
    const vObs = new MutationObserver((mutations) => {
      if (document.documentElement.classList.contains("tx-tab-frozen")) return;
      for (let i = 0; i < mutations.length; i++) {
        const added = mutations[i].addedNodes;
        for (let j = 0; j < added.length; j++) {
          if (added[j].nodeType === 1) pendingNodes.add(added[j]);
        }
      }
      if (!pendingNodes.size || vBatchTimer) return;
      vBatchTimer = setTimeout(() => {
        vBatchTimer = null;
        pendingNodes.forEach(healSubtree);
        pendingNodes.clear();
        if (page === "reels.html") resumeVisibleReelsVideo();
      }, 360);
    });
    vObs.observe(document.body, { childList: true, subtree: true });

    window.addEventListener("message", (e) => {
      if (e?.data?.type === "TX_TAB_ACTIVATED" && page === "reels.html") {
        setTimeout(resumeVisibleReelsVideo, 140);
      }
    });
  }

  // =========================================================================
  // 8. ANDROID WEBVIEW MEDIA NORMALIZER & RESILIENT UPLOAD HELPER
  // =========================================================================
  const EXT_MIME_MAP = {
    mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime",
    webm: "video/webm", mkv: "video/x-matroska", "3gp": "video/3gpp",
    avi: "video/x-msvideo", mpeg: "video/mpeg", ts: "video/mp2t",
    jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png",
    webp: "image/webp", gif: "image/gif", heic: "image/heic"
  };

  function inferMimeFromFile(file, fallback = "application/octet-stream") {
    if (file?.type && file.type.includes("/")) return file.type;
    const name = String(file?.name || "").toLowerCase();
    const ext = name.includes(".") ? name.split(".").pop() : "";
    return EXT_MIME_MAP[ext] || fallback;
  }

  async function prepareUploadBlob(file, fallbackMime = "video/mp4") {
    const mime = inferMimeFromFile(file, fallbackMime);
    const name = String(file?.name || `upload_${Date.now()}.${mime.split("/")[1] || "mp4"}`);
    if (file instanceof Blob) {
      try {
        const buf = await file.arrayBuffer();
        return { blob: new Blob([buf], { type: mime }), mime, name, size: buf.byteLength };
      } catch (e) {
        return { blob: file, mime, name, size: file.size || 0 };
      }
    }
    return { blob: file, mime, name, size: 0 };
  }

  function uploadFileSafe(url, blob, headers = {}, onProgress = null) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", url, true);
      Object.entries(headers || {}).forEach(([k, v]) => {
        if (v !== undefined && v !== null) xhr.setRequestHeader(k, String(v));
      });
      if (xhr.upload && typeof onProgress === "function") {
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) onProgress(Math.min(100, Math.round((ev.loaded / ev.total) * 100)));
        };
      }
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve({ ok: true, status: xhr.status, responseText: xhr.responseText });
        } else {
          reject(new Error(`Upload failed (${xhr.status}): ${xhr.responseText || "Server error"}`));
        }
      };
      xhr.onerror = () => reject(new Error("Network connection interrupted during upload."));
      xhr.ontimeout = () => reject(new Error("Upload timed out. Check connection and retry."));
      xhr.timeout = 180000;
      xhr.send(blob);
    });
  }

  // =========================================================================
  // 9. NEW-USER WELCOME + RETURNING PLAYER "WELCOME BACK" ENGINE
  // =========================================================================
  let welcomeCheckRunning = false;

  function dispatchWelcomeBackNotification(userObj) {
    const email = String(userObj?.email || "").trim().toLowerCase();
    if (!email || email === "guest@tournyx.com") return;
    if (localStorage.getItem("tx_app_tour_v1_done") !== "1") return;

    const wbKey = `tx_welcome_back_ts_${email}`;
    const lastWb = Number(localStorage.getItem(wbKey) || 0);
    if (Date.now() - lastWb < 6 * 60 * 60 * 1000) return;
    localStorage.setItem(wbKey, String(Date.now()));

    const ign = String(userObj.ign || userObj.username || "Player").trim() || "Player";
    const pts = Number(userObj.points || 0).toLocaleString("en-IN");
    const title = `Welcome back, ${ign}! ⚡`;
    const body = `Your Tournyx Arena is synced (${pts} PTS). Daily check-in & live cups are ready!`;

    try {
      if (platform === "android" && androidBridge?.showWelcomeBackNotification) {
        androidBridge.showWelcomeBackNotification(title, body);
      } else {
        window.TournyxNative?.notify?.(title, body, "index.html", `wb_${email}`);
      }
    } catch (e) {}

    emitShellToast(`Welcome back, ${ign}! Your arena & rewards are synced.`, {
      tag: "WELCOME BACK • TOURNYX ESPORTS",
      icon: "fa-fire",
      key: `wb_${email}`,
      durationMs: 4200
    });
  }

  async function maybeDispatchWelcomeAndWelcomeBack() {
    if (!isNative || welcomeCheckRunning) return;
    if (currentPageFile() === "login.html") return;

    let user = null;
    try { user = JSON.parse(localStorage.getItem("tournyx_user") || "null"); } catch (e) {}
    const email = String(user?.email || "").trim().toLowerCase();
    if (!email || email === "guest@tournyx.com") return;

    const localNewWelcomeKey = `tx_welcome_done_${email}`;
    if (localStorage.getItem(localNewWelcomeKey) === "1") {
      dispatchWelcomeBackNotification(user);
      return;
    }

    if (!navigator.onLine) {
      dispatchWelcomeBackNotification(user);
      return;
    }

    welcomeCheckRunning = true;
    try {
      const rpcRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/tx_check_and_mark_welcome`, {
        method: "POST",
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ p_email: email, p_force_check_only: false })
      });

      localStorage.setItem(localNewWelcomeKey, "1");

      let isBrandNewUser = false;
      if (rpcRes.ok) {
        const rpcData = await rpcRes.json().catch(() => ({}));
        isBrandNewUser = rpcData?.should_send === true;
      }

      if (!isBrandNewUser) {
        dispatchWelcomeBackNotification(user);
        return;
      }

      localStorage.setItem(`tx_welcome_back_ts_${email}`, String(Date.now()));
      const ign = String(user.ign || user.username || "Athlete").trim() || "Athlete";
      const dossierId = String(user.invite_code || "TRNX-PRO").trim();
      const phone10 = String(user.phone || "").replace(/\D/g, "").slice(-10);

      let emailSent = false;
      let whatsappSent = false;
      try {
        const fnRes = await fetch(`${SUPABASE_URL}/functions/v1/tournyx-welcome-dispatcher`, {
          method: "POST",
          headers: {
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ email, player_ign: ign, dossier_id: dossierId, phone: phone10 })
        });
        if (fnRes.ok) {
          const fnBody = await fnRes.json().catch(() => ({}));
          emailSent = Boolean(fnBody?.emailSent);
          whatsappSent = Boolean(fnBody?.whatsappSent);
        }
      } catch (e) {}

      try {
        const wTitle = `Welcome to Tournyx Esports, ${ign}! 🏆`;
        const wBody = `Your Athlete Dossier (${dossierId}) is live. Tap to join your first ₹0 Daily Scrim.`;
        if (platform === "android" && androidBridge?.showWelcomeNotification) {
          androidBridge.showWelcomeNotification(wTitle, wBody);
        } else {
          window.TournyxNative?.notify?.(wTitle, wBody, "index.html", `welcome_${email}`);
        }
      } catch (e) {}

      if (isInShell) {
        window.parent.postMessage({
          type: "TX_SHOW_WELCOME",
          info: { ign, dossierId, emailSent, whatsappSent }
        }, MSG_ORIGIN);
      }
    } catch (e) {
      dispatchWelcomeBackNotification(user);
    } finally {
      welcomeCheckRunning = false;
    }
  }

  // =========================================================================
  // 10. SECURE PAYMENT & WITHDRAWAL ENVIRONMENT
  // =========================================================================
  function initSecurePaymentEnvironment() {
    const page = currentPageFile();
    const userFlagOff = localStorage.getItem("tournyx_flag_secure") === "false";
    const isPayPage = !userFlagOff && SECURE_PAYMENT_PAGES.has(page);

    try { androidBridge?.setSecureScreen?.(isPayPage); } catch (e) {}
    if (isInShell) {
      window.parent.postMessage({ type: "TX_SET_SECURE_SCREEN", secure: isPayPage }, MSG_ORIGIN);
    }

    if (!isPayPage) return;

    if (!document.getElementById("tx-secure-pay-bar")) {
      const bar = document.createElement("div");
      bar.id = "tx-secure-pay-bar";
      bar.innerHTML = `
        <span><i class="fa-solid fa-shield-halved" style="margin-right:6px;"></i>ENCRYPTED PAYMENT VAULT • SCREEN SHIELD ON</span>
        <span style="color:#38BDF8;">0% UPI</span>
      `;
      document.body.prepend(bar);
    }

    document.addEventListener("click", (e) => {
      const btn = e.target?.closest?.("button");
      if (!btn || btn.disabled) return;
      const txt = (btn.textContent || "").trim().toLowerCase();
      const isTxAction =
        btn.hasAttribute("data-pay-submit") ||
        /^(pay|proceed to pay|buy pass|buy tickets|withdraw|request payout|confirm payout)/i.test(txt);

      if (!isTxAction) return;
      if (btn.dataset.txLocked === "1") {
        e.preventDefault();
        e.stopImmediatePropagation();
        emitShellToast("Transaction already in progress — please wait...", { warn: true, key: "tx_dup_guard" });
        return;
      }
      btn.dataset.txLocked = "1";
      emitShellToast("Securing encrypted UPI gateway...", { tag: "PAYMENT SHIELD", icon: "fa-lock", key: "tx_sec_go" });
      setTimeout(() => { delete btn.dataset.txLocked; }, 4500);
    }, true);
  }

  // =========================================================================
  // 11. ZERO-REFLOW OVERLAY DETECTION, BACK HANDLER & DOCK SYNC
  // =========================================================================
  function hasFastActiveOverlay() {
    if (document.body?.classList.contains("modal-open")) return true;
    return Boolean(document.querySelector(FAST_OVERLAY_SELECTOR));
  }

  function isTrulyOnScreenOverlay(el) {
    if (!el || el.classList.contains("hidden")) return false;
    if (el.id && IGNORED_FIXED_IDS.has(el.id)) return false;
    const tag = el.tagName;
    if (tag === "HEADER" || tag === "NAV" || tag === "SCRIPT" || tag === "STYLE") return false;
    const st = window.getComputedStyle(el);
    if (st.display === "none" || st.visibility === "hidden" || Number(st.opacity) < 0.05 || st.pointerEvents === "none") {
      return false;
    }
    const r = el.getBoundingClientRect();
    if (r.width < 120 || r.height < 120) return false;
    return r.right > 16 && r.left < window.innerWidth - 16 && r.bottom > 16 && r.top < window.innerHeight - 16;
  }

  function findVisibleFixedOverlays() {
    const found = [];
    const seen = new Set();
    document.querySelectorAll(FAST_OVERLAY_SELECTOR).forEach((el) => {
      if (!seen.has(el) && isTrulyOnScreenOverlay(el)) {
        seen.add(el);
        found.push(el);
      }
    });
    return found;
  }

  function isElementStrictlyVisible(el) {
    if (!el || el.classList.contains("hidden")) return false;
    return el.offsetWidth > 20 && el.offsetHeight > 20;
  }

  function isInsideClanDashboard() {
    if (currentPageFile() !== "clans.html") return false;
    const dash = document.getElementById("hasClanState") || document.getElementById("createClanState");
    if (dash && !dash.classList.contains("hidden")) return true;
    return false;
  }

  function closeClanDashboardIfOpen() {
    if (currentPageFile() !== "clans.html") return false;

    const voiceCollapse = document.querySelector("#voiceRoomModal .fa-chevron-down, #clanVoiceModal .fa-chevron-down");
    const voiceBtn = voiceCollapse?.closest?.("button");
    if (voiceBtn && isElementStrictlyVisible(voiceBtn)) { voiceBtn.click(); return true; }

    if (!isInsideClanDashboard()) return false;

    const fnCandidates = ["returnToHub", "hideCreateForm", "closeClanDashboard", "backToClans", "showAllClans", "exitClanView", "leaveClanDashboard", "closeClanDetail"];
    for (const fn of fnCandidates) {
      if (typeof window[fn] === "function") {
        try {
          if (fn === "hideCreateForm" && document.getElementById("createClanState")?.classList.contains("hidden")) continue;
          window[fn]();
          return true;
        } catch (e) {}
      }
    }

    const directBtn = document.querySelector(
      '#clanDashBackBtn, #createClanBackBtn, #backToClansBtn, [data-action="back-to-clans"], [onclick*="returnToHub"], [onclick*="showAllClans"], [onclick*="backToClans"]'
    );
    if (directBtn && isElementStrictlyVisible(directBtn)) { directBtn.click(); return true; }

    window.location.href = "clans.html";
    return true;
  }

  window.__txHandleClanBack = closeClanDashboardIfOpen;

  window.__txHandlePageBack = function() {
    if (typeof window.__txHandleGuideBack === "function" && window.__txHandleGuideBack() === true) {
      return true;
    }

    const page = currentPageFile();

    const ytPlayer = document.getElementById("tx-yt-player-overlay");
    if (ytPlayer?.classList.contains("is-active")) {
      if (typeof window.TournyxVideoEngine?.close === "function") window.TournyxVideoEngine.close();
      else ytPlayer.classList.remove("is-active");
      return true;
    }

    const onb = document.getElementById("appOnboardingStage");
    if (onb?.classList.contains("is-open")) {
      if (typeof window.appOnboardingBack === "function") window.appOnboardingBack();
      else onb.classList.remove("is-open");
      return true;
    }

    const drawer = document.getElementById("commandDrawer");
    if (drawer?.classList.contains("active")) {
      if (typeof window.toggleCommandDrawer === "function") window.toggleCommandDrawer(false);
      else drawer.classList.remove("active");
      return true;
    }

    const sheets = document.querySelectorAll(
      ".sheet-overlay.active, .cmd-modal-overlay.active, .modal.active, .modal.show, .modal-overlay.active, .auth-popup-overlay.active"
    );
    if (sheets.length > 0) {
      const top = sheets[sheets.length - 1];
      if (top.id && typeof window.closeModal === "function") {
        try { window.closeModal(top.id); } catch (e) {}
        if (!isTrulyOnScreenOverlay(top)) return true;
      }
      top.classList.remove("active", "show", "is-active", "is-open");
      document.body.classList.remove("modal-open");
      return true;
    }

    const detailOverlay = document.querySelector("#tourneyDetailModal.active, .tourney-detail-overlay.active");
    if (detailOverlay) {
      if (typeof window.closeDetailModal === "function") {
        try { window.closeDetailModal(); return true; } catch (e) {}
      }
      detailOverlay.classList.remove("active");
      document.body.classList.remove("modal-open");
      return true;
    }

    const overlays = findVisibleFixedOverlays();
    if (overlays.length > 0) {
      const top = overlays[overlays.length - 1];
      if (top.id === "ultimateSystemModal" && typeof window.TournyxEngineAPI?.closeEngineModal === "function") {
        window.TournyxEngineAPI.closeEngineModal();
        return true;
      }
      if (top.id === "theaterPlayerModal" && typeof window.closeTheaterPlayer === "function") {
        window.closeTheaterPlayer();
        return true;
      }
      if (top.id && typeof window.closeModal === "function") {
        try { window.closeModal(top.id); } catch (e) {}
        if (!isTrulyOnScreenOverlay(top)) return true;
      }
      if (typeof window.closeModals === "function") {
        try { window.closeModals(); } catch (e) {}
        if (!isTrulyOnScreenOverlay(top)) return true;
      }

      const closeBtn = top.querySelector(
        'button[aria-label*="Close" i], button[aria-label*="Back" i], [onclick*="close" i], .fa-xmark, .fa-times, .fa-arrow-left, .fa-chevron-left'
      )?.closest?.("button, a");
      if (closeBtn) { closeBtn.click(); return true; }

      top.classList.remove("active", "show", "is-active", "is-open");
      top.classList.add("hidden");
      top.style.display = "none";
      document.body.classList.remove("modal-open");
      return true;
    }

    if (page === "clans.html" && closeClanDashboardIfOpen()) {
      return true;
    }

    return false;
  };

  function initOverlayAndDockSync() {
    if (!isNative && !isInShell) return;
    const page = currentPageFile();

    document.addEventListener("play", (e) => {
      const playingEl = e.target;
      if (!playingEl || playingEl.tagName !== "VIDEO") return;
      const ytOverlay = document.getElementById("tx-yt-player-overlay");
      if (ytOverlay && ytOverlay.contains(playingEl)) {
        document.querySelectorAll("video").forEach((v) => {
          if (v !== playingEl && !v.paused) {
            try { v.pause(); } catch (err) {}
          }
        });
      }
    }, true);

    if (!isInShell || !isMobileNative || page === "login.html") return;

    let lastOverlayHidden = null;
    let scanRaf = null;

    const detectShouldHideDock = () => {
      if (!PRIMARY_DOCK_PAGES.has(page)) return true;
      const ae = document.activeElement;
      if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && !ae.readOnly && !ae.disabled) {
        const t = String(ae.type || "").toLowerCase();
        if (!["checkbox", "radio", "range", "button", "submit"].includes(t)) return true;
      }
      if (isInsideClanDashboard()) return true;
      return hasFastActiveOverlay();
    };

    const runOverlayScan = () => {
      scanRaf = null;
      if (document.documentElement.classList.contains("tx-tab-frozen")) return;
      const hidden = detectShouldHideDock();
      if (hidden !== lastOverlayHidden) {
        lastOverlayHidden = hidden;
        window.parent.postMessage({ type: "TX_OVERLAY_STATE", hidden }, MSG_ORIGIN);
      }
    };

    const scheduleOverlayScan = () => {
      if (scanRaf || document.documentElement.classList.contains("tx-tab-frozen")) return;
      scanRaf = requestAnimationFrame(runOverlayScan);
    };

    const bodyObs = new MutationObserver(scheduleOverlayScan);
    bodyObs.observe(document.body, { attributes: true, attributeFilter: ["class"] });

    document.addEventListener("focusin", scheduleOverlayScan, true);
    document.addEventListener("focusout", () => setTimeout(scheduleOverlayScan, 100), true);
    window.addEventListener("message", (e) => {
      if (e?.data?.type === "TX_TAB_ACTIVATED") {
        lastOverlayHidden = null;
        scheduleOverlayScan();
      }
    });
    scheduleOverlayScan();
  }

  function initDockScrollBehavior() {
    if (!isInShell || !isMobileNative) return;
    const page = currentPageFile();
    if (!PRIMARY_DOCK_PAGES.has(page) || page === "reels.html") return;

    let lastY = window.scrollY || 0;
    let lastSentHidden = false;
    let scrollTick = false;

    const sendScrollState = (hidden) => {
      if (hidden === lastSentHidden || document.documentElement.classList.contains("tx-tab-frozen")) return;
      lastSentHidden = hidden;
      window.parent.postMessage({ type: "TX_DOCK_SCROLL", hidden }, MSG_ORIGIN);
    };

    window.addEventListener("scroll", () => {
      if (scrollTick) return;
      scrollTick = true;
      requestAnimationFrame(() => {
        scrollTick = false;
        const curY = Math.max(0, window.scrollY || document.documentElement.scrollTop || 0);
        const delta = curY - lastY;
        const docH = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
        const nearBottom = (curY + window.innerHeight) >= (docH - 36);

        if (curY < 48 || nearBottom) sendScrollState(false);
        else if (delta > 16 && curY > 72) sendScrollState(true);
        else if (delta < -10) sendScrollState(false);
        lastY = curY;
      });
    }, { passive: true });

    window.addEventListener("message", (e) => {
      if (e?.data?.type === "TX_TAB_ACTIVATED") {
        lastY = window.scrollY || 0;
        sendScrollState(false);
      }
    });
  }

  // =========================================================================
  // 12. UNIVERSAL CLICKABLE HTTPS SHARE REWRITER
  // =========================================================================
  function normalizePublicShareStr(val) {
    if (typeof val !== "string") return val;
    let out = val
      .replace(/https?:\/\/app\.tournyx\.in/gi, PUBLIC_ORIGIN)
      .replace(/capacitor:\/\/app\.tournyx\.in/gi, PUBLIC_ORIGIN)
      .replace(/https?:\/\/tauri\.localhost/gi, PUBLIC_ORIGIN);

    out = out.replace(/intent:\/\/open\?page=([^#\s]+)#Intent;[^\s]*end/gi, (_, encPage) => {
      try {
        const decoded = decodeURIComponent(encPage).replace(/^\/+/, "").replace(/\.html(?=\?|$)/i, "");
        return `${PUBLIC_ORIGIN}/${decoded}`;
      } catch (e) {
        return PUBLIC_ORIGIN;
      }
    });

    out = out.replace(/(?:tournyx|in\.tournyx\.app):\/\/([^\s]+)/gi, (_, tail) => {
      const cleaned = String(tail || "").replace(/^open\?page=/i, "").replace(/^\/+/, "");
      try {
        const decoded = decodeURIComponent(cleaned).replace(/\.html(?=\?|$)/i, "");
        return `${PUBLIC_ORIGIN}/${decoded}`;
      } catch (e) {
        return `${PUBLIC_ORIGIN}/${cleaned}`;
      }
    });

    out = out.replace(/(?:\n|\r\n)?[^\n]*Tournyx App:\s*https:\/\/tournyx\.in\/[^\s]+/gi, "");
    return out.trim();
  }

  if (navigator.share) {
    const origShare = navigator.share.bind(navigator);
    navigator.share = function(data) {
      const clean = Object.assign({}, data || {});
      if (clean.url) clean.url = normalizePublicShareStr(clean.url);
      if (clean.text) clean.text = normalizePublicShareStr(clean.text);
      return origShare(clean);
    };
  }
  if (navigator.clipboard?.writeText) {
    const origWriteText = navigator.clipboard.writeText.bind(navigator.clipboard);
    navigator.clipboard.writeText = function(text) {
      return origWriteText(normalizePublicShareStr(text));
    };
  }

  function sanitizeWhatsAppShareUrl(rawUrl) {
    if (!/whatsapp\.com\/send|wa\.me\//i.test(String(rawUrl || ""))) return rawUrl;
    try {
      const u = new URL(rawUrl);
      const txt = u.searchParams.get("text");
      if (txt) {
        u.searchParams.set("text", normalizePublicShareStr(txt));
        return u.toString();
      }
    } catch (e) {}
    return rawUrl;
  }

  // =========================================================================
  // 13. HOME REEL HANDOFF, ZERO-REFLOW EDGE SWIPE & ROUTE HELPERS
  // =========================================================================
  function initNativeRouteInterceptors() {
    if (!isInShell) return;
    const page = currentPageFile();

    if (page === "index.html") {
      document.addEventListener("click", (e) => {
        const reelLink = e.target?.closest?.('a[href*="/reels"], a[href*="reels.html"]');
        if (reelLink) {
          const rawHref = reelLink.getAttribute("href") || "";
          const m = rawHref.match(/[?&]id=([^&#]+)/i);
          e.preventDefault();
          e.stopImmediatePropagation();
          if (m && m[1] && typeof shellApi.openReel === "function") {
            shellApi.openReel(decodeURIComponent(m[1]));
          } else {
            shellApi.navigate(m && m[1] ? `reels.html?id=${m[1]}` : "reels.html");
          }
          return;
        }

        const portraitBox = e.target?.closest?.(".tx-feed-portrait-box[data-open-post]");
        if (portraitBox && !e.target.closest("a, button")) {
          const rid = portraitBox.getAttribute("data-open-post");
          if (rid) {
            e.preventDefault();
            e.stopImmediatePropagation();
            if (typeof shellApi.openReel === "function") shellApi.openReel(rid);
            else shellApi.navigate(`reels.html?id=${encodeURIComponent(rid)}`);
            return;
          }
        }

        const sReelTap = e.target?.closest?.("[data-sreel-tap]");
        if (sReelTap) {
          const card = sReelTap.closest(".tx-reel-card-compact");
          if (card && card.classList.contains("is-previewing")) {
            const rid = sReelTap.getAttribute("data-sreel-tap");
            if (rid) {
              e.preventDefault();
              e.stopImmediatePropagation();
              if (typeof shellApi.openReel === "function") shellApi.openReel(rid);
              else shellApi.navigate(`reels.html?id=${encodeURIComponent(rid)}`);
              return;
            }
          }
        }
      }, true);
    }
  }

  const HORIZONTAL_BLOCK_SELECTOR = [
    ".overflow-x-auto",
    ".no-scrollbar",
    "#tx-gaming-hero-stage",
    "#tx-festival-spotlight",
    "#homeReelsTrack",
    "#openScrimsStripTrack",
    "#regAlertsTrack",
    "#clanGameFilter",
    "#trendingTagsBar",
    '[data-tx-voice-draggable="1"]',
    "input",
    "textarea",
    "select"
  ].join(",");

  function initEdgeSwipeTabs() {
    if (!isInShell || !isMobileNative) return;
    const page = currentPageFile();
    if (!PRIMARY_DOCK_PAGES.has(page) || page === "reels.html") return;

    let sx = 0, sy = 0, eligible = false;

    window.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1 || hasFastActiveOverlay() || isInsideClanDashboard()) {
        eligible = false;
        return;
      }
      if (e.target?.closest?.(HORIZONTAL_BLOCK_SELECTOR)) {
        eligible = false;
        return;
      }
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
      eligible = true;
    }, { passive: true });

    window.addEventListener("touchend", (e) => {
      if (!eligible) return;
      eligible = false;
      const dx = (e.changedTouches[0]?.clientX || 0) - sx;
      const dy = Math.abs((e.changedTouches[0]?.clientY || 0) - sy);
      if (Math.abs(dx) >= 92 && dy < 38) {
        window.parent.postMessage({ type: "TX_STEP_TAB", delta: dx < 0 ? 1 : -1 }, MSG_ORIGIN);
      }
    }, { passive: true });
  }

  function hideWebAppPromoCards() {
    if (!isNative) return;
    const sweep = () => {
      document.querySelectorAll("div, section").forEach((el) => {
        if (el.id === "tx-gaming-hero-stage" || el.id === "tx-festival-spotlight" || el.children.length > 5) return;
        const txt = (el.textContent || "");
        if (txt.includes("Playing in Background?") && txt.includes("GET APP")) el.style.display = "none";
      });
    };
    sweep();
    setTimeout(sweep, 450);
  }

  function resolveLocalNativeHref(rawHref) {
    if (!rawHref) return null;
    const trimmed = String(rawHref).trim();
    if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("javascript:") || trimmed.startsWith("mailto:") || trimmed.startsWith("tel:")) return null;
    let candidate = trimmed;
    try {
      const parsed = new URL(trimmed, window.location.origin);
      const host = parsed.hostname.toLowerCase();
      if (host === "tournyx.in" || host === "www.tournyx.in" || host === "app.tournyx.in" || host === "localhost" || host === "tauri.localhost") {
        candidate = parsed.pathname + parsed.search + parsed.hash;
      } else if (/^https?:\/\//i.test(trimmed)) return { external: true, url: sanitizeWhatsAppShareUrl(trimmed) };
    } catch (e) { return null; }

    if (candidate === "/" || candidate === "") return { external: false, url: "index.html" };
    const m = candidate.match(/^\/?([A-Za-z0-9_-]+)(?:\.html)?(\?[^#]*)?(#.*)?$/);
    if (m && KNOWN_PAGES.has(m[1])) return { external: false, url: `${m[1]}.html${m[2] || ""}${m[3] || ""}` };
    return null;
  }

  function performSmoothNavigate(targetHref) {
    const resolved = resolveLocalNativeHref(targetHref);
    if (!resolved) {
      if (/^https?:\/\//i.test(String(targetHref || ""))) window.TournyxNative.openExternal(targetHref);
      return;
    }
    if (resolved.external) { window.TournyxNative.openExternal(resolved.url); return; }
    if (shellApi) shellApi.navigate(resolved.url);
    else window.location.href = resolved.url;
  }

  function launchGameNative(opts = {}) {
    const game = String(opts.game || "Free Fire MAX");
    const roomId = String(opts.roomId || opts.room_id || "").trim();
    const roomPass = String(opts.roomPass || opts.room_pass || "").trim();
    const slotLabel = String(opts.slotLabel || "").trim();
    const ffEdition = String(opts.ffEdition || "max").toLowerCase();

    doNativeHaptic("heavy");
    if (roomId) {
      try { navigator.clipboard?.writeText?.(roomId); } catch (e) {}
    }
    if (roomPass && androidBridge?.pinRoomPassword && localStorage.getItem("tournyx_room_pin_60s") !== "false") {
      try { androidBridge.pinRoomPassword(game, roomId, roomPass, slotLabel); } catch (e) {}
    }

    const g = game.toLowerCase();
    let pkgKey = "freefiremax";
    let scheme = "freefiremax://";
    if (g.includes("bgmi") || g.includes("pubg")) { pkgKey = "bgmi"; scheme = "pubg://"; }
    else if (g.includes("cod")) { pkgKey = "codm"; scheme = "cod://"; }
    else if (g.includes("clash")) { pkgKey = "clashroyale"; scheme = "clashroyale://"; }
    else if (g.includes("free fire") || g.includes("ff")) {
      pkgKey = ffEdition === "std" ? "freefire" : "freefiremax";
      scheme = ffEdition === "std" ? "freefireth://" : "freefiremax://";
    }

    if (platform === "android" && androidBridge?.launchGamePackage) {
      let launched = Boolean(androidBridge.launchGamePackage(GAME_PACKAGES[pkgKey]));
      if (!launched && (pkgKey === "freefiremax" || pkgKey === "freefire")) {
        const alt = pkgKey === "freefiremax" ? GAME_PACKAGES.freefire : GAME_PACKAGES.freefiremax;
        launched = Boolean(androidBridge.launchGamePackage(alt));
      }
      if (launched) {
        emitShellToast(`Launching ${game} • Room ID copied & Pass pinned 60s`);
        return true;
      }
    }

    try { window.location.href = scheme; } catch (e) {}
    emitShellToast(`Room ID (${roomId}) copied! Open ${game} (Pass pinned in status bar).`);
    return false;
  }

  // =========================================================================
  // PUBLIC BRIDGE API (window.TournyxNative — WEB + ANDROID + iOS + DESKTOP)
  // =========================================================================
  window.TournyxNative = {
    version: APP_VERSION,
    isNative,
    isCapacitor,
    isTauri,
    isAppleNative,
    isInShell,
    platform,
    loader: TournyxLoader,
    haptic: doNativeHaptic,
    signOut: triggerAtomicSignOut,
    ensureScrollUnlocked,
    async notify(title, body = "", targetPage = "", tag = "") {
      if (localStorage.getItem("tournyx_dnd") === "true") return false;
      const cleanTitle = String(title || "Tournyx Esports").trim().slice(0, 96);
      const cleanBody = String(body || "").trim().slice(0, 240);
      const dest = targetPage || currentPageFile();
      const cleanTag = String(tag || `${cleanTitle}:${cleanBody.slice(0, 28)}`);

      if (isInShell) {
        try {
          window.parent.postMessage({
            type: "TX_NATIVE_NOTIFY",
            title: cleanTitle,
            body: cleanBody,
            targetPage: dest,
            tag: cleanTag
          }, MSG_ORIGIN);
          return true;
        } catch (e) {}
      }

      if (platform === "android" && androidBridge) {
        try {
          if (typeof androidBridge.showAppNotification === "function") {
            androidBridge.showAppNotification(cleanTitle, cleanBody, dest, cleanTag);
            return true;
          }
          androidBridge.showWelcomeBackNotification?.(cleanTitle, cleanBody);
          return true;
        } catch (e) {}
      }

      // Standalone Web Browser / PWA fallback
      try {
        if ("Notification" in window) {
          if (Notification.permission === "default") {
            await Notification.requestPermission().catch(() => {});
          }
          if (Notification.permission === "granted") {
            if (navigator.serviceWorker?.ready) {
              const reg = await navigator.serviceWorker.ready.catch(() => null);
              if (reg?.showNotification) {
                await reg.showNotification(cleanTitle, {
                  body: cleanBody,
                  icon: "favicon.png",
                  badge: "favicon.png",
                  tag: cleanTag,
                  data: { url: dest }
                });
                return true;
              }
            }
            const n = new Notification(cleanTitle, { body: cleanBody, icon: "favicon.png", tag: cleanTag });
            n.onclick = () => {
              try { window.focus(); } catch (e) {}
              if (dest) window.location.href = dest;
            };
            return true;
          }
        }
      } catch (e) {}
      return false;
    },
    hasNotificationPermission() {
      if (platform === "android" && androidBridge?.hasNotificationPermission) {
        return Boolean(androidBridge.hasNotificationPermission());
      }
      if ("Notification" in window) return Notification.permission === "granted";
      return true;
    },
    getNotificationPermissionState() {
      if (platform === "android" && androidBridge?.getNotificationPermissionState) {
        return String(androidBridge.getNotificationPermissionState() || "prompt");
      }
      if ("Notification" in window) {
        if (Notification.permission === "granted") return "granted";
        if (Notification.permission === "denied") return "denied_forever";
        return "prompt";
      }
      return "granted";
    },
    openNotificationSettings() {
      if (platform === "android" && androidBridge?.openNotificationSettings) {
        androidBridge.openNotificationSettings();
        return true;
      }
      return false;
    },
    async requestNotificationPermission(openSettingsIfBlocked = true) {
      if (isInShell) {
        window.parent.postMessage({ type: "TX_REQUEST_NOTIF_PERM", openSettingsIfBlocked: Boolean(openSettingsIfBlocked) }, MSG_ORIGIN);
        return true;
      }
      if (platform === "android" && androidBridge?.requestNotificationPermission) {
        androidBridge.requestNotificationPermission(Boolean(openSettingsIfBlocked));
        return true;
      }
      try {
        if ("Notification" in window) {
          const res = await Notification.requestPermission();
          return res === "granted";
        }
      } catch (e) {}
      return false;
    },
    notifyAuthSuccess(profile, targetUrl = "index.html") {
      if (isInShell) {
        window.parent.postMessage({ type: "TX_AUTH_SUCCESS", profile, targetUrl }, MSG_ORIGIN);
      } else {
        window.location.replace(targetUrl || "index.html");
      }
    },
    isHighSpecDevice,
    getGameBoostInfo,
    getQoSConfig: computeAdaptiveQoSConfig,
    applyHighQualityScreenSender,
    setStreamDeviceAudio: setLocalStreamDeviceAudio,
    isStreamDeviceAudioEnabled: () => Boolean(streamDeviceAudioEnabled),
    makeDraggableVoice: makeVoiceElementDraggable,
    prepareUploadBlob,
    uploadFileSafe,
    normalizeShareLink: normalizePublicShareStr,
    setDockHidden(hidden) {
      if (isInShell) {
        window.parent.postMessage({ type: "TX_OVERLAY_STATE", hidden: Boolean(hidden) }, MSG_ORIGIN);
      }
    },
    shareUniversal(payload = {}) {
      if (shellApi?.shareUniversal) return shellApi.shareUniversal(payload);
      const cleanUrl = normalizePublicShareStr(payload.url || `${PUBLIC_ORIGIN}/${currentPageFile()}`);
      const cleanText = normalizePublicShareStr(payload.text || "Join me on Tournyx Esports!");
      if (navigator.share) return navigator.share({ title: payload.title || "Tournyx Esports", text: cleanText, url: cleanUrl }).catch(() => false);
      return navigator.clipboard?.writeText(`${cleanText}\n\n👉 ${cleanUrl}`).then(() => {
        emitShellToast("Clickable link copied!");
        return true;
      }).catch(() => false);
    },
    notifyClanVoiceRoom(payload) {
      if (isInShell) window.parent.postMessage({ type: "TX_CLAN_VOICE_CREATED", payload }, MSG_ORIGIN);
    },
    startTour() {
      if (isInShell) window.parent.postMessage({ type: "TX_START_TOUR" }, MSG_ORIGIN);
    },
    isLowDataMode,
    unlockUI: unlockFrozenVoiceUI,
    cycleGraphicsMode,
    notifyWelcomeBack: dispatchWelcomeBackNotification,
    setLowData(enabled) {
      const val = enabled ? "1" : "0";
      localStorage.setItem("tournyx_low_data", val);
      emitShellToast(enabled ? "Low-Data Saver ON — Stream & media capped" : "Low-Data Saver OFF — Full HD arena", { warn: Boolean(enabled), key: "low_data_t" });
    },
    setPerfTier(tier, isAuto = false) {
      if (!isAuto && !["ultra", "balanced", "lite"].includes(tier)) return;
      const resolved = isAuto ? detectHardwareTierAuto() : tier;
      localStorage.setItem("tournyx_perf_auto", isAuto ? "1" : "0");
      localStorage.setItem("tournyx_perf_tier", resolved);
      syncPerfTier(resolved, isAuto);
      shellApi?.setPerfTier?.(resolved, isAuto);
    },
    syncMatches(matches) {
      if (Array.isArray(matches)) {
        try { localStorage.setItem("tournyx_offline_matches_v10", JSON.stringify(matches.slice(0, 25))); } catch (e) {}
      }
    },
    launchGame: launchGameNative,
    openOfflineVault() {
      if (isInShell) window.parent.postMessage({ type: "TX_OPEN_VAULT" }, MSG_ORIGIN);
    },
    saveFile(filename, dataUrlOrBase64, mimeType) {
      if (platform === "android" && androidBridge?.saveBase64File) {
        const ok = androidBridge.saveBase64File(filename || "Tournyx_File.png", dataUrlOrBase64 || "", mimeType || "application/octet-stream");
        emitShellToast(ok ? `Saved ${filename} to Downloads/Tournyx` : "Could not save file.", { error: !ok });
        return ok;
      }
      return false;
    },
    openExternal(rawUrl) {
      const url = sanitizeWhatsAppShareUrl(rawUrl);
      if (!url || !/^https?:\/\//i.test(url)) return;
      if (platform === "android" && androidBridge?.openExternalUrl) {
        androidBridge.openExternalUrl(url);
        return;
      }
      if (isCapacitor && capObj?.Plugins?.Browser?.open) {
        capObj.Plugins.Browser.open({ url, toolbarColor: "#000000" }).catch(() => window.open(url, "_blank", "noopener,noreferrer"));
        return;
      }
      if (isTauri && (window.__TAURI_INTERNALS__ || topWin.__TAURI_INTERNALS__)?.invoke) {
        (window.__TAURI_INTERNALS__ || topWin.__TAURI_INTERNALS__).invoke("plugin:opener|open_url", { url }).catch(() => window.open(url, "_blank", "noopener,noreferrer"));
        return;
      }
      window.open(url, "_blank", "noopener,noreferrer");
    },
    navigate(href) { performSmoothNavigate(href); },
    openCommandPalette() { toggleCommandPalette(true); }
  };

  function toggleCommandPalette(forceOpen) {
    let pal = document.getElementById("tx-cmd-palette");
    if (!pal) {
      pal = document.createElement("div");
      pal.id = "tx-cmd-palette";
      pal.innerHTML = `
        <div class="tx-native-dialog" style="max-width:520px;">
          <div style="padding:14px 16px;border-bottom:1px solid rgba(255,255,255,0.12);display:flex;align-items:center;gap:10px;">
            <i class="fa-solid fa-magnifying-glass" style="color:#38BDF8;font-size:13px;"></i>
            <input id="txCmdInput" type="text" placeholder="Jump to any Tournyx screen..."
              style="flex:1;background:transparent;border:none;outline:none;color:#FFFFFF;font-size:14px;">
            <span style="font-family:JetBrains Mono,monospace;font-size:10px;color:#64748B;padding:2px 6px;border-radius:6px;border:1px solid rgba(255,255,255,0.14);">ESC</span>
          </div>
          <div id="txCmdList" style="max-height:340px;overflow-y:auto;padding:8px;display:flex;flex-direction:column;gap:4px;"></div>
        </div>
      `;
      pal.addEventListener("click", (e) => { if (e.target === pal) toggleCommandPalette(false); });
      document.body.appendChild(pal);
      const inp = pal.querySelector("#txCmdInput");
      inp.addEventListener("input", () => renderCmdList(inp.value));
      inp.addEventListener("keydown", (e) => { if (e.key === "Enter") pal.querySelector("#txCmdList button")?.click(); });
    }
    const open = forceOpen !== undefined ? Boolean(forceOpen) : !pal.classList.contains("is-active");
    pal.classList.toggle("is-active", open);
    if (open) {
      const inp = pal.querySelector("#txCmdInput");
      inp.value = "";
      renderCmdList("");
      setTimeout(() => inp.focus(), 25);
    }
  }

  function renderCmdList(q) {
    const list = document.getElementById("txCmdList");
    if (!list) return;
    const needle = String(q || "").trim().toLowerCase();
    const rows = DESKTOP_SIDEBAR_ITEMS.filter((r) => !needle || r.label.toLowerCase().includes(needle));
    list.innerHTML = rows.map((r) => `
      <button type="button" data-cmd-href="${escapeHtml(r.href)}"
        style="width:100%;text-align:left;padding:10px 12px;border-radius:12px;border:none;background:transparent;color:#FFFFFF;display:flex;align-items:center;gap:12px;cursor:pointer;">
        <i class="fa-solid ${escapeHtml(r.icon)}" style="width:20px;text-align:center;color:#38BDF8;"></i>
        <div style="min-width:0;flex:1;font-size:13px;font-weight:700;">${escapeHtml(r.label)}</div>
      </button>
    `).join("") || '<div style="padding:18px;text-align:center;font-size:12px;color:#94A3B8;">No matching screens</div>';

    list.querySelectorAll("button[data-cmd-href]").forEach((btn) => {
      btn.addEventListener("mouseenter", () => { btn.style.background = "rgba(139,92,246,0.16)"; });
      btn.addEventListener("mouseleave", () => { btn.style.background = "transparent"; });
      btn.addEventListener("click", () => {
        toggleCommandPalette(false);
        if (isNative) performSmoothNavigate(btn.dataset.cmdHref);
        else window.location.href = btn.dataset.cmdHref;
      });
    });
  }

  // Standalone Web Browser / PWA Boot (window.TournyxNative is already exposed above!)
  if (!isNative && !isInShell) {
    window.addEventListener("DOMContentLoaded", () => {
      initTabFreezeListener();
      optimizeOffscreenImages();
      initUniversalDraggableVoiceDocks();
      mountDesktopPersistentSidebar();
      injectSidebarVersionAndGraphics();
      runStartupFpsWatchdog();
      document.addEventListener("keydown", (e) => {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); toggleCommandPalette(); }
        else if (e.key === "Escape" && document.getElementById("tx-cmd-palette")?.classList.contains("is-active")) toggleCommandPalette(false);
      });
    });
    return;
  }

  document.addEventListener("click", (e) => {
    const anchor = e.target?.closest?.("a[href]");
    if (!anchor || e.defaultPrevented) return;
    const rawHref = anchor.getAttribute("href") || "";

    if (anchor.hasAttribute("download") && rawHref.startsWith("data:") && platform === "android" && androidBridge?.saveBase64File) {
      e.preventDefault();
      const mimeMatch = rawHref.match(/^data:([^;]+);/i);
      window.TournyxNative.saveFile(anchor.getAttribute("download") || "Tournyx_Document.png", rawHref, mimeMatch?.[1] || "image/png");
      return;
    }

    if (/^(intent:|upi:|tez:|phonepe:|paytmmp:|bhim:|freefiremax:|freefireth:|pubg:|cod:|riotclient:|whatsapp:)/i.test(rawHref)) return;
    const resolved = resolveLocalNativeHref(rawHref);
    if (!resolved) return;
    e.preventDefault();
    if (resolved.external) window.TournyxNative.openExternal(resolved.url);
    else performSmoothNavigate(resolved.url);
  }, false);

  const origWindowOpen = window.open.bind(window);
  window.open = function(url, target, features) {
    const sanitized = sanitizeWhatsAppShareUrl(url);
    const resolved = resolveLocalNativeHref(sanitized);
    if (resolved) {
      if (resolved.external) { window.TournyxNative.openExternal(resolved.url); return null; }
      performSmoothNavigate(resolved.url);
      return window;
    }
    return origWindowOpen(sanitized, target, features);
  };

  function suppressDuplicateLoginSplash() {
    if (currentPageFile() !== "login.html") return;
    const sweep = () => {
      document.querySelectorAll("div, section").forEach((el) => {
        const txt = (el.textContent || "").toUpperCase();
        if (txt.includes("INITIALIZING TOURNYX") || txt.includes("SKIP INTRO")) {
          const st = window.getComputedStyle(el);
          if (st.position === "fixed" || Number(st.zIndex) >= 50) el.classList.add("tx-login-intro-hidden");
        }
      });
    };
    sweep();
    setTimeout(sweep, 80);
    setTimeout(sweep, 260);
  }

  // =========================================================================
  // 14. FIXED 100% PASSIVE PULL-TO-REFRESH (WORKS ON HOME, EXPLORE, CLANS,
  //     MATCHES & PROFILE — SELF-CONTAINED FIXED CSS NEVER CRASHES TO BOTTOM)
  // =========================================================================
  function initPullToRefresh() {
    if (!isMobileNative) return;
    const page = currentPageFile();
    if (page === "reels.html" || page === "login.html") return;
    if (document.getElementById("tx-ptr-pill")) return;

    if (!document.getElementById("tx-ptr-self-css")) {
      const st = document.createElement("style");
      st.id = "tx-ptr-self-css";
      st.textContent = `
        #tx-ptr-pill {
          position: fixed !important;
          top: calc(env(safe-area-inset-top, 0px) + 12px) !important;
          left: 50% !important;
          right: auto !important;
          bottom: auto !important;
          margin: 0 !important;
          transform: translate3d(-50%, -92px, 0);
          z-index: 99950 !important;
          padding: 8px 16px !important;
          border-radius: 9999px !important;
          background: rgba(16, 19, 36, 0.96) !important;
          border: 1px solid rgba(56, 189, 248, 0.52) !important;
          color: #F8FAFC !important;
          font-family: "Plus Jakarta Sans", "Inter", sans-serif !important;
          font-size: 12px !important;
          font-weight: 700 !important;
          display: inline-flex !important;
          align-items: center !important;
          gap: 8px !important;
          white-space: nowrap !important;
          box-shadow: 0 12px 28px rgba(0, 0, 0, 0.80) !important;
          opacity: 0;
          visibility: hidden;
          pointer-events: none !important;
          transition: transform 0.16s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.16s ease, visibility 0.16s ease;
        }
        #tx-ptr-pill.is-visible {
          opacity: 1 !important;
          visibility: visible !important;
        }
      `;
      (document.head || document.documentElement).appendChild(st);
    }

    const pill = document.createElement("div");
    pill.id = "tx-ptr-pill";
    pill.innerHTML = '<i id="txPtrIcon" class="fa-solid fa-arrow-down" style="color:#38BDF8;transition:transform 0.16s ease;"></i><span id="txPtrText">Pull to refresh</span>';
    document.body.appendChild(pill);

    const iconEl = pill.querySelector("#txPtrIcon");
    const textEl = pill.querySelector("#txPtrText");
    const THRESHOLD = 74;
    let startY = 0, startX = 0, pullDist = 0, tracking = false, refreshing = false, detentFired = false;
    let paintRaf = null;

    const getScrollY = () => Math.max(
      window.scrollY || 0,
      document.documentElement.scrollTop || 0,
      document.body.scrollTop || 0
    );

    const isBlockedStartTarget = (target) => {
      if (!target) return true;
      return Boolean(target.closest(
        'input, textarea, select, [data-tx-voice-draggable="1"], .sheet-overlay.active, .cmd-modal-overlay.active, .modal.active, .sheet-body, .cmd-modal-body'
      ));
    };

    const paintPill = (dist) => {
      paintRaf = null;
      if (refreshing) return;
      if (dist <= 0) {
        pill.classList.remove("is-visible");
        pill.style.transform = "translate3d(-50%, -92px, 0)";
        return;
      }
      const ready = dist >= THRESHOLD;
      pill.classList.add("is-visible");
      pill.style.transform = `translate3d(-50%, ${Math.round(dist - 50)}px, 0)`;
      if (iconEl) iconEl.style.transform = ready ? "rotate(180deg)" : "rotate(0deg)";
      if (textEl) textEl.textContent = ready ? "Release to refresh" : "Pull to refresh";
    };

    function findHeaderRefreshButton() {
      const explicit = document.querySelector("#syncSpinIcon")?.closest("button");
      if (explicit && !explicit.disabled) return explicit;
      const hdrBtns = document.querySelectorAll("header button");
      for (const b of hdrBtns) {
        if (b.disabled) continue;
        const t = `${b.getAttribute("title") || ""} ${b.getAttribute("aria-label") || ""}`.toLowerCase();
        if (t.includes("refresh") || t.includes("sync") || b.querySelector(".fa-rotate, .fa-arrows-rotate, .fa-rotate-right")) {
          return b;
        }
      }
      return null;
    }

    async function executeSmartPageRefresh() {
      if (iconEl) {
        iconEl.style.transform = "";
        iconEl.className = "fa-solid fa-rotate-right fa-spin";
      }
      if (textEl) textEl.textContent = "Refreshing...";
      pill.style.transform = "translate3d(-50%, 10px, 0)";
      pill.classList.add("is-visible");

      let ranHandler = false;
      try {
        const directSyncFns = [
          window.__txPullRefresh,
          window.loadSuperAppHome ? () => window.loadSuperAppHome() : null,
          window.syncRegisteredMatches ? () => window.syncRegisteredMatches(true) : null,
          window.syncAllClanData ? () => window.syncAllClanData(true) : null,
          window.syncClansData ? () => window.syncClansData(true) : null,
          window.loadAllTournaments ? () => window.loadAllTournaments(true) : null,
          window.fetchTournaments ? () => window.fetchTournaments(true) : null,
          window.loadProfileData ? () => window.loadProfileData(true) : null,
          window.syncProfileData ? () => window.syncProfileData(true) : null,
          window.syncWithdrawData ? () => window.syncWithdrawData(true) : null,
          window.syncWalletAndVault ? () => window.syncWalletAndVault(true) : null
        ].filter((fn) => typeof fn === "function");

        if (directSyncFns.length > 0) {
          ranHandler = true;
          await Promise.race([
            Promise.resolve().then(() => directSyncFns[0]()),
            new Promise((r) => setTimeout(r, 2200))
          ]);
        } else {
          const hdrSyncBtn = findHeaderRefreshButton();
          if (hdrSyncBtn) {
            ranHandler = true;
            hdrSyncBtn.click();
            await new Promise((r) => setTimeout(r, 750));
          } else if (typeof window.TournyxCache?.softRefresh === "function") {
            ranHandler = true;
            await Promise.race([
              Promise.resolve().then(() => window.TournyxCache.softRefresh()),
              new Promise((r) => setTimeout(r, 2200))
            ]);
          } else {
            window.dispatchEvent(new CustomEvent("tournyx:pull-refresh", { cancelable: true }));
            window.dispatchEvent(new Event("online"));
            await new Promise((r) => setTimeout(r, 650));
          }
        }
      } catch (e) {}

      if (textEl) textEl.textContent = ranHandler ? "Updated ✓" : "Synced ✓";
      if (iconEl) iconEl.className = "fa-solid fa-check";
      setTimeout(() => {
        pill.classList.remove("is-visible");
        pill.style.transform = "translate3d(-50%, -92px, 0)";
        if (iconEl) iconEl.className = "fa-solid fa-arrow-down";
        if (textEl) textEl.textContent = "Pull to refresh";
        refreshing = false;
      }, 420);
    }

    window.addEventListener("touchstart", (e) => {
      if (refreshing || e.touches.length !== 1) return;
      if (hasFastActiveOverlay() || getScrollY() > 2 || isBlockedStartTarget(e.target)) {
        tracking = false;
        return;
      }
      startY = e.touches[0].clientY;
      startX = e.touches[0].clientX;
      pullDist = 0;
      detentFired = false;
      tracking = true;
    }, { passive: true });

    window.addEventListener("touchmove", (e) => {
      if (!tracking || refreshing || e.touches.length !== 1) return;
      const dy = e.touches[0].clientY - startY;
      const dx = Math.abs(e.touches[0].clientX - startX);

      if (dy <= 14 || dx > dy * 0.85 || getScrollY() > 2) {
        if (pullDist > 0) {
          pullDist = 0;
          if (!paintRaf) paintRaf = requestAnimationFrame(() => paintPill(0));
        }
        if (dy < -4 || dx > dy * 0.85) tracking = false;
        return;
      }

      pullDist = Math.min(108, Math.pow(Math.max(0, dy - 14), 0.86));
      if (!paintRaf) {
        const d = pullDist;
        paintRaf = requestAnimationFrame(() => paintPill(d));
      }
      if (pullDist >= THRESHOLD && !detentFired) {
        detentFired = true;
        doNativeHaptic("light");
      }
    }, { passive: true });

    const finishPull = () => {
      if (!tracking || refreshing) return;
      tracking = false;
      if (paintRaf) { cancelAnimationFrame(paintRaf); paintRaf = null; }
      if (pullDist >= THRESHOLD) {
        refreshing = true;
        doNativeHaptic("heavy");
        executeSmartPageRefresh();
      } else {
        paintPill(0);
      }
      pullDist = 0;
    };

    window.addEventListener("touchend", finishPull, { passive: true });
    window.addEventListener("touchcancel", finishPull, { passive: true });
  }

  // =========================================================================
  // 15. ATOMIC CONTENT-READY GATE (HOLDS LIGHT-BLUR LOADER UNTIL DATA PAINTS)
  // =========================================================================
  function signalWhenContentTrulyReady(page) {
    if (!isInShell) return;
    window.__txContentReadyHooked = true;
    let signaled = false;

    const fireReady = () => {
      if (signaled) return;
      signaled = true;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          try { window.parent.postMessage({ type: "TX_CONTENT_READY", page }, MSG_ORIGIN); } catch (e) {}
        });
      });
    };

    if (page === "login.html") {
      fireReady();
      return;
    }

    const hasRealRenderedContent = () => {
      const skel = document.getElementById("skeletonLoader");
      if (skel && !skel.classList.contains("hidden") && skel.offsetHeight > 40) return false;
      if (document.documentElement.classList.contains("tx-matches-booting")) return false;

      if (page === "index.html") {
        const festReady = Boolean(document.querySelector("#tx-festival-spotlight #txPongalFireworksCanvas"));
        const feedBox = document.getElementById("socialFeedContainer");
        const feedReady = Boolean(feedBox && feedBox.children.length > 0 && !feedBox.querySelector(".skel"));
        const lobbyReady = Boolean(document.querySelector("#openScrimsStripTrack a"));
        return festReady && (feedReady || lobbyReady);
      }
      if (page === "explore.html") {
        const tc = document.getElementById("tournamentContainer");
        if (tc) return tc.children.length > 0 && !tc.querySelector(".skel");
        return Boolean(document.querySelector(".tourney-card"));
      }
      if (page === "clans.html") {
        const mainC = document.getElementById("mainContent");
        return Boolean(mainC && !mainC.classList.contains("hidden"));
      }
      if (page === "matches.html") {
        const guest = document.getElementById("guestLoginState");
        if (guest && !guest.classList.contains("hidden")) return true;
        const activeBox = document.getElementById("activeMatchesContainer");
        return Boolean(activeBox && activeBox.children.length > 0 && !activeBox.querySelector(".skel"));
      }
      if (page === "reels.html") {
        return Boolean(document.querySelector(".reel-slide, video[src]"));
      }
      if (page === "profile.html") {
        const mainEl = document.querySelector("main");
        return Boolean(mainEl && !mainEl.querySelector(".skel") && (mainEl.textContent || "").trim().length > 100);
      }
      return document.readyState === "complete";
    };

    if (hasRealRenderedContent()) {
      fireReady();
      return;
    }

    let settledTimer = null;
    const checkNow = () => {
      if (signaled) return;
      if (hasRealRenderedContent()) {
        readyObs.disconnect();
        clearTimeout(settledTimer);
        settledTimer = setTimeout(fireReady, 60);
      }
    };

    const readyObs = new MutationObserver(checkNow);
    if (document.body) {
      readyObs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    }
    window.addEventListener("load", checkNow, { once: true });

    // Hard 2.2s fail-safe so empty states or slow offline connections never trap the loader
    setTimeout(() => {
      readyObs.disconnect();
      clearTimeout(settledTimer);
      fireReady();
    }, 2200);
  }

  async function checkAppUpdateSoft() {
    if (sessionStorage.getItem("tx_update_checked") === "1" || !navigator.onLine) return;
    sessionStorage.setItem("tx_update_checked", "1");
    try {
      const res = await fetch(VERSION_CHECK_URL, { cache: "no-store" });
      if (!res.ok) return;
      const meta = await res.json();
      const latest = meta?.[platform]?.version || meta?.latest_version;
      const dlUrl = meta?.[platform]?.download_url || meta?.download_url;
      if (!latest || !dlUrl || !/^https?:\/\//i.test(dlUrl)) return;
      const pa = String(latest).split(".").map((n) => parseInt(n, 10) || 0);
      const pb = APP_VERSION.split(".").map((n) => parseInt(n, 10) || 0);
      const newer = (pa[0] > pb[0]) || (pa[0] === pb[0] && pa[1] > pb[1]) || (pa[0] === pb[0] && pa[1] === pb[1] && pa[2] > pb[2]);
      if (!newer) return;

      const pill = document.createElement("div");
      pill.id = "tx-update-pill";
      pill.innerHTML = `
        <i class="fa-solid fa-sparkles" style="color:#38BDF8;"></i>
        <span>Update <strong>v${escapeHtml(latest)}</strong> ready</span>
        <button id="txUpdateGo" type="button" style="padding:5px 10px;border-radius:8px;border:none;background:linear-gradient(135deg,#8B5CF6,#38BDF8);color:#FFFFFF;font-weight:800;font-size:11px;cursor:pointer;">Update</button>
        <button id="txUpdateClose" type="button" aria-label="Dismiss" style="background:none;border:none;color:#94A3B8;cursor:pointer;"><i class="fa-solid fa-xmark"></i></button>
      `;
      document.body.appendChild(pill);
      pill.querySelector("#txUpdateGo")?.addEventListener("click", () => window.TournyxNative.openExternal(dlUrl));
      pill.querySelector("#txUpdateClose")?.addEventListener("click", () => pill.remove());
    } catch (e) {}
  }

  function bootNativePage() {
    sessionStorage.removeItem("tx_force_fresh");
    const page = currentPageFile();
    const pageSlug = page.replace(/\.html$/i, "").replace(/[^a-z0-9_-]/gi, "");
    document.body.classList.add("is-native-app", `platform-${platform}`, `tx-page-${pageSlug}`, "tx-page-entering");

    signalWhenContentTrulyReady(page);

    const isPrimary = PRIMARY_DOCK_PAGES.has(page);
    if (isMobileNative && isPrimary) {
      document.body.classList.add("tx-has-dock");
    } else if (isMobileNative && page !== "login.html") {
      document.body.classList.add("tx-subpage-locked");
    }
    setTimeout(() => document.body.classList.remove("tx-page-entering"), 120);

    initTabFreezeListener();
    optimizeOffscreenImages();
    initUniversalDraggableVoiceDocks();
    suppressDuplicateLoginSplash();
    hideWebAppPromoCards();
    mountDesktopPersistentSidebar();
    injectSidebarVersionAndGraphics();
    initSecurePaymentEnvironment();
    initNativeRouteInterceptors();
    initOverlayAndDockSync();
    initDockScrollBehavior();
    initCrossPlatformVideoHeal();
    initPullToRefresh();
    initEdgeSwipeTabs();
    runStartupFpsWatchdog();

    document.addEventListener("visibilitychange", () => {
      if (document.hidden && !hasActiveLocalVoiceOrScreen()) {
        document.querySelectorAll("video").forEach((v) => { try { if (!v.paused) v.pause(); } catch (e) {} });
      }
    });

    if (isDesktopNative) {
      if (platform === "macos") document.querySelector("header")?.setAttribute("data-tauri-drag-region", "");
      document.addEventListener("keydown", (e) => {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); toggleCommandPalette(); }
        else if (e.key === "Escape") {
          if (document.getElementById("tx-cmd-palette")?.classList.contains("is-active")) toggleCommandPalette(false);
          else unlockFrozenVoiceUI();
        }
      });
    }

    setTimeout(maybeDispatchWelcomeAndWelcomeBack, 1400);
    setTimeout(checkAppUpdateSoft, 3600);
  }

  if (document.readyState === "loading") {
    window.addEventListener("DOMContentLoaded", bootNativePage, { once: true });
  } else {
    bootNativePage();
  }
})();

