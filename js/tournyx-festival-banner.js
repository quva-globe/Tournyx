(() => {
  "use strict";

  if (window.__txFestBannerBooted) return;
  window.__txFestBannerBooted = true;

  // STRICT DEDICATED-APP-ONLY GATE (Never mounts on main website tournyx.in)
  function isDedicatedAppContext() {
    try {
      const qs = window.location.search || "";
      let inFrame = false;
      try { inFrame = window.self !== window.top; } catch (e) { inFrame = true; }
      return Boolean(
        window.__TX_IS_DEDICATED_APP ||
        document.documentElement.classList.contains("is-native-app") ||
        document.documentElement.dataset.txNative === "true" ||
        document.documentElement.dataset.txDedicatedApp === "1" ||
        window.TournyxNative?.isNative ||
        window.TournyxNative?.isInShell ||
        window.TournyxAndroidBridge ||
        window.Capacitor?.isNativePlatform?.() ||
        window.__TAURI__ ||
        window.__TAURI_INTERNALS__ ||
        inFrame ||
        qs.indexOf("native=1") !== -1 ||
        qs.indexOf("app=1") !== -1 ||
        /TournyxApp|Capacitor|Tauri/i.test(navigator.userAgent || "")
      );
    } catch (e) {
      return false;
    }
  }

  function removeBannerOnWeb() {
    const slot = document.getElementById("tx-festival-spotlight");
    if (slot) {
      slot.innerHTML = "";
      slot.style.display = "none";
    }
  }

  if (!isDedicatedAppContext()) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", removeBannerOnWeb, { once: true });
    } else {
      removeBannerOnWeb();
    }
    return;
  }

  // Resilient Home detection across Android WebView, iOS WKWebView & Tauri
  function isHomeDocument() {
    const rawPath = (window.location.pathname || "/").replace(/\/+$/, "");
    const seg = (rawPath.split("/").pop() || "").toLowerCase();
    const byPath = seg === "" || seg === "index.html" || seg === "index";
    const byDom = Boolean(
      document.getElementById("tx-gaming-hero-stage") ||
      document.getElementById("socialFeedSection") ||
      document.getElementById("dailyCheckinCard")
    );
    return byDom || byPath;
  }

  const SUPABASE_URL = "https://zuatrwfrejnwfnldqqgy.supabase.co";
  const SUPABASE_ANON_KEY =
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp1YXRyd2ZyZWpud2ZubGRxcWd5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQwNDE5NjEsImV4cCI6MjA5OTYxNzk2MX0.zcJO4Es-DnuUKR-L_Eu44xIwmz4PxsFVCgs-t492t1g";
  const REMOTE_CACHE_KEY = "tx_fest_remote_v121";
  const REMOTE_TTL_MS = 15 * 60 * 1000;

  const ROTATING_HINTS = [
    'Search "Pongal Mega Cup" & ₹0 Scrims...',
    'Search "Free Fire MAX" harvest lobbies...',
    'Search "BGMI T1 / T2" custom rooms...',
    'Search "Tamil Nadu / Vellore" cups...',
    'Search "CODM Ranked" squad lobbies...',
    'Search "Giveaway Passes" & Pongal drops...'
  ];

  // =========================================================================
  // 1. PONGAL LAUNCH EDITION + INDIAN FESTIVAL CALENDAR (IST-AWARE)
  // =========================================================================
  const PONGAL_LAUNCH_SCENE = {
    id: "pongal_launch",
    isPongal: true,
    pill: "PONGAL APP LAUNCH • HARVEST DROP",
    title: "THAI PONGAL MEGA CUP",
    sub: "Celebrating Tournyx App Launch • ₹0 Harvest Scrims, 2× Streak & 0% UPI Winnings",
    icon: "pongal-pot",
    cta: "Join Pongal Cups",
    href: "explore.html?tab=tournaments",
    theme: {
      bg1: "#321606",
      bg2: "#160B1E",
      accent: "#FBBF24",
      accent2: "#FB923C",
      glow: "rgba(251, 191, 36, 0.44)",
      beam: "rgba(249, 115, 22, 0.24)",
      border: "rgba(251, 191, 36, 0.56)"
    }
  };

  const FESTIVAL_CALENDAR = [
    {
      id: "pongal",
      isPongal: true,
      ranges: [[12, 1, 12, 31], [1, 1, 1, 20]],
      ...PONGAL_LAUNCH_SCENE
    },
    {
      id: "republic_day",
      ranges: [[1, 24, 1, 27]],
      pill: "BHARAT REPUBLIC SERIES",
      title: "REPUBLIC DAY CUP",
      sub: "National Skill-Based Squad Showdowns • Verified Room Vaults",
      icon: "fa-flag",
      cta: "Play National Series",
      href: "explore.html",
      theme: { bg1: "#141132", bg2: "#08121B", accent: "#38BDF8", glow: "rgba(16,185,129,0.34)", beam: "rgba(245,158,11,0.18)", border: "rgba(56,189,248,0.48)" }
    },
    {
      id: "holi",
      ranges: [[2, 28, 3, 6]],
      pill: "FESTIVAL OF CLUTCHES",
      title: "HOLI NEON BRAWL",
      sub: "High-Voltage Free Fire MAX & BGMI Color-Drop Lobbies",
      icon: "fa-burst",
      cta: "Join Neon Brawl",
      href: "explore.html",
      theme: { bg1: "#290B3A", bg2: "#0B1228", accent: "#EC4899", glow: "rgba(236,72,153,0.40)", beam: "rgba(56,189,248,0.22)", border: "rgba(236,72,153,0.50)" }
    },
    {
      id: "independence_day",
      ranges: [[8, 13, 8, 16]],
      pill: "BHARAT PRO INVITATIONAL",
      title: "FREEDOM CLASH CUP",
      sub: "India's Biggest Skill-Based Squad Lobbies • 0% UPI Winnings",
      icon: "fa-award",
      cta: "Join Freedom Cup",
      href: "explore.html",
      theme: { bg1: "#0F1E2E", bg2: "#081414", accent: "#10B981", glow: "rgba(16,185,129,0.36)", beam: "rgba(245,158,11,0.20)", border: "rgba(16,185,129,0.48)" }
    },
    {
      id: "navratri",
      ranges: [[10, 8, 10, 22]],
      pill: "NAVRATRI & DUSSEHRA SERIES",
      title: "SHAKTI ARENA CUP",
      sub: "9 Nights of Verified Squad Lobbies, Streak Boosts & Rare Spins",
      icon: "fa-crown",
      cta: "Join 9-Night Cup",
      href: "explore.html",
      theme: { bg1: "#2E0C24", bg2: "#0F0A1D", accent: "#F59E0B", glow: "rgba(244,63,94,0.38)", beam: "rgba(251,191,36,0.20)", border: "rgba(245,158,11,0.50)" }
    },
    {
      id: "diwali",
      ranges: [[10, 28, 11, 14]],
      pill: "DIWALI GRAND CELEBRATION",
      title: "DIWALI DHAMAKA CUP",
      sub: "Festive Jackpot Wheel, Bonus Passes & Mega Prize Pool Lobbies",
      icon: "fa-fire-flame-curved",
      cta: "Claim Festive Drops",
      href: "giveaway.html",
      theme: { bg1: "#2D1606", bg2: "#12091E", accent: "#FBBF24", glow: "rgba(251,191,36,0.42)", beam: "rgba(245,158,11,0.24)", border: "rgba(251,191,36,0.56)" }
    }
  ];

  const DAILY_THEMES = [
    {
      pill: "SUNDAY PRIME FINALS", title: "SUNDAY GRAND FINALS",
      sub: "Peak Prize Pools • Verified Room Vaults • Instant UPI Winnings",
      icon: "fa-trophy", cta: "Enter Finals", href: "explore.html",
      theme: { bg1: "#21113B", bg2: "#090B1A", accent: "#FBBF24", glow: "rgba(251,191,36,0.36)", beam: "rgba(139,92,246,0.22)", border: "rgba(251,191,36,0.48)" }
    },
    {
      pill: "MONDAY RANK RESET", title: "MONDAY GRIND ARENA",
      sub: "Fresh Leaderboard Reset • ₹0 Warmup Scrims & Streak Boost",
      icon: "fa-ranking-star", cta: "Climb Ranks", href: "leaderboard.html",
      theme: { bg1: "#0E1A36", bg2: "#070A16", accent: "#38BDF8", glow: "rgba(56,189,248,0.36)", beam: "rgba(139,92,246,0.20)", border: "rgba(56,189,248,0.46)" }
    },
    {
      pill: "TUESDAY CLUTCH DROP", title: "TACTICAL SCRIM NIGHT",
      sub: "T1 / T2 / T3 Custom Rooms • Zero-Ping Clan Voice Ready",
      icon: "fa-crosshairs", cta: "Book Free Slot", href: "explore.html?tab=scrims",
      theme: { bg1: "#0A2424", bg2: "#070B16", accent: "#10B981", glow: "rgba(16,185,129,0.36)", beam: "rgba(56,189,248,0.20)", border: "rgba(16,185,129,0.46)" }
    },
    {
      pill: "WEDNESDAY WARZONE", title: "MIDWEEK CLASH CUPS",
      sub: "Free Fire MAX & BGMI Squad Drops • Verified E-Certificates",
      icon: "fa-shield-halved", cta: "Explore Cups", href: "explore.html",
      theme: { bg1: "#1D103A", bg2: "#080A18", accent: "#A78BFA", glow: "rgba(139,92,246,0.40)", beam: "rgba(56,189,248,0.20)", border: "rgba(167,139,250,0.48)" }
    },
    {
      pill: "THURSDAY SQUAD SHOWDOWN", title: "CLAN DOMINANCE LIVE",
      sub: "Form Your 4-Man Roster • Instant Room ID & 60s Pass Vault",
      icon: "fa-people-group", cta: "Join Giveaway", href: "giveaway.html",
      theme: { bg1: "#261428", bg2: "#090B18", accent: "#F59E0B", glow: "rgba(245,158,11,0.34)", beam: "rgba(168,85,247,0.20)", border: "rgba(245,158,11,0.46)" }
    },
    {
      pill: "FRIDAY MEGA DROP", title: "FRIDAY NIGHT MEGA",
      sub: "High-Stakes Custom Lobbies • Daily Spin Jackpot Unlocked",
      icon: "fa-fire", cta: "Spin & Win", action: "spin",
      theme: { bg1: "#260D2A", bg2: "#0A0A1A", accent: "#FB7185", glow: "rgba(244,63,94,0.38)", beam: "rgba(251,191,36,0.20)", border: "rgba(251,113,133,0.48)" }
    },
    {
      pill: "SATURDAY PRO SERIES", title: "WEEKEND CHAMPIONSHIP",
      sub: "Back-to-Back Skill Cups • 0% Fee UPI Prize Withdrawals",
      icon: "fa-crown", cta: "Claim Offers", href: "offer.html",
      theme: { bg1: "#1A1038", bg2: "#090C1C", accent: "#FBBF24", glow: "rgba(139,92,246,0.40)", beam: "rgba(56,189,248,0.22)", border: "rgba(251,191,36,0.50)" }
    }
  ];

  const FEATURE_DROPS = [
    { tag: "PONGAL DROP", title: "₹0 Harvest Scrims", sub: "Instant Slot + Room Vault", icon: "fa-sun", color: "#FBBF24", href: "explore.html?tab=scrims&entry=free" },
    { tag: "JACKPOT WHEEL", title: "1 Free Spin Daily", sub: "Win Passes & +120 PTS", icon: "fa-dharmachakra", color: "#FB923C", action: "spin" },
    { tag: "CREATOR BOUNTY", title: "Earn From Clutches", sub: "+25 PTS per 1K Views", icon: "fa-video", color: "#FB7185", action: "upload" },
    { tag: "0% FEE VAULT", title: "Instant UPI Payout", sub: "Protected Escrow Wallet", icon: "fa-indian-rupee-sign", color: "#10B981", href: "withdraw.html" }
  ];

  const UNIQUE_UTILITIES = [
    { name: "Daily Spin", sub: "1× Free Pass", badge: "FREE", icon: "fa-dharmachakra", color: "#FBBF24", action: "spin" },
    { name: "Giveaways", sub: "Pongal Drops", badge: "HOT", icon: "fa-gift", color: "#10B981", href: "giveaway.html" },
    { name: "Offers Wall", sub: "Bonus PTS", badge: "NEW", icon: "fa-tags", color: "#FB7185", href: "offer.html" },
    { name: "Refer & Rank", sub: "Earn Together", badge: "PRO", icon: "fa-ranking-star", color: "#38BDF8", href: "refer.html" }
  ];

  // Bespoke Inline SVG: Animated Pongal Pot (Paanai) + Overflowing Sweet Rice + Sugarcane + Rising Sun
  const PONGAL_POT_SVG = `
    <svg class="tx-pongal-svg" viewBox="0 0 84 84" width="66" height="66" aria-hidden="true">
      <defs>
        <radialGradient id="txPongalSun" cx="50%" cy="46%" r="50%">
          <stop offset="0%" stop-color="#FEF08A"/>
          <stop offset="55%" stop-color="#F59E0B"/>
          <stop offset="100%" stop-color="#EA580C" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="txPotClay" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#F97316"/>
          <stop offset="55%" stop-color="#C2410C"/>
          <stop offset="100%" stop-color="#7C2D12"/>
        </linearGradient>
        <linearGradient id="txCane" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#4ADE80"/>
          <stop offset="100%" stop-color="#15803D"/>
        </linearGradient>
      </defs>
      <!-- Rising Harvest Sun Halo -->
      <circle cx="42" cy="36" r="28" fill="url(#txPongalSun)" opacity="0.58"/>
      <!-- Crossed Sugarcane Stalks -->
      <g stroke="url(#txCane)" stroke-width="3.2" stroke-linecap="round">
        <line x1="20" y1="68" x2="12" y2="16"/>
        <line x1="64" y1="68" x2="72" y2="16"/>
      </g>
      <path d="M12 20 Q4 12 9 8 M72 20 Q80 12 75 8" fill="none" stroke="#86EFAC" stroke-width="2" stroke-linecap="round"/>
      <!-- Rising Steam Wisps -->
      <path class="tx-pongal-steam s1" d="M34 26 Q31 20 35 14" fill="none" stroke="#FEF08A" stroke-width="2" stroke-linecap="round"/>
      <path class="tx-pongal-steam s2" d="M42 24 Q45 17 41 11" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/>
      <path class="tx-pongal-steam s3" d="M50 26 Q53 20 49 14" fill="none" stroke="#FDE68A" stroke-width="2" stroke-linecap="round"/>
      <!-- Pongal Pot Body -->
      <ellipse cx="42" cy="56" rx="20" ry="16" fill="url(#txPotClay)" stroke="#FDBA74" stroke-width="1.3"/>
      <path d="M25 53 Q42 60 59 53" fill="none" stroke="#FDE047" stroke-width="2" stroke-dasharray="3 3"/>
      <path d="M27 61 Q42 66 57 61" fill="none" stroke="#FEF9C3" stroke-width="1.5"/>
      <!-- Pot Neck & Overflowing Sweet Pongal Foam -->
      <rect x="30" y="37" width="24" height="7" rx="3.5" fill="#9A3412" stroke="#FDBA74" stroke-width="1"/>
      <path class="tx-pongal-foam" d="M29 38 C29 30 37 28 42 31 C47 28 55 30 55 38 C53 41 49 38 47 44 C45 40 40 40 38 45 C36 39 32 41 29 38 Z" fill="#FFFBEB"/>
      <!-- Turmeric Leaf Collar -->
      <path d="M28 42 Q42 46 56 42" fill="none" stroke="#22C55E" stroke-width="2.2" stroke-linecap="round"/>
    </svg>
  `;

  function escapeHtml(str) {
    return String(str ?? "").replace(/[&<>"'`=/]/g, (s) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "/": "&#x2F;", "`": "&#x60;", "=": "&#x3D;"
    }[s]));
  }

  function safeRoute(raw, fallback = "explore.html") {
    const s = String(raw || "").trim().replace(/^\/+/, "");
    if (/^[a-z0-9_-]+(\.html)?(\?[a-z0-9=&_%+-]+)?$/i.test(s)) return s;
    return fallback;
  }

  function safeCssColor(raw, fallback) {
    const s = String(raw || "").trim();
    if (/^#[0-9a-f]{3,8}$/i.test(s) || /^rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+(?:\s*,\s*[\d.]+)?\s*\)$/i.test(s)) {
      return s;
    }
    return fallback;
  }

  function getIstNow() {
    const now = new Date();
    const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
    return new Date(utcMs + 5.5 * 60 * 60 * 1000);
  }

  function isDateInRange(m, d, [sm, sd, em, ed]) {
    const cur = m * 100 + d;
    return cur >= (sm * 100 + sd) && cur <= (em * 100 + ed);
  }

  function resolvePrimaryFestivalOrDay() {
    const ist = getIstNow();
    const m = ist.getMonth() + 1;
    const d = ist.getDate();
    for (const fest of FESTIVAL_CALENDAR) {
      if (fest.ranges.some((rng) => isDateInRange(m, d, rng))) return fest;
    }
    return DAILY_THEMES[ist.getDay()] || PONGAL_LAUNCH_SCENE;
  }

  function buildLoopingScenes(primarySpec, localJsonOverride, remoteOverride) {
    let lead = primarySpec;

    if (localJsonOverride && localJsonOverride.enabled !== false && localJsonOverride.title) {
      lead = {
        ...primarySpec,
        isPongal: localJsonOverride.theme_preset === "pongal" || primarySpec.isPongal,
        pill: localJsonOverride.badge || primarySpec.pill,
        title: localJsonOverride.title,
        sub: localJsonOverride.subtitle || primarySpec.sub,
        icon: localJsonOverride.theme_preset === "pongal" ? "pongal-pot" : (localJsonOverride.icon || primarySpec.icon),
        cta: localJsonOverride.cta_text || primarySpec.cta,
        href: localJsonOverride.cta_href || primarySpec.href,
        theme: localJsonOverride.theme || primarySpec.theme
      };
    }

    if (remoteOverride && remoteOverride.title) {
      lead = {
        ...lead,
        pill: remoteOverride.tag || lead.pill,
        title: remoteOverride.title,
        sub: remoteOverride.subtitle || lead.sub,
        cta: remoteOverride.cta_text || lead.cta || "Explore Drop",
        href: remoteOverride.cta_href || lead.href || "explore.html",
        theme: remoteOverride.theme || lead.theme
      };
    }

    return [
      lead,
      {
        pill: "PONGAL HARVEST SCRIMS • ₹0",
        title: "FREE CUSTOM SCRIMS",
        sub: "Instant Slot Confirmation • Auto Room ID & 60s Password Vault",
        icon: "fa-bolt",
        cta: "Book ₹0 Slot",
        href: "explore.html?tab=scrims&entry=free",
        theme: { bg1: "#0B2436", bg2: "#070A16", accent: "#38BDF8", glow: "rgba(56,189,248,0.40)", beam: "rgba(16,185,129,0.20)", border: "rgba(56,189,248,0.48)" }
      },
      {
        pill: "CREATOR BOUNTY • 1080P",
        title: "DROP CLUTCH & EARN",
        sub: "Upload HD Clutches • Unlock +25 TX PTS Every 1K Verified Views",
        icon: "fa-clapperboard",
        cta: "Upload HD Clip",
        action: "upload",
        theme: { bg1: "#2A0C26", bg2: "#0A0A18", accent: "#FB7185", glow: "rgba(244,63,94,0.40)", beam: "rgba(139,92,246,0.22)", border: "rgba(251,113,133,0.48)" }
      },
      {
        pill: "ESCROW PROTECTED",
        title: "0% FEE UPI PAYOUTS",
        sub: "Verified Skill Winnings Transferred Directly to Your UPI Vault",
        icon: "fa-wallet",
        cta: "Open UPI Vault",
        href: "withdraw.html",
        theme: { bg1: "#072620", bg2: "#070B16", accent: "#10B981", glow: "rgba(16,185,129,0.40)", beam: "rgba(251,191,36,0.18)", border: "rgba(16,185,129,0.48)" }
      }
    ];
  }

  function getPrimeScrimCountdownLabel() {
    const ist = getIstNow();
    const target = new Date(ist.getTime());
    target.setHours(20, 0, 0, 0);
    if (ist.getHours() >= 20 && ist.getHours() < 23) return "8 PM IST PRIME LOBBIES LIVE";
    if (ist.getHours() >= 23) target.setDate(target.getDate() + 1);
    const diffMins = Math.max(1, Math.floor((target.getTime() - ist.getTime()) / 60000));
    const hrs = Math.floor(diffMins / 60);
    const mins = diffMins % 60;
    return `8 PM IST DROP IN ${hrs}H ${String(mins).padStart(2, "0")}M`;
  }

  // Zero-Overflow Self-Contained Pongal Kinetic Banner CSS
  function injectKineticBannerStyles() {
    if (document.getElementById("tx-fest-v121-css")) return;
    const st = document.createElement("style");
    st.id = "tx-fest-v121-css";
    st.textContent = `
      #tx-festival-spotlight {
        position: relative;
        display: block !important;
        width: 100%;
        max-width: 100%;
        box-sizing: border-box;
        border-radius: 24px;
        overflow: hidden;
        padding: 15px 13px 13px;
        background:
          radial-gradient(circle at 82% 8%, var(--tx-fest-glow, rgba(251, 191, 36, 0.42)) 0%, transparent 56%),
          radial-gradient(circle at 12% 0%, rgba(234, 88, 12, 0.22) 0%, transparent 50%),
          linear-gradient(166deg, var(--tx-fest-bg1, #321606) 0%, var(--tx-fest-bg2, #160B1E) 58%, #060710 100%);
        border: 1px solid var(--tx-fest-border, rgba(251, 191, 36, 0.56));
        box-shadow: 0 20px 44px -16px rgba(0, 0, 0, 0.88), inset 0 1px 0 rgba(254, 240, 138, 0.34);
        isolation: isolate;
        contain: layout style paint;
      }
      #tx-festival-spotlight *,
      #tx-festival-spotlight *::before,
      #tx-festival-spotlight *::after {
        box-sizing: border-box;
      }

      /* Animated Pongal Harvest Sunburst Rays + Rotating Kolam Halo */
      .tx-fest-beam {
        position: absolute;
        top: -32%;
        left: 50%;
        width: 185%;
        height: 125%;
        pointer-events: none;
        z-index: 0;
        transform-origin: top center;
        background: conic-gradient(
          from 164deg at 50% 0%,
          transparent 0deg,
          var(--tx-fest-beam, rgba(249, 115, 22, 0.22)) 12deg,
          rgba(254, 240, 138, 0.16) 19deg,
          var(--tx-fest-beam, rgba(251, 191, 36, 0.18)) 27deg,
          transparent 44deg
        );
        animation: txSpotlightSweep 5.4s ease-in-out infinite alternate;
      }
      @keyframes txSpotlightSweep {
        0%   { transform: translateX(-50%) rotate(-14deg); opacity: 0.62; }
        50%  { transform: translateX(-50%) rotate(0deg);   opacity: 1; }
        100% { transform: translateX(-50%) rotate(14deg);  opacity: 0.72; }
      }

      .tx-fest-sparkles {
        position: absolute;
        inset: 0;
        pointer-events: none;
        z-index: 1;
        background-image:
          radial-gradient(2px 2px at 10% 18%, #FDE047, transparent),
          radial-gradient(1.5px 1.5px at 26% 10%, #FFFFFF, transparent),
          radial-gradient(2px 2px at 74% 12%, #FB923C, transparent),
          radial-gradient(1.8px 1.8px at 90% 22%, #FBBF24, transparent),
          radial-gradient(1.5px 1.5px at 48% 24%, rgba(255, 255, 255, 0.85), transparent),
          radial-gradient(2px 2px at 18% 42%, rgba(251, 191, 36, 0.80), transparent),
          radial-gradient(1.5px 1.5px at 84% 40%, rgba(74, 222, 128, 0.75), transparent);
        animation: txFestSparkleTwinkle 2.4s ease-in-out infinite alternate;
      }
      @keyframes txFestSparkleTwinkle {
        0%   { opacity: 0.30; transform: translateY(0px); }
        100% { opacity: 1;    transform: translateY(-3px); }
      }

      /* Festive Mango-Leaf / Kolam Top Border Accent */
      .tx-fest-toran-line {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 3px;
        z-index: 2;
        background: linear-gradient(90deg, #16A34A 0%, #FBBF24 25%, #F97316 50%, #FBBF24 75%, #16A34A 100%);
        opacity: 0.92;
      }

      .tx-fest-stage-row {
        position: relative;
        z-index: 3;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin-bottom: 10px;
        min-height: 92px;
        width: 100%;
        min-width: 0;
      }
      .tx-fest-copy-col {
        flex: 1 1 0%;
        min-width: 0;
        text-align: left;
      }
      .tx-fest-copy-col.is-anim {
        animation: txKineticSlideIn 0.38s cubic-bezier(0.16, 1, 0.3, 1) both;
      }
      @keyframes txKineticSlideIn {
        from { opacity: 0; transform: translate3d(0, 8px, 0); }
        to   { opacity: 1; transform: translate3d(0, 0, 0); }
      }
      .tx-fest-pill {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        max-width: 100%;
        padding: 3px 9px;
        border-radius: 9999px;
        background: rgba(5, 6, 14, 0.78);
        border: 1px solid var(--tx-fest-accent, #FBBF24);
        font-family: "JetBrains Mono", ui-monospace, monospace;
        font-size: 8.5px;
        font-weight: 800;
        letter-spacing: 0.10em;
        text-transform: uppercase;
        color: var(--tx-fest-accent, #FBBF24);
        margin-bottom: 5px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .tx-fest-title {
        font-family: "Orbitron", "Plus Jakarta Sans", sans-serif;
        font-size: clamp(16px, 4.6vw, 24px);
        font-weight: 900;
        line-height: 1.12;
        letter-spacing: 0.03em;
        margin: 0;
        overflow-wrap: break-word;
        background: linear-gradient(95deg, #FFFFFF 10%, var(--tx-fest-accent, #FDE68A) 52%, #FFFFFF 90%);
        background-size: 200% auto;
        -webkit-background-clip: text;
        background-clip: text;
        color: transparent;
        animation: txTitleMetallicFlow 3.4s linear infinite;
      }
      @keyframes txTitleMetallicFlow {
        0%   { background-position: 0% center; }
        100% { background-position: 200% center; }
      }
      .tx-fest-sub {
        font-size: 11px;
        font-weight: 600;
        color: #E2E8F0;
        margin: 4px 0 8px;
        line-height: 1.32;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }
      .tx-fest-cta-btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        min-height: 31px;
        padding: 0 12px;
        border-radius: 9999px;
        border: none;
        background: linear-gradient(135deg, var(--tx-fest-accent, #FBBF24) 0%, #FEF08A 135%);
        color: #090600;
        font-family: "Plus Jakarta Sans", sans-serif;
        font-size: 10.5px;
        font-weight: 900;
        cursor: pointer;
        box-shadow: 0 6px 16px rgba(0, 0, 0, 0.45);
        white-space: nowrap;
      }
      .tx-fest-cta-btn:active { transform: scale(0.94); }

      /* Pongal Pot & Emblem Stage Orb */
      .tx-fest-prop-orb {
        position: relative;
        width: 74px;
        height: 74px;
        border-radius: 22px;
        background: radial-gradient(circle at 32% 28%, rgba(254, 240, 138, 0.24) 0%, rgba(234, 88, 12, 0.26) 54%, rgba(7, 9, 18, 0.92) 100%);
        border: 1px solid var(--tx-fest-accent, #FBBF24);
        box-shadow: 0 12px 26px rgba(0, 0, 0, 0.60), 0 0 24px -4px var(--tx-fest-glow, rgba(251, 191, 36, 0.55));
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 26px;
        color: var(--tx-fest-accent, #FBBF24);
        flex-shrink: 0;
        animation: txPropHoverFloat 3.1s ease-in-out infinite;
      }
      .tx-fest-prop-orb::after {
        content: "";
        position: absolute;
        inset: -5px;
        border-radius: 26px;
        border: 1.5px dashed rgba(254, 240, 138, 0.36);
        animation: txPropOrbitSpin 14s linear infinite;
        pointer-events: none;
      }
      .tx-pongal-steam {
        animation: txPongalSteamRise 2.2s ease-in-out infinite;
      }
      .tx-pongal-steam.s2 { animation-delay: 0.45s; }
      .tx-pongal-steam.s3 { animation-delay: 0.90s; }
      @keyframes txPongalSteamRise {
        0%   { opacity: 0.25; transform: translateY(3px); }
        55%  { opacity: 1;    transform: translateY(-3px); }
        100% { opacity: 0.20; transform: translateY(-6px); }
      }
      .tx-pongal-foam {
        transform-origin: 42px 37px;
        animation: txPongalBoil 1.8s ease-in-out infinite alternate;
      }
      @keyframes txPongalBoil {
        0%   { transform: scaleY(0.96); }
        100% { transform: scaleY(1.06); }
      }
      @keyframes txPropHoverFloat {
        0%, 100% { transform: translate3d(0, 0, 0) rotate(-1.5deg); }
        50%      { transform: translate3d(0, -5px, 0) rotate(2deg); }
      }
      @keyframes txPropOrbitSpin {
        to { transform: rotate(360deg); }
      }

      .tx-fest-dots {
        position: relative;
        z-index: 3;
        display: flex;
        align-items: center;
        gap: 5px;
        margin-bottom: 10px;
      }
      .tx-fest-dot {
        height: 4px;
        width: 10px;
        border-radius: 9999px;
        border: none;
        padding: 0;
        background: rgba(255, 255, 255, 0.22);
        cursor: pointer;
        transition: width 0.24s ease, background-color 0.24s ease;
      }
      .tx-fest-dot.is-active {
        width: 24px;
        background: var(--tx-fest-accent, #FBBF24);
      }

      .tx-fest-search-bar {
        position: relative;
        z-index: 3;
        width: 100%;
        max-width: 100%;
        height: 38px;
        padding: 0 10px;
        margin-bottom: 10px;
        border-radius: 13px;
        border: 1px solid rgba(255, 255, 255, 0.16);
        background: rgba(6, 8, 16, 0.86);
        color: #94A3B8;
        display: flex;
        align-items: center;
        gap: 8px;
        cursor: pointer;
        text-align: left;
        overflow: hidden;
      }
      .tx-fest-search-hint {
        flex: 1 1 0%;
        min-width: 0;
        font-size: 11px;
        font-weight: 600;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        animation: txHintFlipUp 0.34s cubic-bezier(0.22, 1, 0.36, 1);
      }
      @keyframes txHintFlipUp {
        from { opacity: 0; transform: translate3d(0, 8px, 0); }
        to   { opacity: 1; transform: translate3d(0, 0, 0); }
      }

      /* ZERO-OVERFLOW RESPONSIVE ASYMMETRIC GRID */
      .tx-fest-asym {
        position: relative;
        z-index: 3;
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr);
        gap: 8px;
        width: 100%;
        max-width: 100%;
      }
      .tx-fest-drop-card {
        position: relative;
        overflow: hidden;
        width: 100%;
        min-width: 0;
        padding: 10px 9px;
        border-radius: 16px;
        border: 1px solid rgba(251, 191, 36, 0.36);
        background: linear-gradient(155deg, rgba(245, 158, 11, 0.22) 0%, rgba(16, 14, 30, 0.94) 55%, rgba(7, 9, 18, 0.98) 100%);
        color: #FFFFFF;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        align-items: flex-start;
        text-align: left;
        gap: 7px;
        cursor: pointer;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22);
      }
      .tx-fest-drop-card:active { transform: scale(0.96); }
      .tx-fest-drop-icon {
        width: 34px;
        height: 34px;
        border-radius: 10px;
        background: rgba(255, 255, 255, 0.10);
        border: 1px solid rgba(255, 255, 255, 0.16);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 15px;
        flex-shrink: 0;
        animation: txPropHoverFloat 3.4s ease-in-out infinite;
      }
      .tx-fest-util-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 7px;
        min-width: 0;
        width: 100%;
      }
      .tx-fest-util-tile {
        position: relative;
        width: 100%;
        min-width: 0;
        overflow: hidden;
        padding: 8px 7px;
        border-radius: 14px;
        border: 1px solid rgba(255, 255, 255, 0.13);
        background: linear-gradient(160deg, rgba(255, 255, 255, 0.09) 0%, rgba(13, 16, 30, 0.92) 55%, rgba(8, 10, 18, 0.98) 100%);
        color: #FFFFFF;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        text-align: left;
        gap: 3px;
        cursor: pointer;
        transition: transform 0.14s ease, border-color 0.18s ease;
      }
      .tx-fest-util-tile:active { transform: scale(0.94); }
      .tx-fest-util-badge {
        position: absolute;
        top: 6px;
        right: 6px;
        padding: 1.5px 4.5px;
        border-radius: 5px;
        background: rgba(251, 191, 36, 0.18);
        border: 1px solid rgba(251, 191, 36, 0.45);
        color: #FBBF24;
        font-family: "JetBrains Mono", monospace;
        font-size: 7px;
        font-weight: 900;
      }
      .tx-fest-util-name {
        font-size: 10.5px;
        font-weight: 800;
        color: #FFFFFF;
        line-height: 1.15;
        margin-top: 2px;
        max-width: 100%;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .tx-fest-util-sub {
        font-family: "JetBrains Mono", monospace;
        font-size: 8.5px;
        color: #94A3B8;
        line-height: 1.15;
        max-width: 100%;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .tx-fest-meta-row {
        position: relative;
        z-index: 3;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 6px 10px;
        margin-top: 10px;
        padding-top: 8px;
        border-top: 1px solid rgba(255, 255, 255, 0.09);
        font-family: "JetBrains Mono", ui-monospace, monospace;
        font-size: 9px;
        font-weight: 700;
        color: #94A3B8;
      }
      .tx-fest-live-dot {
        display: inline-block;
        width: 7px;
        height: 7px;
        border-radius: 9999px;
        background: #10B981;
        box-shadow: 0 0 8px #10B981;
        margin-right: 5px;
      }

      @media (min-width: 768px) {
        #tx-festival-spotlight { padding: 18px 20px 15px; }
        .tx-fest-asym { grid-template-columns: minmax(0, 1.1fr) minmax(0, 2fr); gap: 10px; }
        .tx-fest-util-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
        .tx-fest-prop-orb { width: 84px; height: 84px; }
      }
      @media (max-width: 380px) {
        .tx-fest-asym { grid-template-columns: minmax(0, 1fr); }
        .tx-fest-prop-orb { width: 62px; height: 62px; font-size: 22px; }
      }

      html[data-perf-tier="lite"] .tx-fest-beam,
      html[data-perf-tier="lite"] .tx-fest-sparkles,
      html[data-perf-tier="lite"] .tx-fest-title,
      html[data-perf-tier="lite"] .tx-fest-prop-orb,
      html[data-perf-tier="lite"] .tx-fest-prop-orb::after,
      html[data-perf-tier="lite"] .tx-fest-drop-icon,
      html[data-perf-tier="lite"] .tx-pongal-steam,
      html[data-perf-tier="lite"] .tx-pongal-foam,
      html[data-perf-tier="lite"] .tx-fest-copy-col.is-anim {
        animation: none !important;
      }
    `;
    (document.head || document.documentElement).appendChild(st);
  }

  async function fetchLocalBannerConfig() {
    try {
      const res = await fetch(`event-banners.json?t=${Math.floor(Date.now() / 60000)}`, { cache: "no-store" });
      if (!res.ok) return null;
      const cfg = await res.json();
      return cfg?.festival_banner || null;
    } catch (e) {
      return null;
    }
  }

  async function fetchRemoteBannerOverride() {
    try {
      const cachedRaw = localStorage.getItem(REMOTE_CACHE_KEY);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (cached && Date.now() - cached.ts < REMOTE_TTL_MS) return cached.data || null;
      }
    } catch (e) {}

    if (!navigator.onLine) return null;

    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = setTimeout(() => controller?.abort?.(), 3500);
    try {
      const res = await fetch(
        `${SUPABASE_URL}/rest/v1/app_remote_config?config_key=eq.production&select=promo_banners`,
        {
          headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
          signal: controller?.signal
        }
      );
      if (!res.ok) return null;
      const rows = await res.json();
      const banners = Array.isArray(rows?.[0]?.promo_banners) ? rows[0].promo_banners : [];
      const spotlight = banners.find((b) => b && b.spotlight === true) || null;
      try { localStorage.setItem(REMOTE_CACHE_KEY, JSON.stringify({ ts: Date.now(), data: spotlight })); } catch (e) {}
      return spotlight;
    } catch (e) {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  function runItemAction(item) {
    if (!item) return;

    if (item.action === "spin") {
      if (typeof window.openDailySpinModal === "function") {
        window.openDailySpinModal();
        return;
      }
    } else if (item.action === "upload") {
      if (typeof window.openUploadComposerModal === "function") {
        window.openUploadComposerModal("reel");
        return;
      }
    }

    const target = safeRoute(item.href, "explore.html");
    if (window.TournyxNative?.navigate) window.TournyxNative.navigate(target);
    else window.location.href = target;
  }

  let scenes = [];
  let activeSceneIdx = 0;
  let activeDropIdx = 0;
  let sceneTimer = null;
  let dropTimer = null;
  let hintTimer = null;
  let countdownTimer = null;

  function applySceneToDom(section, idx) {
    if (!section || !scenes.length) return;
    activeSceneIdx = ((idx % scenes.length) + scenes.length) % scenes.length;
    const sc = scenes[activeSceneIdx];
    const t = sc.theme || {};

    section.style.setProperty("--tx-fest-bg1", safeCssColor(t.bg1, "#321606"));
    section.style.setProperty("--tx-fest-bg2", safeCssColor(t.bg2, "#160B1E"));
    section.style.setProperty("--tx-fest-accent", safeCssColor(t.accent, "#FBBF24"));
    section.style.setProperty("--tx-fest-glow", safeCssColor(t.glow, "rgba(251,191,36,0.44)"));
    section.style.setProperty("--tx-fest-beam", safeCssColor(t.beam, "rgba(249,115,22,0.24)"));
    section.style.setProperty("--tx-fest-border", safeCssColor(t.border, "rgba(251,191,36,0.56)"));

    const copyCol = section.querySelector("#txFestCopyCol");
    const propOrb = section.querySelector("#txFestPropOrb");
    const isPongalArt = sc.icon === "pongal-pot" || sc.isPongal === true;
    const iconName = /^fa-[a-z0-9-]+$/i.test(String(sc.icon || "")) ? sc.icon : "fa-sun";

    if (copyCol) {
      copyCol.classList.remove("is-anim");
      copyCol.innerHTML = `
        <div class="tx-fest-pill"><i class="fa-solid ${isPongalArt ? "fa-sun" : "fa-sparkles"}"></i><span>${escapeHtml(sc.pill)}</span></div>
        <h2 class="tx-fest-title">${escapeHtml(sc.title)}</h2>
        <p class="tx-fest-sub">${escapeHtml(sc.sub)}</p>
        <button id="txFestSceneCta" type="button" class="tx-fest-cta-btn">
          <span>${escapeHtml(sc.cta || "Explore Now")}</span>
          <i class="fa-solid fa-arrow-right" style="font-size:9.5px;"></i>
        </button>
      `;
      void copyCol.offsetWidth;
      copyCol.classList.add("is-anim");
      copyCol.querySelector("#txFestSceneCta")?.addEventListener("click", () => runItemAction(sc));
    }

    if (propOrb) {
      propOrb.innerHTML = isPongalArt ? PONGAL_POT_SVG : `<i class="fa-solid ${iconName}"></i>`;
    }

    section.querySelectorAll(".tx-fest-dot").forEach((d, i) => {
      d.classList.toggle("is-active", i === activeSceneIdx);
    });
  }

  function applyFeatureDropToDom(section, idx) {
    const card = section?.querySelector("#txFestDropCard");
    if (!card) return;
    activeDropIdx = ((idx % FEATURE_DROPS.length) + FEATURE_DROPS.length) % FEATURE_DROPS.length;
    const drop = FEATURE_DROPS[activeDropIdx];
    const iconName = /^fa-[a-z0-9-]+$/i.test(String(drop.icon || "")) ? drop.icon : "fa-bolt";

    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;width:100%;min-width:0;">
        <div class="tx-fest-drop-icon" style="color:${safeCssColor(drop.color, "#FBBF24")};">
          <i class="fa-solid ${iconName}"></i>
        </div>
        <span style="font-family:JetBrains Mono,monospace;font-size:7.5px;font-weight:900;padding:2px 6px;border-radius:6px;background:rgba(251,191,36,0.18);color:#FBBF24;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(drop.tag)}</span>
      </div>
      <div style="width:100%;min-width:0;">
        <div style="font-size:12px;font-weight:900;color:#FFFFFF;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(drop.title)}</div>
        <div style="font-size:9.5px;color:#94A3B8;margin-top:3px;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(drop.sub)}</div>
      </div>
      <span style="font-family:JetBrains Mono,monospace;font-size:9px;font-weight:800;color:${safeCssColor(drop.color, "#FBBF24")};">
        OPEN NOW <i class="fa-solid fa-chevron-right" style="font-size:8px;"></i>
      </span>
    `;
  }

  function mountKineticSpotlight() {
    const mainEl = document.querySelector("main");
    if (!mainEl) return null;

    let section = document.getElementById("tx-festival-spotlight");
    if (!section) {
      section = document.createElement("section");
      section.id = "tx-festival-spotlight";
      section.setAttribute("aria-label", "Tournyx Pongal Festival App Spotlight");
      const hero = document.getElementById("tx-gaming-hero-stage");
      if (hero && hero.parentElement === mainEl) mainEl.insertBefore(section, hero);
      else mainEl.prepend(section);
    }

    const boostHz = Number(document.documentElement.dataset.txRefreshHz || 0);
    const boostLabel = boostHz >= 90 ? ` • ${boostHz}HZ` : "";

    section.innerHTML = `
      <div class="tx-fest-toran-line" aria-hidden="true"></div>
      <div class="tx-fest-beam" aria-hidden="true"></div>
      <div class="tx-fest-sparkles" aria-hidden="true"></div>

      <div class="tx-fest-stage-row">
        <div id="txFestCopyCol" class="tx-fest-copy-col"></div>
        <div id="txFestPropOrb" class="tx-fest-prop-orb" aria-hidden="true"></div>
      </div>

      <div class="tx-fest-dots" role="tablist" aria-label="Spotlight Scenes">
        ${scenes.map((_, i) => `<button type="button" class="tx-fest-dot ${i === 0 ? "is-active" : ""}" data-scene-dot="${i}" aria-label="Scene ${i + 1}"></button>`).join("")}
      </div>

      <button id="txFestSearchTrigger" type="button" class="tx-fest-search-bar" aria-label="Search Tournaments and Scrims">
        <i class="fa-solid fa-magnifying-glass" style="color:#FBBF24;font-size:12px;flex-shrink:0;"></i>
        <span id="txFestSearchHint" class="tx-fest-search-hint">${escapeHtml(ROTATING_HINTS[0])}</span>
        <span style="padding:3px 8px;border-radius:8px;background:rgba(251,191,36,0.20);border:1px solid rgba(251,191,36,0.46);color:#FDE68A;font-family:JetBrains Mono,monospace;font-size:8.5px;font-weight:800;flex-shrink:0;">FIND</span>
      </button>

      <div class="tx-fest-asym">
        <button id="txFestDropCard" type="button" class="tx-fest-drop-card"></button>

        <div class="tx-fest-util-grid">
          ${UNIQUE_UTILITIES.map((u, idx) => `
            <button type="button" class="tx-fest-util-tile" data-util-idx="${idx}">
              ${u.badge ? `<span class="tx-fest-util-badge">${escapeHtml(u.badge)}</span>` : ""}
              <i class="fa-solid ${escapeHtml(u.icon)}" style="font-size:14px;color:${safeCssColor(u.color, "#38BDF8")};"></i>
              <span class="tx-fest-util-name">${escapeHtml(u.name)}</span>
              <span class="tx-fest-util-sub">${escapeHtml(u.sub)}</span>
            </button>
          `).join("")}
        </div>
      </div>

      <div class="tx-fest-meta-row">
        <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><span class="tx-fest-live-dot"></span><span id="txFestCountdown">${escapeHtml(getPrimeScrimCountdownLabel() + boostLabel)}</span></span>
        <button id="txFestVaultQuickBtn" type="button"
          style="background:none;border:none;padding:0;color:#FBBF24;font-family:inherit;font-size:9px;font-weight:800;cursor:pointer;flex-shrink:0;">
          <i class="fa-solid fa-shield-halved" style="margin-right:4px;"></i>OFFLINE VAULT
        </button>
      </div>
    `;

    applySceneToDom(section, 0);
    applyFeatureDropToDom(section, 0);

    section.querySelectorAll("[data-scene-dot]").forEach((dot) => {
      dot.addEventListener("click", () => applySceneToDom(section, Number(dot.dataset.sceneDot)));
    });

    section.querySelector("#txFestDropCard")?.addEventListener("click", () => {
      runItemAction(FEATURE_DROPS[activeDropIdx]);
    });

    section.querySelectorAll("[data-util-idx]").forEach((btn) => {
      btn.addEventListener("click", () => runItemAction(UNIQUE_UTILITIES[Number(btn.dataset.utilIdx)]));
    });

    section.querySelector("#txFestSearchTrigger")?.addEventListener("click", () => {
      runItemAction({ href: "explore.html?focus=search" });
    });

    section.querySelector("#txFestVaultQuickBtn")?.addEventListener("click", () => {
      if (window.TournyxNative?.openOfflineVault) window.TournyxNative.openOfflineVault();
      else window.location.href = "matches.html";
    });

    let swipeX = 0;
    const stageRow = section.querySelector(".tx-fest-stage-row");
    stageRow?.addEventListener("touchstart", (e) => { swipeX = e.touches[0]?.clientX || 0; }, { passive: true });
    stageRow?.addEventListener("touchend", (e) => {
      if (!swipeX) return;
      const dx = (e.changedTouches[0]?.clientX || 0) - swipeX;
      swipeX = 0;
      if (Math.abs(dx) > 42) applySceneToDom(section, activeSceneIdx + (dx < 0 ? 1 : -1));
    }, { passive: true });

    return section;
  }

  function isTabPaused() {
    return document.hidden ||
      document.body?.classList.contains("modal-open") ||
      document.documentElement.classList.contains("tx-tab-frozen");
  }

  function startKineticLoops(section) {
    clearInterval(sceneTimer);
    clearInterval(dropTimer);
    clearInterval(hintTimer);
    clearInterval(countdownTimer);

    const isLite =
      document.documentElement.getAttribute("data-perf-tier") === "lite" ||
      Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);

    if (!isLite) {
      sceneTimer = setInterval(() => {
        if (!isTabPaused()) applySceneToDom(section, activeSceneIdx + 1);
      }, 4800);

      dropTimer = setInterval(() => {
        if (!isTabPaused()) applyFeatureDropToDom(section, activeDropIdx + 1);
      }, 5400);

      let hintIdx = 0;
      hintTimer = setInterval(() => {
        if (isTabPaused()) return;
        const el = section.querySelector("#txFestSearchHint");
        if (!el) return;
        hintIdx = (hintIdx + 1) % ROTATING_HINTS.length;
        el.textContent = ROTATING_HINTS[hintIdx];
        el.style.animation = "none";
        void el.offsetWidth;
        el.style.animation = "";
      }, 3000);
    }

    countdownTimer = setInterval(() => {
      if (isTabPaused()) return;
      const cd = section.querySelector("#txFestCountdown");
      const boostHz = Number(document.documentElement.dataset.txRefreshHz || 0);
      if (cd) cd.textContent = getPrimeScrimCountdownLabel() + (boostHz >= 90 ? ` • ${boostHz}HZ` : "");
    }, 30000);
  }

  async function bootFestivalBanner() {
    if (!isDedicatedAppContext()) { removeBannerOnWeb(); return; }
    if (!isHomeDocument()) return;
    if (!document.querySelector("main")) {
      setTimeout(bootFestivalBanner, 120);
      return;
    }

    injectKineticBannerStyles();
    const primary = resolvePrimaryFestivalOrDay();
    scenes = buildLoopingScenes(primary, null, null);
    const section = mountKineticSpotlight();
    if (section) startKineticLoops(section);

    const [localFest, remote] = await Promise.all([
      fetchLocalBannerConfig(),
      fetchRemoteBannerOverride()
    ]);

    if ((localFest || remote) && section) {
      scenes = buildLoopingScenes(primary, localFest, remote);
      applySceneToDom(section, 0);
    }
  }

  window.addEventListener("pagehide", () => {
    clearInterval(sceneTimer);
    clearInterval(dropTimer);
    clearInterval(hintTimer);
    clearInterval(countdownTimer);
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootFestivalBanner, { once: true });
  } else {
    bootFestivalBanner();
  }
})();
