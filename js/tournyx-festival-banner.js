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
  const REMOTE_CACHE_KEY = "tx_fest_remote_v122";
  const REMOTE_TTL_MS = 15 * 60 * 1000;

  const ROTATING_HINTS = [
    'Search "Thai Pongal Mega Cup" live now...',
    'Search "Pongal Pass Discount" & bonus bundles...',
    'Search "₹0 Harvest Scrims" Free Fire MAX...',
    'Search "BGMI Pongal Series" custom rooms...',
    'Search "Exclusive Festival Offers" & giveaways...',
    'Search "CODM & Valorant" Tamil Nadu cups...'
  ];

  // =========================================================================
  // 1. PONGAL LAUNCH LOOPING VIDEO-LIKE SCENES & ANIMATED FESTIVAL BUTTONS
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
      glow: "rgba(251, 191, 36, 0.34)",
      href: "explore.html?tab=tournaments"
    },
    {
      badge: "40% OFF",
      title: "Pongal Discount",
      sub: "Bonus Arena Passes",
      icon: "fa-tags",
      color: "#4ADE80",
      glow: "rgba(74, 222, 128, 0.30)",
      href: "tickets.html?buy=1"
    },
    {
      badge: "EXCLUSIVE",
      title: "Festival Offers",
      sub: "Bonus PTS & Drops",
      icon: "fa-wand-magic-sparkles",
      color: "#FB7185",
      glow: "rgba(251, 113, 133, 0.32)",
      href: "offer.html"
    },
    {
      badge: "₹0 ENTRY",
      title: "Harvest Scrims",
      sub: "Instant Room Vault",
      icon: "fa-bolt",
      color: "#38BDF8",
      glow: "rgba(56, 189, 248, 0.30)",
      href: "explore.html?tab=scrims&entry=free"
    }
  ];

  const FESTIVAL_QUICK_PILLS = [
    { label: "Free Pongal Spin", badge: "FREE", icon: "fa-dharmachakra", color: "#FBBF24", action: "spin" },
    { label: "Giveaways", badge: "HOT", icon: "fa-gift", color: "#4ADE80", href: "giveaway.html" },
    { label: "Upload & Earn", badge: "+25 PTS", icon: "fa-clapperboard", color: "#FB7185", action: "upload" }
  ];

  // =========================================================================
  // 2. FULL ILLUSTRATED ANIMATED PONGAL FESTIVAL SVG ARTWORK
  //    - Swaying Mango-Leaf & Marigold Thoranam
  //    - Rising Harvest Sun + Rotating Sunbeams
  //    - Swaying Sugarcane Stalks
  //    - Decorated Mattu Pongal Cow (Painted Horns, Garland, Swinging Bell, Swishing Tail)
  //    - Pongal Paanai Boiling Over Crackling Woodfire + Overflowing Foam + Rising Steam
  //    - Glowing Kolam Courtyard Pattern
  // =========================================================================
  const THORANAM_SVG = `
    <svg class="tx-pf-thoranam-svg" viewBox="0 0 600 44" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="txLeafG" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#4ADE80"/>
          <stop offset="100%" stop-color="#15803D"/>
        </linearGradient>
        <radialGradient id="txMarigold" cx="40%" cy="35%" r="60%">
          <stop offset="0%" stop-color="#FEF08A"/>
          <stop offset="55%" stop-color="#F59E0B"/>
          <stop offset="100%" stop-color="#EA580C"/>
        </radialGradient>
      </defs>
      <!-- Festive Twine Swags -->
      <path d="M0 4 Q75 18 150 6 Q225 18 300 6 Q375 18 450 6 Q525 18 600 4" fill="none" stroke="#FDE047" stroke-width="2" opacity="0.85"/>
      <!-- Mango Leaves + Marigold Blooms -->
      <g class="tx-pf-thoranam-sway">
        ${[24, 62, 100, 138, 176, 214, 252, 290, 328, 366, 404, 442, 480, 518, 556, 584].map((x, idx) => {
          const drop = (idx % 4 === 1 || idx % 4 === 2) ? 12 : 7;
          return `
            <path d="M${x} ${drop} Q${x - 7} ${drop + 13} ${x} ${drop + 26} Q${x + 7} ${drop + 13} ${x} ${drop} Z" fill="url(#txLeafG)" stroke="#86EFAC" stroke-width="0.6"/>
            ${idx % 2 === 0 ? `<circle cx="${x}" cy="${drop + 2}" r="4.8" fill="url(#txMarigold)"/>` : `<circle cx="${x}" cy="${drop + 1}" r="3.4" fill="#F43F5E"/>`}
          `;
        }).join("")}
      </g>
    </svg>
  `;

  const PONGAL_VILLAGE_SCENE_SVG = `
    <svg class="tx-pf-village-svg" viewBox="0 0 460 156" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <radialGradient id="txHarvestSun" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#FEF9C3"/>
          <stop offset="45%" stop-color="#FBBF24"/>
          <stop offset="80%" stop-color="#EA580C" stop-opacity="0.45"/>
          <stop offset="100%" stop-color="#EA580C" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="txCaneGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#166534"/>
          <stop offset="50%" stop-color="#4ADE80"/>
          <stop offset="100%" stop-color="#14532D"/>
        </linearGradient>
        <linearGradient id="txClayPot" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#FB923C"/>
          <stop offset="50%" stop-color="#C2410C"/>
          <stop offset="100%" stop-color="#7C2D12"/>
        </linearGradient>
        <linearGradient id="txFireFlame" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stop-color="#DC2626"/>
          <stop offset="52%" stop-color="#F97316"/>
          <stop offset="100%" stop-color="#FEF08A"/>
        </linearGradient>
        <linearGradient id="txCowBody" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#FFFBEB"/>
          <stop offset="65%" stop-color="#F1E5D1"/>
          <stop offset="100%" stop-color="#D6C2A3"/>
        </linearGradient>
        <linearGradient id="txGroundGlow" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#451A03" stop-opacity="0.72"/>
          <stop offset="100%" stop-color="#0B0612" stop-opacity="0.98"/>
        </linearGradient>
      </defs>

      <!-- Rising Harvest Sun & Rotating Rays -->
      <g class="tx-pf-sun-rays" transform="translate(230 96)">
        ${[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) =>
          `<polygon points="-4,-10 4,-10 10,-86 -10,-86" fill="#FDE047" opacity="0.11" transform="rotate(${deg})"/>`
        ).join("")}
      </g>
      <circle cx="230" cy="96" r="54" fill="url(#txHarvestSun)"/>
      <circle cx="230" cy="96" r="24" fill="#FEF08A" opacity="0.92"/>

      <!-- Distant Festive Hills & Palm Silhouettes -->
      <path d="M0 124 Q90 96 190 116 Q300 94 460 122 L460 156 L0 156 Z" fill="#1E0E24" opacity="0.78"/>
      <path d="M0 132 Q150 116 300 126 Q390 120 460 132 L460 156 L0 156 Z" fill="url(#txGroundGlow)"/>

      <!-- Glowing Festive Kolam on Courtyard Floor -->
      <g class="tx-pf-kolam" transform="translate(230 144)" opacity="0.65">
        <ellipse cx="0" cy="0" rx="56" ry="8" fill="none" stroke="#FEF08A" stroke-width="1.2" stroke-dasharray="4 4"/>
        <ellipse cx="0" cy="0" rx="34" ry="5" fill="none" stroke="#FB923C" stroke-width="1"/>
        <circle cx="-40" cy="0" r="1.6" fill="#FFFFFF"/>
        <circle cx="40" cy="0" r="1.6" fill="#FFFFFF"/>
        <circle cx="0" cy="-6" r="1.6" fill="#FFFFFF"/>
        <circle cx="0" cy="6" r="1.6" fill="#FFFFFF"/>
      </g>

      <!-- Left Swaying Sugarcane Cluster -->
      <g class="tx-pf-cane-left">
        <path d="M22 152 Q16 92 8 24" stroke="url(#txCaneGrad)" stroke-width="6.5" stroke-linecap="round" fill="none"/>
        <path d="M36 152 Q30 96 26 30" stroke="url(#txCaneGrad)" stroke-width="5.5" stroke-linecap="round" fill="none"/>
        <path d="M12 52 L22 50 M15 80 L25 78 M18 108 L28 106 M27 62 L35 60 M30 92 L38 90" stroke="#DCFCE7" stroke-width="1.2" opacity="0.7"/>
        <path d="M8 26 Q-6 10 4 4 M8 26 Q24 12 36 18 M26 32 Q12 14 22 6 M26 32 Q46 18 54 28" stroke="#4ADE80" stroke-width="2.4" stroke-linecap="round" fill="none"/>
      </g>

      <!-- Right Swaying Sugarcane Cluster -->
      <g class="tx-pf-cane-right">
        <path d="M438 152 Q444 92 452 24" stroke="url(#txCaneGrad)" stroke-width="6.5" stroke-linecap="round" fill="none"/>
        <path d="M424 152 Q430 96 434 30" stroke="url(#txCaneGrad)" stroke-width="5.5" stroke-linecap="round" fill="none"/>
        <path d="M438 50 L448 52 M435 78 L445 80 M432 106 L442 108 M425 60 L433 62 M422 90 L430 92" stroke="#DCFCE7" stroke-width="1.2" opacity="0.7"/>
        <path d="M452 26 Q466 10 456 4 M452 26 Q436 12 424 18 M434 32 Q448 14 438 6 M434 32 Q414 18 406 28" stroke="#4ADE80" stroke-width="2.4" stroke-linecap="round" fill="none"/>
      </g>

      <!-- DECORATED MATTU PONGAL COW (LEFT-CENTER, FACING PONGAL POT!) -->
      <g class="tx-pf-cow" transform="translate(66 56)">
        <!-- Ground Shadow -->
        <ellipse cx="52" cy="86" rx="44" ry="6" fill="#000000" opacity="0.45"/>
        <!-- Animated Swishing Tail -->
        <g class="tx-pf-cow-tail">
          <path d="M12 42 Q-2 56 4 72" fill="none" stroke="#E7D8C0" stroke-width="3" stroke-linecap="round"/>
          <ellipse cx="4" cy="74" rx="3.5" ry="5" fill="#78350F"/>
        </g>
        <!-- Back & Front Legs -->
        <path d="M22 60 L19 84 M33 61 L32 84 M66 60 L66 84 M78 58 L81 84" stroke="#E5D4B8" stroke-width="6.2" stroke-linecap="round"/>
        <path d="M18 84 L21 84 M31 84 L34 84 M65 84 L68 84 M80 84 L83 84" stroke="#451A03" stroke-width="4" stroke-linecap="round"/>
        <!-- Body + Sacred Hump -->
        <path d="M14 42 C14 25 32 23 50 24 C56 14 68 13 74 23 C84 25 89 35 88 49 C86 62 72 65 50 64 C28 64 14 58 14 42 Z" fill="url(#txCowBody)" stroke="#FDE68A" stroke-width="0.9"/>
        <!-- Festive Decorative Saddle Blanket (Pattu Thuni) -->
        <path d="M28 25 Q46 21 62 25 L59 50 Q45 55 30 50 Z" fill="#DC2626" stroke="#FBBF24" stroke-width="1.6"/>
        <path d="M31 32 Q45 36 60 32 M32 42 Q45 46 59 42" fill="none" stroke="#FDE047" stroke-width="1.2" stroke-dasharray="3 2.5"/>
        <circle cx="45" cy="38" r="3.5" fill="#FBBF24"/>
        <!-- Cow Head (Gentle Festival Nod) -->
        <g class="tx-pf-cow-head">
          <!-- Painted Festive Horns (Red/Gold/Green Bands) -->
          <path d="M84 22 Q94 4 86 0" fill="none" stroke="#EF4444" stroke-width="3.6" stroke-linecap="round"/>
          <path d="M93 23 Q106 8 102 2" fill="none" stroke="#10B981" stroke-width="3.6" stroke-linecap="round"/>
          <circle cx="86" cy="1" r="2.2" fill="#FBBF24"/>
          <circle cx="102" cy="2" r="2.2" fill="#FBBF24"/>
          <!-- Ears -->
          <ellipse cx="81" cy="28" rx="6" ry="3.2" transform="rotate(-24 81 28)" fill="#E7D5B9"/>
          <!-- Face -->
          <path d="M80 22 C88 18 100 22 104 34 C106 42 100 48 92 48 C84 48 78 40 80 22 Z" fill="url(#txCowBody)" stroke="#E2C799" stroke-width="0.9"/>
          <!-- Snout & Smile -->
          <ellipse cx="99" cy="41" rx="6" ry="4.5" fill="#FDA4AF"/>
          <circle cx="97" cy="40.5" r="1" fill="#451A03"/>
          <circle cx="101.5" cy="40.5" r="1" fill="#451A03"/>
          <!-- Expressive Eye + Kumkum Tilak -->
          <circle cx="91" cy="31" r="2.1" fill="#0F172A"/>
          <circle cx="91.6" cy="30.3" r="0.7" fill="#FFFFFF"/>
          <ellipse cx="92" cy="24" rx="1.6" ry="3" fill="#F59E0B"/>
          <circle cx="92" cy="24.5" r="1.2" fill="#DC2626"/>
          <!-- Marigold Neck Garland + Swinging Brass Bell -->
          <path d="M74 34 Q82 48 90 45" fill="none" stroke="#F97316" stroke-width="4.2" stroke-linecap="round"/>
          <path d="M75 35 Q82 47 89 45" fill="none" stroke="#FEF08A" stroke-width="2" stroke-dasharray="2.5 2.5"/>
          <g class="tx-pf-cow-bell">
            <path d="M81 47 L78 55 L86 55 L83 47 Z" fill="#FBBF24" stroke="#B45309" stroke-width="0.9"/>
            <circle cx="82" cy="56" r="1.6" fill="#FEF08A"/>
          </g>
        </g>
      </g>

      <!-- PONGAL PAANAI (BOILING OVER CRACKLING WOODFIRE + RISING STEAM + OVERFLOWING FOAM) -->
      <g class="tx-pf-pot-group" transform="translate(274 34)">
        <!-- Warm Hearth Glow -->
        <ellipse cx="48" cy="108" rx="46" ry="12" fill="#F97316" opacity="0.28"/>

        <!-- Rising Golden Steam Plumes -->
        <path class="tx-pf-steam s1" d="M34 38 Q27 25 36 12" fill="none" stroke="#FEF08A" stroke-width="2.4" stroke-linecap="round"/>
        <path class="tx-pf-steam s2" d="M48 34 Q55 20 46 6" fill="none" stroke="#FFFFFF" stroke-width="2.8" stroke-linecap="round"/>
        <path class="tx-pf-steam s3" d="M62 38 Q69 25 60 12" fill="none" stroke="#FDE68A" stroke-width="2.4" stroke-linecap="round"/>

        <!-- Floating Fire Embers -->
        <circle class="tx-pf-ember e1" cx="26" cy="96" r="1.8" fill="#FEF08A"/>
        <circle class="tx-pf-ember e2" cx="70" cy="92" r="2" fill="#FB923C"/>
        <circle class="tx-pf-ember e3" cx="48" cy="88" r="1.5" fill="#FDE047"/>

        <!-- Three-Stone Aduppu Hearth & Wood Logs -->
        <rect x="18" y="102" width="60" height="7" rx="3.5" fill="#78350F" transform="rotate(-6 48 105)"/>
        <rect x="18" y="102" width="60" height="7" rx="3.5" fill="#92400E" transform="rotate(6 48 105)"/>
        <ellipse cx="22" cy="107" rx="10" ry="6" fill="#475569"/>
        <ellipse cx="74" cy="107" rx="10" ry="6" fill="#475569"/>

        <!-- Crackling Animated Woodfire Flames -->
        <g class="tx-pf-flames">
          <path d="M28 105 Q32 84 40 94 Q48 76 56 94 Q64 84 68 105 Z" fill="url(#txFireFlame)"/>
          <path d="M36 105 Q42 88 48 96 Q54 88 60 105 Z" fill="#FEF08A" opacity="0.9"/>
        </g>

        <!-- Painted Clay Pongal Pot (Paanai) -->
        <ellipse cx="48" cy="78" rx="30" ry="24" fill="url(#txClayPot)" stroke="#FDBA74" stroke-width="1.4"/>
        <!-- Traditional Kolam Stripes on Pot -->
        <path d="M21 72 Q48 83 75 72" fill="none" stroke="#FEF08A" stroke-width="2.4" stroke-dasharray="4 3"/>
        <path d="M23 82 Q48 91 73 82" fill="none" stroke="#FFFFFF" stroke-width="1.6"/>
        <circle cx="48" cy="77" r="3" fill="#DC2626" stroke="#FEF08A" stroke-width="1"/>
        <!-- Pot Neck & Turmeric Leaf Garland -->
        <rect x="30" y="49" width="36" height="10" rx="5" fill="#9A3412" stroke="#FDBA74" stroke-width="1.2"/>
        <path d="M26 57 Q48 63 70 57" fill="none" stroke="#22C55E" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M62 58 Q74 64 76 74" fill="none" stroke="#4ADE80" stroke-width="2.6" stroke-linecap="round"/>
        <!-- Bubbling & Overflowing Sweet Pongal Milk Foam -->
        <g class="tx-pf-foam">
          <path d="M27 52 C27 40 39 36 48 41 C57 36 69 40 69 52 C66 57 62 52 60 63 C57 55 51 55 48 67 C45 55 39 55 36 62 C34 52 30 57 27 52 Z" fill="#FFFBEB"/>
          <circle cx="38" cy="45" r="2.2" fill="#FEF08A"/>
          <circle cx="56" cy="46" r="1.8" fill="#FDE68A"/>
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
  // 3. SELF-CONTAINED ZERO-OVERFLOW PONGAL FESTIVAL ANIMATION STYLES
  // =========================================================================
  function injectPongalFestivalStyles() {
    if (document.getElementById("tx-pongal-fest-v122-css")) return;
    const st = document.createElement("style");
    st.id = "tx-pongal-fest-v122-css";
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
        border: 1.5px solid rgba(251, 191, 36, 0.58) !important;
        box-shadow:
          0 20px 40px -14px rgba(0, 0, 0, 0.88),
          0 0 28px -10px rgba(249, 115, 22, 0.42),
          inset 0 1px 0 rgba(254, 240, 138, 0.42);
        isolation: isolate;
        contain: layout style paint;
      }
      #tx-festival-spotlight + #tx-gaming-hero-stage,
      #tx-festival-spotlight + section,
      #tx-festival-spotlight + div {
        margin-top: 20px !important;
        clear: both;
      }

      /* Animated Cinema Stage (Sky Crackers Canvas + Thoranam + Village Pongal Panorama) */
      .tx-pf-cinema-stage {
        position: relative;
        width: 100%;
        min-height: 228px;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        padding: 26px 14px 12px;
        background:
          radial-gradient(circle at 50% 68%, rgba(251, 191, 36, 0.28) 0%, transparent 56%),
          radial-gradient(circle at 18% 20%, rgba(168, 85, 247, 0.22) 0%, transparent 48%),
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
        height: 36px;
        z-index: 5;
        pointer-events: none;
      }
      .tx-pf-thoranam-sway {
        transform-origin: 50% 0%;
        animation: txThoranamBreeze 3.6s ease-in-out infinite alternate;
      }
      @keyframes txThoranamBreeze {
        0%   { transform: skewX(-1.6deg) translateY(0px); }
        100% { transform: skewX(1.6deg) translateY(1px); }
      }

      .tx-pf-village-svg {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        width: 100%;
        height: 152px;
        z-index: 2;
        pointer-events: none;
      }

      /* Village SVG Micro-Animations (Video-Like Motion Loop) */
      .tx-pf-sun-rays {
        animation: txSunSpin 22s linear infinite;
      }
      @keyframes txSunSpin { to { transform: translate(230px, 96px) rotate(360deg); } }

      .tx-pf-cane-left {
        transform-origin: 24px 152px;
        animation: txCaneSwayL 3.8s ease-in-out infinite alternate;
      }
      .tx-pf-cane-right {
        transform-origin: 436px 152px;
        animation: txCaneSwayR 4.1s ease-in-out infinite alternate;
      }
      @keyframes txCaneSwayL {
        0%   { transform: rotate(-2.2deg); }
        100% { transform: rotate(2.6deg); }
      }
      @keyframes txCaneSwayR {
        0%   { transform: rotate(2.4deg); }
        100% { transform: rotate(-2.4deg); }
      }

      .tx-pf-cow-head {
        transform-origin: 82px 34px;
        animation: txCowNod 3.2s ease-in-out infinite;
      }
      @keyframes txCowNod {
        0%, 100% { transform: rotate(0deg); }
        45%      { transform: rotate(4.2deg); }
        70%      { transform: rotate(-1.8deg); }
      }
      .tx-pf-cow-bell {
        transform-origin: 82px 47px;
        animation: txBellSwing 1.5s ease-in-out infinite alternate;
      }
      @keyframes txBellSwing {
        0%   { transform: rotate(-12deg); }
        100% { transform: rotate(12deg); }
      }
      .tx-pf-cow-tail {
        transform-origin: 12px 42px;
        animation: txTailSwish 2.2s ease-in-out infinite alternate;
      }
      @keyframes txTailSwish {
        0%   { transform: rotate(-8deg); }
        100% { transform: rotate(10deg); }
      }

      .tx-pf-flames {
        transform-origin: 48px 105px;
        animation: txFireFlicker 0.55s ease-in-out infinite alternate;
      }
      @keyframes txFireFlicker {
        0%   { transform: scale(0.95, 0.92); opacity: 0.92; }
        100% { transform: scale(1.06, 1.10); opacity: 1; }
      }

      .tx-pf-foam {
        transform-origin: 48px 50px;
        animation: txPongalOverflow 1.4s ease-in-out infinite alternate;
      }
      @keyframes txPongalOverflow {
        0%   { transform: scale(0.97, 0.95) translateY(1px); }
        100% { transform: scale(1.04, 1.08) translateY(-1.5px); }
      }

      .tx-pf-steam {
        animation: txSteamFloat 2.4s ease-in-out infinite;
      }
      .tx-pf-steam.s2 { animation-delay: 0.5s; }
      .tx-pf-steam.s3 { animation-delay: 1.0s; }
      @keyframes txSteamFloat {
        0%   { opacity: 0.15; transform: translateY(5px) scale(0.95); }
        50%  { opacity: 0.95; transform: translateY(-4px) scale(1.05); }
        100% { opacity: 0.08; transform: translateY(-12px) scale(1.10); }
      }

      .tx-pf-ember {
        animation: txEmberRise 1.9s ease-out infinite;
      }
      .tx-pf-ember.e2 { animation-delay: 0.6s; }
      .tx-pf-ember.e3 { animation-delay: 1.2s; }
      @keyframes txEmberRise {
        0%   { opacity: 0; transform: translateY(4px) scale(0.7); }
        30%  { opacity: 1; }
        100% { opacity: 0; transform: translateY(-34px) scale(0.4); }
      }

      .tx-pf-kolam {
        animation: txKolamGlow 2.8s ease-in-out infinite alternate;
      }
      @keyframes txKolamGlow {
        0%   { opacity: 0.42; }
        100% { opacity: 0.90; }
      }

      /* Scrim Overlay For Crisp Headline Readability Over Fireworks & Village Art */
      .tx-pf-stage-scrim {
        position: absolute;
        inset: 0;
        z-index: 3;
        pointer-events: none;
        background: linear-gradient(180deg, rgba(10, 6, 22, 0.56) 0%, rgba(12, 8, 22, 0.34) 48%, rgba(16, 8, 18, 0.88) 100%);
      }

      .tx-pf-hero-content {
        position: relative;
        z-index: 6;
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
        background: rgba(9, 6, 18, 0.78);
        border: 1px solid var(--tx-pf-accent, #FBBF24);
        font-family: "JetBrains Mono", ui-monospace, monospace;
        font-size: 8.5px;
        font-weight: 800;
        letter-spacing: 0.12em;
        text-transform: uppercase;
        color: var(--tx-pf-accent, #FBBF24);
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.45);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .tx-pf-title {
        font-family: "Orbitron", "Plus Jakarta Sans", sans-serif;
        font-size: clamp(18px, 5.2vw, 27px);
        font-weight: 900;
        line-height: 1.1;
        letter-spacing: 0.05em;
        margin: 0;
        text-shadow: 0 4px 18px rgba(0, 0, 0, 0.75);
        background: linear-gradient(95deg, #FFFFFF 8%, var(--tx-pf-accent, #FDE047) 48%, var(--tx-pf-accent2, #FB923C) 72%, #FFFFFF 94%);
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
        color: #F1F5F9;
        max-width: 440px;
        margin: 0;
        line-height: 1.35;
        text-shadow: 0 2px 10px rgba(0, 0, 0, 0.85);
      }

      /* Animated Main Festival CTA Button With Shimmer Sweep */
      .tx-pf-main-cta {
        position: relative;
        overflow: hidden;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        min-height: 35px;
        padding: 0 16px;
        margin-top: 4px;
        border-radius: 9999px;
        border: 1px solid rgba(255, 255, 255, 0.42);
        background: linear-gradient(135deg, var(--tx-pf-accent, #FBBF24) 0%, var(--tx-pf-accent2, #F97316) 100%);
        color: #090600;
        font-family: "Plus Jakarta Sans", sans-serif;
        font-size: 11px;
        font-weight: 900;
        letter-spacing: 0.03em;
        cursor: pointer;
        box-shadow: 0 8px 22px rgba(249, 115, 22, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.6);
        animation: txCtaBreath 2.4s ease-in-out infinite;
      }
      .tx-pf-main-cta::after {
        content: "";
        position: absolute;
        top: -20%;
        bottom: -20%;
        left: -65%;
        width: 42%;
        background: linear-gradient(108deg, transparent, rgba(255, 255, 255, 0.65), transparent);
        transform: skewX(-22deg);
        animation: txBtnShimmer 2.8s ease-in-out infinite;
        pointer-events: none;
      }
      .tx-pf-main-cta:active { transform: scale(0.94); }
      @keyframes txCtaBreath {
        0%, 100% { box-shadow: 0 8px 20px rgba(249, 115, 22, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.6); }
        50%      { box-shadow: 0 10px 28px rgba(251, 191, 36, 0.68), inset 0 1px 0 rgba(255, 255, 255, 0.8); }
      }
      @keyframes txBtnShimmer {
        0%   { left: -65%; }
        45%, 100% { left: 140%; }
      }

      .tx-pf-scene-dots {
        position: relative;
        z-index: 6;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        margin-top: 10px;
      }
      .tx-pf-dot {
        height: 4px;
        width: 10px;
        border-radius: 9999px;
        border: none;
        padding: 0;
        background: rgba(255, 255, 255, 0.28);
        cursor: pointer;
        transition: width 0.24s ease, background-color 0.24s ease;
      }
      .tx-pf-dot.is-active {
        width: 26px;
        background: var(--tx-pf-accent, #FBBF24);
      }

      /* Festival Interactive Deck Below Stage (Zero Overflow, Animated Cards & Pills) */
      .tx-pf-deck {
        position: relative;
        z-index: 6;
        padding: 11px 12px 12px;
        background: linear-gradient(180deg, rgba(16, 10, 22, 0.94) 0%, rgba(9, 8, 16, 0.99) 100%);
        border-top: 1px solid rgba(251, 191, 36, 0.24);
        display: flex;
        flex-direction: column;
        gap: 9px;
      }

      .tx-pf-search-bar {
        width: 100%;
        height: 38px;
        padding: 0 10px;
        border-radius: 13px;
        border: 1px solid rgba(251, 191, 36, 0.26);
        background: rgba(6, 7, 15, 0.90);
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

      /* 4 Animated Festival Action Buttons (Tournaments, Discounts, Offers, Scrims) */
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
      .tx-pf-action-card::after {
        content: "";
        position: absolute;
        top: 0;
        bottom: 0;
        left: -80%;
        width: 48%;
        background: linear-gradient(105deg, transparent, rgba(255, 255, 255, 0.12), transparent);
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

      /* Secondary Animated Quick Pills Row */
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
        border: 1px solid rgba(255, 255, 255, 0.12);
        background: rgba(255, 255, 255, 0.05);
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
      }

      @media (min-width: 768px) {
        .tx-pf-cinema-stage { min-height: 250px; padding: 30px 24px 14px; }
        .tx-pf-village-svg { height: 170px; }
        .tx-pf-action-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
        .tx-pf-deck { padding: 13px 16px 14px; }
      }

      @media (max-width: 359px) {
        .tx-pf-quick-row { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }

      /* Lite Performance Mode: Crisp Static Festival Art With Zero CPU Drain */
      html[data-perf-tier="lite"] .tx-pf-sun-rays,
      html[data-perf-tier="lite"] .tx-pf-thoranam-sway,
      html[data-perf-tier="lite"] .tx-pf-cane-left,
      html[data-perf-tier="lite"] .tx-pf-cane-right,
      html[data-perf-tier="lite"] .tx-pf-cow-head,
      html[data-perf-tier="lite"] .tx-pf-cow-bell,
      html[data-perf-tier="lite"] .tx-pf-cow-tail,
      html[data-perf-tier="lite"] .tx-pf-flames,
      html[data-perf-tier="lite"] .tx-pf-foam,
      html[data-perf-tier="lite"] .tx-pf-steam,
      html[data-perf-tier="lite"] .tx-pf-ember,
      html[data-perf-tier="lite"] .tx-pf-title,
      html[data-perf-tier="lite"] .tx-pf-main-cta,
      html[data-perf-tier="lite"] .tx-pf-main-cta::after,
      html[data-perf-tier="lite"] .tx-pf-action-card::after,
      html[data-perf-tier="lite"] .tx-pf-action-ico {
        animation: none !important;
      }
    `;
    (document.head || document.documentElement).appendChild(st);
  }
// === END FESTIVAL BANNER PART 1 OF 2 / PASTE PART 2 DIRECTLY BELOW THIS LINE ===
 // =========================================================================
  // 4. LIVE LOOPING SKY CRACKERS & FIREWORKS CANVAS ENGINE (60 FPS + BATTERY SAFE)
  // =========================================================================
  let fwRafId = null;
  let fwResizeObserver = null;
  let fwIntersectionObserver = null;
  let isBannerInView = true;
  let fwLaunchAt = null;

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

    const isLite =
      document.documentElement.getAttribute("data-perf-tier") === "lite" ||
      Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
    if (isLite) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let cssW = 360;
    let cssH = 230;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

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

    const rockets = [];
    const sparks = [];
    const stars = Array.from({ length: 24 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.56,
      r: Math.random() * 1.3 + 0.5,
      phase: Math.random() * Math.PI * 2
    }));

    const spawnBurst = (bx, by, paletteIdx) => {
      const pal = CRACKER_PALETTES[paletteIdx % CRACKER_PALETTES.length];
      const count = cssW >= 640 ? 28 : 20;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.18;
        const speed = 1.2 + Math.random() * 2.5;
        sparks.push({
          x: bx,
          y: by,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1.0,
          decay: 0.017 + Math.random() * 0.014,
          size: 1.5 + Math.random() * 1.6,
          color: pal[i % pal.length],
          twinkle: Math.random() > 0.45
        });
      }
      // Inner golden core ring
      for (let j = 0; j < 8; j++) {
        const a2 = (Math.PI * 2 * j) / 8;
        sparks.push({
          x: bx,
          y: by,
          vx: Math.cos(a2) * 0.85,
          vy: Math.sin(a2) * 0.85,
          life: 0.9,
          decay: 0.025,
          size: 1.8,
          color: "#FFFFFF",
          twinkle: false
        });
      }
    };

    const launchRocket = (customTargetX, customTargetY) => {
      if (rockets.length >= 4) return;
      const startX = customTargetX !== undefined
        ? Math.max(24, Math.min(cssW - 24, customTargetX + (Math.random() - 0.5) * 30))
        : cssW * (0.14 + Math.random() * 0.72);
      const targetX = customTargetX !== undefined ? customTargetX : startX + (Math.random() - 0.5) * 44;
      const targetY = customTargetY !== undefined
        ? Math.max(24, Math.min(cssH * 0.52, customTargetY))
        : cssH * (0.14 + Math.random() * 0.30);
      const frames = 24 + Math.floor(Math.random() * 12);

      rockets.push({
        x: startX,
        y: cssH * 0.82,
        vx: (targetX - startX) / frames,
        vy: (targetY - cssH * 0.82) / frames,
        targetY,
        paletteIdx: Math.floor(Math.random() * CRACKER_PALETTES.length),
        trail: []
      });
    };

    fwLaunchAt = (x, y) => {
      if (!isTabPaused()) spawnBurst(x, y, Math.floor(Math.random() * CRACKER_PALETTES.length));
    };

    // Kick off initial festive burst right away
    setTimeout(() => {
      if (!isTabPaused()) {
        launchRocket(cssW * 0.22, cssH * 0.24);
        launchRocket(cssW * 0.78, cssH * 0.22);
      }
    }, 260);

    let lastLaunchTs = 0;
    let lastDrawTs = 0;

    const tick = (ts) => {
      fwRafId = requestAnimationFrame(tick);
      if (isTabPaused()) return;
      if (ts - lastDrawTs < 24) return; // Smooth ~40-60 FPS battery-balanced cadence
      lastDrawTs = ts;

      ctx.clearRect(0, 0, cssW, cssH);

      // Subtle twinkling night-sky stars
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const alpha = 0.22 + 0.55 * (0.5 + 0.5 * Math.sin(ts * 0.003 + s.phase));
        ctx.fillStyle = `rgba(254, 240, 138, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x * cssW, s.y * cssH, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Auto-launch sky crackers in a continuous festive loop
      if (ts - lastLaunchTs > 1050 + Math.random() * 650) {
        lastLaunchTs = ts;
        launchRocket();
      }

      // Update & draw ascending cracker rockets
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 7) r.trail.shift();

        r.x += r.vx;
        r.y += r.vy;

        for (let t = 0; t < r.trail.length; t++) {
          const pt = r.trail[t];
          const ratio = (t + 1) / r.trail.length;
          ctx.fillStyle = `rgba(254, 240, 138, ${(ratio * 0.75).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 1.1 + ratio * 1.2, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.arc(r.x, r.y, 2.2, 0, Math.PI * 2);
        ctx.fill();

        if (r.y <= r.targetY) {
          spawnBurst(r.x, r.y, r.paletteIdx);
          rockets.splice(i, 1);
        }
      }

      // Update & draw sky cracker starburst sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.965;
        p.vy = p.vy * 0.965 + 0.045;
        p.life -= p.decay;

        if (p.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }

        const flicker = p.twinkle && Math.random() > 0.7 ? 0.35 : 1;
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life * flicker));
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
  // 6. DOM MOUNT, ANIMATED SCENE LOOP & FALLBACK-OVERRIDE GUARD
  // =========================================================================
  let scenes = [];
  let activeSceneIdx = 0;
  let sceneTimer = null;
  let hintTimer = null;
  let countdownTimer = null;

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
          <i class="fa-solid fa-sun"></i>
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

    section.querySelectorAll(".tx-pf-dot").forEach((dot, i) => {
      dot.classList.toggle("is-active", i === activeSceneIdx);
    });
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
        ${PONGAL_VILLAGE_SCENE_SVG}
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

    // Interactive sky tap -> burst a celebration cracker right where the user tapped!
    const stageEl = section.querySelector("#txPfCinemaStage");
    let swipeX = 0;
    stageEl?.addEventListener("touchstart", (e) => {
      swipeX = e.touches[0]?.clientX || 0;
    }, { passive: true });
    stageEl?.addEventListener("touchend", (e) => {
      if (!swipeX) return;
      const dx = (e.changedTouches[0]?.clientX || 0) - swipeX;
      swipeX = 0;
      if (Math.abs(dx) > 42) applySceneToDom(section, activeSceneIdx + (dx < 0 ? 1 : -1));
    }, { passive: true });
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

    const isLite =
      document.documentElement.getAttribute("data-perf-tier") === "lite" ||
      Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);

    if (!isLite) {
      sceneTimer = setInterval(() => {
        if (!isTabPaused()) applySceneToDom(section, activeSceneIdx + 1);
      }, 4800);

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
      }, 3000);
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

    // Self-heal guard: if index.html's fallback loader overwrote #tx-festival-spotlight, take it back cleanly!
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
    }
  }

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
