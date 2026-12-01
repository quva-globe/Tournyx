(() => {
  "use strict";

  const ADS_CONFIG_URL = "ads-config.json";
  const HERO_CONFIG_URL = "event-banners.json";
  const VIDEO_QUALITY_KEY = "tournyx_video_quality";
  const AD_STALL_FAILSAFE_MS = 3600;

  let adsConfig = null;
  let adsPreloadPromise = null;
  let lastAdPlayedAt = 0;
  let adRoundRobinIdx = 0;

  let activeSessionToken = 0;
  let activeHls = null;
  let activeAdTimer = null;
  let controlsFadeTimer = null;
  let feedObserver = null;
  let heroAutoTimer = null;
  let heroObserver = null;

  let registeredCatalog = [];
  let currentItem = null;
  let inAdMode = false;
  let currentAdObj = null;
  let adCanSkip = false;
  let isFollowing = false;

  let itemLiked = false;
  let itemDisliked = false;
  let itemSaved = false;

  let preferredQuality = (() => {
    try {
      const q = String(localStorage.getItem(VIDEO_QUALITY_KEY) || "auto").toLowerCase();
      return ["auto", "1080p", "720p", "480p"].includes(q) ? q : "auto";
    } catch (e) {
      return "auto";
    }
  })();

  const SPEED_STEPS = [0.75, 1, 1.25, 1.5, 2];
  let speedIdx = 1;

  function escapeHtml(str) {
    return String(str ?? "").replace(/[&<>"'`=/]/g, (s) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "/": "&#x2F;", "`": "&#x60;", "=": "&#x3D;"
    }[s]));
  }

  function safeUrl(raw, fallback = "") {
    const s = String(raw || "").trim();
    if (!s) return fallback;
    if (/^https?:\/\//i.test(s)) return s;
    if (/^[a-z0-9/_.-]+(?:\?[a-z0-9=&_%+-]+)?(?:#[a-z0-9_-]+)?$/i.test(s) && !s.startsWith("//")) return s;
    return fallback;
  }

  function extractYouTubeId(rawUrl) {
    const s = String(rawUrl || "").trim();
    const m = s.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|live\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
    return m ? m[1] : null;
  }

  function formatTime(sec) {
    const total = Math.max(0, Math.floor(Number(sec) || 0));
    const hrs = Math.floor(total / 3600);
    const mins = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    const pad = (n) => String(n).padStart(2, "0");
    return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${mins}:${pad(secs)}`;
  }

  function isLowDataOrLite() {
    return localStorage.getItem("tournyx_low_data") === "1" ||
      document.documentElement.getAttribute("data-perf-tier") === "lite" ||
      Boolean(navigator.connection?.saveData) ||
      Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
  }

  function notifyShellOverlay(hidden) {
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: "TX_OVERLAY_STATE", hidden: Boolean(hidden) }, window.location.origin);
      }
    } catch (e) {}
  }

  function haptic(style = "light") {
    try { window.TournyxNative?.haptic?.(style); } catch (e) {}
  }

  // Non-blocking background preload so tapping any video starts in 0ms
  function loadAdsConfig() {
    if (adsConfig) return Promise.resolve(adsConfig);
    if (adsPreloadPromise) return adsPreloadPromise;

    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const t = setTimeout(() => controller?.abort?.(), 950);

    adsPreloadPromise = fetch(ADS_CONFIG_URL, { cache: "no-cache", signal: controller?.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        adsConfig = json && typeof json === "object" ? json : { enabled: false, cooldown_sec: 90, ads: [] };
        return adsConfig;
      })
      .catch(() => {
        adsConfig = { enabled: false, cooldown_sec: 90, ads: [] };
        return adsConfig;
      })
      .finally(() => clearTimeout(t));

    return adsPreloadPromise;
  }

  function applyHlsQualityLevel(hlsInstance, q) {
    if (!hlsInstance || !Array.isArray(hlsInstance.levels) || hlsInstance.levels.length === 0) return;
    if (q === "auto") {
      hlsInstance.currentLevel = -1;
      return;
    }
    const targetH = parseInt(q, 10) || 1080;
    let bestIdx = 0;
    let bestDiff = Infinity;
    hlsInstance.levels.forEach((lvl, i) => {
      const diff = Math.abs((lvl.height || 720) - targetH);
      if (diff < bestDiff) { bestDiff = diff; bestIdx = i; }
    });
    hlsInstance.currentLevel = bestIdx;
  }

  function setPreferredQuality(q) {
    const clean = ["auto", "1080p", "720p", "480p"].includes(String(q || "").toLowerCase())
      ? String(q).toLowerCase()
      : "auto";
    preferredQuality = clean;
    try { localStorage.setItem(VIDEO_QUALITY_KEY, clean); } catch (e) {}
    if (activeHls) applyHlsQualityLevel(activeHls, clean);
    const qBtn = document.getElementById("txYtQualityBtn");
    if (qBtn) qBtn.textContent = clean.toUpperCase();
  }

  // =========================================================================
  // 0. SELF-CONTAINED SCOPED THEATER PLAYER CSS (ZERO TOP GAP + BUFFER RING)
  // =========================================================================
  function injectScopedPlayerStyles() {
    if (document.getElementById("tx-video-engine-self-css")) return;
    const st = document.createElement("style");
    st.id = "tx-video-engine-self-css";
    st.textContent = `
      #tx-yt-player-overlay {
        position: fixed !important;
        inset: 0 !important;
        width: 100vw !important;
        height: 100dvh !important;
        z-index: 99940 !important;
        background: #050508 !important;
        color: #F8FAFC !important;
        display: none !important;
        flex-direction: column !important;
        overflow: hidden !important;
        padding: 0 !important;
        font-family: "Inter", -apple-system, BlinkMacSystemFont, sans-serif;
      }
      #tx-yt-player-overlay.is-active {
        display: flex !important;
        opacity: 1 !important;
        visibility: visible !important;
        pointer-events: auto !important;
      }

      #tx-yt-player-overlay .tx-yt-topbar {
        flex-shrink: 0;
        position: relative !important;
        top: 0 !important;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: calc(env(safe-area-inset-top, 0px) + 8px) 12px 8px !important;
        background: linear-gradient(180deg, rgba(14, 16, 30, 0.96) 0%, rgba(7, 9, 18, 0.96) 100%);
        border-bottom: 1px solid rgba(255, 255, 255, 0.10);
        z-index: 10;
      }
      #tx-yt-player-overlay .tx-yt-icon-btn {
        width: 40px;
        height: 40px;
        border-radius: 9999px;
        border: 1px solid rgba(255, 255, 255, 0.16);
        background: rgba(255, 255, 255, 0.08);
        color: #FFFFFF;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 14px;
        cursor: pointer;
        flex-shrink: 0;
      }
      #tx-yt-player-overlay .tx-yt-icon-btn:active { transform: scale(0.92); }

      #tx-yt-player-overlay .tx-yt-layout {
        flex: 1 1 auto;
        min-height: 0;
        overflow-y: auto;
        overflow-x: hidden;
        -webkit-overflow-scrolling: touch;
        display: flex;
        flex-direction: column;
        gap: 0;
        padding: 0 0 calc(env(safe-area-inset-bottom, 0px) + 28px);
      }
      @media (min-width: 1024px) {
        #tx-yt-player-overlay .tx-yt-layout {
          flex-direction: row;
          gap: 20px;
          padding: 16px 24px 32px;
          max-width: 1380px;
          width: 100%;
          margin: 0 auto;
        }
        #tx-yt-player-overlay .tx-yt-stage-col { flex: 1 1 auto; min-width: 0; }
        #tx-yt-player-overlay .tx-yt-upnext-col { width: 360px; flex-shrink: 0; padding: 0 !important; }
      }

      /* Flush 16:9 Stage Directly Below Topbar (ZERO 64px Gap!) */
      #tx-yt-player-overlay .tx-yt-video-stage {
        position: relative !important;
        top: 0 !important;
        width: 100%;
        aspect-ratio: 16 / 9;
        max-height: 58dvh;
        background: #000000;
        overflow: hidden;
        flex-shrink: 0;
      }
      @media (min-width: 1024px) {
        #tx-yt-player-overlay .tx-yt-video-stage {
          border-radius: 18px;
          border: 1px solid rgba(255, 255, 255, 0.12);
          max-height: 68dvh;
        }
      }
      #tx-yt-player-overlay .tx-yt-video-el,
      #tx-yt-player-overlay .tx-yt-iframe-el {
        position: absolute;
        inset: 0;
        width: 100% !important;
        height: 100% !important;
        border: 0;
        background: #000000;
        object-fit: contain;
        z-index: 1;
      }

      /* Inline Buffering Spinner (No Silent Black Screen!) */
      #tx-yt-player-overlay .tx-yt-stage-spinner {
        position: absolute;
        inset: 0;
        z-index: 5;
        display: none;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 10px;
        background: rgba(5, 5, 8, 0.42);
        pointer-events: none;
      }
      #tx-yt-player-overlay .tx-yt-stage-spinner.is-active { display: flex; }
      #tx-yt-player-overlay .tx-yt-spin-ring {
        width: 38px;
        height: 38px;
        border-radius: 9999px;
        border: 3px solid rgba(255, 255, 255, 0.18);
        border-top-color: #38BDF8;
        border-right-color: #8B5CF6;
        animation: txYtEngSpin 0.70s linear infinite;
      }
      @keyframes txYtEngSpin { to { transform: rotate(360deg); } }

      /* Codec / Stream Error Recovery State */
      #tx-yt-player-overlay .tx-yt-stage-msg {
        position: absolute;
        inset: 0;
        z-index: 9;
        display: none;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 10px;
        background: rgba(5, 5, 8, 0.90);
        padding: 16px;
        text-align: center;
      }
      #tx-yt-player-overlay .tx-yt-stage-msg.is-active { display: flex; }

      #tx-yt-player-overlay .tx-yt-seek-zones {
        position: absolute;
        inset: 0;
        z-index: 3;
        display: grid;
        grid-template-columns: 1fr 1.2fr 1fr;
      }
      #tx-yt-player-overlay .tx-yt-seek-feedback {
        position: absolute;
        top: 50%;
        transform: translateY(-50%) scale(0.85);
        z-index: 6;
        padding: 8px 14px;
        border-radius: 9999px;
        background: rgba(5, 5, 8, 0.78);
        border: 1px solid rgba(56, 189, 248, 0.45);
        color: #FFFFFF;
        font-family: "JetBrains Mono", monospace;
        font-size: 12px;
        font-weight: 800;
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.18s ease, transform 0.18s ease;
      }
      #tx-yt-player-overlay .tx-yt-seek-feedback.is-left { left: 16px; }
      #tx-yt-player-overlay .tx-yt-seek-feedback.is-right { right: 16px; }
      #tx-yt-player-overlay .tx-yt-seek-feedback.is-showing {
        opacity: 1;
        transform: translateY(-50%) scale(1);
      }

      #tx-yt-player-overlay .tx-ad-hud {
        position: absolute;
        inset: 0;
        z-index: 7;
        display: none;
        flex-direction: column;
        justify-content: space-between;
        padding: 10px 12px 52px;
        background: linear-gradient(180deg, rgba(5,5,8,0.62) 0%, transparent 35%, transparent 65%, rgba(5,5,8,0.82) 100%);
        pointer-events: none;
      }
      #tx-yt-player-overlay .tx-ad-hud.is-active { display: flex; }
      #tx-yt-player-overlay .tx-ad-top-row,
      #tx-yt-player-overlay .tx-ad-bottom-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        pointer-events: auto;
      }
      #tx-yt-player-overlay .tx-ad-timer-pill {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 4px 10px;
        border-radius: 9999px;
        background: rgba(5, 5, 8, 0.84);
        border: 1px solid rgba(251, 191, 36, 0.45);
        font-family: "JetBrains Mono", monospace;
        font-size: 10px;
        color: #F8FAFC;
      }
      #tx-yt-player-overlay .tx-ad-tag {
        padding: 1px 5px;
        border-radius: 4px;
        background: #FBBF24;
        color: #050508;
        font-weight: 900;
        font-size: 9px;
      }
      #tx-yt-player-overlay .tx-ad-sponsor-card {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        max-width: 62%;
        padding: 6px 10px;
        border-radius: 12px;
        background: rgba(10, 12, 24, 0.90);
        border: 1px solid rgba(255, 255, 255, 0.16);
      }
      #tx-yt-player-overlay .tx-ad-cta-btn {
        padding: 5px 10px;
        border-radius: 8px;
        background: linear-gradient(135deg, #8B5CF6, #38BDF8);
        color: #FFFFFF;
        font-size: 10.5px;
        font-weight: 800;
        text-decoration: none;
        white-space: nowrap;
        flex-shrink: 0;
      }
      #tx-yt-player-overlay .tx-ad-skip-btn {
        min-height: 34px;
        padding: 0 12px;
        border-radius: 10px;
        border: 1px solid rgba(255, 255, 255, 0.24);
        background: rgba(5, 5, 8, 0.86);
        color: #CBD5E1;
        font-family: "JetBrains Mono", monospace;
        font-size: 10.5px;
        font-weight: 800;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        cursor: not-allowed;
        flex-shrink: 0;
      }
      #tx-yt-player-overlay .tx-ad-skip-btn.is-ready {
        background: #FFFFFF;
        color: #050508;
        border-color: #FFFFFF;
        cursor: pointer;
      }

      #tx-yt-player-overlay .tx-yt-controls {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        z-index: 8;
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 18px 12px 8px;
        background: linear-gradient(180deg, transparent 0%, rgba(5, 5, 8, 0.92) 100%);
        transition: opacity 0.22s ease;
      }
      #tx-yt-player-overlay .tx-yt-controls.is-faded {
        opacity: 0;
        pointer-events: none;
      }
      #tx-yt-player-overlay .tx-yt-progress-wrap {
        width: 100%;
        padding: 6px 0;
        cursor: pointer;
      }
      #tx-yt-player-overlay .tx-yt-progress-track {
        position: relative;
        width: 100%;
        height: 4px;
        border-radius: 9999px;
        background: rgba(255, 255, 255, 0.20);
        overflow: hidden;
      }
      #tx-yt-player-overlay .tx-yt-progress-buf {
        position: absolute;
        left: 0; top: 0; bottom: 0; width: 0%;
        background: rgba(255, 255, 255, 0.32);
      }
      #tx-yt-player-overlay .tx-yt-progress-fill {
        position: absolute;
        left: 0; top: 0; bottom: 0; width: 0%;
        background: linear-gradient(90deg, #8B5CF6, #38BDF8);
      }
      #tx-yt-player-overlay .tx-yt-progress-fill.is-ad { background: #FBBF24; }
      #tx-yt-player-overlay .tx-yt-ctrl-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      #tx-yt-player-overlay .tx-yt-ctrl-group {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      #tx-yt-player-overlay .tx-yt-ctrl-btn {
        min-width: 34px;
        height: 34px;
        padding: 0 8px;
        border-radius: 10px;
        border: none;
        background: rgba(255, 255, 255, 0.10);
        color: #FFFFFF;
        font-family: "JetBrains Mono", monospace;
        font-size: 11.5px;
        font-weight: 700;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
      }
      #tx-yt-player-overlay .tx-yt-time-readout {
        font-family: "JetBrains Mono", monospace;
        font-size: 11px;
        color: #E2E8F0;
        margin-left: 4px;
      }

      #tx-yt-player-overlay .tx-yt-meta-wrap {
        padding: 14px 14px 10px;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      #tx-yt-player-overlay .tx-yt-tags {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      #tx-yt-player-overlay .tx-yt-tag-chip {
        padding: 3px 9px;
        border-radius: 9999px;
        background: rgba(56, 189, 248, 0.12);
        border: 1px solid rgba(56, 189, 248, 0.28);
        color: #38BDF8;
        font-family: "JetBrains Mono", monospace;
        font-size: 10px;
        font-weight: 700;
      }
      #tx-yt-player-overlay .tx-yt-title {
        margin: 0;
        font-size: 17px;
        font-weight: 800;
        line-height: 1.3;
        color: #FFFFFF;
      }
      #tx-yt-player-overlay .tx-yt-stats-row {
        display: flex;
        align-items: center;
        gap: 8px;
        font-family: "JetBrains Mono", monospace;
        font-size: 11px;
        color: #94A3B8;
      }
      #tx-yt-player-overlay .tx-yt-action-pills {
        display: flex;
        align-items: center;
        gap: 8px;
        overflow-x: auto;
        scrollbar-width: none;
        padding: 2px 0;
      }
      #tx-yt-player-overlay .tx-yt-action-pills::-webkit-scrollbar { display: none; }
      #tx-yt-player-overlay .tx-yt-pill-btn {
        min-height: 38px;
        padding: 0 14px;
        border-radius: 9999px;
        border: 1px solid rgba(255, 255, 255, 0.14);
        background: rgba(255, 255, 255, 0.06);
        color: #E2E8F0;
        font-size: 12px;
        font-weight: 700;
        display: inline-flex;
        align-items: center;
        gap: 7px;
        white-space: nowrap;
        cursor: pointer;
        flex-shrink: 0;
      }
      #tx-yt-player-overlay .tx-yt-pill-btn.is-active {
        background: rgba(139, 92, 246, 0.24);
        border-color: rgba(56, 189, 248, 0.55);
        color: #FFFFFF;
      }
      #tx-yt-player-overlay .tx-yt-creator-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 10px 12px;
        border-radius: 16px;
        background: rgba(16, 19, 34, 0.90);
        border: 1px solid rgba(255, 255, 255, 0.10);
      }
      #tx-yt-player-overlay .tx-yt-desc-box {
        padding: 12px;
        border-radius: 16px;
        background: rgba(13, 16, 30, 0.86);
        border: 1px solid rgba(255, 255, 255, 0.08);
        cursor: pointer;
      }
      #tx-yt-player-overlay .tx-yt-desc-text {
        font-size: 12.5px;
        line-height: 1.5;
        color: #CBD5E1;
        word-break: break-word;
      }
      #tx-yt-player-overlay .tx-yt-desc-text.is-clamped {
        display: -webkit-box;
        -webkit-line-clamp: 3;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }
      #tx-yt-player-overlay .tx-yt-upnext-col {
        padding: 10px 14px 16px;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      #tx-yt-player-overlay .tx-upnext-card {
        width: 100%;
        padding: 8px;
        border-radius: 14px;
        border: 1px solid rgba(255, 255, 255, 0.10);
        background: rgba(15, 18, 32, 0.88);
        color: #FFFFFF;
        display: flex;
        gap: 10px;
        text-align: left;
        cursor: pointer;
      }
      #tx-yt-player-overlay .tx-upnext-thumb {
        position: relative;
        width: 126px;
        height: 72px;
        border-radius: 10px;
        overflow: hidden;
        background: #000000;
        flex-shrink: 0;
      }
      #tx-yt-player-overlay .tx-upnext-thumb img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
      #tx-yt-player-overlay .tx-upnext-dur {
        position: absolute;
        right: 4px;
        bottom: 4px;
        padding: 2px 5px;
        border-radius: 5px;
        background: rgba(5, 5, 8, 0.86);
        font-family: "JetBrains Mono", monospace;
        font-size: 9px;
        font-weight: 800;
        color: #FFFFFF;
      }
    `;
    (document.head || document.documentElement).appendChild(st);
  }

  // =========================================================================
  // 1. OPTIONAL FALLBACK HERO STAGE
  // =========================================================================
  async function mountGamingHeroStage() {
    const rawPath = (window.location.pathname || "/").replace(/\/+$/, "");
    const page = (rawPath.split("/").pop() || "index.html").toLowerCase();
    if (page !== "index.html" && page !== "index" && page !== "") return;
    if (document.getElementById("tx-gaming-hero-stage")) return;

    const mainEl = document.querySelector("main");
    if (!mainEl) return;

    let cfg = null;
    try {
      const res = await fetch(HERO_CONFIG_URL, { cache: "no-cache" });
      if (res.ok) cfg = await res.json();
    } catch (e) {}

    const slides = Array.isArray(cfg?.hero_slides) && cfg.hero_slides.length > 0 ? cfg.hero_slides : [
      {
        id: "default-hero",
        eyebrow: "LIVE SEASON 8 • FEATURED DROP",
        title: "THE GRAND CLUTCH CHAMPIONSHIP",
        description: "Free Fire MAX, BGMI & CODM high-stakes lobbies with verified Room Vaults.",
        cta_text: "Enter Arena",
        cta_href: "explore.html",
        secondary_text: "Watch Reels",
        secondary_href: "reels.html",
        media_type: "image",
        media_url: "og-banner.png",
        poster_url: "og-banner.png"
      }
    ];
    const autoplayMs = Math.max(3500, Number(cfg?.autoplay_ms) || 6500);

    const stage = document.createElement("section");
    stage.id = "tx-gaming-hero-stage";
    stage.setAttribute("aria-label", "Featured Gaming Events Stage");
    const fest = document.getElementById("tx-festival-spotlight");
    if (fest && fest.parentElement === mainEl) fest.insertAdjacentElement("afterend", stage);
    else mainEl.insertBefore(stage, mainEl.firstChild);

    let slideIdx = 0;
    let heroMuted = true;
    let heroPaused = false;

    const renderHero = (idx) => {
      slideIdx = ((idx % slides.length) + slides.length) % slides.length;
      const s = slides[slideIdx];
      const useVideo = s.media_type === "video" && !isLowDataOrLite() && safeUrl(s.media_url);
      const mediaSrc = safeUrl(s.media_url, "og-banner.png");
      const posterSrc = safeUrl(s.poster_url, "og-banner.png");
      const ctaHref = safeUrl(s.cta_href, "explore.html");
      const secHref = safeUrl(s.secondary_href, "");

      const mediaHtml = useVideo
        ? `<video id="txHeroBgVideo" class="tx-hero-bg-media" src="${escapeHtml(mediaSrc)}" poster="${escapeHtml(posterSrc)}"
             autoplay loop playsinline ${heroMuted ? "muted" : ""} preload="metadata"></video>`
        : `<img class="tx-hero-bg-media" src="${escapeHtml(posterSrc)}" alt="" loading="eager">`;

      stage.innerHTML = `
        <div class="tx-hero-motion-viewport">
          ${mediaHtml}
          <div class="tx-hero-scrim" aria-hidden="true"></div>
          <div class="tx-hero-copy">
            <span class="tx-hero-eyebrow"><i class="fa-solid fa-bolt"></i> ${escapeHtml(s.eyebrow || "LIVE EVENT")}</span>
            <h1 class="tx-hero-headline">${escapeHtml(s.title || "TOURNYX ARENA")}</h1>
            <p class="tx-hero-desc">${escapeHtml(s.description || "")}</p>
            <div class="tx-hero-actions">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <a class="tx-btn-primary" href="${escapeHtml(ctaHref)}" style="min-height:40px;padding:0 16px;font-size:12.5px;">
                  <span>${escapeHtml(s.cta_text || "Explore")}</span>
                  <i class="fa-solid fa-arrow-right" style="font-size:11px;"></i>
                </a>
                ${secHref ? `<a class="tx-btn-glass" href="${escapeHtml(secHref)}" style="min-height:40px;padding:0 14px;font-size:12px;">${escapeHtml(s.secondary_text || "More")}</a>` : ""}
              </div>
            </div>
          </div>
        </div>
      `;

      const vid = stage.querySelector("#txHeroBgVideo");
      if (vid) {
        vid.addEventListener("error", () => { vid.style.display = "none"; });
        if (heroPaused) vid.pause();
        else vid.play().catch(() => {});
      }
    };

    clearInterval(heroAutoTimer);
    if (slides.length > 1) {
      heroAutoTimer = setInterval(() => {
        if (!document.hidden && !heroPaused && !document.getElementById("tx-yt-player-overlay")?.classList.contains("is-active")) {
          renderHero(slideIdx + 1);
        }
      }, autoplayMs);
    }

    if ("IntersectionObserver" in window) {
      heroObserver = new IntersectionObserver((entries) => {
        const v = stage.querySelector("#txHeroBgVideo");
        if (!v) return;
        if (!entries[0]?.isIntersecting || heroPaused) v.pause();
        else v.play().catch(() => {});
      }, { threshold: 0.25 });
      heroObserver.observe(stage);
    }

    renderHero(0);
  }

  // =========================================================================
  // 2. HOME FEED MUTED AUTOPLAY ENGINE (SINGLE ACTIVE DECODER)
  // =========================================================================
  function pauseAllFeedAndHeroVideos() {
    document.querySelectorAll("video").forEach((v) => {
      if (v.id === "txYtVideoEl") return;
      try { if (!v.paused) v.pause(); } catch (e) {}
    });
  }

  function extractItemFromDomCard(card) {
    const vid = card.querySelector("video");
    const rawTags = card.dataset.videoTags || card.dataset.game || "Esports,Highlights";
    return {
      id: card.dataset.videoId || `feed-${Math.random().toString(36).slice(2, 8)}`,
      title: card.dataset.videoTitle || card.querySelector("h2,h3,h4")?.textContent?.trim() || "Tournyx Featured Highlight",
      description: card.dataset.videoDesc || card.querySelector("p")?.textContent?.trim() || "Watch live tournaments, scrim highlights, and clutch moments on Tournyx Esports.",
      creator: card.dataset.videoCreator || "Tournyx Esports",
      creatorAvatar: safeUrl(card.dataset.videoAvatar, "favicon.png"),
      game: card.dataset.game || "Esports",
      tags: rawTags.split(",").map((t) => t.trim()).filter(Boolean),
      views: card.dataset.videoViews || "1.2K views",
      publishedAt: card.dataset.videoDate || "Today",
      duration: card.dataset.videoDuration || "",
      likes: parseInt(card.dataset.videoLikes || "0", 10) || 0,
      isLive: card.dataset.isLive === "true",
      videoUrl: safeUrl(card.dataset.videoUrl || vid?.currentSrc || vid?.getAttribute("src") || ""),
      posterUrl: safeUrl(card.dataset.videoPoster || vid?.getAttribute("poster") || "og-banner.png", "og-banner.png")
    };
  }

  function initFeedAutoplay(rootEl = document) {
    if (feedObserver) {
      try { feedObserver.disconnect(); } catch (e) {}
    }

    const cards = Array.from(rootEl.querySelectorAll(".tx-feed-video-card, [data-tx-video-card]"));
    if (cards.length === 0) return;

    const extracted = [];
    cards.forEach((card) => {
      const item = extractItemFromDomCard(card);
      extracted.push(item);

      if (!card.__txClickBound) {
        card.__txClickBound = true;
        card.addEventListener("click", (e) => {
          if (e.target.closest(".tx-autoplay-mute-chip, a, button[data-no-player]")) return;
          e.preventDefault();
          openYouTubePlayer(item, registeredCatalog.length > 0 ? registeredCatalog : extracted);
        });
      }

      const muteBtn = card.querySelector(".tx-autoplay-mute-chip");
      const v = card.querySelector("video");
      if (muteBtn && v && !muteBtn.__txBound) {
        muteBtn.__txBound = true;
        muteBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          v.muted = !v.muted;
          muteBtn.innerHTML = `<i class="fa-solid ${v.muted ? "fa-volume-xmark" : "fa-volume-high"}"></i>`;
        });
      }
    });

    if (registeredCatalog.length === 0) registeredCatalog = extracted;
    if (isLowDataOrLite() || !("IntersectionObserver" in window)) return;

    feedObserver = new IntersectionObserver((entries) => {
      if (document.getElementById("tx-yt-player-overlay")?.classList.contains("is-active")) return;
      if (document.documentElement.classList.contains("tx-tab-frozen")) return;

      let bestEntry = null;
      for (const entry of entries) {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.62) {
          if (!bestEntry || entry.intersectionRatio > bestEntry.intersectionRatio) bestEntry = entry;
        }
      }

      cards.forEach((card) => {
        const v = card.querySelector("video");
        if (!v) return;
        if (bestEntry && card === bestEntry.target) {
          v.muted = true;
          v.playsInline = true;
          v.play().catch(() => {});
        } else if (!v.paused) {
          v.pause();
        }
      });
    }, { threshold: [0.2, 0.62, 0.85] });

    cards.forEach((c) => feedObserver.observe(c));
  }

  // =========================================================================
  // 3. FULLSCREEN YOUTUBE-GRADE THEATER WATCH PLAYER + PRE-ROLL AD SEQUENCER
  // =========================================================================
  function setStageSpinner(active, label = "") {
    const sp = document.getElementById("txYtStageSpinner");
    if (!sp) return;
    sp.classList.toggle("is-active", Boolean(active));
    const txt = sp.querySelector("span");
    if (txt && label) txt.textContent = label;
  }

  function ensurePlayerModalDom() {
    injectScopedPlayerStyles();
    let ov = document.getElementById("tx-yt-player-overlay");
    if (ov) {
      if (ov.parentElement !== document.body) document.body.appendChild(ov);
      return ov;
    }

    ov = document.createElement("div");
    ov.id = "tx-yt-player-overlay";
    ov.setAttribute("role", "dialog");
    ov.setAttribute("aria-modal", "true");
    ov.setAttribute("aria-label", "Tournyx Video Player");
    ov.innerHTML = `
      <div class="tx-yt-topbar">
        <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;">
          <button id="txYtCloseBtn" type="button" class="tx-yt-icon-btn" aria-label="Close Video Player">
            <i class="fa-solid fa-chevron-down"></i>
          </button>
          <div style="min-width:0;">
            <div style="font-size:13px;font-weight:800;color:#FFFFFF;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" id="txYtTopTitle">Tournyx Watch</div>
            <div style="font-size:10px;color:#38BDF8;font-family:JetBrains Mono,monospace;" id="txYtTopBadge">HD STREAM</div>
          </div>
        </div>
        <button id="txYtTopShareBtn" type="button" class="tx-yt-icon-btn" aria-label="Share Video">
          <i class="fa-solid fa-share-nodes"></i>
        </button>
      </div>

      <div class="tx-yt-layout">
        <div class="tx-yt-stage-col">
          <div id="txYtVideoStage" class="tx-yt-video-stage">
            <video id="txYtVideoEl" class="tx-yt-video-el" playsinline webkit-playsinline preload="auto"></video>
            <iframe id="txYtIframeEl" class="tx-yt-iframe-el" style="display:none;"
              referrerpolicy="strict-origin-when-cross-origin"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
              allowfullscreen title="YouTube Stream"></iframe>

            <!-- Inline Buffering Spinner (Prevents Silent Black Gap) -->
            <div id="txYtStageSpinner" class="tx-yt-stage-spinner">
              <div class="tx-yt-spin-ring"></div>
              <span style="font-family:JetBrains Mono,monospace;font-size:10.5px;font-weight:700;color:#CBD5E1;">Loading HD Stream...</span>
            </div>

            <!-- Stream / Codec Error Recovery State -->
            <div id="txYtStageMsg" class="tx-yt-stage-msg">
              <i class="fa-solid fa-triangle-exclamation" style="font-size:22px;color:#FBBF24;"></i>
              <div id="txYtStageMsgText" style="font-size:12.5px;font-weight:700;color:#E2E8F0;max-width:290px;">Could not decode this video format on this device.</div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
                <button id="txYtRetryBtn" type="button" style="min-height:36px;padding:0 14px;border-radius:10px;border:none;background:#38BDF8;color:#050508;font-size:11.5px;font-weight:800;cursor:pointer;">Retry</button>
                <button id="txYtOpenExtBtn" type="button" style="min-height:36px;padding:0 14px;border-radius:10px;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.08);color:#FFFFFF;font-size:11.5px;font-weight:700;cursor:pointer;">Open Externally</button>
              </div>
            </div>

            <!-- Double-Tap ±10s Seek Feedback -->
            <div id="txYtSeekLeftFb" class="tx-yt-seek-feedback is-left"><i class="fa-solid fa-rotate-left"></i> 10s</div>
            <div id="txYtSeekRightFb" class="tx-yt-seek-feedback is-right">10s <i class="fa-solid fa-rotate-right"></i></div>
            <div id="txYtSeekZones" class="tx-yt-seek-zones">
              <div data-zone="left"></div>
              <div data-zone="center"></div>
              <div data-zone="right"></div>
            </div>

            <!-- Pre-Roll Ad HUD -->
            <div id="txAdHud" class="tx-ad-hud">
              <div class="tx-ad-top-row">
                <div class="tx-ad-timer-pill">
                  <span class="tx-ad-tag">AD</span>
                  <span id="txAdTimeStatus">Ad 1 of 1 • 0:00 / 0:15 • Ends in 15s</span>
                </div>
              </div>
              <div class="tx-ad-bottom-row">
                <div class="tx-ad-sponsor-card">
                  <div style="min-width:0;flex:1;">
                    <div id="txAdSponsorName" style="font-size:11px;font-weight:800;color:#38BDF8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Sponsor</div>
                    <div id="txAdHeadline" style="font-size:11px;color:#E2E8F0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Featured Campaign</div>
                  </div>
                  <a id="txAdCtaLink" class="tx-ad-cta-btn" href="explore.html">Visit</a>
                </div>
                <button id="txAdSkipBtn" type="button" class="tx-ad-skip-btn" disabled>Ad ends in 15s</button>
              </div>
            </div>

            <!-- Custom Player Controls -->
            <div id="txYtControls" class="tx-yt-controls">
              <div id="txYtProgressWrap" class="tx-yt-progress-wrap" role="slider" aria-label="Video Seek Bar">
                <div class="tx-yt-progress-track">
                  <div id="txYtProgressBuf" class="tx-yt-progress-buf"></div>
                  <div id="txYtProgressFill" class="tx-yt-progress-fill"></div>
                </div>
              </div>
              <div class="tx-yt-ctrl-row">
                <div class="tx-yt-ctrl-group">
                  <button id="txYtPlayBtn" type="button" class="tx-yt-ctrl-btn" aria-label="Play or Pause"><i class="fa-solid fa-pause"></i></button>
                  <button id="txYtMuteBtn" type="button" class="tx-yt-ctrl-btn" aria-label="Mute or Unmute"><i class="fa-solid fa-volume-high"></i></button>
                  <span id="txYtTimeReadout" class="tx-yt-time-readout">0:00 / 0:00</span>
                </div>
                <div class="tx-yt-ctrl-group">
                  <button id="txYtQualityBtn" type="button" class="tx-yt-ctrl-btn" aria-label="Video Quality" style="color:#38BDF8;">${escapeHtml(preferredQuality.toUpperCase())}</button>
                  <button id="txYtSpeedBtn" type="button" class="tx-yt-ctrl-btn" aria-label="Playback Speed">1x</button>
                  <button id="txYtFsBtn" type="button" class="tx-yt-ctrl-btn" aria-label="Fullscreen"><i class="fa-solid fa-expand"></i></button>
                </div>
              </div>
            </div>
          </div>

          <div class="tx-yt-meta-wrap">
            <div id="txYtTags" class="tx-yt-tags"></div>
            <h2 id="txYtTitle" class="tx-yt-title">Video Title</h2>
            <div id="txYtStatsRow" class="tx-yt-stats-row"></div>

            <div class="tx-yt-action-pills">
              <button id="txYtLikeBtn" type="button" class="tx-yt-pill-btn"><i class="fa-regular fa-thumbs-up"></i><span id="txYtLikeCount">0</span></button>
              <button id="txYtDislikeBtn" type="button" class="tx-yt-pill-btn"><i class="fa-regular fa-thumbs-down"></i><span>Dislike</span></button>
              <button id="txYtShareBtn" type="button" class="tx-yt-pill-btn"><i class="fa-solid fa-share"></i><span>Share</span></button>
              <button id="txYtSaveBtn" type="button" class="tx-yt-pill-btn"><i class="fa-regular fa-bookmark"></i><span>Save</span></button>
              <button id="txYtExternalPillBtn" type="button" class="tx-yt-pill-btn" style="display:none;"><i class="fa-brands fa-youtube" style="color:#F43F5E;"></i><span>YouTube</span></button>
            </div>

            <div class="tx-yt-creator-bar">
              <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                <img id="txYtCreatorAvatar" src="favicon.png" alt="Creator" style="width:40px;height:40px;border-radius:9999px;object-fit:cover;border:1px solid rgba(139,92,246,0.45);flex-shrink:0;">
                <div style="min-width:0;">
                  <div id="txYtCreatorName" style="font-size:13.5px;font-weight:800;color:#FFFFFF;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Tournyx Esports</div>
                  <div style="font-size:11px;color:#94A3B8;">Verified Arena Creator</div>
                </div>
              </div>
              <button id="txYtFollowBtn" type="button"
                style="min-height:36px;padding:0 16px;border-radius:9999px;border:none;background:linear-gradient(135deg,#8B5CF6,#38BDF8);color:#FFFFFF;font-size:12px;font-weight:800;cursor:pointer;flex-shrink:0;">
                Follow
              </button>
            </div>

            <div id="txYtDescBox" class="tx-yt-desc-box">
              <div style="font-size:10.5px;font-weight:800;color:#38BDF8;text-transform:uppercase;letter-spacing:0.08em;margin-bottom:4px;">Description</div>
              <div id="txYtDescText" class="tx-yt-desc-text is-clamped"></div>
              <div id="txYtDescToggle" style="font-size:11.5px;font-weight:800;color:#A78BFA;margin-top:6px;">Show more</div>
            </div>
          </div>
        </div>

        <aside class="tx-yt-upnext-col" aria-label="Similar Videos">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <div style="font-size:12.5px;font-weight:800;letter-spacing:0.04em;color:#E2E8F0;text-transform:uppercase;">Similar Videos • Up Next</div>
            <span style="font-family:JetBrains Mono,monospace;font-size:10px;color:#38BDF8;">AUTO QUEUE</span>
          </div>
          <div id="txYtUpNextList" style="display:flex;flex-direction:column;gap:10px;"></div>
        </aside>
      </div>
    `;

    document.body.appendChild(ov);
    bindPlayerControls(ov);
    return ov;
  }

  function destroyActiveHls() {
    if (activeHls) {
      try { activeHls.destroy(); } catch (e) {}
      activeHls = null;
    }
  }

  function attachVideoSource(videoEl, url, poster) {
    destroyActiveHls();
    videoEl.poster = poster || "og-banner.png";
    videoEl.__txCodecWarned = false;
    const cleanUrl = String(url || "").split("#")[0];
    const isHls = /\.m3u8(\?|$)/i.test(cleanUrl);
    if (isHls && window.Hls && window.Hls.isSupported()) {
      const lowData = isLowDataOrLite() || preferredQuality === "480p";
      activeHls = new window.Hls({
        maxBufferLength: lowData ? 10 : 22,
        maxMaxBufferLength: lowData ? 18 : 40,
        startLevel: lowData ? 0 : -1,
        enableWorker: true
      });
      activeHls.loadSource(cleanUrl);
      activeHls.attachMedia(videoEl);
      activeHls.on(window.Hls.Events.MANIFEST_PARSED, () => {
        if (preferredQuality !== "auto") applyHlsQualityLevel(activeHls, preferredQuality);
      });
    } else {
      videoEl.src = cleanUrl;
    }
  }

  function bindPlayerControls(ov) {
    const videoEl = ov.querySelector("#txYtVideoEl");
    const iframeEl = ov.querySelector("#txYtIframeEl");
    const controlsEl = ov.querySelector("#txYtControls");
    const progressWrap = ov.querySelector("#txYtProgressWrap");
    const progressFill = ov.querySelector("#txYtProgressFill");
    const progressBuf = ov.querySelector("#txYtProgressBuf");
    const timeReadout = ov.querySelector("#txYtTimeReadout");
    const playBtn = ov.querySelector("#txYtPlayBtn");
    const muteBtn = ov.querySelector("#txYtMuteBtn");
    const qualityBtn = ov.querySelector("#txYtQualityBtn");
    const speedBtn = ov.querySelector("#txYtSpeedBtn");
    const fsBtn = ov.querySelector("#txYtFsBtn");
    const adSkipBtn = ov.querySelector("#txAdSkipBtn");
    const stageMsg = ov.querySelector("#txYtStageMsg");
    const stageMsgText = ov.querySelector("#txYtStageMsgText");

    const pokeControls = () => {
      controlsEl.classList.remove("is-faded");
      clearTimeout(controlsFadeTimer);
      if (!videoEl.paused) {
        controlsFadeTimer = setTimeout(() => {
          if (!videoEl.paused && !inAdMode) controlsEl.classList.add("is-faded");
        }, 3200);
      }
    };

    const togglePlay = () => {
      if (videoEl.paused) videoEl.play().catch(() => {});
      else videoEl.pause();
      pokeControls();
    };

    const seekBy = (deltaSec) => {
      if (inAdMode || !Number.isFinite(videoEl.duration)) return;
      videoEl.currentTime = Math.max(0, Math.min(videoEl.duration, videoEl.currentTime + deltaSec));
      const fb = ov.querySelector(deltaSec < 0 ? "#txYtSeekLeftFb" : "#txYtSeekRightFb");
      if (fb) {
        fb.classList.add("is-showing");
        setTimeout(() => fb.classList.remove("is-showing"), 520);
      }
      haptic("light");
    };

    let lastTapAt = 0;
    let lastZone = "";
    ov.querySelector("#txYtSeekZones").addEventListener("click", (e) => {
      const zone = e.target?.dataset?.zone || "center";
      const now = Date.now();
      if (zone !== "center" && zone === lastZone && now - lastTapAt < 320) {
        seekBy(zone === "left" ? -10 : 10);
        lastTapAt = 0;
        return;
      }
      lastTapAt = now;
      lastZone = zone;
      if (controlsEl.classList.contains("is-faded")) pokeControls();
      else if (zone === "center") togglePlay();
    });

    playBtn.addEventListener("click", togglePlay);
    muteBtn.addEventListener("click", () => {
      videoEl.muted = !videoEl.muted;
      muteBtn.innerHTML = `<i class="fa-solid ${videoEl.muted ? "fa-volume-xmark" : "fa-volume-high"}"></i>`;
      pokeControls();
    });

    qualityBtn?.addEventListener("click", () => {
      const order = ["auto", "1080p", "720p", "480p"];
      const next = order[(order.indexOf(preferredQuality) + 1) % order.length];
      setPreferredQuality(next);
      window.showToast?.(`Video quality: ${next.toUpperCase()}`);
      pokeControls();
    });

    speedBtn.addEventListener("click", () => {
      if (inAdMode) return;
      speedIdx = (speedIdx + 1) % SPEED_STEPS.length;
      const rate = SPEED_STEPS[speedIdx];
      videoEl.playbackRate = rate;
      speedBtn.textContent = `${rate}x`;
      pokeControls();
    });

    fsBtn.addEventListener("click", async () => {
      const stage = ov.querySelector("#txYtVideoStage");
      try {
        if (!document.fullscreenElement) {
          await (stage.requestFullscreen?.() || videoEl.webkitEnterFullscreen?.());
          try { await screen.orientation?.lock?.("landscape"); } catch (e) {}
        } else {
          await document.exitFullscreen();
          try { screen.orientation?.unlock?.(); } catch (e) {}
        }
      } catch (e) {}
    });

    progressWrap.addEventListener("click", (e) => {
      if (inAdMode || !Number.isFinite(videoEl.duration) || videoEl.duration <= 0) return;
      const rect = progressWrap.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
      videoEl.currentTime = ratio * videoEl.duration;
      pokeControls();
    });

    iframeEl.addEventListener("load", () => {
      if (iframeEl.style.display !== "none") setStageSpinner(false);
    });

    videoEl.addEventListener("waiting", () => setStageSpinner(true, "Buffering HD..."));
    videoEl.addEventListener("stalled", () => setStageSpinner(true, "Reconnecting stream..."));
    videoEl.addEventListener("canplay", () => setStageSpinner(false));
    videoEl.addEventListener("playing", () => {
      setStageSpinner(false);
      stageMsg.classList.remove("is-active");
      playBtn.innerHTML = '<i class="fa-solid fa-pause"></i>';
      pokeControls();
    });

    videoEl.addEventListener("pause", () => {
      setStageSpinner(false);
      playBtn.innerHTML = '<i class="fa-solid fa-play"></i>';
      controlsEl.classList.remove("is-faded");
    });

    videoEl.addEventListener("error", () => {
      setStageSpinner(false);
      if (inAdMode) return;
      if (!ov.classList.contains("is-active")) return;
      if (stageMsgText) stageMsgText.textContent = "Could not play this stream inside the app.";
      stageMsg.classList.add("is-active");
    });

    ov.querySelector("#txYtRetryBtn").addEventListener("click", () => {
      stageMsg.classList.remove("is-active");
      if (currentItem) finishAdAndStartMainVideo(activeSessionToken);
    });

    const openExternalStream = () => {
      const url = safeUrl(currentItem?.videoUrl);
      if (!url) return;
      if (window.TournyxNative?.openExternal) window.TournyxNative.openExternal(url);
      else window.open(url, "_blank", "noopener,noreferrer");
    };
    ov.querySelector("#txYtOpenExtBtn").addEventListener("click", openExternalStream);
    ov.querySelector("#txYtExternalPillBtn").addEventListener("click", openExternalStream);

    videoEl.addEventListener("timeupdate", () => {
      const cur = Number(videoEl.currentTime) || 0;
      const dur = Number.isFinite(videoEl.duration) && videoEl.duration > 0
        ? videoEl.duration
        : (inAdMode ? Number(currentAdObj?.duration_sec || 15) : 0);

      // Windows WebView2 HEVC/H.265 Codec Watchdog: catches audio-only / zero-frame black screen
      if (!inAdMode && !videoEl.paused && !videoEl.__txCodecWarned && cur > 1.8 && videoEl.videoWidth === 0) {
        videoEl.__txCodecWarned = true;
        setStageSpinner(false);
        if (stageMsgText) {
          stageMsgText.textContent = "This older clip uses an HEVC/H.265 codec not supported by Windows WebView2. Open externally or watch on mobile.";
        }
        stageMsg.classList.add("is-active");
      }

      if (dur > 0) {
        progressFill.style.width = `${Math.min(100, (cur / dur) * 100)}%`;
        timeReadout.textContent = `${formatTime(cur)} / ${formatTime(dur)}`;
      }

      if (videoEl.buffered && videoEl.buffered.length > 0 && dur > 0) {
        const end = videoEl.buffered.end(videoEl.buffered.length - 1);
        progressBuf.style.width = `${Math.min(100, (end / dur) * 100)}%`;
      }

      if (inAdMode && currentAdObj) {
        const remaining = Math.max(0, Math.ceil(dur - cur));
        const statusEl = ov.querySelector("#txAdTimeStatus");
        if (statusEl) {
          statusEl.textContent = `Ad 1 of 1 • ${formatTime(cur)} / ${formatTime(dur)} • Ends in ${remaining}s`;
        }
        if (currentAdObj.skippable) {
          const skipAfter = Math.max(1, Number(currentAdObj.skip_after_sec) || 5);
          const untilSkip = Math.max(0, Math.ceil(skipAfter - cur));
          if (untilSkip <= 0) {
            adCanSkip = true;
            adSkipBtn.disabled = false;
            adSkipBtn.classList.add("is-ready");
            adSkipBtn.innerHTML = '<span>Skip Ad</span><i class="fa-solid fa-forward-step"></i>';
          } else {
            adCanSkip = false;
            adSkipBtn.disabled = true;
            adSkipBtn.classList.remove("is-ready");
            adSkipBtn.textContent = `Skip in ${untilSkip}s`;
          }
        } else {
          adCanSkip = false;
          adSkipBtn.disabled = true;
          adSkipBtn.classList.remove("is-ready");
          adSkipBtn.textContent = `Video starts in ${remaining}s`;
        }
      }
    });

    videoEl.addEventListener("ended", () => {
      if (inAdMode) {
        finishAdAndStartMainVideo(activeSessionToken);
      } else {
        const nextBtn = ov.querySelector("#txYtUpNextList button");
        if (nextBtn) nextBtn.click();
      }
    });

    adSkipBtn.addEventListener("click", () => {
      if (inAdMode && adCanSkip) {
        haptic("light");
        finishAdAndStartMainVideo(activeSessionToken);
      }
    });

    ov.querySelector("#txYtCloseBtn").addEventListener("click", closeYouTubePlayer);

    const likeBtn = ov.querySelector("#txYtLikeBtn");
    const dislikeBtn = ov.querySelector("#txYtDislikeBtn");
    const saveBtn = ov.querySelector("#txYtSaveBtn");
    const followBtn = ov.querySelector("#txYtFollowBtn");

    likeBtn.addEventListener("click", () => {
      haptic("light");
      itemLiked = !itemLiked;
      if (itemLiked) itemDisliked = false;
      likeBtn.classList.toggle("is-active", itemLiked);
      dislikeBtn.classList.toggle("is-active", itemDisliked);
      const baseLikes = Number(currentItem?.likes) || 0;
      ov.querySelector("#txYtLikeCount").textContent = String(baseLikes + (itemLiked ? 1 : 0));
      window.dispatchEvent(new CustomEvent("tournyx:video-like", { detail: { id: currentItem?.id, liked: itemLiked } }));
    });

    dislikeBtn.addEventListener("click", () => {
      haptic("light");
      itemDisliked = !itemDisliked;
      if (itemDisliked) itemLiked = false;
      dislikeBtn.classList.toggle("is-active", itemDisliked);
      likeBtn.classList.toggle("is-active", itemLiked);
      ov.querySelector("#txYtLikeCount").textContent = String(Number(currentItem?.likes) || 0);
    });

    saveBtn.addEventListener("click", () => {
      haptic("light");
      itemSaved = !itemSaved;
      saveBtn.classList.toggle("is-active", itemSaved);
      saveBtn.innerHTML = `<i class="${itemSaved ? "fa-solid" : "fa-regular"} fa-bookmark"></i><span>${itemSaved ? "Saved" : "Save"}</span>`;
    });

    followBtn.addEventListener("click", () => {
      haptic("light");
      isFollowing = !isFollowing;
      followBtn.textContent = isFollowing ? "Following" : "Follow";
      followBtn.style.background = isFollowing ? "rgba(255,255,255,0.10)" : "linear-gradient(135deg,#8B5CF6,#38BDF8)";
    });

    const shareHandler = () => {
      haptic("light");
      const shareUrl = `https://tournyx.in/?watch=${encodeURIComponent(currentItem?.id || "")}`;
      const title = currentItem?.title || "Tournyx Esports";
      const text = `Watch ${currentItem?.title || "this clutch highlight"} on Tournyx Esports!`;
      if (window.TournyxNative?.shareUniversal) {
        window.TournyxNative.shareUniversal({ title, text, url: shareUrl });
        return;
      }
      if (navigator.share) navigator.share({ title, text, url: shareUrl }).catch(() => {});
      else if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(shareUrl).then(() => window.showToast?.("Video link copied!")).catch(() => {});
      }
    };
    ov.querySelector("#txYtShareBtn").addEventListener("click", shareHandler);
    ov.querySelector("#txYtTopShareBtn").addEventListener("click", shareHandler);

    ov.querySelector("#txYtDescBox").addEventListener("click", () => {
      const txt = ov.querySelector("#txYtDescText");
      const tog = ov.querySelector("#txYtDescToggle");
      const clamped = txt.classList.toggle("is-clamped");
      tog.textContent = clamped ? "Show more" : "Show less";
    });

    document.addEventListener("keydown", (e) => {
      if (!ov.classList.contains("is-active")) return;
      if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
      if (e.key === "Escape") { e.preventDefault(); closeYouTubePlayer(); }
      else if (e.key === " " || e.key.toLowerCase() === "k") { e.preventDefault(); togglePlay(); }
      else if (e.key.toLowerCase() === "m") { e.preventDefault(); muteBtn.click(); }
      else if (e.key.toLowerCase() === "f") { e.preventDefault(); fsBtn.click(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); seekBy(-10); }
      else if (e.key === "ArrowRight") { e.preventDefault(); seekBy(10); }
    });
  }

  function rankSimilarVideos(target, pool) {
    const targetTags = new Set((target?.tags || []).map((t) => String(t).toLowerCase()));
    const targetGame = String(target?.game || "").toLowerCase();
    return (pool || [])
      .filter((v) => v && v.id !== target?.id)
      .map((v) => {
        let score = 0;
        if (String(v.game || "").toLowerCase() === targetGame && targetGame) score += 4;
        if (v.creator && v.creator === target?.creator) score += 2;
        (v.tags || []).forEach((t) => { if (targetTags.has(String(t).toLowerCase())) score += 2; });
        return { v, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 10)
      .map((x) => x.v);
  }

  function finishAdAndStartMainVideo(token) {
    if (token !== activeSessionToken || !currentItem) return;
    clearTimeout(activeAdTimer);
    inAdMode = false;
    currentAdObj = null;
    adCanSkip = false;

    const ov = document.getElementById("tx-yt-player-overlay");
    if (!ov) return;
    const videoEl = ov.querySelector("#txYtVideoEl");
    const iframeEl = ov.querySelector("#txYtIframeEl");
    const adHud = ov.querySelector("#txAdHud");
    const progressFill = ov.querySelector("#txYtProgressFill");
    const controlsEl = ov.querySelector("#txYtControls");
    const seekZones = ov.querySelector("#txYtSeekZones");
    const stageMsg = ov.querySelector("#txYtStageMsg");
    const extPill = ov.querySelector("#txYtExternalPillBtn");

    adHud.classList.remove("is-active");
    stageMsg.classList.remove("is-active");
    progressFill.classList.remove("is-ad");
    progressFill.style.width = "0%";
    setStageSpinner(true, "Starting HD Stream...");

    const ytId = extractYouTubeId(currentItem.videoUrl);
    if (ytId) {
      destroyActiveHls();
      videoEl.pause();
      videoEl.style.display = "none";
      controlsEl.style.display = "none";
      seekZones.style.display = "none";
      iframeEl.style.display = "block";
      if (extPill) extPill.style.display = "inline-flex";
      const safeOrigin = /^https?:/i.test(window.location.origin) ? `&origin=${encodeURIComponent(window.location.origin)}` : "";
      iframeEl.src = `https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&rel=0&modestbranding=1&playsinline=1&enablejsapi=1${safeOrigin}`;
      setTimeout(() => setStageSpinner(false), 2400);
      return;
    }

    if (extPill) extPill.style.display = "none";
    iframeEl.style.display = "none";
    iframeEl.src = "about:blank";
    videoEl.style.display = "block";
    controlsEl.style.display = "flex";
    seekZones.style.display = "grid";
    videoEl.playbackRate = SPEED_STEPS[speedIdx];
    videoEl.muted = false;

    const cleanSrc = safeUrl(currentItem.videoUrl);
    if (!cleanSrc) {
      setStageSpinner(false);
      stageMsg.classList.add("is-active");
      return;
    }
    attachVideoSource(videoEl, cleanSrc, currentItem.posterUrl);
    videoEl.play().catch(() => {
      videoEl.muted = true;
      const muteBtn = ov.querySelector("#txYtMuteBtn");
      if (muteBtn) muteBtn.innerHTML = '<i class="fa-solid fa-volume-xmark"></i>';
      videoEl.play().catch(() => setStageSpinner(false));
    });
  }

  async function openYouTubePlayer(item, catalog = []) {
    if (!item) return;
    const token = ++activeSessionToken;
    currentItem = item;
    itemLiked = false;
    itemDisliked = false;
    itemSaved = false;
    if (item.preferredQuality) setPreferredQuality(item.preferredQuality);
    if (Array.isArray(catalog) && catalog.length > 0) registeredCatalog = catalog;

    pauseAllFeedAndHeroVideos();
    notifyShellOverlay(true);
    document.body.classList.add("modal-open");

    const ov = ensurePlayerModalDom();
    ov.classList.add("is-active");
    setStageSpinner(true, "Loading HD Stream...");
    const layoutScroll = ov.querySelector(".tx-yt-layout");
    if (layoutScroll) layoutScroll.scrollTop = 0;

    ov.querySelector("#txYtLikeBtn")?.classList.remove("is-active");
    ov.querySelector("#txYtDislikeBtn")?.classList.remove("is-active");
    const saveBtn = ov.querySelector("#txYtSaveBtn");
    if (saveBtn) {
      saveBtn.classList.remove("is-active");
      saveBtn.innerHTML = '<i class="fa-regular fa-bookmark"></i><span>Save</span>';
    }

    ov.querySelector("#txYtTopTitle").textContent = item.title || "Tournyx Watch";
    ov.querySelector("#txYtTopBadge").textContent = item.isLive ? "LIVE STREAM" : (item.game || "HD CLUTCH");
    ov.querySelector("#txYtTitle").textContent = item.title || "Untitled Stream";
    ov.querySelector("#txYtStatsRow").innerHTML = `
      ${item.isLive ? '<span style="padding:2px 6px;border-radius:5px;background:#F43F5E;color:#fff;font-weight:900;font-size:9px;">LIVE</span>' : ""}
      <span>${escapeHtml(item.views || "1.2K views")}</span>
      <span>•</span>
      <span>${escapeHtml(item.publishedAt || "Just now")}</span>
    `;
    ov.querySelector("#txYtTags").innerHTML = (item.tags || [item.game || "Esports"]).slice(0, 6)
      .map((t) => `<span class="tx-yt-tag-chip">#${escapeHtml(String(t).replace(/^#/, ""))}</span>`).join("");
    ov.querySelector("#txYtLikeCount").textContent = String(Number(item.likes) || 0);
    ov.querySelector("#txYtCreatorName").textContent = item.creator || "Tournyx Esports";
    ov.querySelector("#txYtCreatorAvatar").src = safeUrl(item.creatorAvatar, "favicon.png");
    const descText = ov.querySelector("#txYtDescText");
    descText.textContent = item.description || "Official Tournyx Esports arena stream & highlight.";
    descText.classList.add("is-clamped");
    ov.querySelector("#txYtDescToggle").textContent = "Show more";

    const similar = rankSimilarVideos(item, registeredCatalog);
    const upNextList = ov.querySelector("#txYtUpNextList");
    upNextList.innerHTML = similar.length > 0 ? similar.map((sim, idx) => `
      <button type="button" class="tx-upnext-card" data-upnext-idx="${idx}">
        <div class="tx-upnext-thumb">
          <img src="${escapeHtml(safeUrl(sim.posterUrl, "og-banner.png"))}" alt="" loading="lazy">
          <span class="tx-upnext-dur">${escapeHtml(sim.isLive ? "LIVE" : (sim.duration || "HD"))}</span>
        </div>
        <div style="min-width:0;display:flex;flex-direction:column;justify-content:center;gap:4px;">
          <div style="font-size:12.5px;font-weight:800;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">${escapeHtml(sim.title)}</div>
          <div style="font-size:11px;color:#94A3B8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(sim.creator || "Tournyx")}</div>
          <div style="font-size:10.5px;color:#38BDF8;font-family:JetBrains Mono,monospace;">${escapeHtml(sim.views || "Trending")}</div>
        </div>
      </button>
    `).join("") : '<div style="font-size:12px;color:#94A3B8;padding:12px;border-radius:14px;background:rgba(14,16,30,0.7);">No more similar videos in this playlist.</div>';

    upNextList.querySelectorAll("[data-upnext-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const chosen = similar[Number(btn.dataset.upnextIdx)];
        if (chosen) openYouTubePlayer(chosen, registeredCatalog);
      });
    });

    // Use already-preloaded adsConfig (zero blocking delay!)
    const cfg = adsConfig || (await loadAdsConfig());
    if (token !== activeSessionToken) return;

    const cooldownMs = Math.max(0, Number(cfg?.cooldown_sec ?? 90)) * 1000;
    const validAds = Array.isArray(cfg?.ads) ? cfg.ads.filter((a) => safeUrl(a?.media_url)) : [];
    const shouldPlayAd = Boolean(cfg?.enabled) && validAds.length > 0 && (Date.now() - lastAdPlayedAt >= cooldownMs);

    if (!shouldPlayAd) {
      finishAdAndStartMainVideo(token);
      return;
    }

    const ad = validAds[adRoundRobinIdx % validAds.length];
    adRoundRobinIdx++;
    lastAdPlayedAt = Date.now();
    inAdMode = true;
    currentAdObj = ad;
    adCanSkip = false;

    const videoEl = ov.querySelector("#txYtVideoEl");
    const iframeEl = ov.querySelector("#txYtIframeEl");
    const adHud = ov.querySelector("#txAdHud");
    const progressFill = ov.querySelector("#txYtProgressFill");
    const controlsEl = ov.querySelector("#txYtControls");
    const adSkipBtn = ov.querySelector("#txAdSkipBtn");

    iframeEl.style.display = "none";
    iframeEl.src = "about:blank";
    videoEl.style.display = "block";
    controlsEl.style.display = "flex";
    progressFill.classList.add("is-ad");
    progressFill.style.width = "0%";

    ov.querySelector("#txAdSponsorName").textContent = ad.sponsor || "Sponsored";
    ov.querySelector("#txAdHeadline").textContent = ad.headline || "Featured Event";
    const ctaLink = ov.querySelector("#txAdCtaLink");
    ctaLink.textContent = ad.cta_text || "Learn More";
    ctaLink.href = safeUrl(ad.cta_url, "explore.html");
    const durGuess = Math.max(3, Number(ad.duration_sec) || 15);
    ov.querySelector("#txAdTimeStatus").textContent = `Ad 1 of 1 • 0:00 / ${formatTime(durGuess)} • Ends in ${durGuess}s`;
    adSkipBtn.disabled = true;
    adSkipBtn.classList.remove("is-ready");
    adSkipBtn.textContent = ad.skippable ? `Skip in ${Math.max(1, Number(ad.skip_after_sec) || 5)}s` : `Video starts in ${durGuess}s`;
    adHud.classList.add("is-active");

    videoEl.playbackRate = 1;
    videoEl.muted = false;
    attachVideoSource(videoEl, safeUrl(ad.media_url), safeUrl(ad.poster_url, "og-banner.png"));

    const onAdError = () => {
      if (inAdMode && token === activeSessionToken) finishAdAndStartMainVideo(token);
    };
    videoEl.addEventListener("error", onAdError, { once: true });

    clearTimeout(activeAdTimer);
    activeAdTimer = setTimeout(() => {
      if (inAdMode && token === activeSessionToken && videoEl.currentTime < 0.25) {
        finishAdAndStartMainVideo(token);
      }
    }, AD_STALL_FAILSAFE_MS);

    videoEl.play().catch(() => {
      videoEl.muted = true;
      videoEl.play().catch(onAdError);
    });
  }

  function closeYouTubePlayer() {
    activeSessionToken++;
    clearTimeout(activeAdTimer);
    clearTimeout(controlsFadeTimer);
    setStageSpinner(false);
    inAdMode = false;
    currentAdObj = null;
    destroyActiveHls();

    const ov = document.getElementById("tx-yt-player-overlay");
    if (ov) {
      const videoEl = ov.querySelector("#txYtVideoEl");
      const iframeEl = ov.querySelector("#txYtIframeEl");
      try {
        videoEl.pause();
        videoEl.removeAttribute("src");
        videoEl.load();
      } catch (e) {}
      if (iframeEl) iframeEl.src = "about:blank";
      ov.classList.remove("is-active");
    }

    if (document.querySelectorAll(".sheet-overlay.active, .modal.active").length === 0) {
      document.body.classList.remove("modal-open");
    }
    notifyShellOverlay(false);
    try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {}
  }

  window.addEventListener("pagehide", () => {
    clearInterval(heroAutoTimer);
    if (heroObserver) { try { heroObserver.disconnect(); } catch (e) {} }
    if (feedObserver) { try { feedObserver.disconnect(); } catch (e) {} }
    closeYouTubePlayer();
  });

  window.TournyxVideoEngine = {
    mountHero: mountGamingHeroStage,
    initFeedAutoplay,
    setPreferredQuality,
    registerCatalog(items) {
      if (Array.isArray(items)) registeredCatalog = items;
    },
    open: openYouTubePlayer,
    close: closeYouTubePlayer
  };

  function bootVideoEngine() {
    injectScopedPlayerStyles();
    loadAdsConfig(); // Warm ad config silently in background so video open is 0ms!
    mountGamingHeroStage();
    setTimeout(() => initFeedAutoplay(document), 450);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootVideoEngine, { once: true });
  } else {
    bootVideoEngine();
  }
})();
