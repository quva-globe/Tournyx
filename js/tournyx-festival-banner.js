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
  const REMOTE_CACHE_KEY = "tx_fest_remote_v125";
  const REMOTE_TTL_MS = 15 * 60 * 1000;
  const SCENE_DURATION_MS = 5200;

  const ROTATING_HINTS = [
    'Search "Thai Pongal Mega Cup" live now...',
    'Search "Pongal Pass Discount" & bonus bundles...',
    'Search "₹0 Harvest Scrims" Free Fire MAX...',
    'Search "BGMI Pongal Series" custom rooms...',
    'Search "Exclusive Festival Offers" & giveaways...',
    'Search "CODM & Valorant" Tamil Nadu cups...'
  ];

  // =========================================================================
  // 1. PONGAL LAUNCH LOOPING SCENES, ACTION CARDS & QUICK PILLS
  // =========================================================================
  const DEFAULT_PONGAL_SCENES = [
    {
      id: "pongal_mega",
      pill: "HAPPY PONGAL • APP LAUNCH CELEBRATION",
      title: "THAI PONGAL MEGA CUP",
      sub: "Pongalo Pongal! ₹0 Harvest Scrims, Mega Prize Lobbies & Instant 0% Fee UPI Payouts",
      cta: "Enter Pongal Cups",
      ctaIcon: "fa-trophy",
      href: "explore.html?tab=tournaments",
      accent: "#FBBF24",
      accent2: "#F97316"
    },
    {
      id: "pongal_discount",
      pill: "PONGAL PASS DISCOUNT • LIMITED DROP",
      title: "UP TO 40% OFF PASSES",
      sub: "App-Exclusive Harvest Bundles + Free Bonus Universal Passes & 2× Daily Check-In PTS",
      cta: "Claim Pongal Discount",
      ctaIcon: "fa-percent",
      href: "tickets.html?buy=1",
      accent: "#4ADE80",
      accent2: "#FBBF24"
    },
    {
      id: "pongal_offers",
      pill: "EXCLUSIVE FESTIVAL OFFERS",
      title: "HARVEST REWARD DROPS",
      sub: "Unlock Free Festive Jackpot Spins, Sponsor Giveaways & Instant Bonus TX Points",
      cta: "Open Festival Offers",
      ctaIcon: "fa-gift",
      href: "offer.html",
      accent: "#FB7185",
      accent2: "#FBBF24"
    },
    {
      id: "pongal_scrims",
      pill: "MATTU PONGAL SQUAD SHOWDOWN",
      title: "₹0 HARVEST SCRIMS LIVE",
      sub: "Free Fire MAX, BGMI & CODM Custom Lobbies • Auto Room Vault & HD Clan Voice Ready",
      cta: "Book ₹0 Free Slot",
      ctaIcon: "fa-bolt",
      href: "explore.html?tab=scrims&entry=free",
      accent: "#38BDF8",
      accent2: "#FBBF24"
    }
  ];

  const FESTIVAL_ACTION_CARDS = [
    {
      badge: "MEGA CUP",
      title: "Pongal Cups",
      sub: "Live Festive Lobbies",
      icon: "fa-trophy",
      color: "#FBBF24",
      glow: "rgba(251, 191, 36, 0.36)",
      href: "explore.html?tab=tournaments"
    },
    {
      badge: "40% OFF",
      title: "Pass Discounts",
      sub: "Bonus Arena Passes",
      icon: "fa-tags",
      color: "#4ADE80",
      glow: "rgba(74, 222, 128, 0.32)",
      href: "tickets.html?buy=1"
    },
    {
      badge: "EXCLUSIVE",
      title: "Festival Offers",
      sub: "Bonus PTS & Drops",
      icon: "fa-wand-magic-sparkles",
      color: "#FB7185",
      glow: "rgba(251, 113, 133, 0.34)",
      href: "offer.html"
    },
    {
      badge: "₹0 ENTRY",
      title: "Harvest Scrims",
      sub: "Instant Room Vault",
      icon: "fa-bolt",
      color: "#38BDF8",
      glow: "rgba(56, 189, 248, 0.32)",
      href: "explore.html?tab=scrims&entry=free"
    }
  ];

  const FESTIVAL_QUICK_PILLS = [
    { label: "Pongal Spin", badge: "FREE", icon: "fa-dharmachakra", color: "#FBBF24", action: "spin" },
    { label: "Giveaways", badge: "HOT", icon: "fa-gift", color: "#4ADE80", href: "giveaway.html" },
    { label: "Upload Reels", badge: "+25 PTS", icon: "fa-clapperboard", color: "#FB7185", action: "upload" }
  ];

  // =========================================================================
  // 2. DUAL-LAYER NON-CROPPING ILLUSTRATED PONGAL PANORAMA ARTWORK
  //    Layer A: Full-width swaying Thoranam + Horizon Hills & Drifting Clouds
  //    Layer B: Aspect-locked Centerpiece (preserveAspectRatio="xMidYMax meet")
  //             so Cow, Horns, Boiling Pot, Steam, Diyas & Sugarcane NEVER crop!
  // =========================================================================
  const THORANAM_SVG = `
    <svg class="tx-pf-thoranam-svg" viewBox="0 0 640 46" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="txLeafG" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#86EFAC"/>
          <stop offset="45%" stop-color="#22C55E"/>
          <stop offset="100%" stop-color="#14532D"/>
        </linearGradient>
        <radialGradient id="txMarigold" cx="38%" cy="32%" r="65%">
          <stop offset="0%" stop-color="#FEF9C3"/>
          <stop offset="50%" stop-color="#F59E0B"/>
          <stop offset="100%" stop-color="#C2410C"/>
        </radialGradient>
        <radialGradient id="txRoseBloom" cx="38%" cy="32%" r="65%">
          <stop offset="0%" stop-color="#FECDD3"/>
          <stop offset="55%" stop-color="#F43F5E"/>
          <stop offset="100%" stop-color="#9F1239"/>
        </radialGradient>
      </defs>
      <path d="M0 4 Q80 20 160 6 Q240 20 320 6 Q400 20 480 6 Q560 20 640 4" fill="none" stroke="#FDE047" stroke-width="2.2" opacity="0.9"/>
      <g class="tx-pf-thoranam-sway">
        ${[20, 58, 96, 134, 172, 210, 248, 286, 324, 362, 400, 438, 476, 514, 552, 590, 622].map((x, idx) => {
          const drop = (idx % 4 === 1 || idx % 4 === 2) ? 13 : 7;
          return `
            <path d="M${x} ${drop} Q${x - 7.5} ${drop + 14} ${x} ${drop + 28} Q${x + 7.5} ${drop + 14} ${x} ${drop} Z" fill="url(#txLeafG)" stroke="#BBF7D0" stroke-width="0.6"/>
            <line x1="${x}" y1="${drop + 3}" x2="${x}" y2="${drop + 24}" stroke="#DCFCE7" stroke-width="0.55" opacity="0.6"/>
            ${idx % 2 === 0
              ? `<circle class="tx-pf-bloom" cx="${x}" cy="${drop + 2}" r="5.2" fill="url(#txMarigold)"/>`
              : `<circle class="tx-pf-bloom b2" cx="${x}" cy="${drop + 1.5}" r="3.8" fill="url(#txRoseBloom)"/>`}
          `;
        }).join("")}
      </g>
    </svg>
  `;

  const HORIZON_BACKDROP_SVG = `
    <svg class="tx-pf-horizon-svg" viewBox="0 0 800 185" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="txHillFar" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#31103A" stop-opacity="0.72"/>
          <stop offset="100%" stop-color="#14081A" stop-opacity="0.96"/>
        </linearGradient>
        <linearGradient id="txGroundDeck" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#451A03" stop-opacity="0.76"/>
          <stop offset="55%" stop-color="#1F0D09" stop-opacity="0.94"/>
          <stop offset="100%" stop-color="#0B0612" stop-opacity="1"/>
        </linearGradient>
      </defs>
      <!-- Drifting Golden Sunrise Clouds -->
      <g class="tx-pf-cloud-1" opacity="0.22">
        <ellipse cx="140" cy="48" rx="68" ry="12" fill="#FDBA74"/>
        <ellipse cx="176" cy="44" rx="44" ry="9" fill="#FEF08A"/>
      </g>
      <g class="tx-pf-cloud-2" opacity="0.18">
        <ellipse cx="640" cy="42" rx="76" ry="11" fill="#F9A8D4"/>
        <ellipse cx="600" cy="39" rx="46" ry="8" fill="#FDE68A"/>
      </g>
      <!-- Distant Village Hills & Courtyard Ground -->
      <path d="M0 144 Q140 108 290 132 Q450 102 620 130 Q720 118 800 138 L800 185 L0 185 Z" fill="url(#txHillFar)"/>
      <path d="M0 154 Q220 136 420 148 Q620 138 800 154 L800 185 L0 185 Z" fill="url(#txGroundDeck)"/>
    </svg>
  `;

  const PONGAL_CENTERPIECE_SVG = `
    <svg class="tx-pf-village-svg" viewBox="0 0 600 185" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <defs>
        <radialGradient id="txHarvestSun" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#FEF9C3"/>
          <stop offset="40%" stop-color="#FBBF24"/>
          <stop offset="76%" stop-color="#EA580C" stop-opacity="0.45"/>
          <stop offset="100%" stop-color="#EA580C" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="txCaneGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#14532D"/>
          <stop offset="50%" stop-color="#4ADE80"/>
          <stop offset="100%" stop-color="#166534"/>
        </linearGradient>
        <linearGradient id="txClayPot" x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stop-color="#FDBA74"/>
          <stop offset="42%" stop-color="#EA580C"/>
          <stop offset="85%" stop-color="#9A3412"/>
          <stop offset="100%" stop-color="#431407"/>
        </linearGradient>
        <linearGradient id="txFireOuter" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stop-color="#DC2626"/>
          <stop offset="55%" stop-color="#F97316"/>
          <stop offset="100%" stop-color="#FEF08A"/>
        </linearGradient>
        <linearGradient id="txCowBody" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#FFFBEB"/>
          <stop offset="60%" stop-color="#F1E5D1"/>
          <stop offset="100%" stop-color="#D6C2A3"/>
        </linearGradient>
        <radialGradient id="txHearthRad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#FB923C" stop-opacity="0.62"/>
          <stop offset="100%" stop-color="#EA580C" stop-opacity="0"/>
        </radialGradient>
      </defs>

      <!-- Rising Harvest Sun + Rotating Volumetric Rays -->
      <g class="tx-pf-sun-rays">
        ${[0, 24, 48, 72, 96, 120, 144, 168, 192, 216, 240, 264, 288, 312, 336].map((deg) =>
          `<polygon points="-3.5,-14 3.5,-14 11,-102 -11,-102" fill="#FEF08A" opacity="0.11" transform="rotate(${deg})"/>`
        ).join("")}
      </g>
      <circle class="tx-pf-sun-halo" cx="300" cy="112" r="64" fill="url(#txHarvestSun)"/>
      <circle cx="300" cy="112" r="27" fill="#FEF08A" opacity="0.94"/>

      <!-- Soaring Morning Village Birds -->
      <g class="tx-pf-birds" fill="none" stroke="#FDE68A" stroke-width="1.5" stroke-linecap="round" opacity="0.72">
        <path d="M188 44 Q193 38 198 44 Q203 38 208 44"/>
        <path d="M214 34 Q218 29 222 34 Q226 29 230 34"/>
        <path d="M376 40 Q380 35 384 40 Q388 35 392 40"/>
      </g>

      <!-- Glowing Festive Kolam on Courtyard Floor -->
      <g class="tx-pf-kolam" transform="translate(300 171)">
        <ellipse cx="0" cy="0" rx="76" ry="10" fill="none" stroke="#FEF08A" stroke-width="1.4" stroke-dasharray="5 4"/>
        <ellipse cx="0" cy="0" rx="48" ry="6.5" fill="none" stroke="#FB923C" stroke-width="1.2"/>
        <ellipse cx="0" cy="0" rx="22" ry="3.2" fill="none" stroke="#FFFFFF" stroke-width="1"/>
        <circle cx="-58" cy="0" r="1.9" fill="#FFFFFF"/>
        <circle cx="58" cy="0" r="1.9" fill="#FFFFFF"/>
        <circle cx="0" cy="-8" r="1.9" fill="#FFFFFF"/>
        <circle cx="0" cy="8" r="1.9" fill="#FFFFFF"/>
      </g>

      <!-- Flickering Traditional Clay Diyas (Agal Vilakku) Flanking the Kolam -->
      <g transform="translate(210 163)">
        <ellipse cx="10" cy="12" rx="14" ry="4" fill="#F97316" opacity="0.28"/>
        <path d="M2 8 Q10 15 18 8 Z" fill="#C2410C" stroke="#FDBA74" stroke-width="0.8"/>
        <path class="tx-pf-diya-flame" d="M10 8 Q7 2 10 -3 Q13 2 10 8 Z" fill="#FEF08A"/>
      </g>
      <g transform="translate(370 163)">
        <ellipse cx="10" cy="12" rx="14" ry="4" fill="#F97316" opacity="0.28"/>
        <path d="M2 8 Q10 15 18 8 Z" fill="#C2410C" stroke="#FDBA74" stroke-width="0.8"/>
        <path class="tx-pf-diya-flame d2" d="M10 8 Q7 2 10 -3 Q13 2 10 8 Z" fill="#FEF08A"/>
      </g>

      <!-- Left Swaying Sugarcane Cluster -->
      <g class="tx-pf-cane-left">
        <path d="M36 180 Q30 110 22 26" stroke="url(#txCaneGrad)" stroke-width="7" stroke-linecap="round" fill="none"/>
        <path d="M52 180 Q46 116 40 34" stroke="url(#txCaneGrad)" stroke-width="5.8" stroke-linecap="round" fill="none"/>
        <path d="M26 56 L36 54 M29 86 L39 84 M32 118 L42 116 M42 66 L51 64 M45 98 L54 96" stroke="#DCFCE7" stroke-width="1.3" opacity="0.78"/>
        <g class="tx-pf-leaf-flutter">
          <path d="M22 28 Q6 10 16 4 M22 28 Q38 12 52 18 M40 36 Q24 16 36 8 M40 36 Q60 22 70 32" stroke="#4ADE80" stroke-width="2.6" stroke-linecap="round" fill="none"/>
        </g>
      </g>

      <!-- Right Swaying Sugarcane Cluster -->
      <g class="tx-pf-cane-right">
        <path d="M564 180 Q570 110 578 26" stroke="url(#txCaneGrad)" stroke-width="7" stroke-linecap="round" fill="none"/>
        <path d="M548 180 Q554 116 560 34" stroke="url(#txCaneGrad)" stroke-width="5.8" stroke-linecap="round" fill="none"/>
        <path d="M564 54 L574 56 M561 84 L571 86 M558 116 L568 118 M549 64 L558 66 M546 96 L555 98" stroke="#DCFCE7" stroke-width="1.3" opacity="0.78"/>
        <g class="tx-pf-leaf-flutter f2">
          <path d="M578 28 Q594 10 584 4 M578 28 Q562 12 548 18 M560 36 Q576 16 564 8 M560 36 Q540 22 530 32" stroke="#4ADE80" stroke-width="2.6" stroke-linecap="round" fill="none"/>
        </g>
      </g>

      <!-- DECORATED MATTU PONGAL COW (NEVER CROPPED — FULL HORNS, GARLAND, BELL & BLINK!) -->
      <g class="tx-pf-cow" transform="translate(100 76)">
        <ellipse cx="56" cy="96" rx="48" ry="7" fill="#000000" opacity="0.48"/>
        <!-- Swishing Tail -->
        <g class="tx-pf-cow-tail">
          <path d="M13 46 Q-2 60 5 78" fill="none" stroke="#E7D8C0" stroke-width="3.2" stroke-linecap="round"/>
          <ellipse cx="5" cy="80" rx="3.8" ry="5.5" fill="#78350F"/>
        </g>
        <!-- Legs & Hooves -->
        <path d="M24 66 L21 93 M36 67 L35 93 M72 66 L72 93 M85 64 L88 93" stroke="#E5D4B8" stroke-width="6.5" stroke-linecap="round"/>
        <path d="M19 93 L23 93 M33 93 L37 93 M70 93 L74 93 M86 93 L90 93" stroke="#451A03" stroke-width="4.2" stroke-linecap="round"/>
        <!-- Breathing Body + Sacred Hump + Silk Blanket -->
        <g class="tx-pf-cow-breath">
          <path d="M15 46 C15 27 35 25 54 26 C61 15 74 14 81 25 C92 27 97 38 96 54 C94 68 78 71 54 70 C30 70 15 64 15 46 Z" fill="url(#txCowBody)" stroke="#FDE68A" stroke-width="1"/>
          <path d="M30 27 Q50 23 68 27 L64 55 Q49 60 32 55 Z" fill="#DC2626" stroke="#FBBF24" stroke-width="1.8"/>
          <path d="M33 35 Q49 39 66 35 M34 46 Q49 50 65 46" fill="none" stroke="#FDE047" stroke-width="1.3" stroke-dasharray="3.5 2.5"/>
          <circle cx="49" cy="41" r="4" fill="#FBBF24"/>
          <circle cx="49" cy="41" r="1.8" fill="#FEF9C3"/>
        </g>
        <!-- Expressive Cow Head (Nod + Blink + Ear Twitch + Swinging Bell) -->
        <g class="tx-pf-cow-head">
          <!-- Painted Festive Horns -->
          <path d="M91 24 Q102 5 93 0" fill="none" stroke="#EF4444" stroke-width="3.8" stroke-linecap="round"/>
          <path d="M101 25 Q116 9 111 2" fill="none" stroke="#10B981" stroke-width="3.8" stroke-linecap="round"/>
          <circle cx="93" cy="1" r="2.5" fill="#FBBF24"/>
          <circle cx="111" cy="2" r="2.5" fill="#FBBF24"/>
          <!-- Twitching Ear -->
          <ellipse class="tx-pf-cow-ear" cx="88" cy="30" rx="6.8" ry="3.5" transform="rotate(-24 88 30)" fill="#E7D5B9"/>
          <!-- Face -->
          <path d="M87 24 C96 20 109 24 114 37 C116 46 109 53 100 53 C91 53 85 44 87 24 Z" fill="url(#txCowBody)" stroke="#E2C799" stroke-width="1"/>
          <!-- Warm Snout -->
          <ellipse cx="108" cy="45" rx="6.5" ry="5" fill="#FDA4AF"/>
          <circle cx="106" cy="44.5" r="1.1" fill="#451A03"/>
          <circle cx="111" cy="44.5" r="1.1" fill="#451A03"/>
          <!-- Blinking Eye + Traditional Tilak -->
          <g class="tx-pf-cow-eye">
            <circle cx="99" cy="34" r="2.3" fill="#0F172A"/>
            <circle cx="99.7" cy="33.2" r="0.8" fill="#FFFFFF"/>
          </g>
          <ellipse cx="100" cy="26" rx="1.8" ry="3.4" fill="#F59E0B"/>
          <circle cx="100" cy="26.5" r="1.4" fill="#DC2626"/>
          <!-- Marigold Garland + Swinging Brass Bell -->
          <path d="M80 37 Q89 52 98 49" fill="none" stroke="#F97316" stroke-width="4.5" stroke-linecap="round"/>
          <path d="M81 38 Q89 51 97 49" fill="none" stroke="#FEF08A" stroke-width="2.2" stroke-dasharray="2.8 2.5"/>
          <g class="tx-pf-cow-bell">
            <path d="M88 51 L85 60 L94 60 L91 51 Z" fill="#FBBF24" stroke="#B45309" stroke-width="1"/>
            <circle cx="89.5" cy="61.5" r="1.8" fill="#FEF08A"/>
          </g>
        </g>
      </g>

      <!-- PONGAL PAANAI (BOILING OVER CRACKLING WOODFIRE + BUBBLING FOAM + STEAM + EMBERS) -->
      <g class="tx-pf-pot-group" transform="translate(388 46)">
        <!-- Pulsing Warm Hearth Light -->
        <ellipse class="tx-pf-hearth-glow" cx="54" cy="120" rx="54" ry="15" fill="url(#txHearthRad)"/>

        <!-- Multi-Layer Curling Golden Steam Plumes -->
        <path class="tx-pf-steam s1" d="M38 44 Q29 28 40 12" fill="none" stroke="#FEF08A" stroke-width="2.6" stroke-linecap="round"/>
        <path class="tx-pf-steam s2" d="M54 38 Q62 22 52 4" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>
        <path class="tx-pf-steam s3" d="M70 44 Q78 28 68 12" fill="none" stroke="#FDE68A" stroke-width="2.6" stroke-linecap="round"/>

        <!-- Rising Fire Embers -->
        <circle class="tx-pf-ember e1" cx="28" cy="108" r="2" fill="#FEF08A"/>
        <circle class="tx-pf-ember e2" cx="80" cy="104" r="2.2" fill="#FB923C"/>
        <circle class="tx-pf-ember e3" cx="54" cy="98" r="1.7" fill="#FDE047"/>
        <circle class="tx-pf-ember e4" cx="38" cy="102" r="1.5" fill="#FFFFFF"/>

        <!-- Three-Stone Aduppu Hearth & Burning Firewood -->
        <rect x="20" y="114" width="68" height="7.5" rx="3.8" fill="#78350F" transform="rotate(-6 54 118)"/>
        <rect x="20" y="114" width="68" height="7.5" rx="3.8" fill="#92400E" transform="rotate(6 54 118)"/>
        <ellipse cx="24" cy="120" rx="11" ry="6.5" fill="#475569"/>
        <ellipse cx="84" cy="120" rx="11" ry="6.5" fill="#475569"/>

        <!-- Dual-Layer Crackling Flames -->
        <g class="tx-pf-flames-outer">
          <path d="M30 118 Q35 92 44 104 Q54 84 64 104 Q73 92 78 118 Z" fill="url(#txFireOuter)"/>
        </g>
        <g class="tx-pf-flames-inner">
          <path d="M39 118 Q46 98 54 107 Q62 98 69 118 Z" fill="#FEF9C3" opacity="0.94"/>
        </g>

        <!-- Hand-Painted Clay Pongal Pot (Paanai) -->
        <ellipse cx="54" cy="88" rx="34" ry="27" fill="url(#txClayPot)" stroke="#FDBA74" stroke-width="1.5"/>
        <path d="M23 81 Q54 93 85 81" fill="none" stroke="#FEF08A" stroke-width="2.6" stroke-dasharray="4.5 3"/>
        <path d="M26 93 Q54 103 82 93" fill="none" stroke="#FFFFFF" stroke-width="1.8"/>
        <circle cx="54" cy="87" r="3.4" fill="#DC2626" stroke="#FEF08A" stroke-width="1.1"/>
        <!-- Pot Rim + Turmeric Leaf Garland -->
        <rect x="34" y="55" width="40" height="11" rx="5.5" fill="#9A3412" stroke="#FDBA74" stroke-width="1.3"/>
        <path d="M29 64 Q54 71 79 64" fill="none" stroke="#22C55E" stroke-width="3.6" stroke-linecap="round"/>
        <path d="M70 65 Q84 72 86 84" fill="none" stroke="#4ADE80" stroke-width="3" stroke-linecap="round"/>
        <!-- Bubbling & Overflowing Sweet Milk Foam + Popping Bubbles -->
        <g class="tx-pf-foam">
          <path d="M30 58 C30 45 43 40 54 46 C65 40 78 45 78 58 C74 64 70 58 68 71 C64 62 58 62 54 75 C50 62 44 62 40 70 C38 58 34 64 30 58 Z" fill="#FFFBEB"/>
          <circle class="tx-pf-bubble b1" cx="42" cy="49" r="2.6" fill="#FEF08A"/>
          <circle class="tx-pf-bubble b2" cx="63" cy="50" r="2.2" fill="#FDE68A"/>
          <circle class="tx-pf-bubble b3" cx="53" cy="44" r="2.0" fill="#FFFFFF"/>
        </g>
      </g>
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

  function getPrimeScrimCountdownLabel() {
    const ist = getIstNow();
    const target = new Date(ist.getTime());
    target.setHours(20, 0, 0, 0);
    if (ist.getHours() >= 20 && ist.getHours() < 23) return "8 PM IST PONGAL LOBBIES LIVE";
    if (ist.getHours() >= 23) target.setDate(target.getDate() + 1);
    const diffMins = Math.max(1, Math.floor((target.getTime() - ist.getTime()) / 60000));
    const hrs = Math.floor(diffMins / 60);
    const mins = diffMins % 60;
    return `8 PM IST PONGAL DROP IN ${hrs}H ${String(mins).padStart(2, "0")}M`;
  }

  // =========================================================================
  // 3. MASTER-LEVEL 24+ ANIMATIONS & RESPONSIVE ZERO-CROP FESTIVAL STYLES
  // =========================================================================
  function injectPongalFestivalStyles() {
    if (document.getElementById("tx-pongal-fest-v125-css")) return;
    const st = document.createElement("style");
    st.id = "tx-pongal-fest-v125-css";
    st.textContent = `
      #tx-festival-spotlight {
        position: relative;
        display: block !important;
        width: 100%;
        max-width: 100%;
        box-sizing: border-box;
        margin: 0 0 20px 0 !important;
        border-radius: 26px;
        overflow: hidden;
        padding: 0;
        background: linear-gradient(180deg, #0D071E 0%, #240D1C 36%, #3D1708 72%, #110814 100%);
        border: 1.5px solid rgba(251, 191, 36, 0.62) !important;
        box-shadow:
          0 20px 42px -14px rgba(0, 0, 0, 0.90),
          0 0 32px -10px rgba(249, 115, 22, 0.45),
          inset 0 1px 0 rgba(254, 240, 138, 0.48);
        isolation: isolate;
        contain: layout style paint;
      }
      #tx-festival-spotlight + #tx-gaming-hero-stage,
      #tx-festival-spotlight + section,
      #tx-festival-spotlight + div {
        margin-top: 20px !important;
        clear: both;
      }

      /* Animated Cinema Stage (Fireworks Canvas + Thoranam + Horizon + Non-Cropping Centerpiece) */
      .tx-pf-cinema-stage {
        position: relative;
        width: 100%;
        min-height: 246px;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        padding: 28px 14px 12px;
        background:
          radial-gradient(circle at 50% 68%, rgba(251, 191, 36, 0.30) 0%, transparent 58%),
          radial-gradient(circle at 18% 20%, rgba(168, 85, 247, 0.24) 0%, transparent 48%),
          linear-gradient(180deg, #09061A 0%, #220E24 44%, #431807 82%, #160A14 100%);
      }

      #txPongalFireworksCanvas {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        z-index: 1;
        pointer-events: none;
      }

      .tx-pf-thoranam-svg {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 38px;
        z-index: 6;
        pointer-events: none;
      }
      .tx-pf-thoranam-sway {
        transform-origin: 50% 0%;
        animation: txThoranamBreeze 3.6s ease-in-out infinite alternate;
      }
      @keyframes txThoranamBreeze {
        0%   { transform: skewX(-1.8deg) translateY(0px); }
        100% { transform: skewX(1.8deg) translateY(1.2px); }
      }
      .tx-pf-bloom {
        animation: txMarigoldGlow 2.4s ease-in-out infinite alternate;
      }
      .tx-pf-bloom.b2 { animation-delay: 0.9s; }
      @keyframes txMarigoldGlow {
        0%   { opacity: 0.85; }
        100% { opacity: 1; filter: drop-shadow(0 0 4px #FDE047); }
      }

      .tx-pf-horizon-svg {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        width: 100%;
        height: 172px;
        z-index: 2;
        pointer-events: none;
      }
      .tx-pf-cloud-1 {
        animation: txCloudDrift1 16s ease-in-out infinite alternate;
      }
      .tx-pf-cloud-2 {
        animation: txCloudDrift2 20s ease-in-out infinite alternate;
      }
      @keyframes txCloudDrift1 {
        0%   { transform: translateX(-14px); }
        100% { transform: translateX(26px); }
      }
      @keyframes txCloudDrift2 {
        0%   { transform: translateX(18px); }
        100% { transform: translateX(-24px); }
      }

      /* Non-Cropping Centerpiece SVG (Always Fits Cow, Horns, Pot, Steam & Diyas Cleanly!) */
      .tx-pf-village-svg {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        width: 100%;
        height: 176px;
        z-index: 3;
        pointer-events: none;
      }

      .tx-pf-sun-rays {
        transform-origin: 300px 112px;
        animation: txSunSpin 24s linear infinite;
      }
      @keyframes txSunSpin {
        from { transform: translate(300px, 112px) rotate(0deg); }
        to   { transform: translate(300px, 112px) rotate(360deg); }
      }
      .tx-pf-sun-halo {
        transform-origin: 300px 112px;
        animation: txSunPulse 3.4s ease-in-out infinite alternate;
      }
      @keyframes txSunPulse {
        0%   { transform: scale(0.94); opacity: 0.86; }
        100% { transform: scale(1.07); opacity: 1; }
      }

      .tx-pf-birds {
        animation: txBirdFlock 9s ease-in-out infinite alternate;
      }
      @keyframes txBirdFlock {
        0%   { transform: translate3d(-12px, 3px, 0); }
        50%  { transform: translate3d(8px, -4px, 0); }
        100% { transform: translate3d(20px, 2px, 0); }
      }

      .tx-pf-cane-left {
        transform-origin: 38px 180px;
        animation: txCaneSwayL 3.8s ease-in-out infinite alternate;
      }
      .tx-pf-cane-right {
        transform-origin: 562px 180px;
        animation: txCaneSwayR 4.2s ease-in-out infinite alternate;
      }
      @keyframes txCaneSwayL {
        0%   { transform: rotate(-2.2deg); }
        100% { transform: rotate(2.8deg); }
      }
      @keyframes txCaneSwayR {
        0%   { transform: rotate(2.5deg); }
        100% { transform: rotate(-2.5deg); }
      }
      .tx-pf-leaf-flutter {
        transform-origin: 30px 30px;
        animation: txLeafFlutter 2.2s ease-in-out infinite alternate;
      }
      .tx-pf-leaf-flutter.f2 {
        transform-origin: 570px 30px;
        animation-delay: 0.6s;
      }
      @keyframes txLeafFlutter {
        0%   { transform: rotate(-3deg); }
        100% { transform: rotate(3.5deg); }
      }

      /* Realistic Mattu Pongal Cow Micro-Animations */
      .tx-pf-cow-breath {
        transform-origin: 54px 56px;
        animation: txCowBreath 3.4s ease-in-out infinite alternate;
      }
      @keyframes txCowBreath {
        0%   { transform: scale(1, 0.99); }
        100% { transform: scale(1.015, 1.02); }
      }
      .tx-pf-cow-head {
        transform-origin: 89px 38px;
        animation: txCowNod 3.4s ease-in-out infinite;
      }
      @keyframes txCowNod {
        0%, 100% { transform: rotate(0deg); }
        42%      { transform: rotate(4.2deg); }
        70%      { transform: rotate(-1.6deg); }
      }
      .tx-pf-cow-eye {
        transform-origin: 99px 34px;
        animation: txCowBlink 4.6s ease-in-out infinite;
      }
      @keyframes txCowBlink {
        0%, 92%, 100% { transform: scaleY(1); }
        96%           { transform: scaleY(0.1); }
      }
      .tx-pf-cow-ear {
        transform-origin: 92px 30px;
        animation: txCowEarTwitch 3.8s ease-in-out infinite;
      }
      @keyframes txCowEarTwitch {
        0%, 84%, 100% { transform: rotate(-24deg); }
        90%           { transform: rotate(-12deg); }
      }
      .tx-pf-cow-bell {
        transform-origin: 89px 51px;
        animation: txBellSwing 1.45s ease-in-out infinite alternate;
      }
      @keyframes txBellSwing {
        0%   { transform: rotate(-13deg); }
        100% { transform: rotate(13deg); }
      }
      .tx-pf-cow-tail {
        transform-origin: 13px 46px;
        animation: txTailSwish 2.1s ease-in-out infinite alternate;
      }
      @keyframes txTailSwish {
        0%   { transform: rotate(-9deg); }
        100% { transform: rotate(11deg); }
      }

      /* Pongal Pot Hearth, Flames, Bubbling Milk Foam, Steam, Embers & Clay Diyas */
      .tx-pf-hearth-glow {
        transform-origin: 54px 120px;
        animation: txHearthPulse 1.1s ease-in-out infinite alternate;
      }
      @keyframes txHearthPulse {
        0%   { transform: scale(0.92); opacity: 0.72; }
        100% { transform: scale(1.10); opacity: 1; }
      }
      .tx-pf-flames-outer {
        transform-origin: 54px 118px;
        animation: txFireOuterFlicker 0.52s ease-in-out infinite alternate;
      }
      .tx-pf-flames-inner {
        transform-origin: 54px 118px;
        animation: txFireInnerFlicker 0.38s ease-in-out infinite alternate;
      }
      @keyframes txFireOuterFlicker {
        0%   { transform: scale(0.95, 0.90) skewX(-2deg); }
        100% { transform: scale(1.06, 1.12) skewX(2deg); }
      }
      @keyframes txFireInnerFlicker {
        0%   { transform: scale(0.92, 0.94); opacity: 0.85; }
        100% { transform: scale(1.08, 1.10); opacity: 1; }
      }
      .tx-pf-diya-flame {
        transform-origin: 10px 8px;
        animation: txDiyaFlicker 0.62s ease-in-out infinite alternate;
      }
      .tx-pf-diya-flame.d2 { animation-delay: 0.25s; }
      @keyframes txDiyaFlicker {
        0%   { transform: scale(0.90, 0.88) rotate(-4deg); opacity: 0.86; }
        100% { transform: scale(1.08, 1.14) rotate(4deg); opacity: 1; }
      }

      .tx-pf-foam {
        transform-origin: 54px 56px;
        animation: txPongalOverflow 1.35s ease-in-out infinite alternate;
      }
      @keyframes txPongalOverflow {
        0%   { transform: scale(0.97, 0.95) translateY(1px); }
        100% { transform: scale(1.04, 1.09) translateY(-1.8px); }
      }
      .tx-pf-bubble {
        animation: txBubblePop 1.6s ease-out infinite;
      }
      .tx-pf-bubble.b2 { animation-delay: 0.5s; }
      .tx-pf-bubble.b3 { animation-delay: 1.0s; }
      @keyframes txBubblePop {
        0%   { transform: scale(0.6) translateY(2px); opacity: 0.4; }
        60%  { transform: scale(1.25) translateY(-2px); opacity: 1; }
        100% { transform: scale(0.4) translateY(-6px); opacity: 0; }
      }

      .tx-pf-steam {
        animation: txSteamFloat 2.4s ease-in-out infinite;
      }
      .tx-pf-steam.s2 { animation-delay: 0.55s; }
      .tx-pf-steam.s3 { animation-delay: 1.1s; }
      @keyframes txSteamFloat {
        0%   { opacity: 0.14; transform: translateY(6px) scale(0.94); }
        50%  { opacity: 0.95; transform: translateY(-5px) scale(1.06); }
        100% { opacity: 0.06; transform: translateY(-14px) scale(1.12); }
      }

      .tx-pf-ember {
        animation: txEmberRise 1.85s ease-out infinite;
      }
      .tx-pf-ember.e2 { animation-delay: 0.45s; }
      .tx-pf-ember.e3 { animation-delay: 0.95s; }
      .tx-pf-ember.e4 { animation-delay: 1.4s; }
      @keyframes txEmberRise {
        0%   { opacity: 0; transform: translate(0, 4px) scale(0.7); }
        30%  { opacity: 1; }
        100% { opacity: 0; transform: translate(6px, -40px) scale(0.35); }
      }

      .tx-pf-kolam {
        animation: txKolamGlow 2.8s ease-in-out infinite alternate;
      }
      @keyframes txKolamGlow {
        0%   { opacity: 0.48; }
        100% { opacity: 0.95; }
      }

      /* Scrim Overlay For Crisp Headline Readability Over Fireworks & Village Art */
      .tx-pf-stage-scrim {
        position: absolute;
        inset: 0;
        z-index: 4;
        pointer-events: none;
        background:
          radial-gradient(ellipse 72% 58% at 50% 42%, rgba(9, 6, 20, 0.56) 0%, transparent 100%),
          linear-gradient(180deg, rgba(10, 6, 22, 0.54) 0%, rgba(12, 8, 22, 0.22) 52%, rgba(14, 7, 16, 0.80) 100%);
      }

      .tx-pf-hero-content {
        position: relative;
        z-index: 7;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: 6px;
        width: 100%;
      }
      .tx-pf-hero-content.is-anim {
        animation: txSceneReveal 0.42s cubic-bezier(0.16, 1, 0.3, 1) both;
      }
      @keyframes txSceneReveal {
        from { opacity: 0; transform: translate3d(0, 10px, 0) scale(0.97); }
        to   { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
      }

      .tx-pf-pill {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        max-width: 100%;
        padding: 3.5px 11px;
        border-radius: 9999px;
        background: rgba(9, 6, 18, 0.82);
        border: 1px solid var(--tx-pf-accent, #FBBF24);
        font-family: "JetBrains Mono", ui-monospace, monospace;
        font-size: 8.5px;
        font-weight: 800;
        letter-spacing: 0.12em;
        text-transform: uppercase;
        color: var(--tx-pf-accent, #FBBF24);
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.55);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .tx-pf-pill-sun {
        animation: txPillSunSpin 8s linear infinite;
      }
      @keyframes txPillSunSpin { to { transform: rotate(360deg); } }

      .tx-pf-title {
        font-family: "Orbitron", "Plus Jakarta Sans", sans-serif;
        font-size: clamp(18px, 5.2vw, 28px);
        font-weight: 900;
        line-height: 1.12;
        letter-spacing: 0.05em;
        margin: 0;
        text-shadow: 0 4px 20px rgba(0, 0, 0, 0.85);
        background: linear-gradient(95deg, #FFFFFF 8%, var(--tx-pf-accent, #FDE047) 46%, var(--tx-pf-accent2, #FB923C) 72%, #FFFFFF 94%);
        background-size: 220% auto;
        -webkit-background-clip: text;
        background-clip: text;
        color: transparent;
        animation: txPfTitleShine 3s linear infinite;
      }
      @keyframes txPfTitleShine {
        to { background-position: 220% center; }
      }
      .tx-pf-sub {
        font-size: 11px;
        font-weight: 600;
        color: #F8FAFC;
        max-width: 460px;
        margin: 0;
        line-height: 1.38;
        text-shadow: 0 2px 12px rgba(0, 0, 0, 0.92);
      }

      /* Animated Main Festival CTA Button With Shimmer Sweep */
      .tx-pf-main-cta {
        position: relative;
        overflow: hidden;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        min-height: 36px;
        padding: 0 18px;
        margin-top: 4px;
        border-radius: 9999px;
        border: 1px solid rgba(255, 255, 255, 0.45);
        background: linear-gradient(135deg, var(--tx-pf-accent, #FBBF24) 0%, var(--tx-pf-accent2, #F97316) 100%);
        color: #090600;
        font-family: "Plus Jakarta Sans", sans-serif;
        font-size: 11.5px;
        font-weight: 900;
        letter-spacing: 0.03em;
        cursor: pointer;
        box-shadow: 0 8px 22px rgba(249, 115, 22, 0.46), inset 0 1px 0 rgba(255, 255, 255, 0.65);
        animation: txCtaBreath 2.4s ease-in-out infinite;
      }
      .tx-pf-main-cta::after {
        content: "";
        position: absolute;
        top: -20%;
        bottom: -20%;
        left: -65%;
        width: 42%;
        background: linear-gradient(108deg, transparent, rgba(255, 255, 255, 0.72), transparent);
        transform: skewX(-22deg);
        animation: txBtnShimmer 2.8s ease-in-out infinite;
        pointer-events: none;
      }
      .tx-pf-main-cta:active { transform: scale(0.94); }
      @keyframes txCtaBreath {
        0%, 100% { box-shadow: 0 8px 20px rgba(249, 115, 22, 0.44), inset 0 1px 0 rgba(255, 255, 255, 0.62); }
        50%      { box-shadow: 0 10px 28px rgba(251, 191, 36, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.85); }
      }
      @keyframes txBtnShimmer {
        0%   { left: -65%; }
        45%, 100% { left: 145%; }
      }

      /* Animated Scene Progress Dots */
      .tx-pf-scene-dots {
        position: relative;
        z-index: 7;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        margin-top: 10px;
      }
      .tx-pf-dot {
        position: relative;
        overflow: hidden;
        height: 4.5px;
        width: 11px;
        border-radius: 9999px;
        border: none;
        padding: 0;
        background: rgba(255, 255, 255, 0.26);
        cursor: pointer;
        transition: width 0.24s ease;
      }
      .tx-pf-dot.is-active {
        width: 32px;
      }
      .tx-pf-dot.is-active::after {
        content: "";
        position: absolute;
        inset: 0;
        background: var(--tx-pf-accent, #FBBF24);
        transform-origin: left center;
        animation: txDotFill ${SCENE_DURATION_MS}ms linear both;
      }
      @keyframes txDotFill {
        from { transform: scaleX(0); }
        to   { transform: scaleX(1); }
      }

      /* Festival Interactive Deck Below Stage */
      .tx-pf-deck {
        position: relative;
        z-index: 6;
        padding: 12px 12px 13px;
        background: linear-gradient(180deg, rgba(16, 10, 22, 0.95) 0%, rgba(9, 8, 16, 0.99) 100%);
        border-top: 1px solid rgba(251, 191, 36, 0.28);
        display: flex;
        flex-direction: column;
        gap: 9px;
      }

      .tx-pf-search-bar {
        width: 100%;
        height: 38px;
        padding: 0 10px;
        border-radius: 13px;
        border: 1px solid rgba(251, 191, 36, 0.28);
        background: rgba(6, 7, 15, 0.92);
        color: #CBD5E1;
        display: flex;
        align-items: center;
        gap: 8px;
        cursor: pointer;
        text-align: left;
        overflow: hidden;
      }
      .tx-pf-search-hint {
        flex: 1 1 0%;
        min-width: 0;
        font-size: 11px;
        font-weight: 600;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        animation: txHintSlide 0.34s cubic-bezier(0.22, 1, 0.36, 1);
      }
      @keyframes txHintSlide {
        from { opacity: 0; transform: translate3d(0, 7px, 0); }
        to   { opacity: 1; transform: translate3d(0, 0, 0); }
      }

      .tx-pf-action-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 8px;
        width: 100%;
      }
      .tx-pf-action-card {
        position: relative;
        overflow: hidden;
        width: 100%;
        min-width: 0;
        padding: 10px 9px;
        border-radius: 16px;
        border: 1px solid rgba(255, 255, 255, 0.14);
        background: linear-gradient(155deg, rgba(255, 255, 255, 0.08) 0%, rgba(16, 16, 30, 0.95) 56%, rgba(8, 9, 18, 0.99) 100%);
        color: #FFFFFF;
        display: flex;
        align-items: center;
        gap: 9px;
        text-align: left;
        cursor: pointer;
        transition: transform 0.15s ease, border-color 0.2s ease, box-shadow 0.2s ease;
      }
      .tx-pf-action-card:hover { transform: translateY(-1.5px); }
      .tx-pf-action-card::after {
        content: "";
        position: absolute;
        top: 0;
        bottom: 0;
        left: -80%;
        width: 48%;
        background: linear-gradient(105deg, transparent, rgba(255, 255, 255, 0.13), transparent);
        transform: skewX(-20deg);
        animation: txBtnShimmer 4.4s ease-in-out infinite;
        animation-delay: calc(var(--ci, 0) * 0.7s);
        pointer-events: none;
      }
      .tx-pf-action-card:active { transform: scale(0.95); }
      .tx-pf-action-ico {
        width: 34px;
        height: 34px;
        border-radius: 11px;
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(255, 255, 255, 0.16);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 14px;
        flex-shrink: 0;
        animation: txIconBob 2.8s ease-in-out infinite;
        animation-delay: calc(var(--ci, 0) * 0.35s);
      }
      @keyframes txIconBob {
        0%, 100% { transform: translateY(0px); }
        50%      { transform: translateY(-2.5px); }
      }
      .tx-pf-card-badge {
        display: inline-block;
        padding: 1.5px 5.5px;
        border-radius: 5px;
        font-family: "JetBrains Mono", monospace;
        font-size: 7.5px;
        font-weight: 900;
        letter-spacing: 0.06em;
        margin-bottom: 2px;
      }
      .tx-pf-card-title {
        font-size: 11.5px;
        font-weight: 900;
        color: #FFFFFF;
        line-height: 1.15;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .tx-pf-card-sub {
        font-family: "JetBrains Mono", monospace;
        font-size: 8.5px;
        color: #94A3B8;
        margin-top: 2px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .tx-pf-quick-row {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 7px;
        width: 100%;
      }
      .tx-pf-quick-pill {
        min-height: 34px;
        padding: 5px 7px;
        border-radius: 12px;
        border: 1px solid rgba(255, 255, 255, 0.13);
        background: rgba(255, 255, 255, 0.055);
        color: #F8FAFC;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        font-size: 10px;
        font-weight: 800;
        cursor: pointer;
        min-width: 0;
        overflow: hidden;
        transition: transform 0.14s ease, border-color 0.18s ease;
      }
      .tx-pf-quick-pill:active { transform: scale(0.94); }
      .tx-pf-quick-pill span {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .tx-pf-meta-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 6px 10px;
        padding-top: 7px;
        border-top: 1px solid rgba(255, 255, 255, 0.08);
        font-family: "JetBrains Mono", ui-monospace, monospace;
        font-size: 9px;
        font-weight: 700;
        color: #CBD5E1;
      }
      .tx-pf-live-dot {
        display: inline-block;
        width: 7px;
        height: 7px;
        border-radius: 9999px;
        background: #10B981;
        box-shadow: 0 0 8px #10B981;
        margin-right: 5px;
        animation: txLiveDotPulse 1.6s ease-in-out infinite;
      }
      @keyframes txLiveDotPulse {
        0%, 100% { transform: scale(1); opacity: 1; }
        50%      { transform: scale(1.35); opacity: 0.65; }
      }

      /* Desktop & Fullscreen Responsive Proportions — Zero Artwork Cropping */
      @media (min-width: 768px) {
        .tx-pf-cinema-stage { min-height: 274px; padding: 34px 24px 14px; }
        .tx-pf-horizon-svg { height: 196px; }
        .tx-pf-village-svg { height: 214px; }
        .tx-pf-action-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
        .tx-pf-deck { padding: 13px 16px 14px; }
      }

      @media (min-width: 1200px) {
        .tx-pf-cinema-stage { min-height: 294px; padding: 36px 28px 16px; }
        .tx-pf-village-svg { height: 230px; }
      }

      @media (max-width: 359px) {
        .tx-pf-quick-row { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }

      /* Lite Performance & Reduced Motion: Clean Static Festive Panorama */
      html[data-perf-tier="lite"] #tx-festival-spotlight *,
      html[data-perf-tier="lite"] #tx-festival-spotlight *::after {
        animation: none !important;
      }
      @media (prefers-reduced-motion: reduce) {
        #tx-festival-spotlight *,
        #tx-festival-spotlight *::after {
          animation: none !important;
        }
      }
    `;
    (document.head || document.documentElement).appendChild(st);
  }
// === END FESTIVAL BANNER PART 1 OF 2 / PASTE PART 2 DIRECTLY BELOW THIS LINE ===
 // =========================================================================
  // 4. MASTER-LEVEL MULTI-TYPE FIREWORKS, PETALS & SHOCKWAVES CANVAS ENGINE
  //    - Chrysanthemum, Golden Willow, Double-Ring & Crackling Bursts
  //    - Interactive Sky-Tap Burst + Expanding Light Shockwave
  //    - Drifting Marigold/Rose Petals, Twinkling Stars & Shooting Stars
  //    - Auto-Pauses Off-Screen, Hidden, Scrolling, Modal-Open, or Lite Mode
  // =========================================================================
  let fwRafId = null;
  let fwResizeObserver = null;
  let fwIntersectionObserver = null;
  let fwInitTimer = null;
  let isBannerInView = true;
  let fwLaunchAt = null;

  function isLiteOrReduced() {
    return (
      document.documentElement.getAttribute("data-perf-tier") === "lite" ||
      Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches)
    );
  }

  function isTabPaused() {
    return (
      document.hidden ||
      !isBannerInView ||
      document.body?.classList.contains("modal-open") ||
      document.documentElement.classList.contains("tx-tab-frozen") ||
      document.documentElement.classList.contains("tx-scrolling")
    );
  }

  function stopPongalFireworks() {
    clearTimeout(fwInitTimer);
    if (fwRafId) {
      cancelAnimationFrame(fwRafId);
      fwRafId = null;
    }
    if (fwResizeObserver) {
      try { fwResizeObserver.disconnect(); } catch (e) {}
      fwResizeObserver = null;
    }
    if (fwIntersectionObserver) {
      try { fwIntersectionObserver.disconnect(); } catch (e) {}
      fwIntersectionObserver = null;
    }
    fwLaunchAt = null;
  }

  function startPongalFireworks(canvas, hostSection) {
    stopPongalFireworks();
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (isLiteOrReduced()) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const isUltra = document.documentElement.getAttribute("data-perf-tier") === "ultra";
    let cssW = 360;
    let cssH = 250;
    const dpr = Math.min(window.devicePixelRatio || 1, isUltra ? 1.75 : 1.4);

    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 20 || rect.height < 20) return;
      cssW = rect.width;
      cssH = rect.height;
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resizeCanvas();

    if (typeof ResizeObserver !== "undefined") {
      fwResizeObserver = new ResizeObserver(resizeCanvas);
      fwResizeObserver.observe(canvas);
    }

    if (typeof IntersectionObserver !== "undefined" && hostSection) {
      fwIntersectionObserver = new IntersectionObserver(
        (entries) => {
          isBannerInView = entries.some((en) => en.isIntersecting);
        },
        { threshold: 0.05 }
      );
      fwIntersectionObserver.observe(hostSection);
    }

    const CRACKER_PALETTES = [
      ["#FEF08A", "#FBBF24", "#F97316", "#FFFFFF"],
      ["#4ADE80", "#FDE047", "#38BDF8", "#FFFFFF"],
      ["#FB7185", "#FBBF24", "#C084FC", "#FFFFFF"],
      ["#38BDF8", "#A78BFA", "#FEF08A", "#FFFFFF"]
    ];

    const PETAL_COLORS = ["#FBBF24", "#F97316", "#FB7185", "#FEF08A", "#F43F5E"];

    const rockets = [];
    const sparks = [];
    const shockwaves = [];
    const shootingStars = [];

    const starCount = isUltra ? 34 : 22;
    const stars = Array.from({ length: starCount }, () => ({
      x: Math.random(),
      y: Math.random() * 0.56,
      r: Math.random() * 1.35 + 0.45,
      phase: Math.random() * Math.PI * 2,
      speed: 0.0022 + Math.random() * 0.0025
    }));

    const petalCount = isUltra ? 16 : 10;
    const petals = Array.from({ length: petalCount }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      w: 3.4 + Math.random() * 3.0,
      h: 2.0 + Math.random() * 1.8,
      vy: 0.22 + Math.random() * 0.34,
      vx: -0.18 + Math.random() * 0.36,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.045,
      swayPhase: Math.random() * Math.PI * 2,
      color: PETAL_COLORS[i % PETAL_COLORS.length],
      alpha: 0.42 + Math.random() * 0.40
    }));

    const MAX_SPARKS = isUltra ? 260 : 170;

    const spawnBurst = (bx, by, paletteIdx, styleType) => {
      const pal = CRACKER_PALETTES[paletteIdx % CRACKER_PALETTES.length];
      const kind = styleType !== undefined ? styleType : Math.floor(Math.random() * 3);

      // Expanding celebratory shockwave halo
      if (shockwaves.length < 8) {
        shockwaves.push({
          x: bx,
          y: by,
          r: 4,
          maxR: cssW >= 640 ? 52 : 38,
          life: 1.0,
          color: pal[0]
        });
      }

      if (sparks.length > MAX_SPARKS) {
        sparks.splice(0, sparks.length - MAX_SPARKS + 28);
      }

      const baseCount = cssW >= 640 ? (isUltra ? 34 : 26) : (isUltra ? 24 : 18);

      if (kind === 0) {
        // Chrysanthemum Burst + Golden Inner Core
        for (let i = 0; i < baseCount; i++) {
          const angle = (Math.PI * 2 * i) / baseCount + (Math.random() - 0.5) * 0.16;
          const speed = 1.3 + Math.random() * 2.5;
          sparks.push({
            x: bx, y: by, px: bx, py: by,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            gravity: 0.042,
            drag: 0.962,
            life: 1.0,
            decay: 0.016 + Math.random() * 0.012,
            size: 1.5 + Math.random() * 1.5,
            color: pal[i % pal.length],
            twinkle: Math.random() > 0.4,
            trail: true
          });
        }
      } else if (kind === 1) {
        // Golden Willow (Long Graceful Drooping Trails)
        const willowCount = Math.round(baseCount * 0.85);
        for (let i = 0; i < willowCount; i++) {
          const angle = (Math.PI * 2 * i) / willowCount + (Math.random() - 0.5) * 0.12;
          const speed = 1.1 + Math.random() * 2.0;
          sparks.push({
            x: bx, y: by, px: bx, py: by,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 0.35,
            gravity: 0.068,
            drag: 0.972,
            life: 1.0,
            decay: 0.013 + Math.random() * 0.008,
            size: 1.4 + Math.random() * 1.2,
            color: i % 3 === 0 ? "#FFFFFF" : "#FEF08A",
            twinkle: true,
            trail: true
          });
        }
      } else {
        // Double-Ring Starburst (Outer Colored Ring + Inner Crisp Diamond Ring)
        for (let i = 0; i < baseCount; i++) {
          const angle = (Math.PI * 2 * i) / baseCount;
          const speed = 2.4 + (Math.random() - 0.5) * 0.45;
          sparks.push({
            x: bx, y: by, px: bx, py: by,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            gravity: 0.036,
            drag: 0.958,
            life: 1.0,
            decay: 0.018 + Math.random() * 0.009,
            size: 1.6,
            color: pal[i % pal.length],
            twinkle: i % 2 === 0,
            trail: false
          });
        }
        const innerCount = 10;
        for (let j = 0; j < innerCount; j++) {
          const a2 = (Math.PI * 2 * j) / innerCount;
          sparks.push({
            x: bx, y: by, px: bx, py: by,
            vx: Math.cos(a2) * 1.1,
            vy: Math.sin(a2) * 1.1,
            gravity: 0.025,
            drag: 0.96,
            life: 0.92,
            decay: 0.022,
            size: 1.8,
            color: "#FFFFFF",
            twinkle: false,
            trail: false
          });
        }
      }
    };

    const launchRocket = (customTargetX, customTargetY) => {
      if (rockets.length >= 4) return;
      const startX = customTargetX !== undefined
        ? Math.max(24, Math.min(cssW - 24, customTargetX + (Math.random() - 0.5) * 28))
        : cssW * (0.12 + Math.random() * 0.76);
      const targetX = customTargetX !== undefined ? customTargetX : startX + (Math.random() - 0.5) * 44;
      const targetY = customTargetY !== undefined
        ? Math.max(24, Math.min(cssH * 0.52, customTargetY))
        : cssH * (0.14 + Math.random() * 0.30);
      const frames = 22 + Math.floor(Math.random() * 12);

      rockets.push({
        x: startX,
        y: cssH * 0.84,
        vx: (targetX - startX) / frames,
        vy: (targetY - cssH * 0.84) / frames,
        targetY,
        paletteIdx: Math.floor(Math.random() * CRACKER_PALETTES.length),
        styleType: Math.floor(Math.random() * 3),
        trail: []
      });
    };

    fwLaunchAt = (x, y) => {
      if (!isTabPaused()) {
        spawnBurst(x, y, Math.floor(Math.random() * CRACKER_PALETTES.length), Math.floor(Math.random() * 3));
      }
    };

    // Initial celebratory twin rockets right after mount
    fwInitTimer = setTimeout(() => {
      if (!isTabPaused()) {
        launchRocket(cssW * 0.22, cssH * 0.24);
        launchRocket(cssW * 0.78, cssH * 0.22);
      }
    }, 240);

    let lastLaunchTs = 0;
    let lastShootingTs = 0;
    let lastDrawTs = 0;
    const minFrameMs = isUltra ? 16 : 24;

    const tick = (ts) => {
      fwRafId = requestAnimationFrame(tick);
      if (isTabPaused()) return;
      if (ts - lastDrawTs < minFrameMs) return;
      lastDrawTs = ts;

      ctx.clearRect(0, 0, cssW, cssH);

      // 1. Twinkling Night-Sky Stars
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const alpha = 0.20 + 0.58 * (0.5 + 0.5 * Math.sin(ts * s.speed + s.phase));
        ctx.fillStyle = `rgba(254, 240, 138, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x * cssW, s.y * cssH, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Occasional Dawn Shooting Star
      if (ts - lastShootingTs > 5600 + Math.random() * 4400 && shootingStars.length < 1) {
        lastShootingTs = ts;
        shootingStars.push({
          x: cssW * (0.15 + Math.random() * 0.55),
          y: cssH * (0.06 + Math.random() * 0.16),
          vx: 5.2 + Math.random() * 2.4,
          vy: 1.5 + Math.random() * 1.1,
          life: 1.0
        });
      }
      for (let i = shootingStars.length - 1; i >= 0; i--) {
        const st = shootingStars[i];
        st.x += st.vx;
        st.y += st.vy;
        st.life -= 0.045;
        if (st.life <= 0) {
          shootingStars.splice(i, 1);
          continue;
        }
        const grad = ctx.createLinearGradient(st.x, st.y, st.x - st.vx * 5, st.y - st.vy * 5);
        grad.addColorStop(0, `rgba(255, 255, 255, ${st.life.toFixed(2)})`);
        grad.addColorStop(1, "rgba(254, 240, 138, 0)");
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(st.x - st.vx * 5, st.y - st.vy * 5);
        ctx.stroke();
      }

      // 3. Gently Drifting Marigold & Rose Petals
      for (let i = 0; i < petals.length; i++) {
        const pt = petals[i];
        pt.y += pt.vy / Math.max(120, cssH);
        pt.x += (pt.vx + Math.sin(ts * 0.0018 + pt.swayPhase) * 0.22) / Math.max(240, cssW);
        pt.rot += pt.vrot;
        if (pt.y > 1.04) {
          pt.y = -0.05;
          pt.x = Math.random();
        }
        if (pt.x < -0.04) pt.x = 1.04;
        if (pt.x > 1.04) pt.x = -0.04;

        ctx.save();
        ctx.translate(pt.x * cssW, pt.y * cssH);
        ctx.rotate(pt.rot);
        ctx.globalAlpha = pt.alpha;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.w, pt.h, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = 1;

      // 4. Auto-Launch Festive Cracker Rockets
      if (ts - lastLaunchTs > 1100 + Math.random() * 680) {
        lastLaunchTs = ts;
        launchRocket();
      }

      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 8) r.trail.shift();

        r.x += r.vx;
        r.y += r.vy;

        for (let t = 0; t < r.trail.length; t++) {
          const tp = r.trail[t];
          const ratio = (t + 1) / r.trail.length;
          ctx.fillStyle = `rgba(254, 240, 138, ${(ratio * 0.78).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(tp.x, tp.y, 1.0 + ratio * 1.3, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.arc(r.x, r.y, 2.3, 0, Math.PI * 2);
        ctx.fill();

        if (r.y <= r.targetY) {
          spawnBurst(r.x, r.y, r.paletteIdx, r.styleType);
          rockets.splice(i, 1);
        }
      }

      // 5. Expanding Shockwave Halos
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.r += (sw.maxR - sw.r) * 0.14;
        sw.life -= 0.055;
        if (sw.life <= 0) {
          shockwaves.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, sw.life * 0.45);
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 6. Firework Starburst Sparks & Willow Trails
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.px = p.x;
        p.py = p.y;
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.life -= p.decay;

        if (p.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }

        const flicker = p.twinkle && Math.random() > 0.72 ? 0.35 : 1;
        const alpha = Math.max(0, Math.min(1, p.life * flicker));
        ctx.globalAlpha = alpha;

        if (p.trail) {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(0.8, p.size * 0.7);
          ctx.beginPath();
          ctx.moveTo(p.px, p.py);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        }

        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.45 + p.life * 0.55), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    fwRafId = requestAnimationFrame(tick);
  }

  // =========================================================================
  // 5. LOCAL + REMOTE BANNER CONFIG MERGER
  // =========================================================================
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

  function buildPongalScenes(localOverride, remoteOverride) {
    const list = DEFAULT_PONGAL_SCENES.map((s) => ({ ...s }));
    if (localOverride && localOverride.enabled !== false && localOverride.title) {
      list[0] = {
        ...list[0],
        pill: localOverride.badge || list[0].pill,
        title: localOverride.title,
        sub: localOverride.subtitle || list[0].sub,
        cta: localOverride.cta_text || list[0].cta,
        href: localOverride.cta_href || list[0].href
      };
    }
    if (remoteOverride && remoteOverride.title) {
      list[0] = {
        ...list[0],
        pill: remoteOverride.tag || list[0].pill,
        title: remoteOverride.title,
        sub: remoteOverride.subtitle || list[0].sub,
        cta: remoteOverride.cta_text || list[0].cta,
        href: remoteOverride.cta_href || list[0].href
      };
    }
    return list;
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

  // =========================================================================
  // 6. DOM MOUNT, SCENE PROGRESS CONTROLLER & SELF-HEAL GUARD
  // =========================================================================
  let scenes = [];
  let activeSceneIdx = 0;
  let sceneTimer = null;
  let hintTimer = null;
  let countdownTimer = null;
  let isStageHoverPaused = false;

  function applySceneToDom(section, idx) {
    if (!section || !scenes.length) return;
    activeSceneIdx = ((idx % scenes.length) + scenes.length) % scenes.length;
    const sc = scenes[activeSceneIdx];

    section.style.setProperty("--tx-pf-accent", safeCssColor(sc.accent, "#FBBF24"));
    section.style.setProperty("--tx-pf-accent2", safeCssColor(sc.accent2, "#F97316"));

    const heroContent = section.querySelector("#txPfHeroContent");
    const ctaIcon = /^fa-[a-z0-9-]+$/i.test(String(sc.ctaIcon || "")) ? sc.ctaIcon : "fa-trophy";

    if (heroContent) {
      heroContent.classList.remove("is-anim");
      heroContent.innerHTML = `
        <div class="tx-pf-pill">
          <i class="fa-solid fa-sun tx-pf-pill-sun"></i>
          <span>${escapeHtml(sc.pill)}</span>
        </div>
        <h2 class="tx-pf-title">${escapeHtml(sc.title)}</h2>
        <p class="tx-pf-sub">${escapeHtml(sc.sub)}</p>
        <button id="txPfMainCtaBtn" type="button" class="tx-pf-main-cta">
          <i class="fa-solid ${ctaIcon}" style="font-size:11px;"></i>
          <span>${escapeHtml(sc.cta || "Enter Pongal Arena")}</span>
          <i class="fa-solid fa-arrow-right" style="font-size:9.5px;"></i>
        </button>
      `;
      void heroContent.offsetWidth;
      heroContent.classList.add("is-anim");
      heroContent.querySelector("#txPfMainCtaBtn")?.addEventListener("click", (e) => {
        e.stopPropagation();
        runItemAction(sc);
      });
    }

    // Re-trigger active dot fill animation cleanly from 0%
    section.querySelectorAll(".tx-pf-dot").forEach((dot, i) => {
      dot.classList.remove("is-active");
      if (i === activeSceneIdx) {
        void dot.offsetWidth;
        dot.classList.add("is-active");
      }
    });
  }

  function resetSceneTimer(section) {
    clearInterval(sceneTimer);
    if (isLiteOrReduced()) return;
    sceneTimer = setInterval(() => {
      if (!isTabPaused() && !isStageHoverPaused) {
        applySceneToDom(section, activeSceneIdx + 1);
      }
    }, SCENE_DURATION_MS);
  }

  function mountPongalFestivalBanner() {
    const mainEl = document.querySelector("main");
    if (!mainEl) return null;

    let section = document.getElementById("tx-festival-spotlight");
    if (!section) {
      section = document.createElement("section");
      section.id = "tx-festival-spotlight";
      section.setAttribute("aria-label", "Tournyx Thai Pongal Festival Celebration");
      const hero = document.getElementById("tx-gaming-hero-stage");
      if (hero && hero.parentElement === mainEl) mainEl.insertBefore(section, hero);
      else mainEl.prepend(section);
    }

    section.style.display = "block";
    section.style.marginBottom = "20px";
    section.dataset.txPongalMounted = "1";

    const boostHz = Number(document.documentElement.dataset.txRefreshHz || 0);
    const boostLabel = boostHz >= 90 ? ` • ${boostHz}HZ` : "";

    section.innerHTML = `
      <div class="tx-pf-cinema-stage" id="txPfCinemaStage">
        <canvas id="txPongalFireworksCanvas" aria-hidden="true"></canvas>
        ${THORANAM_SVG}
        ${HORIZON_BACKDROP_SVG}
        ${PONGAL_CENTERPIECE_SVG}
        <div class="tx-pf-stage-scrim" aria-hidden="true"></div>

        <div id="txPfHeroContent" class="tx-pf-hero-content"></div>

        <div class="tx-pf-scene-dots" role="tablist" aria-label="Pongal Festival Highlights">
          ${scenes.map((_, i) => `<button type="button" class="tx-pf-dot ${i === 0 ? "is-active" : ""}" data-pf-dot="${i}" aria-label="Festival Scene ${i + 1}"></button>`).join("")}
        </div>
      </div>

      <div class="tx-pf-deck">
        <button id="txPfSearchTrigger" type="button" class="tx-pf-search-bar" aria-label="Search Pongal Tournaments and Offers">
          <i class="fa-solid fa-magnifying-glass" style="color:#FBBF24;font-size:12px;flex-shrink:0;"></i>
          <span id="txPfSearchHint" class="tx-pf-search-hint">${escapeHtml(ROTATING_HINTS[0])}</span>
          <span style="padding:3px 8px;border-radius:8px;background:rgba(251,191,36,0.22);border:1px solid rgba(251,191,36,0.48);color:#FEF08A;font-family:JetBrains Mono,monospace;font-size:8.5px;font-weight:900;flex-shrink:0;">FIND</span>
        </button>

        <div class="tx-pf-action-grid">
          ${FESTIVAL_ACTION_CARDS.map((card, idx) => `
            <button type="button" class="tx-pf-action-card" data-pf-card="${idx}"
              style="--ci:${idx};border-color:${safeCssColor(card.glow, "rgba(251,191,36,0.35)")};box-shadow:0 8px 20px -10px ${safeCssColor(card.glow, "rgba(251,191,36,0.32)")}, inset 0 1px 0 rgba(255,255,255,0.16);">
              <div class="tx-pf-action-ico" style="color:${safeCssColor(card.color, "#FBBF24")};border-color:${safeCssColor(card.glow, "rgba(251,191,36,0.35)")};">
                <i class="fa-solid ${escapeHtml(card.icon)}"></i>
              </div>
              <div style="min-width:0;flex:1;">
                <span class="tx-pf-card-badge" style="background:${safeCssColor(card.glow, "rgba(251,191,36,0.22)")};color:${safeCssColor(card.color, "#FBBF24")};">${escapeHtml(card.badge)}</span>
                <div class="tx-pf-card-title">${escapeHtml(card.title)}</div>
                <div class="tx-pf-card-sub">${escapeHtml(card.sub)}</div>
              </div>
            </button>
          `).join("")}
        </div>

        <div class="tx-pf-quick-row">
          ${FESTIVAL_QUICK_PILLS.map((pill, idx) => `
            <button type="button" class="tx-pf-quick-pill" data-pf-quick="${idx}">
              <i class="fa-solid ${escapeHtml(pill.icon)}" style="color:${safeCssColor(pill.color, "#FBBF24")};font-size:11.5px;flex-shrink:0;"></i>
              <span>${escapeHtml(pill.label)}</span>
            </button>
          `).join("")}
        </div>

        <div class="tx-pf-meta-row">
          <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
            <span class="tx-pf-live-dot"></span>
            <span id="txPfCountdown">${escapeHtml(getPrimeScrimCountdownLabel() + boostLabel)}</span>
          </span>
          <button id="txPfVaultBtn" type="button"
            style="background:none;border:none;padding:0;color:#FBBF24;font-family:inherit;font-size:9px;font-weight:900;cursor:pointer;flex-shrink:0;">
            <i class="fa-solid fa-shield-halved" style="margin-right:4px;"></i>OFFLINE VAULT
          </button>
        </div>
      </div>
    `;

    applySceneToDom(section, 0);

    const fwCanvas = section.querySelector("#txPongalFireworksCanvas");
    startPongalFireworks(fwCanvas, section);

    const stageEl = section.querySelector("#txPfCinemaStage");
    let swipeX = 0;

    stageEl?.addEventListener("mouseenter", () => { isStageHoverPaused = true; });
    stageEl?.addEventListener("mouseleave", () => { isStageHoverPaused = false; });

    stageEl?.addEventListener("touchstart", (e) => {
      swipeX = e.touches[0]?.clientX || 0;
    }, { passive: true });
    stageEl?.addEventListener("touchend", (e) => {
      if (!swipeX) return;
      const dx = (e.changedTouches[0]?.clientX || 0) - swipeX;
      swipeX = 0;
      if (Math.abs(dx) > 42) {
        applySceneToDom(section, activeSceneIdx + (dx < 0 ? 1 : -1));
        resetSceneTimer(section);
      }
    }, { passive: true });

    // Interactive sky tap -> burst celebratory firework + shockwave right at pointer!
    stageEl?.addEventListener("click", (e) => {
      if (e.target.closest("button")) return;
      if (fwLaunchAt && fwCanvas) {
        const r = fwCanvas.getBoundingClientRect();
        fwLaunchAt(e.clientX - r.left, e.clientY - r.top);
      }
    });

    section.querySelectorAll("[data-pf-dot]").forEach((dot) => {
      dot.addEventListener("click", (e) => {
        e.stopPropagation();
        applySceneToDom(section, Number(dot.dataset.pfDot));
        resetSceneTimer(section);
      });
    });

    section.querySelectorAll("[data-pf-card]").forEach((btn) => {
      btn.addEventListener("click", () => runItemAction(FESTIVAL_ACTION_CARDS[Number(btn.dataset.pfCard)]));
    });

    section.querySelectorAll("[data-pf-quick]").forEach((btn) => {
      btn.addEventListener("click", () => runItemAction(FESTIVAL_QUICK_PILLS[Number(btn.dataset.pfQuick)]));
    });

    section.querySelector("#txPfSearchTrigger")?.addEventListener("click", () => {
      runItemAction({ href: "explore.html?focus=search" });
    });

    section.querySelector("#txPfVaultBtn")?.addEventListener("click", () => {
      if (window.TournyxNative?.openOfflineVault) window.TournyxNative.openOfflineVault();
      else window.location.href = "matches.html";
    });

    return section;
  }

  function startFestivalLoops(section) {
    clearInterval(sceneTimer);
    clearInterval(hintTimer);
    clearInterval(countdownTimer);

    if (!isLiteOrReduced()) {
      resetSceneTimer(section);

      let hintIdx = 0;
      hintTimer = setInterval(() => {
        if (isTabPaused()) return;
        const el = section.querySelector("#txPfSearchHint");
        if (!el) return;
        hintIdx = (hintIdx + 1) % ROTATING_HINTS.length;
        el.textContent = ROTATING_HINTS[hintIdx];
        el.style.animation = "none";
        void el.offsetWidth;
        el.style.animation = "";
      }, 3200);
    }

    countdownTimer = setInterval(() => {
      if (isTabPaused()) return;
      const cd = section.querySelector("#txPfCountdown");
      const boostHz = Number(document.documentElement.dataset.txRefreshHz || 0);
      if (cd) cd.textContent = getPrimeScrimCountdownLabel() + (boostHz >= 90 ? ` • ${boostHz}HZ` : "");
    }, 30000);
  }

  async function bootFestivalBanner() {
    if (!isDedicatedAppContext()) {
      removeBannerOnWeb();
      return;
    }
    if (!isHomeDocument()) return;
    if (!document.querySelector("main")) {
      setTimeout(bootFestivalBanner, 120);
      return;
    }

    injectPongalFestivalStyles();
    scenes = buildPongalScenes(null, null);
    let section = mountPongalFestivalBanner();
    if (section) startFestivalLoops(section);

    // Self-heal guard: if index.html fallback overwrote #tx-festival-spotlight, restore it cleanly
    setTimeout(() => {
      const slot = document.getElementById("tx-festival-spotlight");
      if (slot && !slot.querySelector("#txPongalFireworksCanvas")) {
        section = mountPongalFestivalBanner();
        if (section) startFestivalLoops(section);
      }
    }, 750);

    const [localFest, remote] = await Promise.all([
      fetchLocalBannerConfig(),
      fetchRemoteBannerOverride()
    ]);

    if ((localFest || remote) && section && section.querySelector("#txPfHeroContent")) {
      scenes = buildPongalScenes(localFest, remote);
      applySceneToDom(section, 0);
      resetSceneTimer(section);
    }
  }

  window.addEventListener("tournyx:perf-tier-change", () => {
    const slot = document.getElementById("tx-festival-spotlight");
    if (!slot) return;
    const fwCanvas = slot.querySelector("#txPongalFireworksCanvas");
    if (isLiteOrReduced()) {
      stopPongalFireworks();
      clearInterval(sceneTimer);
      clearInterval(hintTimer);
    } else if (fwCanvas) {
      startPongalFireworks(fwCanvas, slot);
      startFestivalLoops(slot);
    }
  });

  window.addEventListener("message", (e) => {
    const msg = e?.data;
    if (!msg || typeof msg !== "object") return;
    if (msg.type === "TX_TAB_ACTIVATED") {
      const slot = document.getElementById("tx-festival-spotlight");
      if (slot && !slot.querySelector("#txPongalFireworksCanvas")) {
        const mounted = mountPongalFestivalBanner();
        if (mounted) startFestivalLoops(mounted);
      }
    }
  });

  window.addEventListener("pagehide", () => {
    stopPongalFireworks();
    clearInterval(sceneTimer);
    clearInterval(hintTimer);
    clearInterval(countdownTimer);
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootFestivalBanner, { once: true });
  } else {
    bootFestivalBanner();
  }
})();
