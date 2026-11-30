(() => {
  "use strict";

  if (window.location.pathname.toLowerCase().endsWith("app-shell.html")) return;

  const APP_VERSION = "11.3.0";
  const PUBLIC_ORIGIN = "https://tournyx.in";
  const OAUTH_CALLBACK_URI = "in.tournyx.app://auth/callback";
  const VERSION_CHECK_URL = "https://tournyx.in/app-version.json";
  const SUPABASE_HOST = "zuatrwfrejnwfnldqqgy.supabase.co";
  const SUPABASE_URL = `https://${SUPABASE_HOST}`;
  const SUPABASE_ANON_KEY =
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp1YXRyd2ZyZWpud2ZubGRxcWd5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQwNDE5NjEsImV4cCI6MjA5OTYxNzk2MX0.zcJO4Es-DnuUKR-L_Eu44xIwmz4PxsFVCgs-t492t1g";
  const SUPABASE_AUTH_STORAGE_KEY = "sb-zuatrwfrejnwfnldqqgy-auth-token";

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
    "tx_onboard_v6_done",
    "tx_app_tour_v1_done",
    "tx_perms_boot_v2"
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
    { id: "tournament", label: "Host Studio", href: "tournament.html", icon: "fa-satellite-dish" },
    { id: "tickets", label: "Tickets & Wallet", href: "tickets.html", icon: "fa-ticket" },
    { id: "withdraw", label: "UPI Winnings", href: "withdraw.html", icon: "fa-wallet" },
    { id: "redeem", label: "Rewards Store", href: "redeem.html", icon: "fa-gift" },
    { id: "profile", label: "Player Profile", href: "profile.html", icon: "fa-user" },
    { id: "settings", label: "App Engine", href: "settings.html", icon: "fa-sliders" }
  ];

  const IGNORED_FIXED_IDS = new Set([
    "tx-desktop-sidebar",
    "tx-ptr-pill",
    "tx-update-pill",
    "tx-offline-pill",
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
    "auroraWebNav"
  ]);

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

  // Boot top-level native launches inside persistent app-shell.html
  if (isNative && window.self === window.top && !sessionStorage.getItem("tx_shell_bypass")) {
    const rawFile = window.location.pathname.split("/").pop() || "index.html";
    const file = rawFile.includes(".") ? rawFile : `${rawFile}.html`;
    const target = `${file}${window.location.search || ""}${window.location.hash || ""}`;
    window.location.replace(`app-shell.html?page=${encodeURIComponent(target)}`);
    return;
  }

  // Self-Heal clean "/reels" path inside shell iframe
  if (isInShell && /^\/reels\/?$/i.test(window.location.pathname || "")) {
    const q = window.location.search || "";
    shellApi.navigate(`reels.html${q}`, { force: true });
    window.location.replace("index.html");
    return;
  }

  document.documentElement.dataset.txPlatform = platform;
  document.documentElement.dataset.txNative = isNative ? "true" : "false";

  function getGameBoostInfo() {
    try {
      if (androidBridge?.getGameEngineBoostInfo) {
        return JSON.parse(androidBridge.getGameEngineBoostInfo() || "{}");
      }
    } catch (e) {}
    return { refreshRate: 60, gameMode: "STANDARD", hardwareAccelerated: true };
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
  // 1. 120Hz / 144Hz TURBO SMOOTHNESS ENGINE + 3-TIER ADAPTIVE GRAPHICS
  // =========================================================================
  function injectTurboSmoothnessStyles() {
    if (document.getElementById("tx-turbo-smooth-css")) return;
    const style = document.createElement("style");
    style.id = "tx-turbo-smooth-css";
    style.textContent = `
      /* Freeze hidden Keep-Alive tabs so GPU devotes 100% budget to active 120/144Hz tab */
      html.tx-tab-frozen *,
      html.tx-tab-frozen *::before,
      html.tx-tab-frozen *::after {
        animation-play-state: paused !important;
        transition: none !important;
      }
      html.tx-tab-frozen canvas {
        visibility: hidden !important;
      }

      /* Scroll-Boost Guard: Eliminates hover/canvas repaint spikes while finger is actively scrolling */
      html.tx-scrolling #gamerParticlesCanvas,
      html.tx-scrolling #ambientParticlesCanvas,
      html.tx-scrolling #txParticlesCanvas {
        opacity: 0.14 !important;
      }
      html.tx-scrolling .glass-surface-hover:hover,
      html.tx-scrolling .clan-card:hover,
      html.tx-scrolling .tournament-card:hover {
        transform: none !important;
      }

      /* Off-screen paint skipping + zero-overdraw optimization for repeating scrolling cards */
      .clan-card,
      .tournament-card,
      .feed-card,
      .reward-sku-card,
      [data-clan-card],
      [data-tournament-card],
      [data-feed-card] {
        content-visibility: auto;
        contain-intrinsic-size: auto 190px;
        contain: layout style paint;
      }

      /* Eliminate stacked backdrop-filter GPU stalls inside scrolling mobile lists */
      @media (max-width: 1023px) {
        .clan-card,
        .tournament-card,
        .feed-card,
        [data-clan-card],
        [data-tournament-card] {
          backdrop-filter: none !important;
          -webkit-backdrop-filter: none !important;
          background: linear-gradient(155deg, rgba(22, 26, 46, 0.94) 0%, rgba(10, 12, 22, 0.98) 100%) !important;
        }
      }

      /* GPU Compositor hints for fluid momentum scrolling */
      main, .sheet-scroll-body, .overflow-y-auto {
        -webkit-overflow-scrolling: touch;
        overscroll-behavior-y: contain;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }
  injectTurboSmoothnessStyles();

  function initScrollBoostAccelerator() {
    let scrollEndTimer = null;
    const onScrollStart = () => {
      if (!document.documentElement.classList.contains("tx-scrolling")) {
        document.documentElement.classList.add("tx-scrolling");
      }
      clearTimeout(scrollEndTimer);
      scrollEndTimer = setTimeout(() => {
        document.documentElement.classList.remove("tx-scrolling");
      }, 140);
    };
    window.addEventListener("scroll", onScrollStart, { passive: true });
    window.addEventListener("touchmove", onScrollStart, { passive: true });

    // Listen for Keep-Alive Tab Freeze signals from app-shell.html
    window.addEventListener("message", (e) => {
      if (!isTrustedOrigin(e.origin)) return;
      if (e?.data?.type === "TX_TAB_STATE") {
        document.documentElement.classList.toggle("tx-tab-frozen", Boolean(e.data.frozen));
      }
    });
  }

  function optimizeOffscreenImages() {
    const apply = (root) => {
      try {
        root.querySelectorAll?.("img").forEach((img) => {
          if (img.closest("header") || img.classList.contains("tx-splash-emblem-img")) return;
          if (!img.getAttribute("decoding")) img.setAttribute("decoding", "async");
          if (!img.getAttribute("loading")) img.setAttribute("loading", "lazy");
        });
      } catch (e) {}
    };
    apply(document);
    const imgObs = new MutationObserver((muts) => {
      for (const m of muts) {
        m.addedNodes?.forEach((n) => {
          if (n.nodeType !== 1) return;
          if (n.tagName === "IMG") {
            if (!n.getAttribute("decoding")) n.setAttribute("decoding", "async");
            if (!n.getAttribute("loading")) n.setAttribute("loading", "lazy");
          } else if (n.querySelectorAll) {
            apply(n);
          }
        });
      }
    });
    if (document.body) imgObs.observe(document.body, { childList: true, subtree: true });
  }

  function detectHardwareTierAuto() {
    const reduce = Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
    const saveData = Boolean(navigator.connection?.saveData);
    if (reduce || saveData || localStorage.getItem("tournyx_psm") === "true") return "lite";

    const mem = Number(navigator.deviceMemory) || (isDesktopNative ? 8 : 4);
    const cores = Number(navigator.hardwareConcurrency) || 4;
    let gpuScore = 0;

    try {
      const c = document.createElement("canvas");
      const gl = c.getContext("webgl") || c.getContext("experimental-webgl");
      if (gl) {
        const dbg = gl.getExtension("WEBGL_debug_renderer_info");
        const r = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "").toLowerCase() : "";
        if (/rtx|gtx|radeon rx|apple m[1-9]|adreno \(tm\) [78]\d\d|adreno [78]\d\d|mali-g7[789]|immortalis|xclipse/i.test(r)) {
          gpuScore = 2;
        } else if (/swiftshader|llvmpipe|adreno \(tm\) [345]\d\d|mali-g5[12]|powervr ge8|mali-t/i.test(r)) {
          gpuScore = -2;
        }
      }
    } catch (e) {}

    if (mem <= 2 || cores <= 2 || gpuScore <= -2) return "lite";
    if (gpuScore >= 2 || (mem >= 8 && cores >= 8)) return "ultra";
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
    try {
      const userOff = localStorage.getItem("tournyx_game_mode_120hz") === "false";
      androidBridge?.setHighRefreshRate?.(t !== "lite" && !userOff);
    } catch (e) {}
    updateGraphicsLabelsInDom();
    return t;
  }

  function getGraphicsBadgeText() {
    const t = (document.documentElement.getAttribute("data-perf-tier") || "balanced").toUpperCase();
    return isAutoPerfEnabled() ? `AUTO • ${t}` : t;
  }

  function updateGraphicsLabelsInDom() {
    const txt = getGraphicsBadgeText();
    document.querySelectorAll("[data-tx-gfx-label]").forEach((el) => { el.textContent = txt; });
  }

  function cycleGraphicsMode() {
    doNativeHaptic("light");
    const curAuto = isAutoPerfEnabled();
    const curTier = document.documentElement.getAttribute("data-perf-tier") || "balanced";

    let nextAuto = false;
    let nextTier = "ultra";
    if (curAuto) { nextAuto = false; nextTier = "ultra"; }
    else if (curTier === "ultra") { nextAuto = false; nextTier = "balanced"; }
    else if (curTier === "balanced") { nextAuto = false; nextTier = "lite"; }
    else { nextAuto = true; nextTier = detectHardwareTierAuto(); }

    localStorage.setItem("tournyx_perf_auto", nextAuto ? "1" : "0");
    localStorage.setItem("tournyx_perf_tier", nextTier);
    syncPerfTier(nextTier, nextAuto);
    shellApi?.setPerfTier?.(nextTier, nextAuto);
    emitShellToast(
      nextAuto ? `Graphics set to AUTO (${nextTier.toUpperCase()})` : `Graphics locked to ${nextTier.toUpperCase()}`,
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
    setTimeout(() => { fpsWatchRaf = requestAnimationFrame(sample); }, 1600);
  }

  syncPerfTier();
  window.addEventListener("tournyx:perf-tier-change", (e) => syncPerfTier(e?.detail?.tier, e?.detail?.auto));
  window.addEventListener("pagehide", () => { if (fpsWatchRaf) cancelAnimationFrame(fpsWatchRaf); });

  function escapeHtml(str) {
    return String(str ?? "").replace(/[&<>"'`=/]/g, (s) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "/": "&#x2F;", "`": "&#x60;", "=": "&#x3D;"
    }[s]));
  }

  function currentPageFile() {
    const seg = (window.location.pathname.split("/").pop() || "index.html").toLowerCase();
    if (!seg || seg === "/") return "index.html";
    return seg.includes(".") ? seg : `${seg}.html`;
  }

  function isTrustedOrigin(origin) {
    if (!origin || origin === "null" || origin === window.location.origin) return true;
    try {
      const h = new URL(origin).hostname.toLowerCase();
      return h === "app.tournyx.in" || h === "tournyx.in" || h === "www.tournyx.in" || h === "localhost" || h === "tauri.localhost";
    } catch (e) { return false; }
  }

  function doNativeHaptic(style = "light") {
    if (document.documentElement.getAttribute("data-perf-tier") === "lite") return;
    if (localStorage.getItem("tournyx_haptics") === "false") return;
    try {
      const h = capObj?.Plugins?.Haptics;
      if (h?.impact) { h.impact({ style: style === "heavy" ? "HEAVY" : "LIGHT" }); return; }
      if (navigator.vibrate) navigator.vibrate(style === "heavy" ? 20 : 8);
    } catch (e) {}
  }

  function emitShellToast(message, opts = {}) {
    if (isInShell) {
      window.parent.postMessage({ type: "TX_TOAST", message: String(message || ""), opts }, window.location.origin);
      return;
    }
    if (typeof window.showToast === "function") {
      window.showToast(String(message || ""), Boolean(opts.error || opts.warn));
    }
  }

  // =========================================================================
  // 2. PERSISTENT OS STORAGE MIRROR + RUNTIME SELF-HEALING WATCHDOG
  // =========================================================================
  const origSetItem = Storage.prototype.setItem;
  const origRemoveItem = Storage.prototype.removeItem;

  if (isCapacitor) {
    Storage.prototype.setItem = function(key, value) {
      origSetItem.call(this, key, value);
      if (this === window.localStorage && PERSISTED_KEYS.includes(key)) {
        try { capObj?.Plugins?.Preferences?.set?.({ key, value: String(value) }); } catch (e) {}
      }
    };
    Storage.prototype.removeItem = function(key) {
      origRemoveItem.call(this, key);
      if (this === window.localStorage && PERSISTED_KEYS.includes(key)) {
        try { capObj?.Plugins?.Preferences?.remove?.({ key }); } catch (e) {}
      }
    };
  }

  // Auto-heals corrupted JSON caches & logs deduplicated crash traces silently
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
          try { localStorage.removeItem(k); } catch (err) {}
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
          try { localStorage.removeItem(k); } catch (e) {}
        });
      }
    };

    window.addEventListener("error", (ev) => reportErrorSilently("err", ev?.message || ""));
    window.addEventListener("unhandledrejection", (ev) => reportErrorSilently("rej", ev?.reason?.message || String(ev?.reason || "")));
  }
  initRuntimeSelfHealer();

  const TournyxLoader = { bar() {}, show() {}, hide() {} };
  window.TournyxLoader = TournyxLoader;

  // =========================================================================
  // 3. SIDEBAR / COMMAND DRAWER APP VERSION & AUTO-GRAPHICS CARD + DESKTOP SIDEBAR
  // =========================================================================
  function buildDrawerMetaCardElement() {
    const hz = Number(document.documentElement.dataset.txRefreshHz || 0);
    const platLabel = platform.toUpperCase() + (hz >= 90 ? ` • ${hz}HZ` : "");
    const lowDataOn = localStorage.getItem("tournyx_low_data") === "1";

    const card = document.createElement("div");
    card.className = "tx-drawer-meta-card";
    card.setAttribute("data-tx-meta-card", "1");
    card.innerHTML = `
      <div class="tx-drawer-meta-row">
        <div style="display:flex;align-items:center;gap:8px;min-width:0;">
          <img src="logo-transparent.png" onerror="this.onerror=null;this.src='favicon.png'" alt="Tournyx" style="width:24px;height:24px;object-fit:contain;flex-shrink:0;">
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
    if (page === "login.html") return;
    if (isMobileNative || window.innerWidth < 1024) return;
    if (document.getElementById("desktopSidebar") || document.getElementById("tx-desktop-sidebar")) return;

    const activeId = page.replace(/\.html$/i, "") || "index";
    const kbdShortcut = platform === "macos" || /Mac/i.test(navigator.userAgent) ? "⌘K" : "Ctrl K";

    const aside = document.createElement("aside");
    aside.id = "tx-desktop-sidebar";
    aside.setAttribute("aria-label", "Tournyx Desktop Navigation");
    aside.innerHTML = `
      <a href="index.html" class="tx-sb-brand">
        <img src="logo-transparent.png" onerror="this.onerror=null;this.src='favicon.png'" alt="Tournyx">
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
  // 5. 1-TAP NATIVE OAUTH (CHROME CUSTOM TABS / ASWebAuth + AUTO FINALIZER)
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
                    window.parent.postMessage({ type: "TX_OPEN_OAUTH", url: res.data.url }, window.location.origin);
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
// === END PART 1 / PASTE PART 2 DIRECTLY BELOW THIS LINE ===
 // =========================================================================
  // 6. HIGH-BITRATE 720p–1080p HD SCREEN SHARE QoS, CLAN VOICE & UNFREEZE GUARD
  // =========================================================================
  const liveMicTracks = new Set();
  let voiceHangupCooldownUntil = 0;
  let applyingNativeVoiceSync = false;
  let localSpeakerOn = true;
  let screenSharePending = null;
  let screenCanvas = null;
  let screenCtx = null;
  let screenStream = null;
  let screenDrawBusy = false;
  let isScreenSharingNow = false;

  // Upgraded HD Screen Share Profile: Minimum 720p @ 24–30 FPS (2.5–3.8 Mbps)
  function computeAdaptiveQoSConfig() {
    const conn = navigator.connection || {};
    const eff = String(conn.effectiveType || "4g").toLowerCase();
    const downlink = Number(conn.downlink) || 10;
    const isWifi = conn.type === "wifi" || conn.type === "ethernet" || downlink >= 12;
    const low = isLowDataMode() || eff === "2g" || eff === "slow-2g";

    const profile = low
      ? { maxShortSide: 720, frameIntervalMs: 66, jpegQuality: 74, maxBitrateKbps: 1500, maxFps: 15, label: "720p HD" }
      : (isWifi
        ? { maxShortSide: 1080, frameIntervalMs: 33, jpegQuality: 85, maxBitrateKbps: 3800, maxFps: 30, label: "1080p ULTRA" }
        : { maxShortSide: 720, frameIntervalMs: 36, jpegQuality: 82, maxBitrateKbps: 2600, maxFps: 28, label: "720p+ HD" });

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

  // Forces WebRTC Video Senders to Lock High Bitrate + Maintain 720p+ Resolution
  async function applyHighQualityScreenSender(pc, videoTrack) {
    if (!pc || typeof pc.getSenders !== "function") return false;
    const qos = computeAdaptiveQoSConfig().screenShare;
    try {
      if (videoTrack) {
        try { videoTrack.contentHint = "detail"; } catch (e) {}
      }
      const senders = pc.getSenders();
      for (const sender of senders) {
        if (!sender.track || sender.track.kind !== "video") continue;
        if (videoTrack && sender.track !== videoTrack) continue;
        try { sender.track.contentHint = "detail"; } catch (e) {}
        const params = sender.getParameters ? sender.getParameters() : {};
        if (!Array.isArray(params.encodings) || !params.encodings.length) {
          params.encodings = [{}];
        }
        params.encodings[0].maxBitrate = (qos.maxBitrateKbps || 2600) * 1000;
        params.encodings[0].maxFramerate = qos.maxFps || 30;
        params.encodings[0].scaleResolutionDownBy = 1.0;
        params.encodings[0].priority = "high";
        params.encodings[0].networkPriority = "high";
        params.degradationPreference = "maintain-resolution";
        if (typeof sender.setParameters === "function") {
          await sender.setParameters(params).catch(() => {});
        }
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  // Auto-enhance every WebRTC Screen-Share PeerConnection transparently across all pages
  function installWebRtcHighQualityHook() {
    if (typeof window.RTCPeerConnection !== "function" || window.RTCPeerConnection.__txHqWrapped) return;
    const OrigPC = window.RTCPeerConnection;
    const origAddTrack = OrigPC.prototype.addTrack;
    if (typeof origAddTrack === "function") {
      OrigPC.prototype.addTrack = function(track, ...streams) {
        const sender = origAddTrack.call(this, track, ...streams);
        if (track && track.kind === "video") {
          try { track.contentHint = "detail"; } catch (e) {}
          setTimeout(() => applyHighQualityScreenSender(this, track), 260);
          this.addEventListener("iceconnectionstatechange", () => {
            if (this.iceConnectionState === "connected" || this.iceConnectionState === "completed") {
              applyHighQualityScreenSender(this, track);
            }
          });
        }
        return sender;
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
    if (shellApi) shellApi.setVoiceState({ sharing: isScreenSharingNow });
  }

  // Prevents Desktop & Mobile Freeze After Voice Room Disband / Leave / Crash
  function unlockFrozenVoiceUI() {
    try {
      document.documentElement.style.overflow = "";
      document.documentElement.style.pointerEvents = "";
      document.body.classList.remove("modal-open", "overflow-hidden", "tx-voice-locked");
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
        const st = window.getComputedStyle(bd);
        if (Number(st.opacity) < 0.05 || bd.classList.contains("hidden")) {
          bd.style.display = "none";
          bd.style.pointerEvents = "none";
        }
      });

      document.querySelectorAll("body > div").forEach((el) => {
        if (el.id && IGNORED_FIXED_IDS.has(el.id)) return;
        const st = window.getComputedStyle(el);
        if (st.position !== "fixed") return;
        const r = el.getBoundingClientRect();
        if (r.width >= window.innerWidth * 0.9 && r.height >= window.innerHeight * 0.9) {
          const looksEmptyOrFaded = Number(st.opacity) <= 0.02 || (el.textContent || "").trim() === "";
          if (looksEmptyOrFaded && st.pointerEvents !== "none") {
            el.style.pointerEvents = "none";
            el.style.display = "none";
          }
        }
      });

      if (isInShell) {
        window.parent.postMessage({ type: "TX_VOICE_DISBANDED" }, window.location.origin);
        window.parent.postMessage({ type: "TX_OVERLAY_STATE", hidden: false }, window.location.origin);
      }
    } catch (e) {}
  }

  function detectActiveRoomName() {
    try {
      const explicit = document.querySelector("[data-room-title], #voiceRoomTitle, #activeRoomTitle, .voice-room-title");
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
      const r = btn.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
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
    if (currentPageFile() !== "clans.html") return;
    const alive = Array.from(liveMicTracks).filter((t) => t.readyState === "live");
    const isActive = alive.length > 0 && Date.now() >= voiceHangupCooldownUntil;
    const isMuted = isActive ? readInPageMuteState() : false;

    const payload = {
      active: isActive,
      roomName: detectActiveRoomName(),
      muted: isMuted,
      speaker: localSpeakerOn,
      sharing: isScreenSharingNow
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
    if (screenStream) {
      try { screenStream.getTracks().forEach((t) => t.stop()); } catch (err) {}
      screenStream = null;
    }
    screenCanvas = null;
    screenCtx = null;
    screenDrawBusy = false;
    applyAutoPrivacyShield(false);
    try { androidBridge?.stopScreenShare?.(); } catch (err) {}
    try { androidBridge?.stopVoiceService?.(); } catch (err) {}
    if (shellApi) shellApi.setVoiceState({ active: false, muted: false, sharing: false });
    setTimeout(unlockFrozenVoiceUI, 100);
    setTimeout(unlockFrozenVoiceUI, 450);
  }

  function installNativeMediaAndVoiceBridge() {
    if (!isNative || !navigator.mediaDevices) return;

    if (currentPageFile() === "clans.html" && typeof navigator.mediaDevices.getUserMedia === "function" && !navigator.mediaDevices.__txGumWrapped) {
      const origGum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.__txGumWrapped = true;

      navigator.mediaDevices.getUserMedia = async function(constraints) {
        let finalConstraints = constraints;
        if (constraints && constraints.audio === true) {
          finalConstraints = Object.assign({}, constraints, {
            audio: {
              echoCancellation: true,
              noiseSuppression: localStorage.getItem("tournyx_voice_ns") !== "false",
              autoGainControl: true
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

    // Desktop HD Screen Share Guard: Enforces Min 720p–1080p @ 30fps + Auto-Unfreeze
    if (isDesktopNative && typeof navigator.mediaDevices.getDisplayMedia === "function" && !navigator.mediaDevices.__txGdmWrapped) {
      const origGdm = navigator.mediaDevices.getDisplayMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.__txGdmWrapped = true;
      navigator.mediaDevices.getDisplayMedia = async function(constraints) {
        const qos = computeAdaptiveQoSConfig().screenShare;
        const hdConstraints = Object.assign({}, constraints || {}, {
          video: Object.assign(
            {
              width: { min: 1280, ideal: qos.maxShortSide >= 1080 ? 1920 : 1280 },
              height: { min: 720, ideal: qos.maxShortSide >= 1080 ? 1080 : 720 },
              frameRate: { ideal: qos.maxFps || 30, max: 60 }
            },
            typeof constraints?.video === "object" ? constraints.video : {}
          )
        });
        const stream = await origGdm(hdConstraints).catch(() => origGdm(constraints));
        applyAutoPrivacyShield(true);
        stream.getVideoTracks().forEach((vt) => {
          try { vt.contentHint = "detail"; } catch (e) {}
          vt.addEventListener("ended", () => {
            applyAutoPrivacyShield(false);
            setTimeout(unlockFrozenVoiceUI, 150);
          }, { once: true });
        });
        return stream;
      };
    }

    if (platform === "android" && androidBridge?.requestScreenShare) {
      navigator.mediaDevices.getDisplayMedia = function() {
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
          const qos = computeAdaptiveQoSConfig().screenShare;
          try {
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
          const w = Math.max(720, Number(e?.detail?.width) || qos.maxShortSide);
          const h = Math.max(720, Number(e?.detail?.height) || Math.round(w * 1.77));
          screenCanvas = document.createElement("canvas");
          screenCanvas.width = w;
          screenCanvas.height = h;
          screenCtx = screenCanvas.getContext("2d", { alpha: false, desynchronized: true }) || screenCanvas.getContext("2d");
          screenCtx.fillStyle = "#050508";
          screenCtx.fillRect(0, 0, w, h);

          screenStream = screenCanvas.captureStream(qos.maxFps || 28);
          applyAutoPrivacyShield(true);
          emitShellToast(`Screen Share Live (${qos.label} • ${(qos.maxBitrateKbps / 1000).toFixed(1)} Mbps)`, { key: "share_live" });

          screenStream.getVideoTracks().forEach((vt) => {
            try { vt.contentHint = "detail"; } catch (err) {}
            const origStop = vt.stop.bind(vt);
            vt.stop = function() {
              origStop();
              applyAutoPrivacyShield(false);
              try { androidBridge.stopScreenShare(); } catch (err) {}
              screenStream = null; screenCanvas = null; screenCtx = null; screenDrawBusy = false;
            };
          });
          resolve(screenStream);
        } catch (err) { reject(err); }
      });

      window.addEventListener("tournyx:screen-share-denied", () => {
        if (!screenSharePending) return;
        const { reject } = screenSharePending;
        screenSharePending = null;
        applyAutoPrivacyShield(false);
        reject(new DOMException("Screen sharing permission denied", "NotAllowedError"));
      });

      // Hardware-Accelerated Canvas Frame Paint (Uses createImageBitmap when supported)
      window.addEventListener("tournyx:screen-frame", (e) => {
        if (screenDrawBusy || !screenCtx || !screenCanvas || !e?.detail?.jpg) return;
        screenDrawBusy = true;
        const dataUrl = "data:image/jpeg;base64," + e.detail.jpg;
        if (typeof window.createImageBitmap === "function") {
          fetch(dataUrl)
            .then((r) => r.blob())
            .then((b) => createImageBitmap(b))
            .then((bmp) => {
              try { screenCtx.drawImage(bmp, 0, 0, screenCanvas.width, screenCanvas.height); } catch (err) {}
              try { bmp.close(); } catch (err) {}
              screenDrawBusy = false;
            })
            .catch(() => { screenDrawBusy = false; });
        } else {
          const img = new Image();
          img.onload = () => {
            try { screenCtx.drawImage(img, 0, 0, screenCanvas.width, screenCanvas.height); } catch (err) {}
            screenDrawBusy = false;
          };
          img.onerror = () => { screenDrawBusy = false; };
          img.src = dataUrl;
        }
      });
    }

    if (currentPageFile() === "clans.html") {
      document.addEventListener("click", (e) => {
        if (applyingNativeVoiceSync) return;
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

      const disbandWatch = new MutationObserver(() => {
        const toastTxt = (document.getElementById("toast")?.textContent || document.getElementById("customToast")?.textContent || "").toLowerCase();
        if (toastTxt.includes("disband") || toastTxt.includes("room ended") || toastTxt.includes("room closed")) {
          forceStopLocalVoiceTracks();
        }
      });
      window.addEventListener("DOMContentLoaded", () => {
        disbandWatch.observe(document.body, { childList: true, subtree: true, characterData: true });
      });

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
  }
  installNativeMediaAndVoiceBridge();

  // =========================================================================
  // 7. STALLED VIDEO DECODER WATCHDOG & CROSS-PLATFORM VIDEO SELF-HEAL
  //    Fixes Desktop/Mobile Reels where timer advances while video frame freezes!
  // =========================================================================
  function healVideoElement(v) {
    if (!v || v.id === "txYtVideoEl") return;
    try {
      v.setAttribute("playsinline", "");
      v.setAttribute("webkit-playsinline", "");
      v.playsInline = true;
      v.style.transform = v.style.transform || "translateZ(0)";

      if (!v.getAttribute("poster")) {
        v.setAttribute("poster", "og-banner.png");
      }

      const rawSrc = v.getAttribute("src") || "";
      if (rawSrc.includes("#t=")) {
        v.setAttribute("src", rawSrc.split("#")[0]);
        if (!isLowDataMode()) v.preload = "auto";
        v.load();
      } else if (!isLowDataMode() && (!v.preload || v.preload === "none" || v.preload === "metadata")) {
        v.preload = "auto";
      }

      v.querySelectorAll("source[src]").forEach((srcEl) => {
        const s = srcEl.getAttribute("src") || "";
        if (s.includes("#t=")) {
          srcEl.setAttribute("src", s.split("#")[0]);
          v.load();
        }
      });

      if (!v.__txVideoHealed) {
        v.__txVideoHealed = true;
        v.__txHealRetries = 0;

        v.addEventListener("loadeddata", () => {
          try {
            if (v.paused && v.currentTime === 0 && Number.isFinite(v.duration) && v.duration > 0.2) {
              v.currentTime = 0.05;
            }
          } catch (e) {}
        }, { once: true });

        // Watchdog: If playback timer advances (>1.5s) but video decoder never painted a frame, recover cleanly
        v.addEventListener("timeupdate", () => {
          if (v.paused || v.__txHealRetries >= 2) return;
          const q = typeof v.getVideoPlaybackQuality === "function" ? v.getVideoPlaybackQuality() : null;
          const noVisualFrame = (v.videoWidth === 0 || (q && q.totalVideoFrames === 0 && v.currentTime > 1.8));
          if (noVisualFrame) {
            v.__txHealRetries++;
            const resumeAt = Math.max(0, v.currentTime || 0);
            const curSrc = v.currentSrc || v.getAttribute("src") || "";
            if (curSrc && /^https?:\/\//i.test(curSrc)) {
              v.load();
              const onCanPlay = () => {
                try { v.currentTime = resumeAt; } catch (err) {}
                v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
              };
              v.addEventListener("canplay", onCanPlay, { once: true });
            }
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
      }
    } catch (e) {}
  }

  function resumeVisibleReelsVideo() {
    if (currentPageFile() !== "reels.html") return;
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

    if (best && best.paused) {
      best.play().catch(() => {
        best.muted = true;
        best.play().catch(() => {});
      });
    }
  }

  function initCrossPlatformVideoHeal() {
    const page = currentPageFile();
    if (page === "login.html") return;

    const sweep = () => {
      document.querySelectorAll("video").forEach(healVideoElement);
      if (page === "reels.html") resumeVisibleReelsVideo();
    };

    sweep();
    setTimeout(sweep, 600);
    setTimeout(sweep, 1600);

    const vObs = new MutationObserver((muts) => {
      let sawVideo = false;
      for (const m of muts) {
        if (m.addedNodes && m.addedNodes.length) {
          m.addedNodes.forEach((n) => {
            if (n.nodeType !== 1) return;
            if (n.tagName === "VIDEO") { healVideoElement(n); sawVideo = true; }
            else if (n.querySelectorAll) {
              const inner = n.querySelectorAll("video");
              if (inner.length) { inner.forEach(healVideoElement); sawVideo = true; }
            }
          });
        }
      }
      if (sawVideo && page === "reels.html") setTimeout(resumeVisibleReelsVideo, 180);
    });
    vObs.observe(document.body, { childList: true, subtree: true });

    window.addEventListener("message", (e) => {
      if (e?.data?.type === "TX_TAB_ACTIVATED") {
        setTimeout(sweep, 120);
      }
    });
  }

  // =========================================================================
  // 8. ANDROID WEBVIEW MEDIA NORMALIZER & RESILIENT UPLOAD HELPER
  //    Fixes "Failed to fetch" & empty MIME-type rejections on Android APK Reels!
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

  // Uses XMLHttpRequest with real progress & bypasses Capacitor WebView fetch() stream bugs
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
  // 9. NEW-USER WELCOME + RETURNING PLAYER "WELCOME BACK" NOTIFICATION ENGINE
  // =========================================================================
  let welcomeCheckRunning = false;

  function dispatchWelcomeBackNotification(userObj) {
    const email = String(userObj?.email || "").trim().toLowerCase();
    if (!email || email === "guest@tournyx.com") return;

    const wbKey = `tx_welcome_back_ts_${email}`;
    const lastWb = Number(localStorage.getItem(wbKey) || 0);
    if (Date.now() - lastWb < 6 * 60 * 60 * 1000) return;
    localStorage.setItem(wbKey, String(Date.now()));

    const ign = String(userObj.ign || userObj.username || "Player").trim() || "Player";
    const pts = Number(userObj.points || 0).toLocaleString("en-IN");
    const title = `Welcome back, ${ign}! ⚡`;
    const body = `Your Tournyx Arena is synced (${pts} PTS). Daily check-in & live cups are ready!`;

    try { androidBridge?.showWelcomeBackNotification?.(title, body); } catch (e) {}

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
        androidBridge?.showWelcomeNotification?.(
          `Welcome to Tournyx Esports, ${ign}! 🏆`,
          `Your Athlete Dossier (${dossierId}) is live. Tap to join your first ₹0 Daily Scrim.`
        );
      } catch (e) {}

      if (isInShell) {
        window.parent.postMessage({
          type: "TX_SHOW_WELCOME",
          info: { ign, dossierId, emailSent, whatsappSent }
        }, window.location.origin);
      }
    } catch (e) {
      dispatchWelcomeBackNotification(user);
    } finally {
      welcomeCheckRunning = false;
    }
  }

  // =========================================================================
  // 10. SECURE PAYMENT & WITHDRAWAL ENVIRONMENT (tickets, withdraw, redeem)
  // =========================================================================
  function initSecurePaymentEnvironment() {
    const page = currentPageFile();
    const userFlagOff = localStorage.getItem("tournyx_flag_secure") === "false";
    const isPayPage = !userFlagOff && SECURE_PAYMENT_PAGES.has(page);

    try { androidBridge?.setSecureScreen?.(isPayPage); } catch (e) {}
    if (isInShell) {
      window.parent.postMessage({ type: "TX_SET_SECURE_SCREEN", secure: isPayPage }, window.location.origin);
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
  // 11. ACCURATE CLAN DASHBOARD DETECTION, MODAL DOCK SYNC, SCROLL HIDE & BACK ENGINE
  // =========================================================================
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
    const onScreenX = r.right > 18 && r.left < window.innerWidth - 18;
    const onScreenY = r.bottom > 18 && r.top < window.innerHeight - 18;
    return onScreenX && onScreenY;
  }

  function findVisibleFixedOverlays() {
    const found = [];
    const seen = new Set();

    const explicitSelectors = [
      "#tx-yt-player-overlay.is-active",
      "#appOnboardingStage.is-open",
      "#commandDrawer.active",
      ".command-drawer.active",
      ".sheet-overlay.active",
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
      "[data-tx-modal='open']",
      "[role='dialog'][aria-modal='true']"
    ];

    for (const sel of explicitSelectors) {
      document.querySelectorAll(sel).forEach((el) => {
        if (!seen.has(el) && isTrulyOnScreenOverlay(el)) {
          seen.add(el);
          found.push(el);
        }
      });
    }

    const candidateNodes = document.querySelectorAll(
      'body > div, body > section, body > aside, [id*="Modal"], [id*="modal"], [id*="Sheet"], [id*="sheet"], [id*="Detail"], [id*="detail"], [id*="Drawer"], [id*="drawer"], [id*="Popup"], [id*="popup"]'
    );
    for (const el of candidateNodes) {
      if (seen.has(el) || !isTrulyOnScreenOverlay(el)) continue;
      const st = window.getComputedStyle(el);
      if (st.position !== "fixed") continue;
      const z = parseInt(st.zIndex, 10) || 0;
      if (z < 35) continue;
      const r = el.getBoundingClientRect();
      if (r.width >= Math.min(260, window.innerWidth * 0.65) && r.height >= Math.min(200, window.innerHeight * 0.35)) {
        seen.add(el);
        found.push(el);
      }
    }

    return found;
  }

  function isElementStrictlyVisible(el) {
    if (!el || el.classList.contains("hidden")) return false;
    if (el.offsetParent === null && window.getComputedStyle(el).position !== "fixed") return false;
    const st = window.getComputedStyle(el);
    if (st.display === "none" || st.visibility === "hidden" || Number(st.opacity) < 0.05) return false;
    const r = el.getBoundingClientRect();
    return r.width > 20 && r.height > 20;
  }

  function isInsideClanDashboard() {
    if (currentPageFile() !== "clans.html") return false;

    const explicitDash = document.querySelector("#clanDashboard, #clanDetailView, #activeClanView, #myClanWorkspace, [data-clan-dashboard]");
    if (explicitDash && isElementStrictlyVisible(explicitDash)) {
      const r = explicitDash.getBoundingClientRect();
      if (r.height > 120) return true;
    }

    const backBtns = document.querySelectorAll("button, a");
    for (const b of backBtns) {
      if (!isElementStrictlyVisible(b)) continue;
      const txt = (b.textContent || "").trim().toLowerCase();
      const hasBackArrow = Boolean(b.querySelector(".fa-arrow-left, .fa-chevron-left, .fa-angle-left")) || txt.startsWith("←");
      if (hasBackArrow && (txt.includes("my clans") || txt.includes("all clans") || txt.includes("back to clans"))) {
        return true;
      }
    }

    return false;
  }

  function closeClanDashboardIfOpen() {
    if (currentPageFile() !== "clans.html") return false;

    const voiceCollapse = document.querySelector("#voiceRoomModal .fa-chevron-down, #clanVoiceModal .fa-chevron-down");
    const voiceBtn = voiceCollapse?.closest?.("button");
    if (voiceBtn && isElementStrictlyVisible(voiceBtn)) { voiceBtn.click(); return true; }

    if (!isInsideClanDashboard()) return false;

    const fnCandidates = ["closeClanDashboard", "backToClans", "showAllClans", "exitClanView", "leaveClanDashboard", "closeClanDetail", "switchToMyClans", "renderAllClans"];
    for (const fn of fnCandidates) {
      if (typeof window[fn] === "function") {
        try { window[fn](); return true; } catch (e) {}
      }
    }

    const directBtn = document.querySelector(
      '#backToClansBtn, [data-action="back-to-clans"], [onclick*="showAllClans"], [onclick*="backToClans"], [onclick*="closeClan"], [onclick*="exitClan"]'
    );
    if (directBtn && isElementStrictlyVisible(directBtn)) { directBtn.click(); return true; }

    const btns = Array.from(document.querySelectorAll("button, a"));
    for (const btn of btns) {
      if (!isElementStrictlyVisible(btn)) continue;
      const txt = (btn.textContent || "").trim().toLowerCase();
      const hasBackArrow = Boolean(btn.querySelector(".fa-arrow-left, .fa-chevron-left")) || txt.startsWith("←");
      if ((hasBackArrow && txt.includes("clans")) || txt.includes("back to clans")) {
        btn.click();
        return true;
      }
    }

    window.location.href = "clans.html";
    return true;
  }

  window.__txHandleClanBack = closeClanDashboardIfOpen;

  window.__txHandlePageBack = function() {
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

      if (page === "explore.html") {
        const expFns = ["closeTournamentDetail", "closeTournamentModal", "closeEventModal", "closeDetails", "closeDetailModal", "closeMatchModal", "closeJoinModal"];
        for (const fn of expFns) {
          if (typeof window[fn] === "function") {
            try { window[fn](); } catch (e) {}
            if (!isTrulyOnScreenOverlay(top)) return true;
          }
        }
      }

      const closeBtn = top.querySelector(
        'button[aria-label*="Close" i], button[aria-label*="Back" i], [onclick*="close" i], .fa-xmark, .fa-times, .fa-arrow-left, .fa-chevron-left'
      )?.closest?.("button, a") || top.querySelector('button[aria-label*="Close" i]');
      if (closeBtn) {
        closeBtn.click();
        return true;
      }

      top.classList.remove("active", "show", "is-active", "is-open");
      top.classList.add("hidden");
      document.body.classList.remove("modal-open");
      return true;
    }

    if (page === "explore.html") {
      const backBtn = Array.from(document.querySelectorAll("button, a")).find((b) => {
        if (!isElementStrictlyVisible(b)) return false;
        const txt = (b.textContent || "").trim().toLowerCase();
        return txt.includes("back to explore") || txt.includes("all tournaments") || txt === "← back";
      });
      if (backBtn) {
        backBtn.click();
        return true;
      }
    }

    if (page === "clans.html" && closeClanDashboardIfOpen()) {
      return true;
    }

    return false;
  };

  function initOverlayAndDockSync() {
    if (!isNative) return;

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

    if (!isInShell || !isMobileNative) return;

    let lastOverlayHidden = null;
    let scanTimer = null;

    const detectShouldHideDock = () => {
      const ae = document.activeElement;
      if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && !ae.readOnly && !ae.disabled) {
        const t = String(ae.type || "").toLowerCase();
        if (!["checkbox", "radio", "range", "button", "submit"].includes(t)) return true;
      }
      if (isInsideClanDashboard()) return true;
      return findVisibleFixedOverlays().length > 0;
    };

    const scheduleOverlayScan = () => {
      if (scanTimer) return;
      scanTimer = setTimeout(() => {
        scanTimer = null;
        const hidden = detectShouldHideDock();
        if (hidden !== lastOverlayHidden) {
          lastOverlayHidden = hidden;
          window.parent.postMessage({ type: "TX_OVERLAY_STATE", hidden }, window.location.origin);
        }
      }, 65);
    };

    const obs = new MutationObserver(scheduleOverlayScan);
    obs.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style", "hidden"]
    });
    document.addEventListener("focusin", scheduleOverlayScan, true);
    document.addEventListener("focusout", () => setTimeout(scheduleOverlayScan, 110), true);
    document.addEventListener("click", () => setTimeout(scheduleOverlayScan, 80), true);
    window.addEventListener("message", (e) => {
      if (e?.data?.type === "TX_TAB_ACTIVATED") {
        lastOverlayHidden = null;
        setTimeout(scheduleOverlayScan, 60);
      }
    });
    scheduleOverlayScan();
  }

  function initDockScrollBehavior() {
    if (!isInShell || !isMobileNative) return;
    const page = currentPageFile();
    if (page === "login.html" || page === "reels.html") return;

    let lastY = window.scrollY || 0;
    let lastSentHidden = false;
    let scrollTick = false;

    const sendScrollState = (hidden) => {
      if (hidden === lastSentHidden) return;
      lastSentHidden = hidden;
      window.parent.postMessage({ type: "TX_DOCK_SCROLL", hidden }, window.location.origin);
    };

    window.addEventListener("scroll", () => {
      if (scrollTick) return;
      scrollTick = true;
      requestAnimationFrame(() => {
        scrollTick = false;
        const curY = Math.max(0, window.scrollY || 0);
        const delta = curY - lastY;
        const docH = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
        const nearBottom = (curY + window.innerHeight) >= (docH - 36);

        if (curY < 48 || nearBottom) {
          sendScrollState(false);
        } else if (delta > 16 && curY > 72) {
          sendScrollState(true);
        } else if (delta < -10) {
          sendScrollState(false);
        }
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
  // 12. UNIVERSAL CLICKABLE HTTPS SHARE REWRITER (FIXES WHATSAPP LINKS EVERYWHERE!)
  // =========================================================================
  function normalizePublicShareStr(val) {
    if (typeof val !== "string") return val;
    let out = val
      .replace(/https?:\/\/app\.tournyx\.in/gi, PUBLIC_ORIGIN)
      .replace(/capacitor:\/\/app\.tournyx\.in/gi, PUBLIC_ORIGIN)
      .replace(/https?:\/\/tauri\.localhost/gi, PUBLIC_ORIGIN);

    // Rewrite raw intent://open?page=explore.html%3Ftournament%3DX#Intent;... -> https://tournyx.in/explore?tournament=X
    out = out.replace(/intent:\/\/open\?page=([^#\s]+)#Intent;[^\s]*end/gi, (_, encPage) => {
      try {
        const decoded = decodeURIComponent(encPage).replace(/^\/+/, "").replace(/\.html(?=\?|$)/i, "");
        return `${PUBLIC_ORIGIN}/${decoded}`;
      } catch (e) {
        return PUBLIC_ORIGIN;
      }
    });

    // Rewrite raw tournyx://explore?tournament=X or in.tournyx.app://open?page=... -> https://tournyx.in/explore?tournament=X
    out = out.replace(/(?:tournyx|in\.tournyx\.app):\/\/([^\s]+)/gi, (_, tail) => {
      const cleaned = String(tail || "").replace(/^open\?page=/i, "").replace(/^\/+/, "");
      try {
        const decoded = decodeURIComponent(cleaned).replace(/\.html(?=\?|$)/i, "");
        return `${PUBLIC_ORIGIN}/${decoded}`;
      } catch (e) {
        return `${PUBLIC_ORIGIN}/${cleaned}`;
      }
    });

    // Deduplicate if a message previously had both "Web: https://..." and "Tournyx App: https://..." pointing to the same URL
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

  // Intercept wa.me / api.whatsapp.com share links inside window.open & anchor clicks to strip broken intent:// strings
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
  // 13. HOME REEL TAP, PROFILE SWITCH-ID, EDGE SWIPE, PTR & GAME LAUNCHER
  // =========================================================================
  function initNativeRouteInterceptors() {
    if (!isInShell) return;
    const page = currentPageFile();

    if (page === "index.html") {
      document.addEventListener("click", (e) => {
        const portraitBox = e.target?.closest?.(".tx-feed-portrait-box[data-open-post]");
        if (portraitBox && !e.target.closest("a, button")) {
          const rid = portraitBox.getAttribute("data-open-post");
          if (rid) {
            e.preventDefault();
            e.stopImmediatePropagation();
            shellApi.navigate(`reels.html?id=${encodeURIComponent(rid)}`, { force: true });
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
              shellApi.navigate(`reels.html?id=${encodeURIComponent(rid)}`, { force: true });
              return;
            }
          }
        }
      }, true);
    }

    if (page === "profile.html") {
      document.addEventListener("click", (e) => {
        const btn = e.target?.closest?.("button, a");
        if (!btn) return;
        const txt = (btn.textContent || "").trim().toLowerCase();
        if (txt === "switch id" || txt === "switch account") {
          e.preventDefault();
          e.stopImmediatePropagation();
          shellApi.navigate("login.html?switch=1", { force: true });
        }
      }, true);
    }
  }

  function initEdgeSwipeTabs() {
    if (!isInShell || !isMobileNative) return;
    const page = currentPageFile();
    if (page === "login.html" || page === "reels.html") return;

    let sx = 0, sy = 0, eligible = false;

    const insideHorizontalScroller = (node) => {
      let el = node;
      while (el && el !== document.body) {
        if (el.id === "tx-gaming-hero-stage" || el.id === "tx-festival-spotlight" || el.tagName === "INPUT" || el.tagName === "TEXTAREA") return true;
        const st = window.getComputedStyle(el);
        if ((st.overflowX === "auto" || st.overflowX === "scroll") && el.scrollWidth > el.clientWidth + 12) return true;
        el = el.parentElement;
      }
      return false;
    };

    window.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1 || document.body.classList.contains("modal-open") || findVisibleFixedOverlays().length > 0) {
        eligible = false;
        return;
      }
      if (insideHorizontalScroller(e.target)) { eligible = false; return; }
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
      eligible = true;
    }, { passive: true });

    window.addEventListener("touchend", (e) => {
      if (!eligible) return;
      eligible = false;
      const dx = (e.changedTouches[0]?.clientX || 0) - sx;
      const dy = Math.abs((e.changedTouches[0]?.clientY || 0) - sy);
      if (Math.abs(dx) >= 88 && dy < 42) {
        window.parent.postMessage({ type: "TX_STEP_TAB", delta: dx < 0 ? 1 : -1 }, window.location.origin);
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
    setTimeout(sweep, 350);
    setTimeout(sweep, 1100);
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
    else { doNativeHaptic("light"); window.location.href = resolved.url; }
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
    getGameBoostInfo,
    getQoSConfig: computeAdaptiveQoSConfig,
    applyHighQualityScreenSender,
    prepareUploadBlob,
    uploadFileSafe,
    normalizeShareLink: normalizePublicShareStr,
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
      if (isInShell) window.parent.postMessage({ type: "TX_CLAN_VOICE_CREATED", payload }, window.location.origin);
    },
    startTour() {
      if (isInShell) window.parent.postMessage({ type: "TX_START_TOUR" }, window.location.origin);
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
      if (isInShell) window.parent.postMessage({ type: "TX_OPEN_VAULT" }, window.location.origin);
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

  // Web Browser Boot (Also gets 120Hz/144Hz Scroll-Boost, Image Async Hydration & Clickable Share Fix!)
  if (!isNative) {
    window.addEventListener("DOMContentLoaded", () => {
      initScrollBoostAccelerator();
      optimizeOffscreenImages();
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

  function initPullToRefresh() {
    if (!isMobileNative) return;
    const page = currentPageFile();
    if (page === "reels.html" || page === "login.html") return;

    const pill = document.createElement("div");
    pill.id = "tx-ptr-pill";
    pill.innerHTML = '<i class="fa-solid fa-rotate-right" style="color:#38BDF8;"></i><span>Pull to refresh</span>';
    document.body.appendChild(pill);

    let startY = 0, startX = 0, pullDist = 0, tracking = false;
    window.addEventListener("touchstart", (e) => {
      if (window.scrollY > 1 || document.body.classList.contains("modal-open") || findVisibleFixedOverlays().length > 0) {
        tracking = false;
        return;
      }
      startY = e.touches[0]?.clientY || 0;
      startX = e.touches[0]?.clientX || 0;
      pullDist = 0;
      tracking = true;
    }, { passive: true });

    window.addEventListener("touchmove", (e) => {
      if (!tracking) return;
      const dy = (e.touches[0]?.clientY || 0) - startY;
      const dx = Math.abs((e.touches[0]?.clientX || 0) - startX);
      if (dx > dy || dy <= 18 || window.scrollY > 1) {
        if (pullDist > 0) { pill.classList.remove("is-visible"); pill.style.transform = "translate3d(-50%, -68px, 0)"; }
        pullDist = 0;
        if (dx > dy) tracking = false;
        return;
      }
      pullDist = Math.min(120, (dy - 18) * 0.55);
      pill.classList.add("is-visible");
      pill.style.transform = `translate3d(-50%, ${Math.round(pullDist - 54)}px, 0)`;
      const span = pill.querySelector("span");
      if (span) span.textContent = pullDist >= 84 ? "Release to refresh" : "Pull to refresh";
    }, { passive: true });

    window.addEventListener("touchend", () => {
      if (!tracking) return;
      tracking = false;
      if (pullDist >= 84) {
        doNativeHaptic("heavy");
        pill.classList.remove("is-visible");
        if (window.TournyxCache?.refreshWithSkeleton) {
          window.TournyxCache.refreshWithSkeleton();
        } else {
          document.body.classList.add("tx-refresh-skeleton");
          sessionStorage.setItem("tx_force_fresh", "1");
          setTimeout(() => window.location.reload(), 140);
        }
      } else {
        pill.classList.remove("is-visible");
        pill.style.transform = "translate3d(-50%, -68px, 0)";
      }
      pullDist = 0;
    }, { passive: true });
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

  window.addEventListener("DOMContentLoaded", () => {
    sessionStorage.removeItem("tx_force_fresh");
    const page = currentPageFile();
    const pageSlug = page.replace(/\.html$/i, "").replace(/[^a-z0-9_-]/gi, "");
    document.body.classList.add("is-native-app", `platform-${platform}`, `tx-page-${pageSlug}`, "tx-page-entering");
    if (isMobileNative && page !== "login.html") {
      document.body.classList.add("tx-has-dock");
    }
    setTimeout(() => document.body.classList.remove("tx-page-entering"), 160);

    initScrollBoostAccelerator();
    optimizeOffscreenImages();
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
      if (document.hidden && page !== "clans.html") {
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

    setTimeout(maybeDispatchWelcomeAndWelcomeBack, 1200);
    setTimeout(checkAppUpdateSoft, 3600);
  });
})();
