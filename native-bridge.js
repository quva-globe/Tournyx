/* =========================================================================
   TOURNYX ESPORTS — NATIVE BRIDGE v11.3.2 (CAPACITOR 6 + TAURI 2 + WEB)
   - Auto-injects native-app-shell.css into every child page (zero unstyled PTR/footer/blur)
   - Strict Trusted-Tap-Only Haptics Guard (zero phantom vibrations)
   - Fullscreen OAuth Verifying Loader on login.html return (no silent freeze)
   - Complete Overlay & Tournament Detail Detection (auto-hides dock cleanly)
   - Non-Destructive Top Pull-to-Refresh + Scroll-Hide Dock + Drawer Meta Card
   - Clean Universal HTTPS Sharing + Android-Safe ArrayBuffer/XHR Media Uploader
   ========================================================================= */
(() => {
  "use strict";

  if (window.__TX_NATIVE_BRIDGE_BOOTED__) return;
  window.__TX_NATIVE_BRIDGE_BOOTED__ = true;

  const BRIDGE_VERSION = "11.3.2";
  const BUILD_CODE = 1132;
  const PUBLIC_ORIGIN = "https://tournyx.in";

  const INTERNAL_PAGES = new Set([
    "index", "explore", "matches", "reels", "clans", "tournament",
    "resolve", "tickets", "withdraw", "redeem", "download", "profile",
    "login", "giveaway", "offer", "refer", "premium", "settings",
    "notifications", "support", "help", "about", "contact", "feedback",
    "leaderboard", "blogs", "discord", "instagram", "youtube",
    "privacy", "terms", "refund", "globe-support", "maintenance",
    "organizer", "roster", "boosttournaments"
  ]);

  const OVERLAY_SELECTORS = [
    "#tourneyDetailModal.active",
    ".tourney-detail-overlay.active",
    ".cmd-modal-overlay.active",
    ".sheet-overlay.active",
    ".modal-overlay.active",
    ".modal.active",
    ".modal.show",
    ".auth-popup-overlay.active",
    "#commandDrawer.active",
    ".command-drawer.active",
    "#tx-yt-player-overlay.is-active",
    "#voiceRoomModal.active",
    "#clanVoiceModal.active",
    "#appOnboardingStage.is-open",
    "#arenaWarpOverlay.is-active",
    "#tx-oauth-verifying-overlay.is-active"
  ].join(", ");

  const MEDIA_MIME_MAP = {
    mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime",
    webm: "video/webm", mkv: "video/x-matroska", "3gp": "video/3gpp",
    avi: "video/x-msvideo", ts: "video/mp2t", mpeg: "video/mpeg",
    jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png",
    webp: "image/webp", gif: "image/gif", avif: "image/avif",
    pdf: "application/pdf"
  };

  let inShellFrame = false;
  try { inShellFrame = window.self !== window.top; } catch (e) { inShellFrame = true; }

  function getTopWindow() {
    try { return inShellFrame && window.parent ? window.parent : window; } catch (e) { return window; }
  }

  function getAndroidBridge() {
    try { return window.TournyxAndroidBridge || window.top?.TournyxAndroidBridge || null; } catch (e) { return null; }
  }

  function getCapacitor() {
    try { return window.Capacitor || window.top?.Capacitor || null; } catch (e) { return null; }
  }

  function getTauriInternals() {
    try { return window.__TAURI_INTERNALS__ || window.top?.__TAURI_INTERNALS__ || null; } catch (e) { return null; }
  }

  function getShellApi() {
    try { return window.top?.TournyxShell || window.parent?.TournyxShell || null; } catch (e) { return null; }
  }

  const cap = getCapacitor();
  const isCapacitor = Boolean(cap?.isNativePlatform?.());
  const isTauri = Boolean(getTauriInternals() || window.__TAURI__ || window.top?.__TAURI__);
  const qsRaw = window.location.search || "";
  const isNative = Boolean(
    window.__TX_IS_DEDICATED_APP ||
    inShellFrame ||
    isCapacitor ||
    isTauri ||
    getAndroidBridge() ||
    qsRaw.indexOf("native=1") !== -1 ||
    qsRaw.indexOf("app=1") !== -1 ||
    /TournyxApp|Capacitor|Tauri/i.test(navigator.userAgent || "")
  );

  const platform = isCapacitor
    ? String(cap.getPlatform?.() || "android").toLowerCase()
    : (isTauri
      ? (/Mac/i.test(navigator.userAgent) ? "macos" : "windows")
      : (getAndroidBridge()
        ? "android"
        : (/Android/i.test(navigator.userAgent)
          ? "android"
          : (/iPhone|iPad|iPod/i.test(navigator.userAgent) ? "ios" : "web"))));

  function getCurrentPageFile() {
    const seg = (window.location.pathname || "").replace(/\/+$/, "").split("/").pop() || "index.html";
    const lower = seg.toLowerCase();
    return lower.includes(".") ? lower : `${lower}.html`;
  }

  const pageFile = getCurrentPageFile();
  const pageSlug = pageFile.replace(/\.html$/i, "");
  const isLoginPage = pageSlug === "login";
  const isReelsPage = pageSlug === "reels";

  // =========================================================================
  // 1. SYNCHRONOUS SHELL CSS AUTO-INJECTOR & PRE-PAINT DOM FLAGS
  //    Fixes unstyled PTR pill, visible web footer, glitched drawer & Android blur
  // =========================================================================
  function ensureNativeShellStylesheet() {
    if (!isNative) return;
    const doc = document;
    const head = doc.head || doc.documentElement;
    if (!head) return;

    const alreadyLinked = Array.from(doc.querySelectorAll('link[rel="stylesheet"]')).some((l) =>
      String(l.getAttribute("href") || "").toLowerCase().includes("native-app-shell.css")
    );
    if (alreadyLinked) return;

    const link = doc.createElement("link");
    link.rel = "stylesheet";
    link.id = "tx-auto-shell-css";
    link.href = "vendor/native-app-shell.css";
    link.onerror = function() {
      this.onerror = null;
      this.href = "styles/native-app-shell.css";
    };
    head.appendChild(link);
  }

  function applyRootNativeClasses() {
    const html = document.documentElement;
    if (!isNative) return;
    window.__TX_IS_DEDICATED_APP = true;
    html.classList.add("is-native-app");
    html.dataset.txNative = "true";
    html.dataset.txPlatform = platform;

    const applyBody = () => {
      if (!document.body) return;
      document.body.classList.add("is-native-app", `platform-${platform}`, `tx-page-${pageSlug}`);
      if (!isLoginPage && !isReelsPage) {
        document.body.classList.add("tx-has-dock");
      }
      if (isLoginPage) {
        document.documentElement.classList.add("tx-auth-locked");
        document.body.classList.add("tx-auth-locked");
      }
    };

    if (document.body) applyBody();
    else document.addEventListener("DOMContentLoaded", applyBody, { once: true });
  }

  ensureNativeShellStylesheet();
  applyRootNativeClasses();

  // =========================================================================
  // 2. STRICT TRUSTED-TAP-ONLY HAPTICS GUARD (ZERO PHANTOM VIBRATIONS)
  // =========================================================================
  let lastTrustedTapAt = 0;
  let lastVibrateAt = 0;

  function recordTrustedTap(e) {
    if (e && e.isTrusted) lastTrustedTapAt = Date.now();
  }
  window.addEventListener("pointerdown", recordTrustedTap, { capture: true, passive: true });
  window.addEventListener("touchstart", recordTrustedTap, { capture: true, passive: true });

  function canFireHapticNow() {
    if (document.hidden) return false;
    if (document.documentElement.getAttribute("data-perf-tier") === "lite") return false;
    if (localStorage.getItem("tournyx_haptics") === "false") return false;
    const now = Date.now();
    if (now - lastTrustedTapAt > 190) return false;
    if (now - lastVibrateAt < 240) return false;
    lastVibrateAt = now;
    return true;
  }

  const rawNativeVibrate = typeof navigator.vibrate === "function" ? navigator.vibrate.bind(navigator) : null;
  if (rawNativeVibrate) {
    try {
      navigator.vibrate = function(pattern) {
        if (!canFireHapticNow()) return false;
        const clamped = Array.isArray(pattern) ? [Math.min(18, Number(pattern[0]) || 8)] : Math.min(18, Number(pattern) || 8);
        return rawNativeVibrate(clamped);
      };
    } catch (e) {}
  }

  function doHaptic(style = "light") {
    if (!canFireHapticNow()) return;
    try {
      if (isCapacitor && cap?.Plugins?.Haptics?.impact) {
        cap.Plugins.Haptics.impact({ style: style === "heavy" ? "MEDIUM" : "LIGHT" });
        return;
      }
      if (rawNativeVibrate) rawNativeVibrate(style === "heavy" ? 14 : 7);
    } catch (e) {}
  }

  // =========================================================================
  // 3. SHELL MESSAGING, LOGIN AUTH-LOCK & INSTANT OAUTH VERIFYING LOADER
  // =========================================================================
  function postToShell(payload) {
    if (!inShellFrame || !payload) return false;
    try {
      window.parent.postMessage(payload, window.location.origin);
      return true;
    } catch (e) {
      try {
        window.parent.postMessage(payload, "*");
        return true;
      } catch (err) { return false; }
    }
  }

  if (isLoginPage && isNative) {
    postToShell({ type: "TX_AUTH_SCREEN_ACTIVE", active: true });
  }

  let oauthOverlayWatchdog = null;

  function showOAuthVerifyingOverlay(subtitle = "Completing secure sign-in...") {
    if (document.getElementById("tx-oauth-verifying-overlay")) return;
    const create = () => {
      if (document.getElementById("tx-oauth-verifying-overlay")) return;
      const el = document.createElement("div");
      el.id = "tx-oauth-verifying-overlay";
      el.className = "is-active";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      el.style.cssText = [
        "position:fixed", "inset:0", "z-index:99990",
        "background:radial-gradient(circle at 50% 42%, rgba(56,189,248,0.16), #050508 68%)",
        "display:flex", "flex-direction:column", "align-items:center", "justify-content:center",
        "padding:24px", "text-align:center", "color:#F8FAFC"
      ].join(";");
      el.innerHTML = `
        <div style="width:84px;height:84px;margin-bottom:18px;display:flex;align-items:center;justify-content:center;">
          <img src="logo-transparent.png" onerror="this.onerror=null;this.src='favicon.png'" alt="Tournyx" style="width:76px;height:76px;object-fit:contain;">
        </div>
        <div style="width:30px;height:30px;border-radius:9999px;border:3px solid rgba(255,255,255,0.14);border-top-color:#38BDF8;border-right-color:#8B5CF6;animation:txPtrSpin 0.72s linear infinite;margin-bottom:14px;"></div>
        <div style="font-family:Orbitron,sans-serif;font-size:15px;font-weight:900;letter-spacing:0.12em;color:#FFFFFF;margin-bottom:6px;">VERIFYING SIGN-IN</div>
        <div id="txOAuthVerifyingSub" style="font-family:Inter,sans-serif;font-size:12.5px;color:#94A3B8;max-width:280px;line-height:1.45;"></div>
      `;
      el.querySelector("#txOAuthVerifyingSub").textContent = subtitle;
      document.body.appendChild(el);
      postToShell({ type: "TX_OVERLAY_STATE", hidden: true });
    };

    if (document.body) create();
    else document.addEventListener("DOMContentLoaded", create, { once: true });

    clearTimeout(oauthOverlayWatchdog);
    oauthOverlayWatchdog = setTimeout(() => {
      hideOAuthVerifyingOverlay();
    }, 15000);
  }

  function hideOAuthVerifyingOverlay() {
    clearTimeout(oauthOverlayWatchdog);
    const el = document.getElementById("tx-oauth-verifying-overlay");
    if (el) el.remove();
  }

  // Immediately show verifying loader on OAuth callback return so login.html never appears frozen
  if (isLoginPage) {
    const qp = new URLSearchParams(window.location.search || "");
    const hash = window.location.hash || "";
    const isOAuthCallback = Boolean(
      qp.get("code") ||
      qp.get("native_oauth") === "1" ||
      hash.includes("access_token=")
    );
    if (isOAuthCallback && !hash.includes("error_description=")) {
      showOAuthVerifyingOverlay("Syncing your verified account with Tournyx Arena...");
    }
  }

  // =========================================================================
  // 4. URL NORMALIZATION, RECURSION-FREE EXTERNAL LINKS & UNIVERSAL SHARING
  // =========================================================================
  function resolveInternalPage(rawHref) {
    const s = String(rawHref || "").trim();
    if (!s || s.startsWith("#") || s.startsWith("javascript:")) return null;
    if (/^(upi|tez|phonepe|paytmmp|bhim|whatsapp|tel|mailto|freefiremax|freefireth|pubg|cod):/i.test(s)) return null;

    let candidate = s;
    try {
      if (/^(in\.tournyx\.app|tournyx):\/\//i.test(s)) {
        const u = new URL(s);
        const pageParam = u.searchParams.get("page") || (s.toLowerCase().startsWith("tournyx://") ? u.hostname : u.pathname.replace(/^\/+/, "")) || "index.html";
        u.searchParams.delete("page");
        const rest = u.searchParams.toString();
        candidate = pageParam + (rest ? (pageParam.includes("?") ? "&" : "?") + rest : "") + (u.hash || "");
      } else if (/^https?:\/\//i.test(s)) {
        const u = new URL(s);
        const host = u.hostname.toLowerCase();
        if (host !== "tournyx.in" && host !== "www.tournyx.in" && host !== "app.tournyx.in" && host !== "localhost" && host !== "tauri.localhost") {
          return null;
        }
        candidate = u.pathname + u.search + u.hash;
      }
    } catch (e) { return null; }

    if (candidate === "/" || candidate === "") return "index.html";
    const m = candidate.match(/^\/?([A-Za-z0-9_-]+)(?:\.html)?(\?[^#]*)?(#.*)?$/i);
    if (m && INTERNAL_PAGES.has(m[1].toLowerCase())) {
      return `${m[1].toLowerCase()}.html${m[2] || ""}${m[3] || ""}`;
    }
    return null;
  }

  function toCleanUniversalUrl(rawUrlOrPage) {
    const raw = String(rawUrlOrPage || `${pageFile}${window.location.search || ""}`).trim();
    if (/^https:\/\/(www\.)?tournyx\.in\//i.test(raw)) return raw;
    const internal = resolveInternalPage(raw);
    if (internal) return `${PUBLIC_ORIGIN}/${internal.replace(/^\/+/, "")}`;
    if (/^https?:\/\//i.test(raw)) return raw;
    return `${PUBLIC_ORIGIN}/${pageFile}`;
  }

  function sanitizeShareText(rawText) {
    return String(rawText || "")
      .replace(/(?:tournyx:\/\/|in\.tournyx\.app:\/\/|intent:\/\/)[^\s]+/gi, "")
      .replace(/\s{2,}/g, " ")
      .trim();
  }

  // Zero-Recursion External URL Opener
  async function openExternal(url) {
    const clean = String(url || "").trim();
    if (!clean) return false;

    // Rewrite broken raw tournyx:// or intent:// links inside WhatsApp share URLs
    let finalUrl = clean;
    if (/^https?:\/\/(wa\.me|api\.whatsapp\.com)\//i.test(clean)) {
      try {
        const u = new URL(clean);
        const txt = u.searchParams.get("text");
        if (txt && /(tournyx:\/\/|in\.tournyx\.app:\/\/|intent:\/\/)/i.test(txt)) {
          u.searchParams.set("text", sanitizeShareText(txt));
          finalUrl = u.toString();
        }
      } catch (e) {}
    }

    if (!/^(https?:|mailto:|tel:|whatsapp:|upi:|tez:|phonepe:|paytmmp:|bhim:)/i.test(finalUrl)) return false;

    const shell = getShellApi();
    if (shell?.openExternalUrl && /^https?:/i.test(finalUrl)) {
      return shell.openExternalUrl(finalUrl);
    }

    const ab = getAndroidBridge();
    if (ab?.openExternalUrl && /^https?:/i.test(finalUrl)) {
      try { ab.openExternalUrl(finalUrl); return true; } catch (e) {}
    }

    if (isCapacitor && cap?.Plugins?.Browser?.open && /^https?:/i.test(finalUrl)) {
      try { await cap.Plugins.Browser.open({ url: finalUrl, toolbarColor: "#050508" }); return true; } catch (e) {}
    }

    const tauri = getTauriInternals();
    if (tauri?.invoke && /^https?:/i.test(finalUrl)) {
      try { await tauri.invoke("plugin:opener|open_url", { url: finalUrl }); return true; } catch (e) {}
    }

    window.open(finalUrl, "_blank", "noopener,noreferrer");
    return true;
  }

  async function shareUniversal(payload = {}) {
    const cleanUrl = toCleanUniversalUrl(payload.url || payload.page || `${pageFile}${window.location.search || ""}`);
    const title = String(payload.title || document.title || "Tournyx Esports India").trim();
    const text = sanitizeShareText(payload.text || "Join me on Tournyx Esports India!");

    const shell = getShellApi();
    if (shell?.shareUniversal) {
      return shell.shareUniversal({ title, text, url: cleanUrl });
    }
    if (inShellFrame) {
      postToShell({ type: "TX_SHARE", title, text, url: cleanUrl });
      return true;
    }

    try {
      if (rawNavigatorShare) {
        await rawNavigatorShare({ title, text, url: cleanUrl });
        return true;
      }
    } catch (e) {
      if (String(e?.name || "").includes("Abort")) return false;
    }

    try {
      const copyBody = text ? `${text}\n\n👉 ${cleanUrl}` : cleanUrl;
      await navigator.clipboard.writeText(copyBody);
      showToast("Clickable link copied!");
      return true;
    } catch (e) { return false; }
  }

  // Wrap navigator.share so legacy page calls never leak broken tournyx:// or intent:// links
  const rawNavigatorShare = typeof navigator.share === "function" ? navigator.share.bind(navigator) : null;
  if (isNative) {
    try {
      navigator.share = function(data = {}) {
        const cleanUrl = data?.url ? toCleanUniversalUrl(data.url) : toCleanUniversalUrl();
        const cleanText = sanitizeShareText(data?.text || "");
        return shareUniversal({
          title: data?.title || "Tournyx Esports",
          text: cleanText,
          url: cleanUrl
        });
      };
    } catch (e) {}
  }

  // =========================================================================
  // 5. ANDROID-SAFE MEDIA UPLOAD ENGINE (FIXES "FAILED TO FETCH" IN WEBVIEW)
  // =========================================================================
  function resolveMime(file, fallback = "application/octet-stream") {
    if (file?.type && file.type.includes("/")) return file.type;
    const ext = String(file?.name || "").toLowerCase().split(".").pop() || "";
    return MEDIA_MIME_MAP[ext] || fallback;
  }

  async function prepareUploadBlob(file, fallbackMime = "video/mp4") {
    const mime = resolveMime(file, fallbackMime);
    if (!(file instanceof Blob)) return { blob: file, mime };
    try {
      const buf = await file.arrayBuffer();
      return { blob: new Blob([buf], { type: mime }), mime };
    } catch (e) {
      return { blob: file, mime };
    }
  }

  function uploadFileSafe(url, blobOrFile, headers = {}, onProgress = null) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", url, true);
      Object.entries(headers || {}).forEach(([k, v]) => {
        if (v !== undefined && v !== null) xhr.setRequestHeader(k, String(v));
      });
      if (xhr.upload && typeof onProgress === "function") {
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable && ev.total > 0) {
            onProgress(Math.min(100, Math.round((ev.loaded / ev.total) * 100)));
          }
        };
      }
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) resolve({ status: xhr.status, response: xhr.responseText });
        else reject(new Error(`Upload failed (HTTP ${xhr.status})`));
      };
      xhr.onerror = () => reject(new Error("Network interrupted during upload. Check connection and retry."));
      xhr.ontimeout = () => reject(new Error("Upload timed out. Try again on a stronger connection."));
      xhr.timeout = 180000;
      xhr.send(blobOrFile);
    });
  }

  function showToast(message, opts = {}) {
    if (inShellFrame) {
      postToShell({ type: "TX_TOAST", message: String(message || ""), opts });
      return;
    }
    const shell = getShellApi();
    if (shell?.showToast) shell.showToast(String(message || ""), opts);
  }
/* === END PART 1 OF 2 — PASTE PART 2 DIRECTLY BELOW THIS LINE === */
  // =========================================================================
  // 6. 0ms SHELL NAVIGATION & INTERNAL / EXTERNAL LINK INTERCEPTOR
  // =========================================================================
  function navigate(href, options = {}) {
    const raw = String(href || "").trim();
    if (!raw) return false;

    const internal = resolveInternalPage(raw);
    if (internal) {
      if (inShellFrame) {
        postToShell({ type: "TX_NAVIGATE", href: internal, options });
        return true;
      }
      const shell = getShellApi();
      if (shell?.navigate) {
        shell.navigate(internal, options);
        return true;
      }
      window.location.href = internal;
      return true;
    }

    if (/^(https?:|mailto:|tel:|whatsapp:|upi:|tez:|phonepe:|paytmmp:|bhim:)/i.test(raw)) {
      return openExternal(raw);
    }
    return false;
  }

  // Intercept raw window.open so wa.me share calls never leak tournyx:// or intent:// links
  const rawWindowOpen = typeof window.open === "function" ? window.open.bind(window) : null;
  if (isNative && rawWindowOpen) {
    try {
      window.open = function(url, target, features) {
        const s = String(url || "").trim();
        if (s && /^https?:\/\/(wa\.me|api\.whatsapp\.com)\//i.test(s)) {
          openExternal(s);
          return null;
        }
        return rawWindowOpen(url, target, features);
      };
    } catch (e) {}
  }

  function initLinkInterceptor() {
    if (!isNative || !inShellFrame) return;

    document.addEventListener("click", (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = e.target.closest("a[href]");
      if (!anchor) return;
      if (anchor.hasAttribute("download") || anchor.dataset.txNativeBypass === "1") return;

      const rawHref = (anchor.getAttribute("href") || "").trim();
      if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("javascript:")) return;

      if (/^https?:\/\/(wa\.me|api\.whatsapp\.com)\//i.test(rawHref)) {
        e.preventDefault();
        openExternal(rawHref);
        return;
      }

      if (anchor.target === "_blank") {
        const internalBlank = resolveInternalPage(rawHref);
        if (!internalBlank && /^https?:/i.test(rawHref)) {
          e.preventDefault();
          openExternal(rawHref);
        }
        return;
      }

      const internal = resolveInternalPage(rawHref);
      if (internal) {
        e.preventDefault();
        navigate(internal);
        return;
      }

      if (/^https?:/i.test(rawHref)) {
        e.preventDefault();
        openExternal(rawHref);
      }
    }, true);
  }

  // =========================================================================
  // 7. COMPLETE OVERLAY & TOURNAMENT DETAIL DETECTION (AUTO-HIDES BOTTOM DOCK)
  // =========================================================================
  let lastReportedOverlayState = false;
  let overlayCheckScheduled = false;

  function isElementActuallyVisible(el) {
    if (!el || !el.isConnected) return false;
    const st = window.getComputedStyle(el);
    if (!st || st.display === "none" || st.visibility === "hidden" || parseFloat(st.opacity) === 0) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 12 && rect.height > 12;
  }

  function hasAnyBlockingOverlayOpen() {
    if (isLoginPage) return true;

    const known = document.querySelectorAll(OVERLAY_SELECTORS);
    for (let i = 0; i < known.length; i++) {
      if (isElementActuallyVisible(known[i])) return true;
    }

    // Fallback check for fullscreen modals/sheets opened with inline style or Tailwind classes
    if (document.body?.classList.contains("modal-open")) return true;

    const vw = window.innerWidth || 360;
    const vh = window.innerHeight || 640;
    const candidates = document.querySelectorAll('[role="dialog"], [aria-modal="true"], .fixed.inset-0');
    for (let i = 0; i < candidates.length; i++) {
      const el = candidates[i];
      if (!el || el.id === "tx-ptr-pill" || el.id === "toast" || el.id === "tx-desktop-sidebar") continue;
      if (el.tagName === "VIDEO" || el.tagName === "CANVAS" || el.classList.contains("reels-ambient-bg")) continue;
      const st = window.getComputedStyle(el);
      if (st.position !== "fixed" || st.display === "none" || st.visibility === "hidden" || parseFloat(st.opacity) < 0.05) continue;
      if (st.pointerEvents === "none") continue;
      const z = parseInt(st.zIndex, 10) || 0;
      if (z < 30) continue;
      const r = el.getBoundingClientRect();
      if (r.width >= vw * 0.72 && r.height >= vh * 0.45) return true;
    }
    return false;
  }

  function syncOverlayStateToShell(force = false) {
    if (!isNative || !inShellFrame) return;
    const hidden = hasAnyBlockingOverlayOpen();
    if (!force && hidden === lastReportedOverlayState) return;
    lastReportedOverlayState = hidden;
    postToShell({ type: "TX_OVERLAY_STATE", hidden });
  }

  function scheduleOverlaySync() {
    if (overlayCheckScheduled) return;
    overlayCheckScheduled = true;
    requestAnimationFrame(() => {
      overlayCheckScheduled = false;
      syncOverlayStateToShell(false);
    });
  }

  function initOverlayObserver() {
    if (!isNative || !inShellFrame || !document.body) return;
    const mo = new MutationObserver(scheduleOverlaySync);
    mo.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["class", "style", "open", "aria-hidden"]
    });
    document.addEventListener("click", () => setTimeout(scheduleOverlaySync, 40), { passive: true });
    window.addEventListener("hashchange", scheduleOverlaySync, { passive: true });
    syncOverlayStateToShell(true);
  }

  // =========================================================================
  // 8. SMART SCROLL-HIDE DOCK (SMOOTH, NON-JITTERY)
  // =========================================================================
  function initScrollHideDock() {
    if (!isNative || !inShellFrame || isLoginPage || isReelsPage) return;
    let lastY = window.scrollY || 0;
    let dockHiddenByScroll = false;
    let ticking = false;

    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        if (lastReportedOverlayState) return;
        const y = Math.max(0, window.scrollY || 0);
        const dy = y - lastY;

        if (y < 48) {
          if (dockHiddenByScroll) {
            dockHiddenByScroll = false;
            postToShell({ type: "TX_DOCK_SCROLL", hidden: false });
          }
        } else if (dy > 16 && y > 96 && !dockHiddenByScroll) {
          dockHiddenByScroll = true;
          postToShell({ type: "TX_DOCK_SCROLL", hidden: true });
        } else if (dy < -12 && dockHiddenByScroll) {
          dockHiddenByScroll = false;
          postToShell({ type: "TX_DOCK_SCROLL", hidden: false });
        }
        lastY = y;
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
  }

  // =========================================================================
  // 9. FIXED TOP PULL-TO-REFRESH PILL (NON-JANKY, NEVER STUCK AT BOTTOM)
  // =========================================================================
  function initPullToRefresh() {
    if (!isNative || isLoginPage || isReelsPage || pageSlug === "clans") return;
    if (platform === "windows" || platform === "macos") return;
    if (!document.body || document.getElementById("tx-ptr-pill")) return;

    const pill = document.createElement("div");
    pill.id = "tx-ptr-pill";
    pill.setAttribute("aria-hidden", "true");
    pill.innerHTML = `<i class="fa-solid fa-rotate-right" style="color:#38BDF8;"></i><span id="txPtrLabel">Pull to refresh</span>`;
    document.body.appendChild(pill);

    const lblEl = pill.querySelector("#txPtrLabel");
    let startY = 0;
    let startX = 0;
    let pulling = false;
    let pullDist = 0;
    let refreshing = false;
    const THRESHOLD = 74;

    const resetPill = () => {
      pulling = false;
      pullDist = 0;
      pill.classList.remove("is-visible", "is-refreshing");
      pill.style.transform = "translate3d(-50%, -84px, 0)";
      if (lblEl) lblEl.textContent = "Pull to refresh";
    };

    const runPageRefresh = async () => {
      refreshing = true;
      pill.classList.add("is-visible", "is-refreshing");
      pill.style.transform = "translate3d(-50%, 6px, 0)";
      if (lblEl) lblEl.textContent = "Refreshing...";
      doHaptic("light");

      let handledSoftly = false;
      try {
        if (typeof window.__txSoftRefresh === "function") {
          await Promise.resolve(window.__txSoftRefresh());
          handledSoftly = true;
        } else {
          const ev = new CustomEvent("tournyx:pull-refresh", { cancelable: true });
          window.dispatchEvent(ev);
          if (ev.defaultPrevented) {
            handledSoftly = true;
          } else {
            const hooks = [
              window.refreshHomeFeed,
              window.loadHomeData,
              window.fetchTournaments,
              window.loadTournaments,
              window.loadMatches,
              window.loadProfileData,
              window.loadWalletData
            ];
            const fn = hooks.find((f) => typeof f === "function");
            if (fn) {
              await Promise.resolve(fn());
              handledSoftly = true;
            }
          }
        }
      } catch (e) {}

      if (handledSoftly) {
        setTimeout(() => {
          refreshing = false;
          resetPill();
        }, 420);
        return;
      }

      // Clean reload fallback with flag to suppress redundant welcome toast
      try { sessionStorage.setItem("tx_ptr_reloaded", "1"); } catch (e) {}
      setTimeout(() => {
        window.location.reload();
      }, 220);
    };

    window.addEventListener("touchstart", (e) => {
      if (refreshing || e.touches.length !== 1) return;
      if ((window.scrollY || 0) > 4 || hasAnyBlockingOverlayOpen()) return;
      const target = e.target;
      if (target && target.closest("input, textarea, select, [data-no-ptr], .overflow-x-auto, .no-ptr")) return;
      startY = e.touches[0].clientY;
      startX = e.touches[0].clientX;
      pulling = true;
      pullDist = 0;
    }, { passive: true });

    window.addEventListener("touchmove", (e) => {
      if (!pulling || refreshing || e.touches.length !== 1) return;
      const dy = e.touches[0].clientY - startY;
      const dx = Math.abs(e.touches[0].clientX - startX);
      if (dy <= 0 || dx > Math.abs(dy) * 0.9 || (window.scrollY || 0) > 4) {
        if (pullDist > 0) resetPill();
        pulling = false;
        return;
      }
      pullDist = Math.min(118, dy * 0.55);
      if (pullDist > 12) {
        pill.classList.add("is-visible");
        const translateY = Math.min(14, -76 + pullDist);
        pill.style.transform = `translate3d(-50%, ${translateY.toFixed(1)}px, 0)`;
        if (lblEl) lblEl.textContent = pullDist >= THRESHOLD ? "Release to refresh" : "Pull to refresh";
      }
    }, { passive: true });

    const onEnd = () => {
      if (!pulling || refreshing) return;
      const shouldRefresh = pullDist >= THRESHOLD;
      pulling = false;
      if (shouldRefresh) runPageRefresh();
      else resetPill();
    };

    window.addEventListener("touchend", onEnd, { passive: true });
    window.addEventListener("touchcancel", onEnd, { passive: true });
  }

  // =========================================================================
  // 10. STYLED COMMAND DRAWER VERSION, GRAPHICS & LOW-DATA CARD
  // =========================================================================
  function getPerfTier() {
    return document.documentElement.getAttribute("data-perf-tier") || localStorage.getItem("tournyx_perf_tier") || "balanced";
  }

  function isLowData() {
    return localStorage.getItem("tournyx_low_data") === "1";
  }

  function setPerfTier(tier, isAuto = false) {
    const valid = ["ultra", "balanced", "lite"].includes(tier) ? tier : "balanced";
    localStorage.setItem("tournyx_perf_auto", isAuto ? "1" : "0");
    localStorage.setItem("tournyx_perf_tier", valid);
    document.documentElement.setAttribute("data-perf-tier", valid);

    const shell = getShellApi();
    if (shell?.setPerfTier) {
      shell.setPerfTier(valid, isAuto);
    } else {
      window.dispatchEvent(new CustomEvent("tournyx:perf-tier-change", { detail: { tier: valid, auto: isAuto } }));
    }
    syncDrawerMetaCard();
  }

  function cyclePerfTier() {
    doHaptic("light");
    const curAuto = localStorage.getItem("tournyx_perf_auto") !== "0";
    const cur = getPerfTier();
    if (curAuto) setPerfTier("ultra", false);
    else if (cur === "ultra") setPerfTier("balanced", false);
    else if (cur === "balanced") setPerfTier("lite", false);
    else setPerfTier("balanced", true);
    const modeLabel = localStorage.getItem("tournyx_perf_auto") !== "0" ? `AUTO • ${getPerfTier().toUpperCase()}` : getPerfTier().toUpperCase();
    showToast(`Graphics set to ${modeLabel}`, { key: "gfx_tier" });
  }

  function setLowData(enabled) {
    doHaptic("light");
    const next = Boolean(enabled);
    localStorage.setItem("tournyx_low_data", next ? "1" : "0");
    try { cap?.Plugins?.Preferences?.set?.({ key: "tournyx_low_data", value: next ? "1" : "0" }); } catch (e) {}
    window.dispatchEvent(new CustomEvent("tournyx:low-data-change", { detail: { enabled: next } }));
    syncDrawerMetaCard();
    showToast(next ? "Low-Data Saver ON" : "Low-Data Saver OFF", { warn: next, key: "low_data" });
  }

  function syncDrawerMetaCard() {
    const gfxBtn = document.getElementById("txDrawerGfxToggleBtn");
    const dataBtn = document.getElementById("txDrawerLowDataBtn");
    if (gfxBtn) {
      const autoOn = localStorage.getItem("tournyx_perf_auto") !== "0";
      const tier = getPerfTier().toUpperCase();
      gfxBtn.textContent = autoOn ? `AUTO • ${tier}` : tier;
    }
    if (dataBtn) {
      const low = isLowData();
      dataBtn.textContent = low ? "ON" : "OFF";
      dataBtn.style.color = low ? "#FBBF24" : "#94A3B8";
      dataBtn.style.borderColor = low ? "rgba(251,191,36,0.55)" : "rgba(255,255,255,0.18)";
      dataBtn.style.background = low ? "rgba(251,191,36,0.16)" : "rgba(255,255,255,0.06)";
    }
  }

  function injectCommandDrawerMetaCard() {
    if (!isNative || isLoginPage) return;
    if (document.getElementById("txDrawerMetaCard")) {
      syncDrawerMetaCard();
      return;
    }

    const drawer = document.getElementById("commandDrawer") || document.querySelector(".command-drawer");
    if (!drawer) return;

    // Remove any legacy duplicate footer card if present
    drawer.querySelectorAll(".tx-drawer-meta-card").forEach((el) => el.remove());

    const scrollArea =
      drawer.querySelector(".drawer-scroll") ||
      drawer.querySelector(".overflow-y-auto") ||
      drawer.lastElementChild ||
      drawer;

    let hzLabel = "120HZ";
    try {
      const ab = getAndroidBridge();
      if (ab?.getGameEngineBoostInfo) {
        const info = JSON.parse(ab.getGameEngineBoostInfo() || "{}");
        if (Number(info.refreshRate) > 0) hzLabel = `${Math.round(Number(info.refreshRate))}HZ`;
      }
    } catch (e) {}

    const card = document.createElement("div");
    card.id = "txDrawerMetaCard";
    card.className = "tx-drawer-meta-card";
    card.innerHTML = `
      <div class="tx-drawer-meta-row">
        <div style="display:flex;align-items:center;gap:9px;min-width:0;">
          <img src="logo-transparent.png" onerror="this.onerror=null;this.src='favicon.png'" alt="Tournyx"
            style="width:28px;height:28px;object-fit:contain;flex-shrink:0;">
          <div style="min-width:0;">
            <div style="font-size:12px;font-weight:800;color:#FFFFFF;line-height:1.2;">Tournyx Esports</div>
            <div style="font-family:JetBrains Mono,monospace;font-size:9.5px;color:#38BDF8;font-weight:700;">v${BRIDGE_VERSION} • ${platform.toUpperCase()} • ${hzLabel}</div>
          </div>
        </div>
        <span style="padding:3px 8px;border-radius:9999px;background:rgba(16,185,129,0.16);border:1px solid rgba(16,185,129,0.45);color:#10B981;font-family:JetBrains Mono,monospace;font-size:9px;font-weight:800;flex-shrink:0;">LIVE</span>
      </div>
      <div class="tx-drawer-meta-row">
        <span style="font-size:11.5px;font-weight:700;color:#CBD5E1;display:inline-flex;align-items:center;gap:7px;">
          <i class="fa-solid fa-gauge-high" style="color:#A855F7;"></i>Graphics
        </span>
        <button id="txDrawerGfxToggleBtn" type="button" class="tx-drawer-gfx-btn">AUTO • BALANCED</button>
      </div>
      <div class="tx-drawer-meta-row">
        <span style="font-size:11.5px;font-weight:700;color:#CBD5E1;display:inline-flex;align-items:center;gap:7px;">
          <i class="fa-solid fa-wifi" style="color:#FBBF24;"></i>Low-Data Saver
        </span>
        <button id="txDrawerLowDataBtn" type="button" class="tx-drawer-gfx-btn">OFF</button>
      </div>
    `;

    scrollArea.appendChild(card);
    card.querySelector("#txDrawerGfxToggleBtn")?.addEventListener("click", cyclePerfTier);
    card.querySelector("#txDrawerLowDataBtn")?.addEventListener("click", () => setLowData(!isLowData()));
    syncDrawerMetaCard();
  }

  // =========================================================================
  // 11. ANDROID NATIVE GPS BRIDGE, SECURE PAY BAR & TAB FREEZE HANDLERS
  // =========================================================================
  function initAndroidGeolocationBridge() {
    if (platform !== "android") return;
    const ab = getAndroidBridge();
    if (!ab?.requestLocationAndFetch || !navigator.geolocation) return;

    const origGetCurrent = navigator.geolocation.getCurrentPosition.bind(navigator.geolocation);
    navigator.geolocation.getCurrentPosition = function(successCb, errorCb, options) {
      let settled = false;
      const cleanup = () => {
        window.removeEventListener("tournyx:native-location", onOk);
        window.removeEventListener("tournyx:native-location-error", onErr);
        clearTimeout(timer);
      };
      const onOk = (e) => {
        if (settled) return;
        settled = true;
        cleanup();
        const d = e?.detail || {};
        successCb?.({
          coords: {
            latitude: Number(d.latitude) || 0,
            longitude: Number(d.longitude) || 0,
            accuracy: Number(d.accuracy) || 50,
            altitude: null,
            altitudeAccuracy: null,
            heading: null,
            speed: null
          },
          timestamp: Number(d.timestamp) || Date.now()
        });
      };
      const onErr = (e) => {
        if (settled) return;
        settled = true;
        cleanup();
        const d = e?.detail || {};
        errorCb?.({ code: Number(d.code) || 2, message: String(d.message || "Location unavailable") });
      };
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        origGetCurrent(successCb, errorCb, options);
      }, 9500);

      window.addEventListener("tournyx:native-location", onOk);
      window.addEventListener("tournyx:native-location-error", onErr);
      try {
        ab.requestLocationAndFetch();
      } catch (err) {
        cleanup();
        origGetCurrent(successCb, errorCb, options);
      }
    };
  }

  function injectSecurePaymentBarIfNeeded() {
    if (!isNative || !["tickets", "withdraw", "redeem"].includes(pageSlug)) return;
    if (!document.body || document.getElementById("tx-secure-pay-bar")) return;
    const bar = document.createElement("div");
    bar.id = "tx-secure-pay-bar";
    bar.innerHTML = `
      <span><i class="fa-solid fa-shield-halved" style="margin-right:6px;"></i>ESCROW SHIELD • 0% UPI FEE VAULT</span>
      <span style="opacity:0.85;">ENCRYPTED</span>
    `;
    document.body.prepend(bar);
  }

  function initShellMessageListeners() {
    window.addEventListener("message", (e) => {
      const msg = e?.data;
      if (!msg || typeof msg !== "object") return;

      if (msg.type === "TX_TAB_STATE") {
        const frozen = Boolean(msg.frozen);
        document.documentElement.classList.toggle("tx-tab-frozen", frozen);
        if (frozen && pageSlug !== "clans") {
          document.querySelectorAll("video").forEach((v) => {
            try { if (!v.paused) v.pause(); } catch (err) {}
          });
        }
      } else if (msg.type === "TX_TAB_ACTIVATED") {
        syncOverlayStateToShell(true);
        postToShell({ type: "TX_DOCK_SCROLL", hidden: false });
      }
    });

    window.addEventListener("tournyx:perf-tier-change", (e) => {
      const tier = e?.detail?.tier;
      if (tier && ["ultra", "balanced", "lite"].includes(tier)) {
        document.documentElement.setAttribute("data-perf-tier", tier);
        syncDrawerMetaCard();
      }
    });

    window.addEventListener("tournyx:low-data-change", () => syncDrawerMetaCard());
  }

  // =========================================================================
  // 12. PUBLIC WINDOW.TOURNYXNATIVE API & BOOT SEQUENCE
  // =========================================================================
  function setVoiceState(state) {
    if (inShellFrame) postToShell({ type: "TX_VOICE_STATE", state: state || {} });
    else getShellApi()?.setVoiceState?.(state || {});
  }

  function notifyVoiceCreated(payload) {
    if (inShellFrame) postToShell({ type: "TX_CLAN_VOICE_CREATED", payload: payload || {} });
    else getShellApi()?.showVoiceAlert?.(payload || {});
  }

  function notifyVoiceDisbanded() {
    if (inShellFrame) postToShell({ type: "TX_VOICE_DISBANDED" });
    else getShellApi()?.setVoiceState?.({ active: false, muted: false, sharing: false, roomId: "" });
  }

  function setScreenShareProfile(maxShortSide = 720, frameIntervalMs = 45, jpegQuality = 78) {
    try {
      const low = isLowData();
      const shortSide = low ? Math.min(540, maxShortSide) : Math.max(720, Math.min(1080, maxShortSide));
      const interval = low ? Math.max(85, frameIntervalMs) : Math.max(33, frameIntervalMs);
      const quality = low ? Math.min(62, jpegQuality) : Math.max(70, Math.min(90, jpegQuality));
      getAndroidBridge()?.setScreenShareProfile?.(shortSide, interval, quality);
    } catch (e) {}
  }

  window.TournyxNative = {
    isNative,
    isCapacitor,
    isTauri,
    platform,
    version: BRIDGE_VERSION,
    buildCode: BUILD_CODE,
    haptic: doHaptic,
    navigate,
    openExternal,
    shareUniversal,
    toCleanUniversalUrl,
    prepareUploadBlob,
    uploadFileSafe,
    showToast,
    setOverlayHidden: (hidden) => {
      lastReportedOverlayState = Boolean(hidden);
      postToShell({ type: "TX_OVERLAY_STATE", hidden: lastReportedOverlayState });
    },
    notifyAuthScreenActive: (active) => postToShell({ type: "TX_AUTH_SCREEN_ACTIVE", active: Boolean(active) }),
    notifyAuthSuccess: (profile, targetUrl = "index.html") => {
      hideOAuthVerifyingOverlay();
      postToShell({ type: "TX_AUTH_SUCCESS", profile, targetUrl });
    },
    showOAuthVerifyingOverlay,
    hideOAuthVerifyingOverlay,
    setPerfTier,
    getPerfTier,
    cyclePerfTier,
    setLowData,
    isLowData,
    setVoiceState,
    notifyVoiceCreated,
    notifyVoiceDisbanded,
    setScreenShareProfile,
    setSecureScreen: (secure) => postToShell({ type: "TX_SET_SECURE_SCREEN", secure: Boolean(secure) }),
    openOfflineVault: () => postToShell({ type: "TX_OPEN_VAULT" }),
    startTour: () => postToShell({ type: "TX_START_TOUR" }),
    checkUpdate: () => getShellApi()?.checkUpdate?.(),
    saveBase64File: (filename, dataUrl, mimeType) => {
      try { return Boolean(getAndroidBridge()?.saveBase64File?.(filename, dataUrl, mimeType)); } catch (e) { return false; }
    },
    launchGame: (pkg) => {
      try { return Boolean(getAndroidBridge()?.launchGamePackage?.(pkg)); } catch (e) { return false; }
    },
    pinRoomPassword: (gameName, roomId, roomPass, slotLabel) => {
      try { getAndroidBridge()?.pinRoomPassword?.(gameName, roomId, roomPass, slotLabel); } catch (e) {}
    }
  };

  function bootBridgeDom() {
    ensureNativeShellStylesheet();
    initLinkInterceptor();
    initOverlayObserver();
    initScrollHideDock();
    initPullToRefresh();
    injectCommandDrawerMetaCard();
    injectSecurePaymentBarIfNeeded();
    initAndroidGeolocationBridge();
    initShellMessageListeners();
    setScreenShareProfile(720, 45, 78);

    if (inShellFrame) {
      postToShell({ type: "TX_PAGE_READY", page: pageFile });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootBridgeDom, { once: true });
  } else {
    bootBridgeDom();
  }

  window.addEventListener("load", () => {
    injectCommandDrawerMetaCard();
    syncOverlayStateToShell(true);
    if (inShellFrame) postToShell({ type: "TX_PAGE_READY", page: pageFile });
  });
})();
