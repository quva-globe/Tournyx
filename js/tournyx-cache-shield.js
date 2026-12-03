(() => {
  "use strict";

  if (window.__txCacheShieldInstalled) return;
  window.__txCacheShieldInstalled = true;

  const SUPABASE_HOST = "zuatrwfrejnwfnldqqgy.supabase.co";
  const IDB_NAME = "TournyxHighCacheDB";
  const IDB_STORE = "kv_cache_v122";
  const STATIC_CACHE = "tournyx-static-v122";
  const MEDIA_CACHE = "tournyx-media-v122";
  const SNAPSHOT_PREFIX = "tx_snap_v122:";
  const LEGACY_SNAPSHOT_PREFIX = "tx_snap_v114:";
  const SWR_FRESH_MS = 5 * 60 * 1000;
  const OFFLINE_MAX_MS = 14 * 24 * 60 * 60 * 1000;
  const IDB_TIMEOUT_MS = 300;
  const MEM_CACHE_MAX = 80;
  const PAYMENT_PAGES = new Set(["tickets.html", "withdraw.html", "redeem.html"]);
  const MSG_ORIGIN = (window.location.origin && window.location.origin !== "null") ? window.location.origin : "*";

  // Bounded L1 RAM cache for <1ms hits (avoids repeated IndexedDB transaction overhead)
  const memCache = new Map();

  let softBypassUntilMs = 0;
  let activeLiveFetches = 0;
  let miniPillShowTimer = null;
  let softRefreshInProgress = false;

  function isLocalBundledApp() {
    const host = (window.location.hostname || "").toLowerCase();
    const proto = (window.location.protocol || "").toLowerCase();
    return Boolean(
      host === "app.tournyx.in" ||
      host === "tauri.localhost" ||
      host === "localhost" ||
      proto === "capacitor:" ||
      proto === "tauri:" ||
      window.Capacitor?.isNativePlatform?.() ||
      window.top?.Capacitor?.isNativePlatform?.() ||
      window.__TAURI_INTERNALS__ ||
      window.top?.__TAURI_INTERNALS__
    );
  }

  function currentPageFile() {
    const rawPath = (window.location.pathname || "/").replace(/\/+$/, "");
    const seg = (rawPath.split("/").pop() || "index.html").toLowerCase();
    if (!seg || seg === "/") return "index.html";
    return seg.includes(".") ? seg : `${seg}.html`;
  }

  function getIstDateKey() {
    const now = new Date();
    const ist = new Date(now.getTime() + (now.getTimezoneOffset() + 330) * 60000);
    const y = ist.getUTCFullYear();
    const m = String(ist.getUTCMonth() + 1).padStart(2, "0");
    const d = String(ist.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function getCurrentUserEmail() {
    try {
      const raw = localStorage.getItem("tournyx_user");
      if (!raw || raw === "undefined" || raw === "null") return "guest";
      const u = JSON.parse(raw);
      return String(u?.email || "guest").trim().toLowerCase() || "guest";
    } catch (e) {
      return "guest";
    }
  }

  function getNativePrefs() {
    try {
      const cap = window.Capacitor || window.top?.Capacitor;
      return cap?.isNativePlatform?.() ? cap.Plugins?.Preferences : null;
    } catch (e) {
      return null;
    }
  }

  function hashKey(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36);
  }

  function memCacheSet(key, entry) {
    if (memCache.has(key)) memCache.delete(key);
    memCache.set(key, entry);
    if (memCache.size > MEM_CACHE_MAX) {
      const oldestKey = memCache.keys().next().value;
      if (oldestKey !== undefined) memCache.delete(oldestKey);
    }
  }

  // =========================================================================
  // 0. COMPACT MINI LOADING PILL (SUBTLE SYNC STATE — ZERO BLANK SCREEN)
  // =========================================================================
  function ensureMiniLoaderPill() {
    if (!document.body) return null;
    let pill = document.getElementById("tx-mini-sync-pill");
    if (pill) return pill;

    if (!document.getElementById("tx-mini-sync-css")) {
      const st = document.createElement("style");
      st.id = "tx-mini-sync-css";
      st.textContent = `
        #tx-mini-sync-pill {
          position: fixed;
          top: calc(env(safe-area-inset-top, 0px) + 12px);
          left: 50%;
          transform: translate3d(-50%, -44px, 0);
          z-index: 9500;
          padding: 6px 12px;
          border-radius: 9999px;
          background: rgba(12, 15, 28, 0.94);
          border: 1px solid rgba(56, 189, 248, 0.45);
          box-shadow: 0 10px 26px rgba(0, 0, 0, 0.72);
          display: inline-flex;
          align-items: center;
          gap: 7px;
          font-family: "JetBrains Mono", ui-monospace, monospace;
          font-size: 10px;
          font-weight: 800;
          color: #E2E8F0;
          opacity: 0;
          pointer-events: none;
          transition: transform 0.20s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.18s ease;
        }
        #tx-mini-sync-pill.is-active {
          opacity: 1;
          transform: translate3d(-50%, 0, 0);
        }
        .tx-mini-sync-dot {
          width: 12px;
          height: 12px;
          border-radius: 9999px;
          border: 2px solid rgba(255, 255, 255, 0.18);
          border-top-color: #38BDF8;
          border-right-color: #8B5CF6;
          animation: txMiniSyncSpin 0.68s linear infinite;
          flex-shrink: 0;
        }
        @keyframes txMiniSyncSpin { to { transform: rotate(360deg); } }
      `;
      (document.head || document.documentElement).appendChild(st);
    }

    pill = document.createElement("div");
    pill.id = "tx-mini-sync-pill";
    pill.setAttribute("role", "status");
    pill.setAttribute("aria-live", "polite");
    pill.innerHTML = `<span class="tx-mini-sync-dot" aria-hidden="true"></span><span id="txMiniSyncText">Syncing...</span>`;
    document.body.appendChild(pill);
    return pill;
  }

  function showMiniSyncPill(label = "Syncing...") {
    if (document.hidden || document.documentElement.classList.contains("tx-tab-frozen")) return;
    const pill = ensureMiniLoaderPill();
    if (!pill) return;
    const txt = pill.querySelector("#txMiniSyncText");
    if (txt) txt.textContent = label;
    pill.classList.add("is-active");
  }

  function hideMiniSyncPill() {
    clearTimeout(miniPillShowTimer);
    document.getElementById("tx-mini-sync-pill")?.classList.remove("is-active");
  }

  function trackLiveNetworkStart(label = "Syncing...") {
    activeLiveFetches++;
    if (activeLiveFetches === 1) {
      clearTimeout(miniPillShowTimer);
      miniPillShowTimer = setTimeout(() => {
        if (activeLiveFetches > 0) showMiniSyncPill(label);
      }, 320);
    }
  }

  function trackLiveNetworkEnd() {
    activeLiveFetches = Math.max(0, activeLiveFetches - 1);
    if (activeLiveFetches === 0) {
      hideMiniSyncPill();
      setSkeletonRefreshing(false);
    }
  }

  // =========================================================================
  // 1. HIGH-CAPACITY INDEXEDDB ENGINE (WITH 300ms FAIL-SAFE ANTI-STALL)
  // =========================================================================
  let idbPromise = null;

  function openHighCacheDb() {
    if (idbPromise) return idbPromise;
    if (!("indexedDB" in window)) return Promise.resolve(null);
    idbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(IDB_NAME, 3);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE, { keyPath: "k" });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    });
    return idbPromise;
  }

  async function idbGet(key) {
    const db = await openHighCacheDb();
    if (!db) return null;
    return Promise.race([
      new Promise((resolve) => {
        try {
          const tx = db.transaction(IDB_STORE, "readonly");
          const req = tx.objectStore(IDB_STORE).get(key);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => resolve(null);
        } catch (e) {
          resolve(null);
        }
      }),
      new Promise((resolve) => setTimeout(() => resolve(null), IDB_TIMEOUT_MS))
    ]);
  }

  async function idbPut(entry) {
    const db = await openHighCacheDb();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, "readwrite");
        tx.objectStore(IDB_STORE).put(entry);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch (e) {
        resolve();
      }
    });
  }

  async function idbClearAll() {
    memCache.clear();
    const db = await openHighCacheDb();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, "readwrite");
        tx.objectStore(IDB_STORE).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch (e) {
        resolve();
      }
    });
  }

  // =========================================================================
  // 2. SMART ASSET CACHE WARMER (SKIPS REDUNDANT DISK-TO-CACHE COPY IN NATIVE)
  // =========================================================================
  async function warmLocalDeviceAssetCache() {
    // Capacitor & Tauri already serve www/ directly from local device storage — zero copy needed!
    if (isLocalBundledApp()) return;
    if (!("caches" in window) || !navigator.onLine) return;
    if (sessionStorage.getItem("tx_assets_warmed_v122") === "1") return;
    sessionStorage.setItem("tx_assets_warmed_v122", "1");

    const runWarm = async () => {
      try {
        const res = await fetch("tx-asset-manifest.json", { cache: "no-store" });
        if (!res.ok) return;
        const manifest = await res.json();
        const files = Array.isArray(manifest?.assets) ? manifest.assets : [];
        if (!files.length) return;

        const cache = await caches.open(STATIC_CACHE);
        for (let i = 0; i < files.length; i += 4) {
          if (document.hidden || document.documentElement.classList.contains("tx-tab-frozen")) break;
          const slice = files.slice(i, i + 4);
          await Promise.allSettled(slice.map(async (url) => {
            const hit = await cache.match(url);
            if (!hit) await cache.add(url);
          }));
        }
      } catch (e) {}
    };

    if ("requestIdleCallback" in window) {
      requestIdleCallback(() => { runWarm(); }, { timeout: 4000 });
    } else {
      setTimeout(runWarm, 2600);
    }
  }

  // =========================================================================
  // 3. ZERO-FLASH SNAPSHOT HYDRATION (DAILY STREAK, SPIN, WALLET & MATCHES)
  // =========================================================================
  function getSnapshotKey(email) {
    return `${SNAPSHOT_PREFIX}${email || getCurrentUserEmail()}`;
  }

  function readCachedSnapshot(email) {
    const resolvedEmail = email || getCurrentUserEmail();
    const key = getSnapshotKey(resolvedEmail);
    try {
      const raw = localStorage.getItem(key) || localStorage.getItem(`${LEGACY_SNAPSHOT_PREFIX}${resolvedEmail}`);
      if (!raw) return null;
      const snap = JSON.parse(raw);
      if (!snap || typeof snap !== "object") return null;
      const todayIst = getIstDateKey();
      if (snap.ist_date && snap.ist_date !== todayIst) {
        snap.claimed_streak_today = false;
        snap.spun_today = false;
      }
      return snap;
    } catch (e) {
      return null;
    }
  }

  function saveCachedSnapshot(data) {
    const email = getCurrentUserEmail();
    if (!email || email === "guest" || !data || typeof data !== "object") return;
    const prev = readCachedSnapshot(email) || {};
    const merged = Object.assign({}, prev, data, {
      ist_date: getIstDateKey(),
      saved_at: Date.now()
    });
    const key = getSnapshotKey(email);
    const json = JSON.stringify(merged);
    try { localStorage.setItem(key, json); } catch (e) {}
    try { getNativePrefs()?.set?.({ key, value: json }); } catch (e) {}
    idbPut({ k: key, body: json, ts: Date.now(), email }).catch(() => {});
  }

  function applyZeroFlashHomeHydration() {
    if (currentPageFile() !== "index.html") return;
    const email = getCurrentUserEmail();
    const btn = document.getElementById("btnClaimStreak");
    const daysEl = document.getElementById("streakDaysBig");
    const subEl = document.getElementById("streakStatusSub");
    const spinDot = document.getElementById("spinDotBadge");
    const ptsEl = document.getElementById("hdrWalletPts");
    const passesEl = document.getElementById("hdrWalletPasses");

    if (email === "guest") return;

    const snap = readCachedSnapshot(email);
    if (!snap) {
      if (btn) {
        btn.disabled = true;
        btn.classList.add("tx-skel-btn");
        btn.innerHTML = `<span class="tx-skel-bar" style="width:82px;height:12px;"></span>`;
      }
      return;
    }

    if (btn) {
      btn.classList.remove("tx-skel-btn");
      if (snap.claimed_streak_today === true) {
        btn.disabled = true;
        btn.className = "min-h-[44px] px-5 rounded-xl bg-[#10B981]/15 border border-[#10B981]/40 text-[#10B981] font-display text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 flex-shrink-0";
        btn.innerHTML = `<i class="fa-solid fa-check"></i><span>Checked In</span>`;
      }
    }
    if (daysEl && typeof snap.streak_days === "number") {
      daysEl.textContent = String(snap.streak_days);
    }
    if (subEl && snap.claimed_streak_today === true && typeof snap.streak_days === "number") {
      subEl.textContent = `Day ${snap.streak_days} checked in ✓ — see you tomorrow!`;
    }
    if (spinDot && snap.spun_today === true) {
      spinDot.classList.add("hidden");
    }
    if (ptsEl && typeof snap.points === "number") {
      ptsEl.textContent = Math.max(0, Math.floor(snap.points)).toLocaleString("en-IN");
    }
    if (passesEl && typeof snap.passes === "number") {
      passesEl.textContent = Math.max(0, Math.floor(snap.passes)).toLocaleString("en-IN");
    }
  }

  // =========================================================================
  // 4. ZERO-BLANK IN-PLACE SOFT REFRESH ENGINE
  //    Never calls window.location.reload() automatically -> Fixes Profile blanking!
  // =========================================================================
  let skelTimer = null;

  function setSkeletonRefreshing(active) {
    if (!document.body) return;
    clearTimeout(skelTimer);
    if (active) {
      document.body.classList.add("tx-refresh-skeleton");
      skelTimer = setTimeout(() => document.body.classList.remove("tx-refresh-skeleton"), 2200);
    } else {
      document.body.classList.remove("tx-refresh-skeleton");
    }
  }

  async function triggerSoftRefreshInPlace() {
    if (softRefreshInProgress) return;
    if (!navigator.onLine) {
      window.parent?.postMessage?.({
        type: "TX_TOAST",
        message: "You are offline — showing saved vault data.",
        opts: { warn: true, key: "soft_off" }
      }, MSG_ORIGIN);
      return;
    }

    softRefreshInProgress = true;
    softBypassUntilMs = Date.now() + 8000;
    memCache.clear();
    showMiniSyncPill("Refreshing...");

    try {
      // 1. Try known page-specific in-place sync functions first (zero DOM flash!)
      const candidates = [
        window.__txPullRefresh,
        window.loadProfileData ? () => window.loadProfileData(true) : null,
        window.syncProfileData ? () => window.syncProfileData(true) : null,
        window.syncRegisteredMatches ? () => window.syncRegisteredMatches(true) : null,
        window.syncAllClanData ? () => window.syncAllClanData(true) : null,
        window.syncClansData ? () => window.syncClansData(true) : null,
        window.loadAllTournaments ? () => window.loadAllTournaments(true) : null,
        window.fetchTournaments ? () => window.fetchTournaments(true) : null,
        window.syncWithdrawData ? () => window.syncWithdrawData(true) : null,
        window.syncWalletAndVault ? () => window.syncWalletAndVault(true) : null
      ].filter((fn) => typeof fn === "function");

      if (candidates.length > 0) {
        await Promise.race([
          Promise.resolve().then(() => candidates[0]()),
          new Promise((r) => setTimeout(r, 2500))
        ]);
      } else {
        // 2. Tap the page's own refresh icon button if available
        const syncBtn = document.querySelector("#syncSpinIcon")?.closest("button");
        if (syncBtn && !syncBtn.disabled) {
          syncBtn.click();
          await new Promise((r) => setTimeout(r, 600));
        } else {
          // 3. Fire non-destructive refresh events (index.html listens to 'online' -> loadSuperAppHome)
          try { window.dispatchEvent(new CustomEvent("tournyx:soft-refresh")); } catch (e) {}
          try { window.dispatchEvent(new Event("online")); } catch (e) {}
          await new Promise((r) => setTimeout(r, 600));
        }
      }
    } catch (e) {
    } finally {
      setTimeout(() => {
        if (activeLiveFetches === 0) hideMiniSyncPill();
        setSkeletonRefreshing(false);
        softRefreshInProgress = false;
      }, 300);
    }
  }

  const isPaymentPage = PAYMENT_PAGES.has(currentPageFile());
  if (isPaymentPage) {
    try { sessionStorage.setItem("tx_force_fresh", "1"); } catch (e) {}
  }

  // =========================================================================
  // 5. HIGH-CACHE SUPABASE & SNAPSHOT INTERCEPTOR (L1 RAM + L2 IDB + MINI PILL)
  // =========================================================================
  if (typeof window.fetch === "function") {
    const prevFetch = window.fetch.bind(window);

    window.fetch = async function(input, init) {
      const urlStr = typeof input === "string" ? input : (input?.url || "");
      const method = String(init?.method || (typeof input !== "string" ? input?.method : "GET") || "GET").toUpperCase();

      if (!urlStr.includes(SUPABASE_HOST) || !urlStr.includes("/rest/v1/")) {
        return prevFetch(input, init);
      }

      // Payment pages ALWAYS read live server balances & transactions
      if (PAYMENT_PAGES.has(currentPageFile())) {
        trackLiveNetworkStart("Verifying vault...");
        try { return await prevFetch(input, init); }
        finally { trackLiveNetworkEnd(); }
      }

      const isSnapshotRpc = method === "POST" && urlStr.includes("/rpc/get_home_player_snapshot");
      const isStreakClaim = method === "POST" && urlStr.includes("/rpc/claim_daily_streak");
      const isSpinClaim = method === "POST" && urlStr.includes("/rpc/spin_daily_crate");
      const isReadGet = method === "GET";
      const isReadRpc = method === "POST" && /\/rest\/v1\/rpc\/get_[a-z0-9_]+/i.test(urlStr);

      if (isStreakClaim || isSpinClaim) {
        const resp = await prevFetch(input, init);
        if (resp && resp.ok) {
          resp.clone().json().then((j) => {
            if (j?.ok) {
              if (isStreakClaim) saveCachedSnapshot({ streak_days: j.streak_day, claimed_streak_today: true, points: j.new_points });
              if (isSpinClaim) saveCachedSnapshot({ spun_today: true, points: j.new_points });
            }
          }).catch(() => {});
        }
        return resp;
      }

      if (!isReadGet && !isReadRpc) {
        return prevFetch(input, init);
      }

      const email = getCurrentUserEmail();
      const bodySig = isReadRpc && typeof init?.body === "string" ? init.body : "";
      const cacheKey = `txidb:${email}:${hashKey(`${method}|${urlStr}|${bodySig}`)}`;
      const forceFresh = sessionStorage.getItem("tx_force_fresh") === "1" || Date.now() < softBypassUntilMs;

      const fetchLiveAndStore = async (showSpinner = false) => {
        if (showSpinner) trackLiveNetworkStart(Date.now() < softBypassUntilMs ? "Refreshing..." : "Loading...");
        try {
          const resp = await prevFetch(input, init);
          if (resp && resp.ok) {
            const ct = resp.headers.get("content-type") || "application/json; charset=utf-8";
            resp.clone().text().then((txt) => {
              if (txt && txt.length < 360000) {
                const entry = { k: cacheKey, body: txt, ct, ts: Date.now(), email };
                memCacheSet(cacheKey, entry);
                idbPut(entry).catch(() => {});
              }
              if (isSnapshotRpc) {
                try {
                  const parsed = JSON.parse(txt);
                  if (parsed?.ok) {
                    saveCachedSnapshot(parsed);
                    setSkeletonRefreshing(false);
                  }
                } catch (e) {}
              }
            }).catch(() => {});
          }
          return resp;
        } finally {
          if (showSpinner) trackLiveNetworkEnd();
        }
      };

      if (isSnapshotRpc && !forceFresh) {
        const localSnap = readCachedSnapshot(email);
        if (localSnap && localSnap.ok) {
          if (navigator.onLine) fetchLiveAndStore(false).catch(() => {});
          return new Response(JSON.stringify(localSnap), {
            status: 200,
            headers: { "Content-Type": "application/json; charset=utf-8", "X-Tournyx-Cache": "SNAP-0MS" }
          });
        }
      }

      if (!forceFresh) {
        // Check L1 RAM cache first (<1ms) before touching IndexedDB
        const memHit = memCache.get(cacheKey);
        const hit = memHit || (await idbGet(cacheKey));
        if (hit && typeof hit.body === "string") {
          if (!memHit) memCacheSet(cacheKey, hit);
          const age = Date.now() - Number(hit.ts || 0);
          const valid = !navigator.onLine ? age < OFFLINE_MAX_MS : age < SWR_FRESH_MS;
          if (valid) {
            if (navigator.onLine) fetchLiveAndStore(false).catch(() => {});
            return new Response(hit.body, {
              status: 200,
              headers: { "Content-Type": hit.ct || "application/json; charset=utf-8", "X-Tournyx-Cache": memHit ? "RAM-HIT" : "IDB-HIT" }
            });
          }
        }
      }

      try {
        return await fetchLiveAndStore(true);
      } catch (err) {
        const stale = memCache.get(cacheKey) || (await idbGet(cacheKey));
        if (stale && typeof stale.body === "string") {
          return new Response(stale.body, {
            status: 200,
            headers: { "Content-Type": stale.ct || "application/json; charset=utf-8", "X-Tournyx-Cache": "IDB-OFFLINE" }
          });
        }
        throw err;
      }
    };
  }

  // =========================================================================
  // 6. SOFT-REFRESH MESSAGE HOOKS, LOGOUT PURGE & OFFLINE PAYMENT GUARD
  // =========================================================================
  window.addEventListener("message", (e) => {
    const t = e?.data?.type;
    if (t === "TX_TAB_ACTIVATED") {
      applyZeroFlashHomeHydration();
      hideMiniSyncPill();
    } else if (t === "TX_TAB_STATE" && e?.data?.frozen) {
      hideMiniSyncPill();
    } else if (t === "TX_SOFT_REFRESH" || t === "TX_TRIGGER_SKELETON_REFRESH") {
      triggerSoftRefreshInPlace();
    }
  });

  const origRemove = Storage.prototype.removeItem;
  Storage.prototype.removeItem = function(key) {
    origRemove.call(this, key);
    if (this === window.localStorage && key === "tournyx_user") {
      idbClearAll().catch(() => {});
    }
  };

  if (isPaymentPage) {
    document.addEventListener("click", (e) => {
      const btn = e.target?.closest?.("button");
      if (!btn || navigator.onLine) return;
      const txt = (btn.textContent || "").trim().toLowerCase();
      if (/pay|buy|withdraw|payout|checkout|upi/i.test(txt)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        window.parent?.postMessage?.({
          type: "TX_TOAST",
          message: "Internet connection required for secure UPI payments & withdrawals.",
          opts: { error: true, tag: "PAYMENT SHIELD", key: "pay_offline" }
        }, MSG_ORIGIN);
      }
    }, true);
  }

  window.TournyxCache = {
    setSkeletonRefreshing,
    showMiniSyncPill,
    hideMiniSyncPill,
    clearAll: async () => {
      await idbClearAll();
      if ("caches" in window) {
        await Promise.allSettled([
          caches.delete(STATIC_CACHE),
          caches.delete(MEDIA_CACHE),
          caches.delete("tournyx-static-v114"),
          caches.delete("tournyx-media-v114")
        ]);
      }
    },
    refreshWithSkeleton: triggerSoftRefreshInPlace,
    softRefresh: triggerSoftRefreshInPlace,
    hardReload: () => {
      sessionStorage.setItem("tx_force_fresh", "1");
      window.location.reload();
    },
    getSnapshot: () => readCachedSnapshot(getCurrentUserEmail())
  };

  async function bootCacheShield() {
    const email = getCurrentUserEmail();
    if (email !== "guest" && !localStorage.getItem(getSnapshotKey(email))) {
      try {
        const res = await getNativePrefs()?.get?.({ key: getSnapshotKey(email) });
        if (res?.value) localStorage.setItem(getSnapshotKey(email), res.value);
      } catch (e) {}
    }

    applyZeroFlashHomeHydration();

    if (sessionStorage.getItem("tx_force_fresh") === "1" && !isPaymentPage) {
      sessionStorage.removeItem("tx_force_fresh");
      setSkeletonRefreshing(true);
      setTimeout(() => setSkeletonRefreshing(false), 1000);
    }

    warmLocalDeviceAssetCache();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootCacheShield, { once: true });
  } else {
    bootCacheShield();
  }
})();
