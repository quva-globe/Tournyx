(() => {
  "use strict";

  // Strictly run ONLY on the Home tab (index.html / root) — NEVER on Explore or subpages
  const pathName = (window.location.pathname || "").toLowerCase();
  const fileName = pathName.split("/").pop() || "index.html";
  if (fileName !== "" && fileName !== "index.html" && fileName !== "index") return;

  const SUPABASE_URL = "https://zuatrwfrejnwfnldqqgy.supabase.co";
  const SUPABASE_ANON_KEY =
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp1YXRyd2ZyZWpud2ZubGRxcWd5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQwNDE5NjEsImV4cCI6MjA5OTYxNzk2MX0.zcJO4Es-DnuUKR-L_Eu44xIwmz4PxsFVCgs-t492t1g";
  const REMOTE_CACHE_KEY = "tx_fest_remote_v105";
  const REMOTE_TTL_MS = 15 * 60 * 1000;

  const ROTATING_HINTS = [
    'Search "Free Fire MAX" mega cups...',
    'Search "BGMI ₹0 Daily Scrims"...',
    'Search "CODM Ranked" lobbies...',
    'Search "Tamil Nadu / Vellore" cups...',
    'Search "Clan Voice" squad rooms...',
    'Search "₹0 Entry" prize lobbies...'
  ];

  // =========================================================================
  // 1. INDIAN FESTIVAL & MEGA-DROP CALENDAR (IST-AWARE)
  // =========================================================================
  const FESTIVAL_CALENDAR = [
    {
      id: "new_year",
      ranges: [[12, 30, 12, 31], [1, 1, 1, 3]],
      pill: "NEW YEAR ARENA DROP",
      title: "NEW YEAR MEGA CUP",
      sub: "Start the year with ₹0 Scrims, 2× Points & Instant 0% UPI Payouts",
      theme: { bg1: "#170C36", bg2: "#090B1C", accent: "#FBBF24", glow: "rgba(251,191,36,0.34)", beam: "rgba(56,189,248,0.18)", border: "rgba(251,191,36,0.48)" }
    },
    {
      id: "pongal",
      ranges: [[1, 13, 1, 17]],
      pill: "PONGAL & SANKRANTI SPECIAL",
      title: "THAI PONGAL CLASH",
      sub: "Tamil Nadu & Bharat Harvest Cups • Bonus TX Passes & Squad Scrims",
      theme: { bg1: "#2A1508", bg2: "#100A14", accent: "#F59E0B", glow: "rgba(245,158,11,0.38)", beam: "rgba(251,191,36,0.18)", border: "rgba(245,158,11,0.50)" }
    },
    {
      id: "republic_day",
      ranges: [[1, 24, 1, 27]],
      pill: "BHARAT REPUBLIC SERIES",
      title: "REPUBLIC DAY CUP",
      sub: "National Skill-Based Squad Showdowns • Verified Room Vaults",
      theme: { bg1: "#141132", bg2: "#08121B", accent: "#38BDF8", glow: "rgba(16,185,129,0.30)", beam: "rgba(245,158,11,0.18)", border: "rgba(56,189,248,0.48)" }
    },
    {
      id: "holi",
      ranges: [[2, 28, 3, 6]],
      pill: "FESTIVAL OF CLUTCHES",
      title: "HOLI NEON BRAWL",
      sub: "High-Voltage Free Fire MAX & BGMI Color-Drop Lobbies",
      theme: { bg1: "#290B3A", bg2: "#0B1228", accent: "#EC4899", glow: "rgba(236,72,153,0.36)", beam: "rgba(56,189,248,0.20)", border: "rgba(236,72,153,0.48)" }
    },
    {
      id: "independence_day",
      ranges: [[8, 13, 8, 16]],
      pill: "BHARAT PRO INVITATIONAL",
      title: "FREEDOM CLASH CUP",
      sub: "India's Biggest Skill-Based Squad Lobbies • 0% UPI Winnings",
      theme: { bg1: "#0F1E2E", bg2: "#081414", accent: "#10B981", glow: "rgba(16,185,129,0.34)", beam: "rgba(245,158,11,0.18)", border: "rgba(16,185,129,0.48)" }
    },
    {
      id: "navratri",
      ranges: [[10, 8, 10, 22]],
      pill: "NAVRATRI & DUSSEHRA SERIES",
      title: "SHAKTI ARENA CUP",
      sub: "9 Nights of Verified Squad Lobbies, Streak Boosts & Rare Spins",
      theme: { bg1: "#2E0C24", bg2: "#0F0A1D", accent: "#F59E0B", glow: "rgba(244,63,94,0.34)", beam: "rgba(251,191,36,0.18)", border: "rgba(245,158,11,0.48)" }
    },
    {
      id: "diwali",
      ranges: [[10, 28, 11, 14]],
      pill: "DIWALI GRAND CELEBRATION",
      title: "DIWALI DHAMAKA CUP",
      sub: "Festive Jackpot Wheel, Bonus Passes & Mega Prize Pool Lobbies",
      theme: { bg1: "#2D1606", bg2: "#12091E", accent: "#FBBF24", glow: "rgba(251,191,36,0.40)", beam: "rgba(245,158,11,0.22)", border: "rgba(251,191,36,0.55)" }
    },
    {
      id: "black_friday",
      ranges: [[11, 24, 12, 2]],
      pill: "CYBER ESPORTS SPOTLIGHT",
      title: "BLACK FRIDAY ARENA",
      sub: "Mega Pass Drops • ₹0 Scrims All Weekend • Instant 0% UPI Vault",
      theme: { bg1: "#140D2E", bg2: "#070812", accent: "#FBBF24", glow: "rgba(139,92,246,0.42)", beam: "rgba(56,189,248,0.20)", border: "rgba(251,191,36,0.48)" }
    },
    {
      id: "christmas",
      ranges: [[12, 22, 12, 29]],
      pill: "WINTER ARENA FESTIVAL",
      title: "FROST CLUTCH SERIES",
      sub: "Holiday Custom Rooms, Clan Voice Showdowns & Gift Pass Drops",
      theme: { bg1: "#0B1E36", bg2: "#090B1A", accent: "#38BDF8", glow: "rgba(56,189,248,0.38)", beam: "rgba(244,63,94,0.16)", border: "rgba(56,189,248,0.50)" }
    }
  ];

  // Dynamic Day-of-Week Themes (Every Day Feels Fresh Like BigBasket / Blinkit)
  const DAILY_THEMES = [
    {
      pill: "SUNDAY PRIME FINALS",
      title: "SUNDAY GRAND FINALS",
      sub: "Peak Prize Pools • Live Room Vaults • Instant UPI Winnings",
      theme: { bg1: "#21113B", bg2: "#090B1A", accent: "#FBBF24", glow: "rgba(251,191,36,0.34)", beam: "rgba(139,92,246,0.20)", border: "rgba(251,191,36,0.46)" }
    },
    {
      pill: "MONDAY RANK RESET",
      title: "MONDAY GRIND ARENA",
      sub: "Fresh Leaderboard Reset • ₹0 Warmup Scrims & Streak Boost",
      theme: { bg1: "#0E1A36", bg2: "#070A16", accent: "#38BDF8", glow: "rgba(56,189,248,0.34)", beam: "rgba(139,92,246,0.18)", border: "rgba(56,189,248,0.44)" }
    },
    {
      pill: "TUESDAY CLUTCH DROP",
      title: "TACTICAL SCRIM NIGHT",
      sub: "T1 / T2 / T3 Custom Rooms • Zero-Ping Clan Voice Ready",
      theme: { bg1: "#0A2424", bg2: "#070B16", accent: "#10B981", glow: "rgba(16,185,129,0.34)", beam: "rgba(56,189,248,0.18)", border: "rgba(16,185,129,0.44)" }
    },
    {
      pill: "WEDNESDAY WARZONE",
      title: "MIDWEEK CLASH CUPS",
      sub: "Free Fire MAX & BGMI Squad Drops • Verified E-Certificates",
      theme: { bg1: "#1D103A", bg2: "#080A18", accent: "#A78BFA", glow: "rgba(139,92,246,0.38)", beam: "rgba(56,189,248,0.18)", border: "rgba(167,139,250,0.46)" }
    },
    {
      pill: "THURSDAY SQUAD SHOWDOWN",
      title: "CLAN DOMINANCE LIVE",
      sub: "Form Your 4-Man Roster • Instant Room ID & 60s Pass Vault",
      theme: { bg1: "#261428", bg2: "#090B18", accent: "#F59E0B", glow: "rgba(245,158,11,0.32)", beam: "rgba(168,85,247,0.18)", border: "rgba(245,158,11,0.44)" }
    },
    {
      pill: "FRIDAY MEGA DROP",
      title: "FRIDAY NIGHT MEGA CUP",
      sub: "High-Stakes Custom Lobbies • Daily Spin Jackpot Unlocked",
      theme: { bg1: "#260D2A", bg2: "#0A0A1A", accent: "#FB7185", glow: "rgba(244,63,94,0.36)", beam: "rgba(251,191,36,0.18)", border: "rgba(251,113,133,0.46)" }
    },
    {
      pill: "SATURDAY PRO SERIES",
      title: "WEEKEND CHAMPIONSHIP",
      sub: "Back-to-Back Skill Cups • 0% Fee UPI Prize Withdrawals",
      theme: { bg1: "#1A1038", bg2: "#090C1C", accent: "#FBBF24", glow: "rgba(139,92,246,0.38)", beam: "rgba(56,189,248,0.20)", border: "rgba(251,191,36,0.48)" }
    }
  ];

  // 6-Tile Interactive BigBasket-Style Bento Drops
  const BENTO_TILES = [
    { name: "FF MAX Cups", sub: "₹0 & Cash", badge: "HOT", icon: "fa-fire", color: "#FB7185", href: "explore.html?game=Free%20Fire%20MAX" },
    { name: "BGMI Scrims", sub: "T1 • T2 • T3", badge: "LIVE", icon: "fa-crosshairs", color: "#38BDF8", href: "explore.html?game=BGMI" },
    { name: "Daily Spin", sub: "Win Passes", badge: "FREE", icon: "fa-dharmachakra", color: "#FBBF24", action: "spin" },
    { name: "Clan Voice", sub: "Zero-Ping", badge: "PRO", icon: "fa-headset", color: "#A78BFA", href: "clans.html" },
    { name: "UPI Vault", sub: "0% Payout", badge: "SAFE", icon: "fa-wallet", color: "#10B981", href: "withdraw.html" },
    { name: "Host Studio", sub: "Create Cup", badge: "HOST", icon: "fa-satellite-dish", color: "#38BDF8", href: "tournament.html" }
  ];

  function escapeHtml(str) {
    return String(str ?? "").replace(/[&<>"'`=/]/g, (s) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "/": "&#x2F;", "`": "&#x60;", "=": "&#x3D;"
    }[s]));
  }

  function safeRoute(raw, fallback = "explore.html") {
    const s = String(raw || "").trim().replace(/^\/+/, "");
    if (/^[a-z0-9_-]+(\.html)?(\?[a-z0-9=&_%+%-]+)?$/i.test(s)) return s;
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

  function resolveLocalBannerSpec() {
    const ist = getIstNow();
    const m = ist.getMonth() + 1;
    const d = ist.getDate();
    for (const fest of FESTIVAL_CALENDAR) {
      if (fest.ranges.some((rng) => isDateInRange(m, d, rng))) {
        return fest;
      }
    }
    return DAILY_THEMES[ist.getDay()] || DAILY_THEMES[0];
  }

  function getPrimeScrimCountdownLabel() {
    const ist = getIstNow();
    const target = new Date(ist.getTime());
    target.setHours(20, 0, 0, 0); // 8:00 PM IST Prime Esports Drop
    if (ist.getHours() >= 20 && ist.getHours() < 23) {
      return "PRIME LOBBIES LIVE NOW";
    }
    if (ist.getHours() >= 23) {
      target.setDate(target.getDate() + 1);
    }
    const diffMins = Math.max(1, Math.floor((target.getTime() - ist.getTime()) / 60000));
    const hrs = Math.floor(diffMins / 60);
    const mins = diffMins % 60;
    return `8 PM IST DROP IN ${hrs}H ${String(mins).padStart(2, "0")}M`;
  }

  function ensureDesktopGridPolishCss() {
    if (document.getElementById("tx-fest-inline-polish")) return;
    const st = document.createElement("style");
    st.id = "tx-fest-inline-polish";
    st.textContent = `
      @media (min-width: 768px) {
        #tx-festival-spotlight { padding: 18px 20px 16px; }
        #tx-festival-spotlight .tx-fest-bento { grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 10px; }
      }
      @media (max-width: 360px) {
        #tx-festival-spotlight { padding: 13px 10px 11px; }
        #tx-festival-spotlight .tx-fest-bento { gap: 6px; }
        #tx-festival-spotlight .tx-fest-tile { padding: 9px 4px 8px; }
      }
      .tx-fest-meta-row {
        position: relative;
        z-index: 3;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-top: 10px;
        padding-top: 9px;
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
    `;
    document.head.appendChild(st);
  }

  // Optional Remote Override From Supabase app_remote_config (Safe Cached Fetch)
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
    const timer = setTimeout(() => controller?.abort?.(), 4000);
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

  function navigateOrAction(tile) {
    try { window.TournyxNative?.haptic?.("light"); } catch (e) {}

    if (tile.action === "spin") {
      if (typeof window.openDailySpinModal === "function") {
        window.openDailySpinModal();
        return;
      }
      window.location.href = "index.html";
      return;
    }

    const target = safeRoute(tile.href, "explore.html");
    if (window.TournyxNative?.navigate) {
      window.TournyxNative.navigate(target);
    } else {
      window.location.href = target;
    }
  }

  function mountFestivalSpotlight(spec) {
    const mainEl = document.querySelector("main");
    if (!mainEl) return;

    let section = document.getElementById("tx-festival-spotlight");
    if (!section) {
      section = document.createElement("section");
      section.id = "tx-festival-spotlight";
      section.setAttribute("aria-label", "Featured Esports Festival Spotlight");
      const hero = document.getElementById("tx-gaming-hero-stage");
      if (hero && hero.parentElement === mainEl) {
        mainEl.insertBefore(section, hero);
      } else {
        mainEl.prepend(section);
      }
    }

    const t = spec.theme || {};
    section.style.setProperty("--tx-fest-bg1", safeCssColor(t.bg1, "#140D2E"));
    section.style.setProperty("--tx-fest-bg2", safeCssColor(t.bg2, "#070812"));
    section.style.setProperty("--tx-fest-accent", safeCssColor(t.accent, "#FBBF24"));
    section.style.setProperty("--tx-fest-glow", safeCssColor(t.glow, "rgba(139,92,246,0.40)"));
    section.style.setProperty("--tx-fest-beam", safeCssColor(t.beam, "rgba(56,189,248,0.18)"));
    section.style.setProperty("--tx-fest-border", safeCssColor(t.border, "rgba(139,92,246,0.45)"));

    section.innerHTML = `
      <div class="tx-fest-beam" aria-hidden="true"></div>
      <div class="tx-fest-sparkles" aria-hidden="true"></div>

      <div class="tx-fest-header">
        <div class="tx-fest-pill">
          <i class="fa-solid fa-sparkles"></i>
          <span>${escapeHtml(spec.pill || "TOURNYX ARENA SPOTLIGHT")}</span>
        </div>
        <h2 class="tx-fest-title">${escapeHtml(spec.title || "TOURNYX MEGA CUP")}</h2>
        <p class="tx-fest-sub">${escapeHtml(spec.sub || "Skill-based Indian Esports • Verified Room Vaults")}</p>
      </div>

      <button id="txFestSearchTrigger" type="button" class="tx-fest-search-bar" aria-label="Search Tournaments and Scrims">
        <i class="fa-solid fa-magnifying-glass" style="color:#38BDF8;font-size:13px;"></i>
        <span id="txFestSearchHint" class="tx-fest-search-hint">${escapeHtml(ROTATING_HINTS[0])}</span>
        <span style="padding:3px 8px;border-radius:8px;background:rgba(139,92,246,0.24);border:1px solid rgba(139,92,246,0.42);color:#E2E8F0;font-family:JetBrains Mono,monospace;font-size:9.5px;font-weight:800;">EXPLORE</span>
      </button>

      <div class="tx-fest-bento">
        ${BENTO_TILES.map((tile, idx) => `
          <button type="button" class="tx-fest-tile" data-fest-tile="${idx}">
            ${tile.badge ? `<span class="tx-fest-tile-badge">${escapeHtml(tile.badge)}</span>` : ""}
            <div class="tx-fest-tile-icon" style="color:${safeCssColor(tile.color, "#38BDF8")};">
              <i class="fa-solid ${escapeHtml(tile.icon)}"></i>
            </div>
            <span class="tx-fest-tile-name">${escapeHtml(tile.name)}</span>
            <span class="tx-fest-tile-sub">${escapeHtml(tile.sub)}</span>
          </button>
        `).join("")}
      </div>

      <div class="tx-fest-meta-row">
        <span><span class="tx-fest-live-dot"></span><span id="txFestCountdown">${escapeHtml(getPrimeScrimCountdownLabel())}</span></span>
        <button id="txFestVaultQuickBtn" type="button"
          style="background:none;border:none;padding:0;color:#FBBF24;font-family:inherit;font-size:9.5px;font-weight:800;cursor:pointer;">
          <i class="fa-solid fa-shield-halved" style="margin-right:4px;"></i>OFFLINE VAULT
        </button>
      </div>
    `;

    section.querySelector("#txFestSearchTrigger")?.addEventListener("click", () => {
      try { window.TournyxNative?.haptic?.("light"); } catch (e) {}
      if (window.TournyxNative?.navigate) window.TournyxNative.navigate("explore.html?focus=search");
      else window.location.href = "explore.html?focus=search";
    });

    section.querySelector("#txFestVaultQuickBtn")?.addEventListener("click", () => {
      try { window.TournyxNative?.haptic?.("light"); } catch (e) {}
      if (window.TournyxNative?.openOfflineVault) window.TournyxNative.openOfflineVault();
      else window.location.href = "matches.html";
    });

    section.querySelectorAll("[data-fest-tile]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tile = BENTO_TILES[Number(btn.dataset.festTile)];
        if (tile) navigateOrAction(tile);
      });
    });
  }

  let hintTimer = null;
  let countdownTimer = null;

  function startAdaptiveLoops() {
    clearInterval(hintTimer);
    clearInterval(countdownTimer);

    const isLite =
      document.documentElement.getAttribute("data-perf-tier") === "lite" ||
      Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);

    if (!isLite) {
      let hintIdx = 0;
      hintTimer = setInterval(() => {
        if (document.hidden) return;
        const el = document.getElementById("txFestSearchHint");
        if (!el) return;
        hintIdx = (hintIdx + 1) % ROTATING_HINTS.length;
        el.textContent = ROTATING_HINTS[hintIdx];
        el.style.animation = "none";
        void el.offsetWidth;
        el.style.animation = "";
      }, 3100);
    }

    countdownTimer = setInterval(() => {
      if (document.hidden) return;
      const cd = document.getElementById("txFestCountdown");
      if (cd) cd.textContent = getPrimeScrimCountdownLabel();
    }, 30000);
  }

  window.addEventListener("pagehide", () => {
    clearInterval(hintTimer);
    clearInterval(countdownTimer);
  });

  window.addEventListener("DOMContentLoaded", async () => {
    ensureDesktopGridPolishCss();

    // Instant 0ms render from local IST Festival / Daily Calendar
    const localSpec = resolveLocalBannerSpec();
    mountFestivalSpotlight(localSpec);
    startAdaptiveLoops();

    // Optional live remote festival override from Supabase app_remote_config
    const remote = await fetchRemoteBannerOverride();
    if (remote && remote.title) {
      mountFestivalSpotlight({
        pill: remote.tag || localSpec.pill,
        title: remote.title,
        sub: remote.subtitle || localSpec.sub,
        theme: remote.theme || localSpec.theme
      });
    }
  });
})();
