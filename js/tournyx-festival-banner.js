(() => {
  "use strict";

  if (window.__txFestBannerBooted) return;
  window.__txFestBannerBooted = true;

  // Resilient Home detection across Android WebView, iOS WKWebView, Tauri & Clean URLs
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
  const REMOTE_CACHE_KEY = "tx_fest_remote_v114";
  const REMOTE_TTL_MS = 15 * 60 * 1000;

  const ROTATING_HINTS = [
    'Search "₹0 Entry Scrims" live now...',
    'Search "Free Fire MAX" mega cups...',
    'Search "BGMI T1 / T2" custom rooms...',
    'Search "Tamil Nadu / Vellore" cups...',
    'Search "CODM Ranked" squad lobbies...',
    'Search "Giveaway Passes" & offers...'
  ];

  // =========================================================================
  // 1. INDIAN FESTIVAL CALENDAR & DAY-OF-WEEK ESPORTS THEMES (IST-AWARE)
  // =========================================================================
  const FESTIVAL_CALENDAR = [
    {
      id: "new_year",
      ranges: [[12, 30, 12, 31], [1, 1, 1, 3]],
      pill: "NEW YEAR ARENA DROP",
      title: "NEW YEAR MEGA CUP",
      sub: "2× Streak Points • ₹0 Custom Scrims • Instant 0% UPI Payouts",
      icon: "fa-champagne-glasses",
      cta: "Join New Year Cup",
      href: "explore.html?tab=tournaments",
      theme: { bg1: "#170C36", bg2: "#090B1C", accent: "#FBBF24", glow: "rgba(251,191,36,0.38)", beam: "rgba(56,189,248,0.20)", border: "rgba(251,191,36,0.50)" }
    },
    {
      id: "pongal",
      ranges: [[1, 13, 1, 17]],
      pill: "PONGAL & SANKRANTI SPECIAL",
      title: "THAI PONGAL CLASH",
      sub: "Tamil Nadu & Bharat Harvest Cups • Bonus Passes & Squad Scrims",
      icon: "fa-sun",
      cta: "Enter Harvest Cups",
      href: "explore.html",
      theme: { bg1: "#2A1508", bg2: "#100A14", accent: "#F59E0B", glow: "rgba(245,158,11,0.40)", beam: "rgba(251,191,36,0.20)", border: "rgba(245,158,11,0.52)" }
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
    },
    {
      id: "black_friday",
      ranges: [[11, 24, 12, 2]],
      pill: "BLACK FRIDAY ARENA DROP",
      title: "CYBER FRIDAY MEGA",
      sub: "Mega Pass Drops • ₹0 Scrims All Weekend • 0% UPI Winnings",
      icon: "fa-bolt",
      cta: "Unlock Drops",
      href: "offer.html",
      theme: { bg1: "#160D34", bg2: "#070812", accent: "#FBBF24", glow: "rgba(139,92,246,0.44)", beam: "rgba(56,189,248,0.22)", border: "rgba(251,191,36,0.52)" }
    },
    {
      id: "christmas",
      ranges: [[12, 22, 12, 29]],
      pill: "WINTER ARENA FESTIVAL",
      title: "FROST CLUTCH SERIES",
      sub: "Holiday Custom Rooms, Clan Voice Showdowns & Gift Pass Drops",
      icon: "fa-snowflake",
      cta: "Play Winter Cup",
      href: "explore.html",
      theme: { bg1: "#0B1E36", bg2: "#090B1A", accent: "#38BDF8", glow: "rgba(56,189,248,0.40)", beam: "rgba(244,63,94,0.18)", border: "rgba(56,189,248,0.52)" }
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
    { tag: "₹0 PRACTICE", title: "Daily Free Scrims", sub: "Instant Slot + Room Vault", icon: "fa-bolt", color: "#38BDF8", href: "explore.html?tab=scrims&entry=free" },
    { tag: "JACKPOT WHEEL", title: "1 Free Spin Daily", sub: "Win Passes & +120 PTS", icon: "fa-dharmachakra", color: "#FBBF24", action: "spin" },
    { tag: "CREATOR BOUNTY", title: "Earn From Clutches", sub: "+25 PTS per 1K Views", icon: "fa-video", color: "#FB7185", action: "upload" },
    { tag: "0% FEE VAULT", title: "Instant UPI Payout", sub: "Protected Escrow Wallet", icon: "fa-indian-rupee-sign", color: "#10B981", href: "withdraw.html" }
  ];

  const UNIQUE_UTILITIES = [
    { name: "Daily Spin", sub: "1× Free Pass", badge: "FREE", icon: "fa-dharmachakra", color: "#FBBF24", action: "spin" },
    { name: "Giveaways", sub: "Live Drops", badge: "HOT", icon: "fa-gift", color: "#10B981", href: "giveaway.html" },
    { name: "Offers Wall", sub: "Bonus PTS", badge: "NEW", icon: "fa-tags", color: "#FB7185", href: "offer.html" },
    { name: "Refer & Rank", sub: "Earn Together", badge: "PRO", icon: "fa-ranking-star", color: "#38BDF8", href: "refer.html" }
  ];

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
    return DAILY_THEMES[ist.getDay()] || DAILY_THEMES[0];
  }

  function buildLoopingScenes(primarySpec, remoteOverride) {
    const lead = remoteOverride && remoteOverride.title
      ? {
          pill: remoteOverride.tag || primarySpec.pill,
          title: remoteOverride.title,
          sub: remoteOverride.subtitle || primarySpec.sub,
          icon: primarySpec.icon || "fa-bolt",
          cta: remoteOverride.cta_text || primarySpec.cta || "Explore Drop",
          href: remoteOverride.cta_href || primarySpec.href || "explore.html",
          theme: remoteOverride.theme || primarySpec.theme
        }
      : primarySpec;

    return [
      lead,
      {
        pill: "₹0 DAILY PRACTICE",
        title: "FREE CUSTOM SCRIMS",
        sub: "Instant Slot Confirmation • Auto Room ID & 60s Password Vault",
        icon: "fa-bolt",
        cta: "Book ₹0 Slot",
        href: "explore.html?tab=scrims&entry=free",
        theme: { bg1: "#0B2436", bg2: "#070A16", accent: "#38BDF8", glow: "rgba(56,189,248,0.40)", beam: "rgba(16,185,129,0.20)", border: "rgba(56,189,248,0.48)" }
      },
      {
        pill: "CREATOR EARNINGS",
        title: "DROP CLUTCH & EARN",
        sub: "Upload 1080p Clutches • Unlock +25 TX PTS Every 1K Verified Views",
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

  // Self-contained CSS: guarantees animated rendering on Android, iOS, Desktop & Web even without external sheet
  function injectKineticBannerStyles() {
    if (document.getElementById("tx-fest-v114-css")) return;
    const st = document.createElement("style");
    st.id = "tx-fest-v114-css";
    st.textContent = `
      #tx-festival-spotlight {
        position: relative;
        display: block !important;
        width: 100%;
        border-radius: 26px;
        overflow: hidden;
        padding: 15px 13px 13px;
        background:
          radial-gradient(circle at 50% -12%, var(--tx-fest-glow, rgba(139, 92, 246, 0.42)) 0%, transparent 62%),
          linear-gradient(168deg, var(--tx-fest-bg1, #140B32) 0%, var(--tx-fest-bg2, #090B1A) 58%, #05060C 100%);
        border: 1px solid var(--tx-fest-border, rgba(139, 92, 246, 0.45));
        box-shadow: 0 20px 44px -16px rgba(0, 0, 0, 0.88), inset 0 1px 0 rgba(255, 255, 255, 0.24);
        isolation: isolate;
        contain: layout style paint;
      }
      .tx-fest-beam {
        position: absolute;
        top: -26%;
        left: 50%;
        width: 190%;
        height: 120%;
        pointer-events: none;
        z-index: 0;
        transform-origin: top center;
        background: conic-gradient(
          from 164deg at 50% 0%,
          transparent 0deg,
          var(--tx-fest-beam, rgba(56, 189, 248, 0.18)) 14deg,
          rgba(255, 255, 255, 0.13) 20deg,
          var(--tx-fest-beam, rgba(139, 92, 246, 0.16)) 26deg,
          transparent 42deg
        );
        animation: txSpotlightSweep 5.2s ease-in-out infinite alternate;
      }
      @keyframes txSpotlightSweep {
        0%   { transform: translateX(-50%) rotate(-15deg); opacity: 0.62; }
        50%  { transform: translateX(-50%) rotate(0deg);   opacity: 1; }
        100% { transform: translateX(-50%) rotate(15deg);  opacity: 0.72; }
      }
      .tx-fest-sparkles {
        position: absolute;
        inset: 0;
        pointer-events: none;
        z-index: 1;
        background-image:
          radial-gradient(2px 2px at 10% 18%, var(--tx-fest-accent, #FBBF24), transparent),
          radial-gradient(1.5px 1.5px at 26% 10%, #FFFFFF, transparent),
          radial-gradient(2px 2px at 74% 12%, #38BDF8, transparent),
          radial-gradient(1.5px 1.5px at 90% 22%, var(--tx-fest-accent, #FBBF24), transparent),
          radial-gradient(1.5px 1.5px at 48% 24%, rgba(255, 255, 255, 0.85), transparent),
          radial-gradient(2px 2px at 16% 42%, rgba(56, 189, 248, 0.85), transparent),
          radial-gradient(1.5px 1.5px at 84% 40%, rgba(167, 139, 250, 0.90), transparent);
        animation: txFestSparkleTwinkle 2.4s ease-in-out infinite alternate;
      }
      @keyframes txFestSparkleTwinkle {
        0%   { opacity: 0.28; transform: translateY(0px); }
        100% { opacity: 1;    transform: translateY(-3px); }
      }

      .tx-fest-stage-row {
        position: relative;
        z-index: 3;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin-bottom: 11px;
        min-height: 92px;
      }
      .tx-fest-copy-col {
        flex: 1;
        min-width: 0;
        text-align: left;
      }
      .tx-fest-copy-col.is-anim {
        animation: txKineticSlideIn 0.40s cubic-bezier(0.16, 1, 0.3, 1) both;
      }
      @keyframes txKineticSlideIn {
        from { opacity: 0; transform: translate3d(0, 10px, 0) scale(0.98); }
        to   { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
      }
      .tx-fest-pill {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 3px 9px;
        border-radius: 9999px;
        background: rgba(5, 6, 14, 0.78);
        border: 1px solid var(--tx-fest-accent, #FBBF24);
        font-family: "JetBrains Mono", ui-monospace, monospace;
        font-size: 9px;
        font-weight: 800;
        letter-spacing: 0.12em;
        text-transform: uppercase;
        color: var(--tx-fest-accent, #FBBF24);
        margin-bottom: 5px;
      }
      .tx-fest-title {
        font-family: "Orbitron", "Plus Jakarta Sans", sans-serif;
        font-size: clamp(17px, 4.9vw, 24px);
        font-weight: 900;
        line-height: 1.1;
        letter-spacing: 0.03em;
        margin: 0;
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
        color: #CBD5E1;
        margin: 4px 0 7px;
        line-height: 1.3;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }
      .tx-fest-cta-btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        min-height: 30px;
        padding: 0 11px;
        border-radius: 9999px;
        border: none;
        background: linear-gradient(135deg, var(--tx-fest-accent, #FBBF24) 0%, #FFFFFF 140%);
        color: #050508;
        font-family: "Plus Jakarta Sans", sans-serif;
        font-size: 10.5px;
        font-weight: 900;
        cursor: pointer;
        box-shadow: 0 6px 16px rgba(0, 0, 0, 0.45);
      }
      .tx-fest-cta-btn:active { transform: scale(0.94); }

      .tx-fest-prop-orb {
        position: relative;
        width: 70px;
        height: 70px;
        border-radius: 22px;
        background: radial-gradient(circle at 32% 28%, rgba(255, 255, 255, 0.24) 0%, rgba(139, 92, 246, 0.28) 54%, rgba(7, 9, 18, 0.90) 100%);
        border: 1px solid var(--tx-fest-accent, #FBBF24);
        box-shadow: 0 12px 26px rgba(0, 0, 0, 0.60), 0 0 22px -4px var(--tx-fest-glow, rgba(139, 92, 246, 0.55));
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
        border: 1px dashed rgba(255, 255, 255, 0.24);
        animation: txPropOrbitSpin 12s linear infinite;
        pointer-events: none;
      }
      @keyframes txPropHoverFloat {
        0%, 100% { transform: translate3d(0, 0, 0) rotate(-2deg); }
        50%      { transform: translate3d(0, -6px, 0) rotate(3deg); }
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
        background: var(--tx-fest-accent, #38BDF8);
      }

      .tx-fest-search-bar {
        position: relative;
        z-index: 3;
        width: 100%;
        height: 38px;
        padding: 0 11px;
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
      }
      .tx-fest-search-hint {
        flex: 1;
        min-width: 0;
        font-size: 11.5px;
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

      .tx-fest-asym {
        position: relative;
        z-index: 3;
        display: grid;
        grid-template-columns: 1.05fr 1.45fr;
        gap: 8px;
      }
      .tx-fest-drop-card {
        position: relative;
        overflow: hidden;
        padding: 11px 10px;
        border-radius: 18px;
        border: 1px solid rgba(56, 189, 248, 0.36);
        background: linear-gradient(155deg, rgba(139, 92, 246, 0.28) 0%, rgba(12, 16, 34, 0.94) 55%, rgba(7, 9, 18, 0.98) 100%);
        color: #FFFFFF;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        align-items: flex-start;
        text-align: left;
        gap: 8px;
        cursor: pointer;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.24);
      }
      .tx-fest-drop-card:active { transform: scale(0.96); }
      .tx-fest-drop-icon {
        width: 36px;
        height: 36px;
        border-radius: 11px;
        background: rgba(255, 255, 255, 0.10);
        border: 1px solid rgba(255, 255, 255, 0.16);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 16px;
        animation: txPropHoverFloat 3.4s ease-in-out infinite;
      }
      .tx-fest-util-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 7px;
      }
      .tx-fest-util-tile {
        position: relative;
        padding: 9px 7px;
        border-radius: 15px;
        border: 1px solid rgba(255, 255, 255, 0.13);
        background: linear-gradient(160deg, rgba(255, 255, 255, 0.09) 0%, rgba(13, 16, 30, 0.92) 55%, rgba(8, 10, 18, 0.98) 100%);
        color: #FFFFFF;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        text-align: left;
        gap: 4px;
        cursor: pointer;
        transition: transform 0.14s ease, border-color 0.18s ease;
      }
      .tx-fest-util-tile:active { transform: scale(0.94); }
      .tx-fest-util-badge {
        position: absolute;
        top: 6px;
        right: 6px;
        padding: 1.5px 5px;
        border-radius: 5px;
        background: rgba(251, 191, 36, 0.18);
        border: 1px solid rgba(251, 191, 36, 0.45);
        color: #FBBF24;
        font-family: "JetBrains Mono", monospace;
        font-size: 7.5px;
        font-weight: 900;
      }

      .tx-fest-meta-row {
        position: relative;
        z-index: 3;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-top: 10px;
        padding-top: 8px;
        border-top: 1px solid rgba(255, 255, 255, 0.09);
        font-family: "JetBrains Mono", ui-monospace, monospace;
        font-size: 9.5px;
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
        .tx-fest-asym { grid-template-columns: 1.15fr 2fr; gap: 10px; }
        .tx-fest-util-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
      }
      @media (max-width: 359px) {
        .tx-fest-asym { grid-template-columns: 1fr; }
        .tx-fest-prop-orb { width: 58px; height: 58px; font-size: 22px; }
      }

      html[data-perf-tier="lite"] .tx-fest-beam,
      html[data-perf-tier="lite"] .tx-fest-sparkles,
      html[data-perf-tier="lite"] .tx-fest-title,
      html[data-perf-tier="lite"] .tx-fest-prop-orb,
      html[data-perf-tier="lite"] .tx-fest-prop-orb::after,
      html[data-perf-tier="lite"] .tx-fest-drop-icon,
      html[data-perf-tier="lite"] .tx-fest-copy-col.is-anim {
        animation: none !important;
      }
    `;
    (document.head || document.documentElement).appendChild(st);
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

    section.style.setProperty("--tx-fest-bg1", safeCssColor(t.bg1, "#140B32"));
    section.style.setProperty("--tx-fest-bg2", safeCssColor(t.bg2, "#070812"));
    section.style.setProperty("--tx-fest-accent", safeCssColor(t.accent, "#FBBF24"));
    section.style.setProperty("--tx-fest-glow", safeCssColor(t.glow, "rgba(139,92,246,0.40)"));
    section.style.setProperty("--tx-fest-beam", safeCssColor(t.beam, "rgba(56,189,248,0.18)"));
    section.style.setProperty("--tx-fest-border", safeCssColor(t.border, "rgba(139,92,246,0.46)"));

    const copyCol = section.querySelector("#txFestCopyCol");
    const propOrb = section.querySelector("#txFestPropOrb");
    const iconName = /^fa-[a-z0-9-]+$/i.test(String(sc.icon || "")) ? sc.icon : "fa-bolt";

    if (copyCol) {
      copyCol.classList.remove("is-anim");
      copyCol.innerHTML = `
        <div class="tx-fest-pill"><i class="fa-solid fa-sparkles"></i><span>${escapeHtml(sc.pill)}</span></div>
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
      propOrb.innerHTML = `<i class="fa-solid ${iconName}"></i>`;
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
      <div style="display:flex;align-items:center;justify-content:space-between;width:100%;">
        <div class="tx-fest-drop-icon" style="color:${safeCssColor(drop.color, "#38BDF8")};">
          <i class="fa-solid ${iconName}"></i>
        </div>
        <span style="font-family:JetBrains Mono,monospace;font-size:8px;font-weight:900;padding:2px 6px;border-radius:6px;background:rgba(56,189,248,0.18);color:#38BDF8;">${escapeHtml(drop.tag)}</span>
      </div>
      <div>
        <div style="font-size:12.5px;font-weight:900;color:#FFFFFF;line-height:1.2;">${escapeHtml(drop.title)}</div>
        <div style="font-size:10px;color:#94A3B8;margin-top:3px;line-height:1.25;">${escapeHtml(drop.sub)}</div>
      </div>
      <span style="font-family:JetBrains Mono,monospace;font-size:9.5px;font-weight:800;color:${safeCssColor(drop.color, "#38BDF8")};">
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
      section.setAttribute("aria-label", "Featured Esports Festival Spotlight");
      const hero = document.getElementById("tx-gaming-hero-stage");
      if (hero && hero.parentElement === mainEl) mainEl.insertBefore(section, hero);
      else mainEl.prepend(section);
    }

    const boostHz = Number(document.documentElement.dataset.txRefreshHz || 0);
    const boostLabel = boostHz >= 90 ? ` • ${boostHz}HZ` : "";

    section.innerHTML = `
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
        <i class="fa-solid fa-magnifying-glass" style="color:#38BDF8;font-size:12.5px;"></i>
        <span id="txFestSearchHint" class="tx-fest-search-hint">${escapeHtml(ROTATING_HINTS[0])}</span>
        <span style="padding:3px 8px;border-radius:8px;background:rgba(139,92,246,0.26);border:1px solid rgba(139,92,246,0.46);color:#E2E8F0;font-family:JetBrains Mono,monospace;font-size:9px;font-weight:800;">FIND</span>
      </button>

      <div class="tx-fest-asym">
        <button id="txFestDropCard" type="button" class="tx-fest-drop-card"></button>

        <div class="tx-fest-util-grid">
          ${UNIQUE_UTILITIES.map((u, idx) => `
            <button type="button" class="tx-fest-util-tile" data-util-idx="${idx}">
              ${u.badge ? `<span class="tx-fest-util-badge">${escapeHtml(u.badge)}</span>` : ""}
              <i class="fa-solid ${escapeHtml(u.icon)}" style="font-size:15px;color:${safeCssColor(u.color, "#38BDF8")};"></i>
              <span style="font-size:11px;font-weight:800;color:#FFFFFF;line-height:1.15;margin-top:2px;">${escapeHtml(u.name)}</span>
              <span style="font-family:JetBrains Mono,monospace;font-size:8.5px;color:#94A3B8;line-height:1.1;">${escapeHtml(u.sub)}</span>
            </button>
          `).join("")}
        </div>
      </div>

      <div class="tx-fest-meta-row">
        <span><span class="tx-fest-live-dot"></span><span id="txFestCountdown">${escapeHtml(getPrimeScrimCountdownLabel() + boostLabel)}</span></span>
        <button id="txFestVaultQuickBtn" type="button"
          style="background:none;border:none;padding:0;color:#FBBF24;font-family:inherit;font-size:9.5px;font-weight:800;cursor:pointer;">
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
      }, 4400);

      dropTimer = setInterval(() => {
        if (!isTabPaused()) applyFeatureDropToDom(section, activeDropIdx + 1);
      }, 5200);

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
      }, 2900);
    }

    countdownTimer = setInterval(() => {
      if (isTabPaused()) return;
      const cd = section.querySelector("#txFestCountdown");
      const boostHz = Number(document.documentElement.dataset.txRefreshHz || 0);
      if (cd) cd.textContent = getPrimeScrimCountdownLabel() + (boostHz >= 90 ? ` • ${boostHz}HZ` : "");
    }, 30000);
  }

  async function bootFestivalBanner() {
    if (!isHomeDocument()) return;
    if (!document.querySelector("main")) {
      setTimeout(bootFestivalBanner, 120);
      return;
    }

    injectKineticBannerStyles();
    const primary = resolvePrimaryFestivalOrDay();
    scenes = buildLoopingScenes(primary, null);
    const section = mountKineticSpotlight();
    if (section) startKineticLoops(section);

    const remote = await fetchRemoteBannerOverride();
    if (remote && remote.title && section) {
      scenes = buildLoopingScenes(primary, remote);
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
