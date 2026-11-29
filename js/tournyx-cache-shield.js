(() => {
  "use strict";

  if (window.__txCacheShieldInstalled) return;
  window.__txCacheShieldInstalled = true;

  const SUPABASE_HOST = "zuatrwfrejnwfnldqqgy.supabase.co";
  const IDB_NAME = "TournyxHighCacheDB";
  const IDB_STORE = "kv_cache_v106";
  const STATIC_CACHE = "tournyx-static-v106";
  const MEDIA_CACHE = "tournyx-media-v106";
  const SNAPSHOT_PREFIX = "tx_snap_v106:";
  const SWR_FRESH_MS = 5 * 60 * 1000;          // 5 min hot memory/disk hit
  const OFFLINE_MAX_MS = 14 * 24 * 60 * 60 * 1000; // 14-day offline vault survival
  const PAYMENT_PAGES = new Set(["tickets.html", "withdraw.html"]);

  function currentPageFile() {
    return (window.location.pathname.split("/").pop() || "index.html").toLowerCase();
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

  // =========================================================================
  // 1. HIGH-CAPACITY INDEXEDDB ENGINE (ALL DEVICES: ANDROID, iOS, WIN, MAC)
  // =========================================================================
  let idbPromise = null;

  function openHighCacheDb() {
    if (idbPromise) return idbPromise;
    if (!("indexedDB" in window)) return Promise.resolve(null);
    idbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE, { keyPath: "k" });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    });
    return idbPromise;
  }

  async function idbGet(key) {
    const db = await openHighCacheDb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, "readonly");
        const req = tx.objectStore(IDB_STORE).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    });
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
  // 2. PRE-CACHE ALL LOCAL BUNDLED DEVICE ASSETS (tx-asset-manifest.json)
  // =========================================================================
  async function warmLocalDeviceAssetCache() {
    if (!("caches" in window)) return;
    if (sessionStorage.getItem("tx_assets_warmed_v106") === "1") return;
    sessionStorage.setItem("tx_assets_warmed_v106", "1");

    try {
      const res = await fetch("tx-asset-manifest.json", { cache: "no-store" });
      if (!res.ok) return;
      const manifest = await res.json();
      const files = Array.isArray(manifest?.assets) ? manifest.assets : [];
      if (!files.length) return;

      const cache = await caches.open(STATIC_CACHE);
      // Batch warm in small chunks so main thread stays 60-120 FPS
      for (let i = 0; i < files.length; i += 8) {
        const slice = files.slice(i, i + 8);
        await Promise.allSettled(slice.map((url) => cache.add(url)));
      }
    } catch (e) {}
  }

  // =========================================================================
  // 3. ZERO-FLASH SNAPSHOT HYDRATION (DAILY STREAK, SPIN, WALLET & MATCHES)
  //    Eliminates the 1-Second "Claim Today" Flash on Reload / App Reopen!
  // =========================================================================
  function getSnapshotKey(email) {
    return `${SNAPSHOT_PREFIX}${email || getCurrentUserEmail()}`;
  }

  function readCachedSnapshot(email) {
    const key = getSnapshotKey(email);
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      const snap = JSON.parse(raw);
      if (!snap || typeof snap !== "object") return null;
      const todayIst = getIstDateKey();
      // Auto-reset daily flags cleanly at 12:00 AM IST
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
      // No cached snapshot yet -> mask Claim button with skeleton shimmer until server responds (zero false "Claim Today" flash!)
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
  // 4. ELEMENT-LEVEL SKELETON REFRESH ENGINE (ZERO TOP PROGRESS LINE!)
  // =========================================================================
  let skelTimer = null;

  function setSkeletonRefreshing(active) {
    if (!document.body) return;
    clearTimeout(skelTimer);
    if (active) {
      document.body.classList.add("tx-refresh-skeleton");
      skelTimer = setTimeout(() => document.body.classList.remove("tx-refresh-skeleton"), 3200);
    } else {
      document.body.classList.remove("tx-refresh-skeleton");
    }
  }

  // On Payment Pages (tickets.html & withdraw.html), ALWAYS bypass stale cache for real-time balance safety
  const isPaymentPage = PAYMENT_PAGES.has(currentPageFile());
  if (isPaymentPage) {
    try { sessionStorage.setItem("tx_force_fresh", "1"); } catch (e) {}
  }

  // =========================================================================
  // 5. HIGH-CACHE SUPABASE & SNAPSHOT INTERCEPTOR (INDEXEDDB + LOCALSTORAGE)
  // =========================================================================
  if (typeof window.fetch === "function") {
    const prevFetch = window.fetch.bind(window);

    window.fetch = async function(input, init) {
      const urlStr = typeof input === "string" ? input : (input?.url || "");
      const method = String(init?.method || (typeof input !== "string" ? input?.method : "GET") || "GET").toUpperCase();

      // Only cache safe Supabase REST read queries & get_* RPCs (NEVER auth tokens or write mutations)
      if (!urlStr.includes(SUPABASE_HOST) || !urlStr.includes("/rest/v1/")) {
        return prevFetch(input, init);
      }

      // Payment pages must ALWAYS read live server balances & transactions
      if (PAYMENT_PAGES.has(currentPageFile())) {
        return prevFetch(input, init);
      }

      const isSnapshotRpc = method === "POST" && urlStr.includes("/rpc/get_home_player_snapshot");
      const isStreakClaim = method === "POST" && urlStr.includes("/rpc/claim_daily_streak");
      const isSpinClaim = method === "POST" && urlStr.includes("/rpc/spin_daily_crate");
      const isReadGet = method === "GET";
      const isReadRpc = method === "POST" && /\/rest\/v1\/rpc\/get_[a-z0-9_]+/i.test(urlStr);

      // Update cached daily streak / spin state immediately on successful mutations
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
      const forceFresh = sessionStorage.getItem("tx_force_fresh") === "1";

      const fetchLiveAndStore = async () => {
        const resp = await prevFetch(input, init);
        if (resp && resp.ok) {
          const ct = resp.headers.get("content-type") || "application/json; charset=utf-8";
          resp.clone().text().then((txt) => {
            if (txt && txt.length < 320000) {
              idbPut({ k: cacheKey, body: txt, ct, ts: Date.now(), email }).catch(() => {});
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
      };

      // Instant 0ms Snapshot Response When Already Cached Today (Zero Claim-Button Flash!)
      if (isSnapshotRpc && !forceFresh) {
        const localSnap = readCachedSnapshot(email);
        if (localSnap && localSnap.ok) {
          if (navigator.onLine) fetchLiveAndStore().catch(() => {});
          return new Response(JSON.stringify(localSnap), {
            status: 200,
            headers: { "Content-Type": "application/json; charset=utf-8", "X-Tournyx-Cache": "SNAP-0MS" }
          });
        }
      }

      // Check High-Capacity IndexedDB Cache
      if (!forceFresh) {
        const hit = await idbGet(cacheKey);
        if (hit && typeof hit.body === "string") {
          const age = Date.now() - Number(hit.ts || 0);
          const valid = !navigator.onLine ? age < OFFLINE_MAX_MS : age < SWR_FRESH_MS;
          if (valid) {
            if (navigator.onLine) fetchLiveAndStore().catch(() => {});
            return new Response(hit.body, {
              status: 200,
              headers: { "Content-Type": hit.ct || "application/json; charset=utf-8", "X-Tournyx-Cache": "IDB-HIT" }
            });
          }
        }
      }

      try {
        return await fetchLiveAndStore();
      } catch (err) {
        const stale = await idbGet(cacheKey);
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
  // 6. PULL-TO-REFRESH & TAB-ACTIVATION SKELETON HOOKS + PAYMENT OFFLINE GUARD
  // =========================================================================
  window.addEventListener("message", (e) => {
    if (e?.data?.type === "TX_TAB_ACTIVATED") {
      // Tab switched back from keep-alive pool -> zero reload, just ensure Streak/Wallet UI matches latest storage
      applyZeroFlashHomeHydration();
    } else if (e?.data?.type === "TX_TRIGGER_SKELETON_REFRESH") {
      setSkeletonRefreshing(true);
      sessionStorage.setItem("tx_force_fresh", "1");
      setTimeout(() => window.location.reload(), 140);
    }
  });

  // Invalidate cross-user cache safely on logout
  const origRemove = Storage.prototype.removeItem;
  Storage.prototype.removeItem = function(key) {
    origRemove.call(this, key);
    if (this === window.localStorage && key === "tournyx_user") {
      idbClearAll().catch(() => {});
    }
  };

  // Block offline payment clicks on tickets.html & withdraw.html before gateway hangs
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
        }, window.location.origin);
      }
    }, true);
  }

  // Public High-Cache Control API
  window.TournyxCache = {
    setSkeletonRefreshing,
    clearAll: async () => {
      await idbClearAll();
      if ("caches" in window) {
        await Promise.allSettled([caches.delete(STATIC_CACHE), caches.delete(MEDIA_CACHE)]);
      }
    },
    refreshWithSkeleton: () => {
      setSkeletonRefreshing(true);
      sessionStorage.setItem("tx_force_fresh", "1");
      setTimeout(() => window.location.reload(), 140);
    },
    getSnapshot: () => readCachedSnapshot(getCurrentUserEmail())
  };

  window.addEventListener("DOMContentLoaded", async () => {
    // Hydrate snapshot from native phone Preferences if localStorage was swept by OS
    const email = getCurrentUserEmail();
    if (email !== "guest" && !localStorage.getItem(getSnapshotKey(email))) {
      try {
        const res = await getNativePrefs()?.get?.({ key: getSnapshotKey(email) });
        if (res?.value) localStorage.setItem(getSnapshotKey(email), res.value);
      } catch (e) {}
    }

    // Immediate 0ms Zero-Flash Daily Streak + Wallet Hydration
    applyZeroFlashHomeHydration();

    // If explicitly refreshing (Pull-to-Refresh), show element skeleton shimmer until fresh data renders
    if (sessionStorage.getItem("tx_force_fresh") === "1" && !isPaymentPage) {
      setSkeletonRefreshing(true);
      setTimeout(() => setSkeletonRefreshing(false), 1200);
    }

    // Warm all bundled static assets into device Cache Storage asynchronously
    setTimeout(warmLocalDeviceAssetCache, 1800);
  });
})();
