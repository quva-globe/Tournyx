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

  function safeStorageGet(key, fallback = null) {
    try {
      const v = window.localStorage.getItem(key);
      return v === null || v === undefined || v === "undefined" ? fallback : v;
    } catch (e) { return fallback; }
  }

  function safeStorageSet(key, val) {
    try { window.localStorage.setItem(key, String(val)); return true; } catch (e) { return false; }
  }

  function isLowDataMode() {
    return safeStorageGet("tournyx_low_data") === "1" ||
      safeStorageGet("tournyx_data_saver") === "true" ||
      Boolean(navigator.connection?.saveData) ||
      !navigator.onLine;
  }

  function getGameBoostInfo() {
    try {
      if (androidBridge?.getGameEngineBoostInfo) {
        return JSON.parse(androidBridge.getGameEngineBoostInfo() || "{}");
      }
    } catch (e) {}
    return { refreshRate: 60, gameMode: "FLUID", hardwareAccelerated: true };
  }

  // Boot standalone native launches inside app-shell.html
  if (isNative && window.self === window.top && !sessionStorage.getItem("tx_shell_bypass")) {
    const file = currentPageFile();
    window.location.replace(`app-shell.html?page=${encodeURIComponent(file + (window.location.search || "") + (window.location.hash || ""))}`);
    return;
  }

  document.documentElement.dataset.txPlatform = platform;
  document.documentElement.dataset.txNative = isNative ? "true" : "false";
  if (isNative || isInShell) {
    document.documentElement.classList.add("is-native-app");
    document.documentElement.dataset.txDedicatedApp = "1";
  }

  if (isInShell) {
    const syncDesktopClass = () => {
      document.documentElement.classList.toggle("tx-in-desktop-shell", (topWin?.innerWidth || window.innerWidth) >= 1024);
    };
    syncDesktopClass();
    window.addEventListener("resize", syncDesktopClass, { passive: true });
    if (currentPageFile() === "login.html") {
      try { window.parent.postMessage({ type: "TX_AUTH_SCREEN_ACTIVE", active: true }, window.location.origin); } catch (e) {}
    }
  }

  try {
    const boost = getGameBoostInfo();
    if (boost?.refreshRate) document.documentElement.dataset.txRefreshHz = String(boost.refreshRate);
  } catch (e) {}

  // =========================================================================
  // 1. TRUSTED-TAP HAPTICS, PERF TIER & LIGHTWEIGHT STYLES (ZERO SCROLL LOCKS)
  // =========================================================================
  let lastTrustedTapAt = 0;
  let lastHapticFiredAt = 0;

  window.addEventListener("pointerdown", (ev) => { if (ev?.isTrusted) lastTrustedTapAt = Date.now(); }, { capture: true, passive: true });

  function canFireHapticNow() {
    if (document.hidden) return false;
    if (document.documentElement.getAttribute("data-perf-tier") === "lite") return false;
    if (safeStorageGet("tournyx_haptics") === "false") return false;
    const now = Date.now();
    return (now - lastTrustedTapAt <= 180) && (now - lastHapticFiredAt >= 200);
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
      if (h?.impact) { h.impact({ style: style === "heavy" ? "MEDIUM" : "LIGHT" }); return; }
      if (origVibrate) origVibrate(style === "heavy" ? 14 : 7);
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

  function injectLeanNativeStyles() {
    if (document.getElementById("tx-lean-v13-css")) return;
    const style = document.createElement("style");
    style.id = "tx-lean-v13-css";
    style.textContent = `
      @media (max-width: 1023px) {
        .clan-card, .tournament-card, .tourney-card, .feed-card,
        [data-clan-card], [data-tournament-card] {
          backdrop-filter: none !important;
          -webkit-backdrop-filter: none !important;
        }
      }
      [data-tx-voice-draggable="1"] {
        touch-action: none !important;
        user-select: none !important;
        -webkit-user-select: none !important;
        cursor: grab !important;
      }
      [data-tx-voice-draggable="1"].tx-is-dragging {
        cursor: grabbing !important;
        transition: none !important;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }
  injectLeanNativeStyles();

  function isHighSpecDevice() {
    const mem = Number(navigator.deviceMemory) || (isDesktopNative ? 8 : 4);
    const cores = Number(navigator.hardwareConcurrency) || 4;
    return mem >= 8 && cores >= 8;
  }

  function detectHardwareTierAuto() {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return "lite";
    if (navigator.connection?.saveData || safeStorageGet("tournyx_psm") === "true") return "lite";
    const mem = Number(navigator.deviceMemory) || 4;
    const cores = Number(navigator.hardwareConcurrency) || 4;
    return (mem <= 2 || cores <= 4) ? "lite" : "balanced";
  }

  function getGraphicsBadgeText() {
    const t = (document.documentElement.getAttribute("data-perf-tier") || "balanced").toUpperCase();
    return t === "LITE" ? "LITE • SAVER" : `${t} • FLUID`;
  }

  function syncPerfTier(tierOverride, autoOverride) {
    if (typeof autoOverride === "boolean") safeStorageSet("tournyx_perf_auto", autoOverride ? "1" : "0");
    const autoMode = safeStorageGet("tournyx_perf_auto") !== "0";
    let t = tierOverride || (!autoMode ? safeStorageGet("tournyx_perf_tier") : "") ||
      topWin?.document?.documentElement?.getAttribute("data-perf-tier") || "";
    if (!t || !["ultra", "balanced", "lite"].includes(t)) t = detectHardwareTierAuto();
    document.documentElement.setAttribute("data-perf-tier", t);
    try {
      const allowHighHz = t !== "lite" && safeStorageGet("tournyx_psm") !== "true";
      androidBridge?.setHighRefreshRate?.(allowHighHz);
    } catch (e) {}
    const txt = getGraphicsBadgeText();
    document.querySelectorAll("[data-tx-gfx-label]").forEach((el) => { el.textContent = txt; });
    return t;
  }

  function cycleGraphicsMode() {
    doNativeHaptic("light");
    const cur = document.documentElement.getAttribute("data-perf-tier") || "balanced";
    const next = cur === "balanced" ? "lite" : (cur === "lite" ? "ultra" : "balanced");
    safeStorageSet("tournyx_perf_auto", "0");
    safeStorageSet("tournyx_perf_tier", next);
    syncPerfTier(next, false);
    shellApi?.setPerfTier?.(next, false);
    emitShellToast(`Graphics mode: ${next.toUpperCase()}`, { tag: "GRAPHICS ENGINE", icon: "fa-gauge-high", key: "gfx_mode" });
  }

  syncPerfTier();
  window.addEventListener("tournyx:perf-tier-change", (e) => syncPerfTier(e?.detail?.tier, e?.detail?.auto));

  // =========================================================================
  // 2. OS STORAGE MIRROR & ATOMIC SIGN-OUT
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
      try { window.parent.postMessage({ type: "TX_SIGN_OUT" }, window.location.origin); } catch (e) {}
      setTimeout(() => { signOutBroadcasted = false; }, 1200);
      return;
    }

    ["tournyx_user", "tournyx_userData", SUPABASE_AUTH_STORAGE_KEY].forEach((k) => {
      try { origRemoveItem.call(window.localStorage, k); } catch (e) {}
      if (isCapacitor) { try { capObj?.Plugins?.Preferences?.remove?.({ key: k }); } catch (e) {} }
    });
    window.location.replace("login.html");
  }

  if (!Storage.prototype.__txNativeWrapped) {
    Storage.prototype.__txNativeWrapped = true;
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
      if (this === window.localStorage && isInShell && currentPageFile() !== "login.html") triggerAtomicSignOut();
    };
  }

  const TournyxLoader = {
    bar() {},
    show(lbl) { try { shellApi?.showLoader?.(lbl); } catch (e) {} },
    hide() { try { shellApi?.hideLoader?.(); } catch (e) {} }
  };
  window.TournyxLoader = TournyxLoader;

  // =========================================================================
  // 3. NATIVE ANDROID/iOS GEOLOCATION & 1-TAP OAUTH BRIDGE
  // =========================================================================
  const pendingLocationQueue = [];

  if (platform === "android" && androidBridge?.requestLocationAndFetch) {
    const flushLoc = (pos, errObj) => {
      while (pendingLocationQueue.length > 0) {
        const item = pendingLocationQueue.shift();
        clearTimeout(item.timer);
        try {
          if (pos && typeof item.successCb === "function") item.successCb(pos);
          else if (errObj && typeof item.errorCb === "function") item.errorCb(errObj);
        } catch (err) {}
      }
    };

    window.addEventListener("tournyx:native-location", (e) => {
      const d = e?.detail || {};
      flushLoc({
        coords: { latitude: Number(d.latitude), longitude: Number(d.longitude), accuracy: Number(d.accuracy) || 25, altitude: null, altitudeAccuracy: null, heading: null, speed: null },
        timestamp: Number(d.timestamp) || Date.now()
      }, null);
    });

    window.addEventListener("tournyx:native-location-error", (e) => {
      const d = e?.detail || {};
      if (d.message) emitShellToast(d.message, { warn: true, key: "loc_err" });
      flushLoc(null, { code: Number(d.code) || 1, message: String(d.message || "Location permission required.") });
    });

    const nativeAndroidGetPos = function(successCb, errorCb, options) {
      const timeoutMs = Math.min(20000, Math.max(9000, Number(options?.timeout) || 14000));
      const entry = {
        successCb, errorCb,
        timer: setTimeout(() => {
          const idx = pendingLocationQueue.indexOf(entry);
          if (idx >= 0) pendingLocationQueue.splice(idx, 1);
          if (typeof errorCb === "function") errorCb({ code: 3, message: "Location request timed out." });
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
      if (window.Geolocation?.prototype) Object.defineProperty(window.Geolocation.prototype, "getCurrentPosition", { configurable: true, writable: true, value: nativeAndroidGetPos });
      if (navigator.geolocation) navigator.geolocation.getCurrentPosition = nativeAndroidGetPos;
    } catch (e) {}
  } else if (platform === "ios" && isCapacitor && navigator.geolocation && capObj?.Plugins?.Geolocation?.getCurrentPosition) {
    const nativeGeo = capObj.Plugins.Geolocation;
    const origGetPos = navigator.geolocation.getCurrentPosition.bind(navigator.geolocation);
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
      } catch (err) { origGetPos(successCb, errorCb, options); }
    };
  }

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
                const opts = Object.assign({}, credentials?.options || {}, { redirectTo: `${OAUTH_CALLBACK_URI}?source=app`, skipBrowserRedirect: true });
                const res = await origOAuth(Object.assign({}, credentials, { options: opts }));
                if (res?.data?.url) {
                  if (platform === "android" && androidBridge?.openOAuthUrl) androidBridge.openOAuthUrl(res.data.url);
                  else if (isInShell) window.parent.postMessage({ type: "TX_OPEN_OAUTH", url: res.data.url }, window.location.origin);
                  else if (capObj?.Plugins?.Browser?.open) await capObj.Plugins.Browser.open({ url: res.data.url, toolbarColor: "#000000" });
                }
                return res;
              } catch (err) { return origOAuth(credentials); }
            }
            if (isTauri) {
              const opts = Object.assign({}, credentials?.options || {}, { redirectTo: `${window.location.origin}/login.html?native_oauth=1` });
              return origOAuth(Object.assign({}, credentials, { options: opts }));
            }
            return origOAuth(credentials);
          };

          const q = new URLSearchParams(window.location.search);
          const h = new URLSearchParams((window.location.hash || "").replace(/^#/, ""));
          if (q.get("native_oauth") === "1" && !client.auth.__txOAuthFinalized) {
            client.auth.__txOAuthFinalized = true;
            const persist = () => {
              const tok = safeStorageGet(SUPABASE_AUTH_STORAGE_KEY);
              if (tok) capObj?.Plugins?.Preferences?.set?.({ key: SUPABASE_AUTH_STORAGE_KEY, value: tok });
            };
            if (q.get("code") && typeof client.auth.exchangeCodeForSession === "function") {
              client.auth.exchangeCodeForSession(q.get("code")).then(persist).catch(() => {});
            } else if (h.get("access_token") && h.get("refresh_token") && typeof client.auth.setSession === "function") {
              client.auth.setSession({ access_token: h.get("access_token"), refresh_token: h.get("refresh_token") }).then(persist).catch(() => {});
            }
          }
        }
        return client;
      };
    };

    if (window.supabase) wrapCreateClient(window.supabase);
    else {
      let _sb;
      try { Object.defineProperty(window, "supabase", { configurable: true, get() { return _sb; }, set(val) { _sb = val; wrapCreateClient(val); } }); } catch (e) {}
    }
  }
  installSupabaseOAuthHook();

  // =========================================================================
  // 4. VOICE + ADAPTIVE SCREEN SHARE + ANDROID INTERNAL GAME AUDIO + WEBRTC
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
  let reusableFrameImg = null;
  let isScreenSharingNow = false;
  let streamDeviceAudioEnabled = safeStorageGet("tournyx_stream_device_audio") !== "false";

  let screenAudioCtx = null;
  let screenAudioGain = null;
  let screenAudioDest = null;
  let screenAudioNextPlayTime = 0;
  let screenAudioTrack = null;

  function hasActiveLocalVoiceOrScreen() {
    if (isScreenSharingNow) return true;
    for (const t of liveMicTracks) { if (t && t.readyState === "live") return true; }
    return false;
  }

  function teardownAndroidScreenAudioPipeline() {
    try { screenAudioCtx?.__txKeepAliveOsc?.stop?.(); } catch (e) {}
    try { screenAudioTrack?.stop?.(); } catch (e) {}
    try { screenAudioCtx?.close?.(); } catch (e) {}
    screenAudioTrack = null; screenAudioDest = null; screenAudioGain = null; screenAudioCtx = null; screenAudioNextPlayTime = 0;
  }

  function createAndroidScreenAudioTrack() {
    teardownAndroidScreenAudioPipeline();
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      screenAudioCtx = new Ctx({ sampleRate: 48000, latencyHint: "interactive" });
      if (screenAudioCtx.state === "suspended") screenAudioCtx.resume().catch(() => {});
      screenAudioGain = screenAudioCtx.createGain();
      screenAudioGain.gain.value = streamDeviceAudioEnabled ? 1.0 : 0.0;
      screenAudioDest = screenAudioCtx.createMediaStreamDestination();
      screenAudioGain.connect(screenAudioDest);

      const osc = screenAudioCtx.createOscillator();
      const g = screenAudioCtx.createGain();
      osc.frequency.value = 180; g.gain.value = 0.00001;
      osc.connect(g); g.connect(screenAudioGain); osc.start();
      screenAudioCtx.__txKeepAliveOsc = osc;

      screenAudioNextPlayTime = screenAudioCtx.currentTime + 0.03;
      screenAudioTrack = screenAudioDest.stream.getAudioTracks()[0] || null;
      if (screenAudioTrack) screenAudioTrack.enabled = Boolean(streamDeviceAudioEnabled);
      return screenAudioTrack;
    } catch (e) {
      teardownAndroidScreenAudioPipeline();
      return null;
    }
  }

  function feedAndroidPcm16Chunk(detail) {
    if (!detail?.pcm || !screenAudioCtx || !screenAudioGain || !streamDeviceAudioEnabled) return;
    try {
      if (screenAudioCtx.state === "suspended") screenAudioCtx.resume().catch(() => {});
      const bin = atob(detail.pcm);
      const count = Math.floor(bin.length / 2);
      if (count <= 0) return;
      const buf = screenAudioCtx.createBuffer(1, count, Number(detail.sampleRate) || 48000);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < count; i++) {
        let s = ((bin.charCodeAt(i * 2 + 1) & 0xff) << 8) | (bin.charCodeAt(i * 2) & 0xff);
        if (s >= 0x8000) s -= 0x10000;
        ch[i] = s / 32768.0;
      }
      const src = screenAudioCtx.createBufferSource();
      src.buffer = buf; src.connect(screenAudioGain);
      const now = screenAudioCtx.currentTime;
      if (screenAudioNextPlayTime < now + 0.01 || screenAudioNextPlayTime > now + 0.22) screenAudioNextPlayTime = now + 0.025;
      src.start(screenAudioNextPlayTime);
      screenAudioNextPlayTime += buf.duration;
    } catch (e) {}
  }

  function setLocalStreamDeviceAudio(enabled) {
    streamDeviceAudioEnabled = Boolean(enabled);
    safeStorageSet("tournyx_stream_device_audio", streamDeviceAudioEnabled ? "true" : "false");
    if (screenAudioGain && screenAudioCtx) {
      try { screenAudioGain.gain.setValueAtTime(streamDeviceAudioEnabled ? 1.0 : 0.0, screenAudioCtx.currentTime); } catch (e) {}
    }
    if (screenAudioTrack) screenAudioTrack.enabled = streamDeviceAudioEnabled;
    if (screenStream) screenStream.getAudioTracks().forEach((t) => { t.enabled = streamDeviceAudioEnabled; });
    try { androidBridge?.setStreamDeviceAudio?.(streamDeviceAudioEnabled); } catch (e) {}
  }

  function computeAdaptiveQoSConfig() {
    const conn = navigator.connection || {};
    const eff = String(conn.effectiveType || "4g").toLowerCase();
    const dl = Number(conn.downlink) || 10;
    const isWifi = conn.type === "wifi" || conn.type === "ethernet" || dl >= 12;
    const low = isLowDataMode() || eff === "2g" || eff === "slow-2g" || eff === "3g" || dl < 3.5;

    return {
      dscp: true,
      audio: {
        priority: "high", codec: "opus", maxBitrateKbps: low ? 32 : 48, dtx: true, fec: true,
        echoCancellation: true, noiseSuppression: safeStorageGet("tournyx_voice_ns") !== "false", autoGainControl: true
      },
      screenShare: low
        ? { maxShortSide: 480, frameIntervalMs: 56, jpegQuality: 68, maxBitrateKbps: 900, maxFps: 20, label: "AUTO 480P" }
        : (isWifi
          ? { maxShortSide: 1080, frameIntervalMs: 33, jpegQuality: 82, maxBitrateKbps: 3200, maxFps: 30, label: "1080P HD" }
          : { maxShortSide: 720, frameIntervalMs: 36, jpegQuality: 78, maxBitrateKbps: 2000, maxFps: 28, label: "720P HD" })
    };
  }

  async function applyHighQualityScreenSender(pc, videoTrack) {
    if (!pc || typeof pc.getSenders !== "function") return false;
    const qos = computeAdaptiveQoSConfig().screenShare;
    try {
      if (videoTrack) { try { videoTrack.contentHint = "motion"; } catch (e) {} }
      for (const sender of pc.getSenders()) {
        if (!sender.track || sender.track.kind !== "video") continue;
        if (videoTrack && sender.track !== videoTrack) continue;
        const params = sender.getParameters ? sender.getParameters() : {};
        if (!Array.isArray(params.encodings) || !params.encodings.length) params.encodings = [{}];
        params.encodings[0].maxBitrate = (qos.maxBitrateKbps || 2000) * 1000;
        params.encodings[0].maxFramerate = qos.maxFps || 30;
        params.encodings[0].scaleResolutionDownBy = 1.0;
        params.encodings[0].priority = "high";
        params.encodings[0].networkPriority = "high";
        params.degradationPreference = "balanced";
        if (typeof sender.setParameters === "function") await sender.setParameters(params).catch(() => {});
      }
      return true;
    } catch (e) { return false; }
  }

  if (typeof window.RTCPeerConnection === "function" && !window.RTCPeerConnection.__txHqWrapped) {
    const OrigPC = window.RTCPeerConnection;
    const origAddTrack = OrigPC.prototype.addTrack;
    if (typeof origAddTrack === "function") {
      OrigPC.prototype.addTrack = function(track, ...streams) {
        const sender = origAddTrack.call(this, track, ...streams);
        if (track?.kind === "video") {
          try { track.contentHint = "motion"; } catch (e) {}
          setTimeout(() => applyHighQualityScreenSender(this, track), 240);
          this.addEventListener("iceconnectionstatechange", () => {
            if (this.iceConnectionState === "connected" || this.iceConnectionState === "completed") applyHighQualityScreenSender(this, track);
          });
        }
        return sender;
      };
    }
    OrigPC.__txHqWrapped = true;
  }

  function applyAutoPrivacyShield(active) {
    isScreenSharingNow = Boolean(active);
    if (isScreenSharingNow) document.documentElement.classList.add("privacy-shield-on");
    else if (safeStorageGet("tournyx_profile_privacy") !== "true") document.documentElement.classList.remove("privacy-shield-on");
    if (shellApi) shellApi.setVoiceState({ sharing: isScreenSharingNow, deviceAudio: streamDeviceAudioEnabled });
  }

  function unlockFrozenVoiceUI() {
    try {
      document.documentElement.style.overflow = "";
      document.body.classList.remove("modal-open", "overflow-hidden", "tx-voice-locked", "tx-voice-room-open");
      document.body.style.overflow = "";
      ["voiceRoomModal", "clanVoiceModal", "screenShareModal", "voiceModal"].forEach((id) => {
        document.getElementById(id)?.classList.remove("active", "show", "is-active", "is-open");
      });
      if (isInShell) {
        window.parent.postMessage({ type: "TX_VOICE_DISBANDED" }, window.location.origin);
        window.parent.postMessage({ type: "TX_OVERLAY_STATE", hidden: false }, window.location.origin);
      }
    } catch (e) {}
  }

  function detectActiveRoomName() {
    try {
      const el = document.querySelector("[data-room-title], #vrTitle, #voiceRoomTitle, #activeRoomTitle, .voice-room-title");
      const t = el?.textContent?.trim();
      if (t && t.length >= 2) return t.slice(0, 42);
    } catch (e) {}
    return "Tournyx Squad Voice";
  }

  function findVoiceControlButton(kind) {
    for (const btn of document.querySelectorAll("button")) {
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
    const txt = (btn?.textContent || "").trim().toLowerCase();
    return txt === "unmute" || txt === "muted";
  }

  function pushVoiceStateToShell() {
    if (currentPageFile() === "login.html") return;
    const alive = Array.from(liveMicTracks).filter((t) => t.readyState === "live");
    const isActive = (alive.length > 0 || isScreenSharingNow) && Date.now() >= voiceHangupCooldownUntil;
    const payload = {
      active: isActive,
      roomName: detectActiveRoomName(),
      muted: alive.length > 0 ? readInPageMuteState() : false,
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
        } else androidBridge.stopVoiceService();
      } catch (e) {}
    }
    if (!isActive) setTimeout(unlockFrozenVoiceUI, 150);
  }

  function forceStopLocalVoiceTracks() {
    voiceHangupCooldownUntil = Date.now() + 5000;
    liveMicTracks.forEach((t) => { try { t.stop(); } catch (err) {} });
    liveMicTracks.clear();
    teardownAndroidScreenAudioPipeline();
    if (screenStream) { try { screenStream.getTracks().forEach((t) => t.stop()); } catch (err) {} screenStream = null; }
    screenCanvas = null; screenCtx = null; reusableFrameImg = null; screenDrawBusy = false;
    applyAutoPrivacyShield(false);
    try { androidBridge?.stopScreenShare?.(); } catch (err) {}
    try { androidBridge?.stopVoiceService?.(); } catch (err) {}
    if (shellApi) shellApi.setVoiceState({ active: false, muted: false, sharing: false });
    setTimeout(unlockFrozenVoiceUI, 120);
  }

  if ((isNative || isInShell) && navigator.mediaDevices && currentPageFile() !== "login.html") {
    if (typeof navigator.mediaDevices.getUserMedia === "function" && !navigator.mediaDevices.__txGumWrapped) {
      const origGum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.__txGumWrapped = true;
      navigator.mediaDevices.getUserMedia = async function(constraints) {
        let finalC = constraints;
        if (constraints?.audio === true) {
          finalC = Object.assign({}, constraints, {
            audio: { echoCancellation: true, noiseSuppression: safeStorageGet("tournyx_voice_ns") !== "false", autoGainControl: true, sampleRate: 48000 }
          });
        }
        const stream = await origGum(finalC);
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

    if (isDesktopNative && typeof navigator.mediaDevices.getDisplayMedia === "function" && !navigator.mediaDevices.__txGdmWrapped) {
      const origGdm = navigator.mediaDevices.getDisplayMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.__txGdmWrapped = true;
      navigator.mediaDevices.getDisplayMedia = async function(constraints) {
        const qos = computeAdaptiveQoSConfig().screenShare;
        const wantDevAudio = constraints?.audio === false ? false : streamDeviceAudioEnabled;
        const hdC = Object.assign({}, constraints || {}, {
          video: Object.assign({ width: { ideal: qos.maxShortSide >= 1080 ? 1920 : 1280 }, height: { ideal: qos.maxShortSide >= 1080 ? 1080 : 720 }, frameRate: { ideal: qos.maxFps || 30, max: 60 } }, typeof constraints?.video === "object" ? constraints.video : {}),
          audio: wantDevAudio ? (typeof constraints?.audio === "object" ? constraints.audio : { echoCancellation: false, noiseSuppression: false, autoGainControl: false }) : false,
          systemAudio: wantDevAudio ? "include" : "exclude"
        });
        const stream = await origGdm(hdC).catch(() => origGdm(constraints));
        screenStream = stream;
        stream.getAudioTracks().forEach((at) => { at.enabled = Boolean(wantDevAudio); });
        applyAutoPrivacyShield(true);
        stream.getVideoTracks().forEach((vt) => {
          try { vt.contentHint = "motion"; } catch (e) {}
          vt.addEventListener("ended", () => { screenStream = null; applyAutoPrivacyShield(false); setTimeout(unlockFrozenVoiceUI, 150); }, { once: true });
        });
        return stream;
      };
    }

    if (platform === "android" && androidBridge?.requestScreenShare) {
      navigator.mediaDevices.getDisplayMedia = function(constraints) {
        return new Promise((resolve, reject) => {
          if (!navigator.onLine) { emitShellToast("Cannot start Screen Share while offline.", { error: true, key: "share_off" }); reject(new DOMException("Offline", "NetworkError")); return; }
          if (screenSharePending) { reject(new DOMException("Screen share already in progress", "AbortError")); return; }
          streamDeviceAudioEnabled = constraints?.audio === false ? false : streamDeviceAudioEnabled;
          const qos = computeAdaptiveQoSConfig().screenShare;
          try { androidBridge.setStreamDeviceAudio?.(streamDeviceAudioEnabled); androidBridge.setScreenShareProfile?.(qos.maxShortSide, qos.frameIntervalMs, qos.jpegQuality); } catch (e) {}
          screenSharePending = { resolve, reject, qos };
          androidBridge.requestScreenShare();
        });
      };

      window.addEventListener("tournyx:screen-share-ready", (e) => {
        if (!screenSharePending) return;
        const { resolve, reject, qos } = screenSharePending;
        screenSharePending = null;
        try {
          const w = Math.max(480, Number(e?.detail?.width) || qos.maxShortSide);
          const h = Math.max(720, Number(e?.detail?.height) || Math.round(w * 1.77));
          screenCanvas = document.createElement("canvas");
          screenCanvas.width = w; screenCanvas.height = h;
          screenCtx = screenCanvas.getContext("2d", { alpha: false, desynchronized: true }) || screenCanvas.getContext("2d");
          screenCtx.fillStyle = "#050508"; screenCtx.fillRect(0, 0, w, h);

          reusableFrameImg = new Image();
          reusableFrameImg.onload = () => { try { if (screenCtx && screenCanvas) screenCtx.drawImage(reusableFrameImg, 0, 0, screenCanvas.width, screenCanvas.height); } catch (err) {} screenDrawBusy = false; };
          reusableFrameImg.onerror = () => { screenDrawBusy = false; };

          screenStream = screenCanvas.captureStream(qos.maxFps || 28);
          const gameAudioTrack = createAndroidScreenAudioTrack();
          if (gameAudioTrack) screenStream.addTrack(gameAudioTrack);

          applyAutoPrivacyShield(true);
          emitShellToast(`Screen Live (${qos.label})${gameAudioTrack && streamDeviceAudioEnabled ? " + Game Audio ON" : ""}`, { key: "share_live" });
          screenStream.getVideoTracks().forEach((vt) => {
            try { vt.contentHint = "motion"; } catch (err) {}
            const origStop = vt.stop.bind(vt);
            vt.stop = function() {
              origStop(); teardownAndroidScreenAudioPipeline(); applyAutoPrivacyShield(false);
              try { androidBridge.stopScreenShare(); } catch (err) {}
              screenStream = null; screenCanvas = null; screenCtx = null; reusableFrameImg = null; screenDrawBusy = false;
            };
          });
          resolve(screenStream);
        } catch (err) { teardownAndroidScreenAudioPipeline(); reject(err); }
      });

      window.addEventListener("tournyx:screen-share-denied", () => {
        if (!screenSharePending) return;
        const { reject } = screenSharePending; screenSharePending = null;
        teardownAndroidScreenAudioPipeline(); applyAutoPrivacyShield(false);
        reject(new DOMException("Screen sharing permission denied", "NotAllowedError"));
      });
      window.addEventListener("tournyx:screen-audio", (e) => feedAndroidPcm16Chunk(e?.detail));
      window.addEventListener("tournyx:screen-frame", (e) => {
        if (screenDrawBusy || !screenCtx || !screenCanvas || !reusableFrameImg || !e?.detail?.jpg) return;
        screenDrawBusy = true;
        reusableFrameImg.src = "data:image/jpeg;base64," + e.detail.jpg;
      });
    }

    document.addEventListener("click", (e) => {
      if (applyingNativeVoiceSync || !hasActiveLocalVoiceOrScreen()) return;
      const btn = e.target?.closest?.("button");
      if (!btn) return;
      const txt = (btn.textContent || "").trim().toLowerCase();
      if (txt === "leave" || txt === "leave room" || txt === "hang up" || txt === "disband" || txt === "end room" || txt === "close room") forceStopLocalVoiceTracks();
      else if (txt === "mute" || txt === "unmute" || txt === "muted") setTimeout(pushVoiceStateToShell, 90);
      else if (txt === "speaker" || txt === "earpiece" || txt === "speaker on" || txt === "speaker off") {
        localSpeakerOn = !localSpeakerOn;
        try { androidBridge?.setSpeakerphone?.(localSpeakerOn); } catch (err) {}
        setTimeout(pushVoiceStateToShell, 90);
      }
    }, true);

    window.addEventListener("message", (e) => {
      if (!isTrustedOrigin(e.origin) || e?.data?.type !== "TX_SHELL_VOICE_ACTION") return;
      const msg = e.data;
      applyingNativeVoiceSync = true;
      try {
        if (msg.action === "mute") {
          const wantMuted = Boolean(msg.state?.muted);
          const muteBtn = findVoiceControlButton("mute");
          if (muteBtn && readInPageMuteState() !== wantMuted) muteBtn.click();
          liveMicTracks.forEach((t) => { if (t.readyState === "live") t.enabled = !wantMuted; });
        } else if (msg.action === "speaker") {
          const wantSpeaker = Boolean(msg.state?.speaker);
          if (localSpeakerOn !== wantSpeaker) { localSpeakerOn = wantSpeaker; findVoiceControlButton("speaker")?.click(); }
        } else if (msg.action === "device_audio") {
          setLocalStreamDeviceAudio(Boolean(msg.state?.deviceAudio));
        } else if (msg.action === "leave") {
          forceStopLocalVoiceTracks();
          findVoiceControlButton("leave")?.click();
        }
      } catch (err) {
      } finally {
        setTimeout(() => { applyingNativeVoiceSync = false; }, 140);
      }
    });
  }
  // === END NATIVE-BRIDGE v13.0 PART 1 OF 2 / PASTE PART 2 DIRECTLY BELOW THIS LINE ===
 // =========================================================================
  // 5. DRAGGABLE VOICE DOCKS, MINI-REEL PIP & LIGHTWEIGHT VIDEO HEAL
  // =========================================================================
  const VOICE_DOCK_POS_KEY = "tx_voice_dock_pos_v13";

  function clampVoiceDockPos(el, x, y) {
    const pad = 8;
    const w = Math.max(120, el.offsetWidth || 280);
    const h = Math.max(44, el.offsetHeight || 56);
    return {
      x: Math.max(pad, Math.min(Math.max(pad, window.innerWidth - w - pad), Math.round(x))),
      y: Math.max(pad, Math.min(Math.max(pad, window.innerHeight - h - pad), Math.round(y)))
    };
  }

  function makeVoiceElementDraggable(el) {
    if (!el || el.dataset.txVoiceDraggable === "1") return;
    el.dataset.txVoiceDraggable = "1";

    try {
      const saved = JSON.parse(safeStorageGet(VOICE_DOCK_POS_KEY, "null") || "null");
      if (saved && typeof saved.x === "number" && typeof saved.y === "number") {
        const pos = clampVoiceDockPos(el, saved.x, saved.y);
        el.style.left = `${pos.x}px`;
        el.style.top = `${pos.y}px`;
        el.style.right = "auto";
        el.style.bottom = "auto";
        el.style.margin = "0";
        el.style.transform = "none";
      }
    } catch (e) {}

    let activePid = null, sx = 0, sy = 0, ox = 0, oy = 0, moved = false;

    el.addEventListener("pointerdown", (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      if (e.target?.closest?.("button, a, input, select, textarea, [data-no-drag]")) return;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      activePid = e.pointerId; sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top; moved = false;
      try { el.setPointerCapture?.(e.pointerId); } catch (err) {}
    }, { passive: true });

    el.addEventListener("pointermove", (e) => {
      if (activePid === null || e.pointerId !== activePid) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (!moved && Math.hypot(dx, dy) < 7) return;
      if (!moved) {
        moved = true;
        el.classList.add("tx-is-dragging");
        el.style.right = "auto"; el.style.bottom = "auto"; el.style.margin = "0"; el.style.transform = "none";
      }
      e.preventDefault();
      const clamped = clampVoiceDockPos(el, ox + dx, oy + dy);
      el.style.left = `${clamped.x}px`;
      el.style.top = `${clamped.y}px`;
    }, { passive: false });

    const finish = (e) => {
      if (activePid === null || e.pointerId !== activePid) return;
      try { el.releasePointerCapture?.(e.pointerId); } catch (err) {}
      activePid = null;
      if (moved) {
        el.classList.remove("tx-is-dragging");
        const r = el.getBoundingClientRect();
        safeStorageSet(VOICE_DOCK_POS_KEY, JSON.stringify({ x: Math.round(r.left), y: Math.round(r.top) }));
        el.dataset.txJustDragged = "1";
        setTimeout(() => { delete el.dataset.txJustDragged; }, 160);
      }
      moved = false;
    };

    el.addEventListener("pointerup", finish, { passive: true });
    el.addEventListener("pointercancel", finish, { passive: true });
    el.addEventListener("click", (e) => {
      if (el.dataset.txJustDragged === "1") { e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);
  }

  function bindVoiceDocksOnce() {
    document.querySelectorAll("#miniVoiceDock, #tx-voice-bar, #tournyx-voice-bar, .tx-voice-float-bar, [data-tx-voice-dock]")
      .forEach(makeVoiceElementDraggable);
  }

  // In-App Floating Mini-Reel PiP Hook
  if (isInShell && typeof HTMLVideoElement !== "undefined" && !HTMLVideoElement.prototype.__txMiniPipWrapped) {
    HTMLVideoElement.prototype.__txMiniPipWrapped = true;
    HTMLVideoElement.prototype.requestPictureInPicture = function() {
      const videoUrl = this.currentSrc || this.getAttribute("src") || "";
      if (!videoUrl || !/^https?:\/\//i.test(videoUrl)) return Promise.reject(new Error("No stream available."));
      const slide = this.closest?.("article, section, [data-reel-id], .reel-slide, .reel-item") || document;
      const title = (slide.querySelector?.("h1, h2, h3, .reel-title, [data-reel-title]")?.textContent || document.title || "Clutch Reel").trim().slice(0, 68);
      const creator = (slide.querySelector?.(".reel-author, .creator-name, [data-reel-creator]")?.textContent || "Tournyx Esports").trim().slice(0, 40);
      const reelId = slide?.dataset?.reelId || slide?.dataset?.postId || this?.dataset?.reelId || new URLSearchParams(window.location.search).get("id") || "";
      const currentTime = Number(this.currentTime) || 0;
      const muted = Boolean(this.muted);
      try { this.pause(); } catch (e) {}
      window.parent.postMessage({ type: "TX_OPEN_MINI_REEL", payload: { videoUrl, title, creator, reelId, currentTime, muted } }, window.location.origin);
      return Promise.resolve({ width: 240, height: 340 });
    };
  }

  function healVideoElement(v) {
    if (!v || v.id === "txYtVideoEl") return;
    try {
      v.setAttribute("playsinline", "");
      v.setAttribute("webkit-playsinline", "");
      v.playsInline = true;
      if (isDesktopNative && !v.style.transform) {
        v.style.transform = "translateZ(0)";
        v.style.backfaceVisibility = "hidden";
      }
      if (!v.getAttribute("poster")) v.setAttribute("poster", "og-banner.png");
      const rawSrc = v.getAttribute("src") || "";
      if (rawSrc.includes("#t=")) v.setAttribute("src", rawSrc.split("#")[0]);

      if (!v.__txVideoHealed) {
        v.__txVideoHealed = true;
        v.__txHealRetries = 0;
        v.addEventListener("error", () => {
          if (v.__txHealRetries >= 2) return;
          const curSrc = v.currentSrc || v.getAttribute("src") || "";
          if (!curSrc || !/^https?:\/\//i.test(curSrc)) return;
          v.__txHealRetries++;
          setTimeout(() => {
            try { v.src = curSrc; v.load(); v.play().catch(() => { v.muted = true; v.play().catch(() => {}); }); } catch (e) {}
          }, 450);
        });
      }
    } catch (e) {}
  }

  function initLightweightVideoHeal() {
    const page = currentPageFile();
    if (page === "login.html") return;
    const sweep = () => document.querySelectorAll("video").forEach(healVideoElement);
    sweep();
    if (page === "reels.html") {
      setTimeout(sweep, 700);
      const scroller = document.getElementById("reelsSnapContainer");
      if (scroller) {
        let t = null;
        new MutationObserver(() => {
          if (t) return;
          t = setTimeout(() => { t = null; sweep(); }, 350);
        }).observe(scroller, { childList: true });
      }
    }
  }

  // =========================================================================
  // 6. MEDIA UPLOAD NORMALIZER & WELCOME NOTIFIER
  // =========================================================================
  const EXT_MIME_MAP = {
    mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime",
    webm: "video/webm", mkv: "video/x-matroska", "3gp": "video/3gpp",
    jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png",
    webp: "image/webp", gif: "image/gif", heic: "image/heic"
  };

  async function prepareUploadBlob(file, fallbackMime = "video/mp4") {
    const ext = String(file?.name || "").toLowerCase().split(".").pop() || "";
    const mime = (file?.type && file.type.includes("/")) ? file.type : (EXT_MIME_MAP[ext] || fallbackMime);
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
      Object.entries(headers || {}).forEach(([k, v]) => { if (v !== undefined && v !== null) xhr.setRequestHeader(k, String(v)); });
      if (xhr.upload && typeof onProgress === "function") {
        xhr.upload.onprogress = (ev) => { if (ev.lengthComputable) onProgress(Math.min(100, Math.round((ev.loaded / ev.total) * 100))); };
      }
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) resolve({ ok: true, status: xhr.status, responseText: xhr.responseText });
        else reject(new Error(`Upload failed (${xhr.status}): ${xhr.responseText || "Server error"}`));
      };
      xhr.onerror = () => reject(new Error("Network connection interrupted during upload."));
      xhr.ontimeout = () => reject(new Error("Upload timed out."));
      xhr.timeout = 180000;
      xhr.send(blob);
    });
  }

  let welcomeCheckRunning = false;

  function dispatchWelcomeBackNotification(userObj) {
    const email = String(userObj?.email || "").trim().toLowerCase();
    if (!email || email === "guest@tournyx.com" || safeStorageGet("tx_app_tour_v1_done") !== "1") return;
    const wbKey = `tx_welcome_back_ts_${email}`;
    if (Date.now() - Number(safeStorageGet(wbKey, "0") || 0) < 6 * 60 * 60 * 1000) return;
    safeStorageSet(wbKey, String(Date.now()));

    const ign = String(userObj.ign || userObj.username || "Player").trim() || "Player";
    const pts = Number(userObj.points || 0).toLocaleString("en-IN");
    try { androidBridge?.showWelcomeBackNotification?.(`Welcome back, ${ign}! ⚡`, `Arena synced (${pts} PTS). Live cups are ready!`); } catch (e) {}
    emitShellToast(`Welcome back, ${ign}! Your arena & rewards are synced.`, { tag: "WELCOME BACK", icon: "fa-fire", key: `wb_${email}`, durationMs: 4000 });
  }

  async function maybeDispatchWelcome() {
    if (!isNative || welcomeCheckRunning || currentPageFile() === "login.html") return;
    let user = null;
    try { user = JSON.parse(safeStorageGet("tournyx_user", "null") || "null"); } catch (e) {}
    const email = String(user?.email || "").trim().toLowerCase();
    if (!email || email === "guest@tournyx.com") return;

    const doneKey = `tx_welcome_done_${email}`;
    if (safeStorageGet(doneKey) === "1" || !navigator.onLine) {
      dispatchWelcomeBackNotification(user);
      return;
    }

    welcomeCheckRunning = true;
    try {
      const rpcRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/tx_check_and_mark_welcome`, {
        method: "POST",
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ p_email: email, p_force_check_only: false })
      });
      safeStorageSet(doneKey, "1");
      const rpcData = rpcRes.ok ? await rpcRes.json().catch(() => ({})) : {};
      if (rpcData?.should_send !== true) {
        dispatchWelcomeBackNotification(user);
        return;
      }

      safeStorageSet(`tx_welcome_back_ts_${email}`, String(Date.now()));
      const ign = String(user.ign || user.username || "Athlete").trim() || "Athlete";
      const dossierId = String(user.invite_code || "TRNX-PRO").trim();
      const phone10 = String(user.phone || "").replace(/\D/g, "").slice(-10);

      let emailSent = false, whatsappSent = false;
      try {
        const fnRes = await fetch(`${SUPABASE_URL}/functions/v1/tournyx-welcome-dispatcher`, {
          method: "POST",
          headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({ email, player_ign: ign, dossier_id: dossierId, phone: phone10 })
        });
        if (fnRes.ok) {
          const fnBody = await fnRes.json().catch(() => ({}));
          emailSent = Boolean(fnBody?.emailSent);
          whatsappSent = Boolean(fnBody?.whatsappSent);
        }
      } catch (e) {}

      try { androidBridge?.showWelcomeNotification?.(`Welcome to Tournyx Esports, ${ign}! 🏆`, `Your Athlete Dossier (${dossierId}) is live.`); } catch (e) {}
      if (isInShell) window.parent.postMessage({ type: "TX_SHOW_WELCOME", info: { ign, dossierId, emailSent, whatsappSent } }, window.location.origin);
    } catch (e) {
      dispatchWelcomeBackNotification(user);
    } finally {
      welcomeCheckRunning = false;
    }
  }

  // =========================================================================
  // 7. SECURE PAYMENT SHIELD, ON-DEMAND BACK HANDLER & ZERO-OVERHEAD DOCK SYNC
  // =========================================================================
  function initSecurePaymentEnvironment() {
    const page = currentPageFile();
    const isPayPage = safeStorageGet("tournyx_flag_secure") !== "false" && SECURE_PAYMENT_PAGES.has(page);
    try { androidBridge?.setSecureScreen?.(isPayPage); } catch (e) {}
    if (isInShell) window.parent.postMessage({ type: "TX_SET_SECURE_SCREEN", secure: isPayPage }, window.location.origin);
    if (!isPayPage) return;

    if (!document.getElementById("tx-secure-pay-bar")) {
      const bar = document.createElement("div");
      bar.id = "tx-secure-pay-bar";
      bar.innerHTML = '<span><i class="fa-solid fa-shield-halved" style="margin-right:6px;"></i>ENCRYPTED PAYMENT VAULT • SCREEN SHIELD ON</span><span style="color:#38BDF8;">0% UPI</span>';
      document.body.prepend(bar);
    }

    document.addEventListener("click", (e) => {
      const btn = e.target?.closest?.("button");
      if (!btn || btn.disabled) return;
      const txt = (btn.textContent || "").trim().toLowerCase();
      if (!btn.hasAttribute("data-pay-submit") && !/^(pay|proceed to pay|buy pass|buy tickets|withdraw|request payout|confirm payout)/i.test(txt)) return;
      if (btn.dataset.txLocked === "1") {
        e.preventDefault();
        e.stopImmediatePropagation();
        emitShellToast("Transaction already in progress...", { warn: true, key: "tx_dup_guard" });
        return;
      }
      btn.dataset.txLocked = "1";
      setTimeout(() => { delete btn.dataset.txLocked; }, 4000);
    }, true);
  }

  function ensurePageScrollUnlocked() {
    if (currentPageFile() === "reels.html") return;
    document.documentElement.classList.remove("tx-tab-frozen", "overflow-hidden");
    document.body.classList.remove("modal-open", "overflow-hidden", "tx-voice-locked", "tx-voice-room-open");
    if (document.documentElement.style.overflow === "hidden") document.documentElement.style.overflow = "";
    if (document.body.style.overflow === "hidden") document.body.style.overflow = "";
    if (document.body.style.position === "fixed") document.body.style.position = "";
  }

  function closeClanDashboardIfOpen() {
    if (currentPageFile() !== "clans.html") return false;
    const voiceBtn = document.querySelector("#voiceRoomModal .fa-chevron-down, #clanVoiceModal .fa-chevron-down")?.closest?.("button");
    if (voiceBtn && voiceBtn.offsetParent !== null) { voiceBtn.click(); return true; }

    const dash = document.querySelector("#hasClanState:not(.hidden), #createClanState:not(.hidden), #clanDashboard:not(.hidden)");
    if (!dash) return false;

    for (const fn of ["returnToHub", "hideCreateForm", "closeClanDashboard", "backToClans", "showAllClans"]) {
      if (typeof window[fn] === "function") {
        try {
          if (fn === "hideCreateForm" && document.getElementById("createClanState")?.classList.contains("hidden")) continue;
          window[fn]();
          return true;
        } catch (e) {}
      }
    }
    return false;
  }

  window.__txHandleClanBack = closeClanDashboardIfOpen;

  // Runs ONLY when user presses Hardware Back (ZERO runtime overhead during normal browsing!)
  window.__txHandlePageBack = function() {
    if (typeof window.__txHandleGuideBack === "function" && window.__txHandleGuideBack() === true) return true;

    const yt = document.getElementById("tx-yt-player-overlay");
    if (yt?.classList.contains("is-active")) {
      if (typeof window.TournyxVideoEngine?.close === "function") window.TournyxVideoEngine.close();
      else yt.classList.remove("is-active");
      ensurePageScrollUnlocked();
      return true;
    }

    const drawer = document.getElementById("commandDrawer");
    if (drawer?.classList.contains("active")) {
      if (typeof window.toggleCommandDrawer === "function") window.toggleCommandDrawer(false);
      else drawer.classList.remove("active");
      ensurePageScrollUnlocked();
      return true;
    }

    const activeModals = document.querySelectorAll(
      ".sheet-overlay.active, .cmd-modal-overlay.active, .tourney-detail-overlay.active, #tourneyDetailModal.active, .modal.active, .modal.show, .modal-overlay.active, .auth-popup-overlay.active, #voiceRoomModal.active"
    );
    if (activeModals.length > 0) {
      const top = activeModals[activeModals.length - 1];
      if (top.id === "tourneyDetailModal" && typeof window.closeDetailModal === "function") {
        try { window.closeDetailModal(); ensurePageScrollUnlocked(); return true; } catch (e) {}
      }
      if (top.id && typeof window.closeModal === "function") {
        try { window.closeModal(top.id); ensurePageScrollUnlocked(); return true; } catch (e) {}
      }
      if (typeof window.closeModals === "function") {
        try { window.closeModals(); ensurePageScrollUnlocked(); return true; } catch (e) {}
      }
      top.classList.remove("active", "show", "is-active", "is-open");
      ensurePageScrollUnlocked();
      return true;
    }

    if (currentPageFile() === "clans.html" && closeClanDashboardIfOpen()) return true;
    return false;
  };

  function initLightweightDockSync() {
    if (!isInShell || !isMobileNative) return;
    const page = currentPageFile();
    if (!PRIMARY_DOCK_PAGES.has(page)) return;

    let lastHidden = false;
    const sync = () => {
      const ae = document.activeElement;
      const kbOpen = Boolean(ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && !ae.readOnly && !ae.disabled && !["checkbox", "radio", "range", "button", "submit"].includes(String(ae.type || "").toLowerCase()));
      const modalOpen = document.body.classList.contains("modal-open");
      const hidden = kbOpen || modalOpen;
      if (hidden !== lastHidden) {
        lastHidden = hidden;
        window.parent.postMessage({ type: "TX_OVERLAY_STATE", hidden }, window.location.origin);
      }
    };

    new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    document.addEventListener("focusin", sync, true);
    document.addEventListener("focusout", () => setTimeout(sync, 120), true);
  }

  // =========================================================================
  // 8. UNIVERSAL HTTPS SHARE SANITIZER, NAVIGATION & GAME LAUNCHER
  // =========================================================================
  function normalizePublicShareStr(val) {
    if (typeof val !== "string") return val;
    let out = val
      .replace(/https?:\/\/app\.tournyx\.in/gi, PUBLIC_ORIGIN)
      .replace(/capacitor:\/\/app\.tournyx\.in/gi, PUBLIC_ORIGIN)
      .replace(/https?:\/\/tauri\.localhost/gi, PUBLIC_ORIGIN);

    out = out.replace(/intent:\/\/open\?page=([^#\s]+)#Intent;[^\s]*end/gi, (_, encPage) => {
      try { return `${PUBLIC_ORIGIN}/${decodeURIComponent(encPage).replace(/^\/+/, "").replace(/\.html(?=\?|$)/i, "")}`; }
      catch (e) { return PUBLIC_ORIGIN; }
    });

    out = out.replace(/(?:tournyx|in\.tournyx\.app):\/\/([^\s]+)/gi, (_, tail) => {
      const cleaned = String(tail || "").replace(/^open\?page=/i, "").replace(/^\/+/, "");
      try { return `${PUBLIC_ORIGIN}/${decodeURIComponent(cleaned).replace(/\.html(?=\?|$)/i, "")}`; }
      catch (e) { return `${PUBLIC_ORIGIN}/${cleaned}`; }
    });

    return out.replace(/(?:\n|\r\n)?[^\n]*Tournyx App:\s*https:\/\/tournyx\.in\/[^\s]+/gi, "").trim();
  }

  if (navigator.share && !navigator.__txShareWrapped) {
    const origShare = navigator.share.bind(navigator);
    navigator.share = function(data) {
      const clean = Object.assign({}, data || {});
      if (clean.url) clean.url = normalizePublicShareStr(clean.url);
      if (clean.text) clean.text = normalizePublicShareStr(clean.text);
      return origShare(clean);
    };
    navigator.__txShareWrapped = true;
  }
  if (navigator.clipboard?.writeText && !navigator.clipboard.__txClipWrapped) {
    const origWrite = navigator.clipboard.writeText.bind(navigator.clipboard);
    navigator.clipboard.writeText = (text) => origWrite(normalizePublicShareStr(text));
    navigator.clipboard.__txClipWrapped = true;
  }

  function sanitizeWhatsAppShareUrl(rawUrl) {
    if (!/whatsapp\.com\/send|wa\.me\//i.test(String(rawUrl || ""))) return rawUrl;
    try {
      const u = new URL(rawUrl);
      const txt = u.searchParams.get("text");
      if (txt) { u.searchParams.set("text", normalizePublicShareStr(txt)); return u.toString(); }
    } catch (e) {}
    return rawUrl;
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
    if (roomId) { try { navigator.clipboard?.writeText?.(roomId); } catch (e) {} }
    if (roomPass && androidBridge?.pinRoomPassword && safeStorageGet("tournyx_room_pin_60s") !== "false") {
      try { androidBridge.pinRoomPassword(game, roomId, roomPass, slotLabel); } catch (e) {}
    }

    const g = game.toLowerCase();
    let pkgKey = "freefiremax", scheme = "freefiremax://";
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
        launched = Boolean(androidBridge.launchGamePackage(pkgKey === "freefiremax" ? GAME_PACKAGES.freefire : GAME_PACKAGES.freefiremax));
      }
      if (launched) {
        emitShellToast(`Launching ${game} • Room ID copied & Pass pinned 60s`);
        return true;
      }
    }

    try { window.location.href = scheme; } catch (e) {}
    emitShellToast(`Room ID (${roomId}) copied! Open ${game}.`);
    return false;
  }

  // =========================================================================
  // 9. DESKTOP COMMAND PALETTE, DRAWER VERSION CARD & GLOBAL API
  // =========================================================================
  function toggleCommandPalette(forceOpen) {
    let pal = document.getElementById("tx-cmd-palette");
    if (!pal) {
      pal = document.createElement("div");
      pal.id = "tx-cmd-palette";
      pal.innerHTML = `
        <div class="tx-native-dialog" style="max-width:520px;">
          <div style="padding:14px 16px;border-bottom:1px solid rgba(255,255,255,0.12);display:flex;align-items:center;gap:10px;">
            <i class="fa-solid fa-magnifying-glass" style="color:#38BDF8;font-size:13px;"></i>
            <input id="txCmdInput" type="text" placeholder="Jump to any Tournyx screen..." style="flex:1;background:transparent;border:none;outline:none;color:#FFFFFF;font-size:14px;">
            <span style="font-family:JetBrains Mono,monospace;font-size:10px;color:#64748B;padding:2px 6px;border-radius:6px;border:1px solid rgba(255,255,255,0.14);">ESC</span>
          </div>
          <div id="txCmdList" style="max-height:340px;overflow-y:auto;padding:8px;display:flex;flex-direction:column;gap:4px;"></div>
        </div>`;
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
      inp.value = ""; renderCmdList(""); setTimeout(() => inp.focus(), 25);
    }
  }

  function renderCmdList(q) {
    const list = document.getElementById("txCmdList");
    if (!list) return;
    const needle = String(q || "").trim().toLowerCase();
    const rows = DESKTOP_SIDEBAR_ITEMS.filter((r) => !needle || r.label.toLowerCase().includes(needle));
    list.innerHTML = rows.map((r) => `
      <button type="button" data-cmd-href="${escapeHtml(r.href)}" style="width:100%;text-align:left;padding:10px 12px;border-radius:12px;border:none;background:transparent;color:#FFFFFF;display:flex;align-items:center;gap:12px;cursor:pointer;">
        <i class="fa-solid ${escapeHtml(r.icon)}" style="width:20px;text-align:center;color:#38BDF8;"></i>
        <div style="min-width:0;flex:1;font-size:13px;font-weight:700;">${escapeHtml(r.label)}</div>
      </button>`).join("") || '<div style="padding:18px;text-align:center;font-size:12px;color:#94A3B8;">No matching screens</div>';

    list.querySelectorAll("button[data-cmd-href]").forEach((btn) => {
      btn.addEventListener("click", () => {
        toggleCommandPalette(false);
        if (isNative) performSmoothNavigate(btn.dataset.cmdHref);
        else window.location.href = btn.dataset.cmdHref;
      });
    });
  }

  function injectDrawerMetaCard() {
    if (currentPageFile() === "login.html") return;
    [document.getElementById("commandDrawer"), document.querySelector(".command-drawer")].filter(Boolean).forEach((box) => {
      if (box.querySelector("[data-tx-meta-card='1']")) return;
      const card = document.createElement("div");
      card.className = "tx-drawer-meta-card";
      card.setAttribute("data-tx-meta-card", "1");
      card.innerHTML = `
        <div class="tx-drawer-meta-row">
          <div style="font-size:11.5px;font-weight:800;color:#FFFFFF;">Tournyx v${escapeHtml(APP_VERSION)}</div>
          <button type="button" class="tx-drawer-gfx-btn" data-tx-gfx-toggle="1" data-tx-gfx-label="1">${escapeHtml(getGraphicsBadgeText())}</button>
        </div>`;
      card.querySelector("[data-tx-gfx-toggle]")?.addEventListener("click", (e) => { e.stopPropagation(); cycleGraphicsMode(); });
      (box.querySelector(".overflow-y-auto, nav") || box).appendChild(card);
    });
  }

  window.TournyxNative = {
    version: APP_VERSION,
    isNative, isCapacitor, isTauri, isAppleNative, isInShell, platform,
    loader: TournyxLoader,
    haptic: doNativeHaptic,
    signOut: triggerAtomicSignOut,
    ensureScrollUnlocked: ensurePageScrollUnlocked,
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
      if (isInShell) window.parent.postMessage({ type: "TX_OVERLAY_STATE", hidden: Boolean(hidden) }, window.location.origin);
    },
    shareUniversal(payload = {}) {
      if (shellApi?.shareUniversal) return shellApi.shareUniversal(payload);
      const cleanUrl = normalizePublicShareStr(payload.url || `${PUBLIC_ORIGIN}/${currentPageFile()}`);
      const cleanText = normalizePublicShareStr(payload.text || "Join me on Tournyx Esports!");
      if (navigator.share) return navigator.share({ title: payload.title || "Tournyx Esports", text: cleanText, url: cleanUrl }).catch(() => false);
      return navigator.clipboard?.writeText(`${cleanText}\n\n👉 ${cleanUrl}`).then(() => { emitShellToast("Clickable link copied!"); return true; }).catch(() => false);
    },
    notifyClanVoiceRoom(payload) { if (isInShell) window.parent.postMessage({ type: "TX_CLAN_VOICE_CREATED", payload }, window.location.origin); },
    startTour() { if (isInShell) window.parent.postMessage({ type: "TX_START_TOUR" }, window.location.origin); },
    isLowDataMode,
    unlockUI: unlockFrozenVoiceUI,
    cycleGraphicsMode,
    notifyWelcomeBack: dispatchWelcomeBackNotification,
    setLowData(enabled) {
      safeStorageSet("tournyx_low_data", enabled ? "1" : "0");
      emitShellToast(enabled ? "Low-Data Saver ON" : "Low-Data Saver OFF", { warn: Boolean(enabled), key: "low_data_t" });
    },
    setPerfTier(tier, isAuto = false) {
      if (!isAuto && !["ultra", "balanced", "lite"].includes(tier)) return;
      const resolved = isAuto ? detectHardwareTierAuto() : tier;
      safeStorageSet("tournyx_perf_auto", isAuto ? "1" : "0");
      safeStorageSet("tournyx_perf_tier", resolved);
      syncPerfTier(resolved, isAuto);
      shellApi?.setPerfTier?.(resolved, isAuto);
    },
    syncMatches(matches) { if (Array.isArray(matches)) safeStorageSet("tournyx_offline_matches_v10", JSON.stringify(matches.slice(0, 25))); },
    launchGame: launchGameNative,
    openOfflineVault() { if (isInShell) window.parent.postMessage({ type: "TX_OPEN_VAULT" }, window.location.origin); },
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
      if (platform === "android" && androidBridge?.openExternalUrl) { androidBridge.openExternalUrl(url); return; }
      if (isCapacitor && capObj?.Plugins?.Browser?.open) { capObj.Plugins.Browser.open({ url, toolbarColor: "#000000" }).catch(() => window.open(url, "_blank", "noopener,noreferrer")); return; }
      if (isTauri && (window.__TAURI_INTERNALS__ || topWin.__TAURI_INTERNALS__)?.invoke) {
        (window.__TAURI_INTERNALS__ || topWin.__TAURI_INTERNALS__).invoke("plugin:opener|open_url", { url }).catch(() => window.open(url, "_blank", "noopener,noreferrer"));
        return;
      }
      window.open(url, "_blank", "noopener,noreferrer");
    },
    navigate(href) { performSmoothNavigate(href); },
    openCommandPalette() { toggleCommandPalette(true); }
  };

  // =========================================================================
  // 10. CLEAN LINK INTERCEPTOR & LIGHTWEIGHT BOOT (ZERO SCROLL HIJACKERS)
  // =========================================================================
  if (!isNative && !isInShell) {
    window.addEventListener("DOMContentLoaded", () => {
      bindVoiceDocksOnce();
      injectDrawerMetaCard();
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
      const m = rawHref.match(/^data:([^;]+);/i);
      window.TournyxNative.saveFile(anchor.getAttribute("download") || "Tournyx_Document.png", rawHref, m?.[1] || "image/png");
      return;
    }

    if (/^(intent:|upi:|tez:|phonepe:|paytmmp:|bhim:|freefiremax:|freefireth:|pubg:|cod:|riotclient:|whatsapp:)/i.test(rawHref)) return;

    // Reels deep-link handoff inside Home
    if (currentPageFile() === "index.html" && (/\/reels|reels\.html/i.test(rawHref))) {
      const idMatch = rawHref.match(/[?&]id=([^&#]+)/i);
      e.preventDefault();
      if (idMatch?.[1] && shellApi?.openReel) shellApi.openReel(decodeURIComponent(idMatch[1]));
      else performSmoothNavigate(idMatch?.[1] ? `reels.html?id=${idMatch[1]}` : "reels.html");
      return;
    }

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

  function bootNativePage() {
    const page = currentPageFile();
    const slug = page.replace(/\.html$/i, "").replace(/[^a-z0-9_-]/gi, "");
    document.body.classList.add("is-native-app", `platform-${platform}`, `tx-page-${slug}`);
    if (isMobileNative && PRIMARY_DOCK_PAGES.has(page)) document.body.classList.add("tx-has-dock");
    else if (isMobileNative && page !== "login.html") document.body.classList.add("tx-subpage-locked");

    if (isInShell) {
      requestAnimationFrame(() => {
        try { window.parent.postMessage({ type: "TX_PAGE_READY", page }, window.location.origin); } catch (e) {}
      });
    }

    ensurePageScrollUnlocked();
    bindVoiceDocksOnce();
    setTimeout(bindVoiceDocksOnce, 700);
    injectDrawerMetaCard();
    initSecurePaymentEnvironment();
    initLightweightDockSync();
    initLightweightVideoHeal();

    if (page === "login.html") {
      document.querySelectorAll("#splashScreen, #introSplash, #bootSplash, #preloader").forEach((el) => el.classList.add("tx-login-intro-hidden"));
    }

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

    setTimeout(maybeDispatchWelcome, 2500);
  }

  if (document.readyState === "loading") {
    window.addEventListener("DOMContentLoaded", bootNativePage, { once: true });
  } else {
    bootNativePage();
  }
})();
