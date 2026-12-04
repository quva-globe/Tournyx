/**
 * Tournyx Esports — SWR Cache Shield, Offline Guard & Auto Claim Notifications (v13.0.0)
 * Loaded early in <head> across Web, Capacitor 8 (Android/iOS) & Tauri 2 (Windows/macOS).
 */
(() => {
  "use strict";

  if (window.__txCacheShieldV13Booted) return;
  window.__txCacheShieldV13Booted = true;

  const SUPABASE_HOST = "zuatrwfrejnwfnldqqgy.supabase.co";
  const CACHE_PREFIX = "tx_swr_v13:";
  const SNAPSHOT_KEY = "tx_home_snapshot_v13";
  const MAX_MEM_ENTRIES = 48;
  const MAX_LS_ENTRIES = 24;
  const MAX_ENTRY_BYTES = 120 * 1024; // 120 KB per cached response
  const DEFAULT_TTL_MS = 45 * 1000;   // 45s fresh window before background revalidate
  const STALE_MAX_MS = 30 * 60 * 1000; // 30m offline/stale fallback ceiling

  const memCache = new Map();
  const inFlightRevalidations = new Map();

  function currentPageFile() {
    try {
      const rawPath = (window.location.pathname || "/").replace(/\/+$/, "");
      const seg = (rawPath.split("/").pop() || "index.html").toLowerCase();
      if (!seg || seg === "/") return "index.html";
      return seg.includes(".") ? seg : `${seg}.html`;
    } catch (e) {
      return "index.html";
    }
  }

  function isTrustedOrigin(origin) {
    if (!origin || origin === "null" || origin === window.location.origin) return true;
    try {
      const h = new URL(origin).hostname.toLowerCase();
      return h === "app.tournyx.in" || h === "tournyx.in" || h === "www.tournyx.in" || h === "localhost" || h === "tauri.localhost";
    } catch (e) {
      return false;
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

  function getActiveUserEmail() {
    try {
      const raw = localStorage.getItem("tournyx_user");
      if (!raw || raw === "undefined" || raw === "null") return "anon";
      const u = JSON.parse(raw);
      return String(u?.email || "anon").trim().toLowerCase() || "anon";
    } catch (e) {
      return "anon";
    }
  }

  // =========================================================================
  // 1. PLAYER SNAPSHOT STORE (Instant Points / Streak / Spin Sync)
  // =========================================================================
  function getCachedSnapshot() {
    try {
      const raw = localStorage.getItem(SNAPSHOT_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed._email === getActiveUserEmail()) return parsed;
    } catch (e) {}
    return null;
  }

  function saveCachedSnapshot(patch = {}) {
    if (!patch || typeof patch !== "object") return;
    try {
      const email = getActiveUserEmail();
      const prev = getCachedSnapshot() || {};
      const next = Object.assign({}, prev, patch, { _email: email, _updatedAt: Date.now() });
      localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(next));

      // Mirror points / winnings updates into tournyx_user so header wallet pills stay synced immediately
      if (patch.points !== undefined || patch.winnings !== undefined || patch.tickets !== undefined) {
        const rawU = localStorage.getItem("tournyx_user");
        if (rawU && rawU !== "undefined" && rawU !== "null") {
          const u = JSON.parse(rawU);
          if (u && typeof u === "object") {
            if (patch.points !== undefined && Number.isFinite(Number(patch.points))) u.points = Number(patch.points);
            if (patch.winnings !== undefined && Number.isFinite(Number(patch.winnings))) u.winnings = Number(patch.winnings);
            if (patch.tickets !== undefined && Number.isFinite(Number(patch.tickets))) u.tickets = Number(patch.tickets);
            localStorage.setItem("tournyx_user", JSON.stringify(u));
          }
        }
      }
    } catch (e) {}
  }

  // =========================================================================
  // 2. MEMORY + LOCALSTORAGE SWR CACHE ENGINE (QUOTA-SAFE)
  // =========================================================================
  function pruneLocalStorageCache(keepCount = MAX_LS_ENTRIES) {
    try {
      const entries = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || !k.startsWith(CACHE_PREFIX)) continue;
        try {
          const obj = JSON.parse(localStorage.getItem(k) || "{}");
          entries.push({ key: k, ts: Number(obj.ts) || 0 });
        } catch (e) {
          entries.push({ key: k, ts: 0 });
        }
      }
      entries.sort((a, b) => b.ts - a.ts);
      for (let i = keepCount; i < entries.length; i++) {
        try { localStorage.removeItem(entries[i].key); } catch (e) {}
      }
    } catch (e) {}
  }

  function readCacheEntry(cacheKey) {
    const now = Date.now();
    const memHit = memCache.get(cacheKey);
    if (memHit) {
      if (now - memHit.ts <= STALE_MAX_MS) return memHit;
      memCache.delete(cacheKey);
    }

    try {
      const raw = localStorage.getItem(CACHE_PREFIX + cacheKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.body !== "string") return null;
      if (now - (Number(parsed.ts) || 0) > STALE_MAX_MS) {
        localStorage.removeItem(CACHE_PREFIX + cacheKey);
        return null;
      }
      memCache.set(cacheKey, parsed);
      return parsed;
    } catch (e) {
      return null;
    }
  }

  function writeCacheEntry(cacheKey, bodyText, contentRange = "", status = 200) {
    if (typeof bodyText !== "string" || bodyText.length === 0 || bodyText.length > MAX_ENTRY_BYTES) return;
    const entry = {
      ts: Date.now(),
      status: Number(status) || 200,
      contentRange: String(contentRange || ""),
      body: bodyText
    };

    memCache.set(cacheKey, entry);
    if (memCache.size > MAX_MEM_ENTRIES) {
      const oldestKey = memCache.keys().next().value;
      if (oldestKey !== undefined) memCache.delete(oldestKey);
    }

    try {
      localStorage.setItem(CACHE_PREFIX + cacheKey, JSON.stringify(entry));
    } catch (e) {
      // QuotaExceededError: prune half of our own SWR cache entries and retry once
      pruneLocalStorageCache(Math.floor(MAX_LS_ENTRIES / 2));
      try {
        localStorage.setItem(CACHE_PREFIX + cacheKey, JSON.stringify(entry));
      } catch (err) {}
    }
  }

  function clearAllReadCache(includeSnapshot = false) {
    memCache.clear();
    inFlightRevalidations.clear();
    try {
      const toRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(CACHE_PREFIX)) toRemove.push(k);
      }
      toRemove.forEach((k) => {
        try { localStorage.removeItem(k); } catch (e) {}
      });
      if (includeSnapshot) {
        try { localStorage.removeItem(SNAPSHOT_KEY); } catch (e) {}
      }
    } catch (e) {}
  }

  function buildSyntheticResponse(entry) {
    const headers = new Headers({
      "content-type": "application/json; charset=utf-8",
      "x-tx-cache": "HIT"
    });
    if (entry.contentRange) {
      headers.set("content-range", entry.contentRange);
    }
    return new Response(entry.body, {
      status: entry.status || 200,
      statusText: "OK",
      headers
    });
  }

  // =========================================================================
  // 3. CLAIM & REWARD NOTIFICATION DISPATCHER (ALL PLATFORMS)
  // =========================================================================
  function dispatchClaimNotification(kind, payload) {
    if (!payload || typeof payload !== "object") return;
    const notifyFn = window.TournyxNative?.notify;

    if (kind === "streak") {
      const dayNum = Number(payload.streak_day || payload.streak_days || 1);
      const ptsAdded = Number(payload.points_awarded || payload.awarded || 0);
      const newPts = payload.new_points !== undefined ? Number(payload.new_points) : undefined;
      saveCachedSnapshot({
        streak_days: dayNum,
        claimed_streak_today: true,
        ...(newPts !== undefined ? { points: newPts } : {})
      });
      if (typeof notifyFn === "function") {
        notifyFn(
          `🔥 Day ${dayNum} Check-In Claimed!`,
          `+${ptsAdded} TX Points added.${newPts !== undefined ? ` Balance: ${newPts.toLocaleString("en-IN")} PTS.` : ""}`,
          "index.html",
          `streak_${dayNum}`
        );
      }
      return;
    }

    if (kind === "spin") {
      const label = String(payload.reward_label || payload.reward || "Bonus Reward").trim();
      const newPts = payload.new_points !== undefined ? Number(payload.new_points) : undefined;
      saveCachedSnapshot({
        spun_today: true,
        ...(newPts !== undefined ? { points: newPts } : {})
      });
      if (typeof notifyFn === "function") {
        notifyFn(
          `🎡 Daily Spin Won: ${label}!`,
          `Credited to your Tournyx Vault.${newPts !== undefined ? ` Balance: ${newPts.toLocaleString("en-IN")} PTS.` : ""}`,
          "index.html",
          "daily_spin"
        );
      }
      return;
    }

    if (kind === "creator") {
      const ptsAdded = Number(payload.points_awarded || payload.awarded || 0);
      const newPts = payload.new_points !== undefined ? Number(payload.new_points) : undefined;
      if (newPts !== undefined) saveCachedSnapshot({ points: newPts });
      if (typeof notifyFn === "function") {
        notifyFn(
          `🏆 Creator Milestone Claimed!`,
          `+${ptsAdded} TX Points credited for your verified views.`,
          "index.html",
          "creator_claim"
        );
      }
      return;
    }

    if (kind === "generic") {
      const newPts = payload.new_points !== undefined ? Number(payload.new_points) : undefined;
      if (newPts !== undefined) saveCachedSnapshot({ points: newPts });
      const msg = String(payload.message || payload.reward_label || "Your Tournyx reward has been credited.").trim();
      if (typeof notifyFn === "function") {
        notifyFn(
          `🎁 Reward Claimed!`,
          msg,
          currentPageFile(),
          `reward_${Date.now()}`
        );
      }
    }
  }

  // =========================================================================
  // 4. FETCH INTERCEPTOR (SUPABASE SWR + AUTO-INVALIDATION + CLAIM HOOKS)
  // =========================================================================
  function shouldSkipCacheForUrl(urlStr) {
    // Never cache auth, storage uploads, realtime, push tokens, or live voice/chat tables
    return /\/auth\/v1\/|\/storage\/v1\/|\/functions\/v1\/|user_push_tokens|clan_voice_rooms|dm_messages|user_notifications|voice_signals/i.test(urlStr);
  }

  function extractRequestMeta(input, init) {
    const urlStr = typeof input === "string"
      ? input
      : (input instanceof URL ? input.toString() : String(input?.url || ""));
    const method = String(init?.method || (typeof input === "object" && input?.method) || "GET").toUpperCase();
    const bodyStr = typeof init?.body === "string" ? init.body : "";
    return { urlStr, method, bodyStr };
  }

  if (typeof window.fetch === "function" && !window.fetch.__txCacheShieldWrapped) {
    const prevFetch = window.fetch.bind(window);

    const shieldedFetch = async function(input, init) {
      const { urlStr, method, bodyStr } = extractRequestMeta(input, init);
      if (!urlStr || !urlStr.includes(SUPABASE_HOST)) {
        return prevFetch(input, init);
      }

      const isRest = urlStr.includes("/rest/v1/");
      if (!isRest || shouldSkipCacheForUrl(urlStr)) {
        return prevFetch(input, init);
      }

      const isSnapshotRpc = method === "POST" && urlStr.includes("/rpc/get_home_player_snapshot");
      const isStreakClaim = method === "POST" && urlStr.includes("/rpc/claim_daily_streak");
      const isSpinClaim = method === "POST" && urlStr.includes("/rpc/spin_daily_crate");
      const isCreatorClaim = method === "POST" && urlStr.includes("/rpc/claim_creator_milestone_pts");
      const isGenericClaim = method === "POST" && /\/rest\/v1\/rpc\/(claim_|redeem_)[a-z0-9_]+/i.test(urlStr);
      const isReadGet = method === "GET";
      const isReadRpc = method === "POST" && /\/rest\/v1\/rpc\/get_[a-z0-9_]+/i.test(urlStr);

      // A. Claim & Reward RPCs: pass directly to network, invalidate stale read cache, and fire OS notification
      if (isStreakClaim || isSpinClaim || isCreatorClaim || isGenericClaim) {
        const resp = await prevFetch(input, init);
        if (resp && resp.ok) {
          clearAllReadCache(false);
          resp.clone().json().then((j) => {
            if (!j || j.ok === false || j.error) return;
            if (isStreakClaim) dispatchClaimNotification("streak", j);
            else if (isSpinClaim) dispatchClaimNotification("spin", j);
            else if (isCreatorClaim) dispatchClaimNotification("creator", j);
            else dispatchClaimNotification("generic", j);
          }).catch(() => {});
        }
        return resp;
      }

      // B. Non-read mutations (INSERT / UPDATE / DELETE / non-get RPC): bust read cache so UI stays consistent
      if (!isReadGet && !isReadRpc && !isSnapshotRpc) {
        const resp = await prevFetch(input, init);
        if (resp && resp.ok) {
          clearAllReadCache(false);
        }
        return resp;
      }

      // C. Read-Only Requests (GET + get_* RPCs): Stale-While-Revalidate + Offline Fallback
      const cacheKey = hashKey(`${getActiveUserEmail()}|${method}|${urlStr}|${bodyStr.slice(0, 240)}`);
      const cached = readCacheEntry(cacheKey);
      const now = Date.now();
      const forceNetwork = Boolean(window.__txForceNetworkUntil && now < window.__txForceNetworkUntil);

      const fetchAndStore = async () => {
        const netResp = await prevFetch(input, init);
        if (netResp && netResp.ok) {
          const ct = String(netResp.headers.get("content-type") || "").toLowerCase();
          if (ct.includes("application/json")) {
            const cr = netResp.headers.get("content-range") || "";
            netResp.clone().text().then((txt) => {
              writeCacheEntry(cacheKey, txt, cr, netResp.status);
              if (isSnapshotRpc) {
                try {
                  const snap = JSON.parse(txt);
                  if (snap && typeof snap === "object") saveCachedSnapshot(snap);
                } catch (e) {}
              }
            }).catch(() => {});
          }
        }
        return netResp;
      };

      // Offline: return cached response immediately if available
      if (!navigator.onLine) {
        if (cached) return buildSyntheticResponse(cached);
        return prevFetch(input, init);
      }

      // Serve cached entry immediately when within TTL or stale window (unless softRefresh forced live fetch)
      if (cached && !forceNetwork) {
        const ageMs = now - (Number(cached.ts) || 0);
        if (ageMs > DEFAULT_TTL_MS && !inFlightRevalidations.has(cacheKey)) {
          const p = fetchAndStore().catch(() => {}).finally(() => {
            inFlightRevalidations.delete(cacheKey);
          });
          inFlightRevalidations.set(cacheKey, p);
        }
        return buildSyntheticResponse(cached);
      }

      // Cold miss or forced refresh: fetch live with automatic fallback to cached data on transient network failure
      try {
        return await fetchAndStore();
      } catch (err) {
        if (cached) return buildSyntheticResponse(cached);
        throw err;
      }
    };

    shieldedFetch.__txCacheShieldWrapped = true;
    window.fetch = shieldedFetch;
  }

  // =========================================================================
  // 5. PUBLIC API + SOFT REFRESH HOOKS (USED BY PULL-TO-REFRESH & SHELL)
  // =========================================================================
  async function softRefresh() {
    window.__txForceNetworkUntil = Date.now() + 8000;
    clearAllReadCache(false);

    const refreshFns = [
      window.__txPullRefresh,
      window.loadSuperAppHome ? () => window.loadSuperAppHome() : null,
      window.syncRegisteredMatches ? () => window.syncRegisteredMatches(true) : null,
      window.syncAllClanData ? () => window.syncAllClanData(true) : null,
      window.syncClansData ? () => window.syncClansData(true) : null,
      window.loadAllTournaments ? () => window.loadAllTournaments(true) : null,
      window.fetchTournaments ? () => window.fetchTournaments(true) : null,
      window.loadProfileData ? () => window.loadProfileData(true) : null,
      window.syncProfileData ? () => window.syncProfileData(true) : null,
      window.syncWithdrawData ? () => window.syncWithdrawData(true) : null,
      window.syncWalletAndVault ? () => window.syncWalletAndVault(true) : null
    ].filter((fn) => typeof fn === "function");

    if (refreshFns.length > 0) {
      await Promise.resolve().then(() => refreshFns[0]());
      return true;
    }

    window.dispatchEvent(new CustomEvent("tournyx:pull-refresh"));
    return false;
  }

  window.addEventListener("message", (e) => {
    if (!isTrustedOrigin(e.origin)) return;
    if (e?.data?.type === "TX_SOFT_REFRESH") {
      softRefresh().catch(() => {});
    }
  });

  window.TournyxCache = {
    version: "13.0.0",
    softRefresh,
    clear: (includeSnapshot = false) => clearAllReadCache(includeSnapshot),
    invalidate: () => clearAllReadCache(false),
    getSnapshot: getCachedSnapshot,
    saveSnapshot: saveCachedSnapshot
  };
})();
