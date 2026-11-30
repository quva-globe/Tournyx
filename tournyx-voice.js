/**
 * TOURNYX ESPORTS — GLOBAL PERSISTENT CLAN VOICE, 720p–1080p HD SCREEN SHARE
 * & ZERO-FLICKER PARTICIPANT UNION ENGINE (v11.3)
 *
 * Fixes:
 *  1. Cross-Tab / Cross-Page Live Clan Voice Room Alerts (App + Web + OneSignal Push)
 *  2. Zero-Flicker Participant Union Merge (Never drops audible/connected WebRTC peers!)
 *  3. True 720p–1080p HD Screen Share (2.6–3.8 Mbps @ 28–30fps + SDP Bitrate Boost)
 *  4. Atomic Clan Challenge Helper (window.TournyxVoice.runChallengeAction)
 */
(() => {
  "use strict";

  if (window.__TX_VOICE_ENGINE_V113) return;
  window.__TX_VOICE_ENGINE_V113 = true;

  const SUPABASE_URL = "https://zuatrwfrejnwfnldqqgy.supabase.co";
  const SUPABASE_ANON_KEY =
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp1YXRyd2ZyZWpud2ZubGRxcWd5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQwNDE5NjEsImV4cCI6MjA5OTYxNzk2MX0.zcJO4Es-DnuUKR-L_Eu44xIwmz4PxsFVCgs-t492t1g";
  const PUBLIC_ORIGIN = "https://tournyx.in";
  const ACTIVE_VOICE_STORAGE_KEY = "tournyx_active_voice_room_v11";
  const SEEN_ALERT_KEY = "tournyx_seen_voice_alerts_v11";
  const GRACE_PEER_MS = 22000; // 22s hold on brief 5G/Wi-Fi handoff so icons never flicker

  let voiceSbClient = null;
  let globalVoiceChannel = null;
  let globalVoicePollTimer = null;
  let heartbeatTimer = null;
  let webBannerHideTimer = null;
  let activeRoomContext = null;

  // Authoritative Peer State Map (email -> participant record)
  const peerGraceTimestamps = new Map();
  let lastMergedParticipants = [];

  function normStr(v) { return String(v || "").trim().toLowerCase(); }

  function escapeHtml(str) {
    return String(str ?? "").replace(/[&<>"'`=/]/g, (s) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "/": "&#x2F;", "`": "&#x60;", "=": "&#x3D;"
    }[s]));
  }

  function getCurrentUser() {
    try {
      const raw = localStorage.getItem("tournyx_user");
      if (!raw || raw === "undefined" || raw === "null") return null;
      const u = JSON.parse(raw);
      return u?.email && normStr(u.email) !== "guest@tournyx.com" ? u : null;
    } catch (e) { return null; }
  }

  function getUserClanIds(user) {
    const ids = new Set();
    if (!user) return ids;
    [user.clan_id, user.clanId, user.primary_clan_id].forEach((v) => {
      if (v && String(v).trim()) ids.add(String(v).trim());
    });
    try {
      const cached = JSON.parse(localStorage.getItem("tournyx_my_clans_cache") || "[]");
      if (Array.isArray(cached)) {
        cached.forEach((c) => {
          const cid = c?.clan_id || c?.id;
          if (cid) ids.add(String(cid).trim());
        });
      }
    } catch (e) {}
    return ids;
  }

  function isInDedicatedShell() {
    return Boolean(window.__TX_IS_DEDICATED_APP || window.TournyxNative?.isInShell || document.documentElement.classList.contains("is-native-app"));
  }

  function getCurrentPageFile() {
    const p = (window.location.pathname.split("/").pop() || "index.html").toLowerCase();
    return p.includes(".") ? p : `${p || "index"}.html`;
  }

  function ensureSupabaseClient() {
    if (voiceSbClient) return voiceSbClient;
    if (window.supabase?.createClient) {
      voiceSbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { persistSession: false }
      });
    }
    return voiceSbClient;
  }

  // =========================================================================
  // 1. 720p–1080p HD SCREEN SHARE ENGINE (2.6–3.8 Mbps @ 28–30 FPS + SDP BOOST)
  // =========================================================================
  function getHighBitrateScreenConfig() {
    const conn = navigator.connection || {};
    const downlink = Number(conn.downlink) || 12;
    const isWifi = conn.type === "wifi" || conn.type === "ethernet" || downlink >= 12;
    const lowData = localStorage.getItem("tournyx_low_data") === "1" || localStorage.getItem("tournyx_data_saver") === "true";

    if (lowData) {
      return { width: 1280, height: 720, frameRate: 20, minKbps: 1000, startKbps: 1600, maxKbps: 2200, label: "720p HD" };
    }
    if (isWifi) {
      return { width: 1920, height: 1080, frameRate: 30, minKbps: 1800, startKbps: 3000, maxKbps: 4200, label: "1080p ULTRA" };
    }
    return { width: 1280, height: 720, frameRate: 30, minKbps: 1500, startKbps: 2600, maxKbps: 3400, label: "720p+ HD" };
  }

  // Injects WebRTC SDP bandwidth directives so Chromium/Android WebView never throttles to 360 kbps
  function boostSdpVideoBitrate(sdpStr, customMaxKbps) {
    if (!sdpStr || typeof sdpStr !== "string") return sdpStr;
    const cfg = getHighBitrateScreenConfig();
    const maxKbps = Number(customMaxKbps) || cfg.maxKbps;
    const minKbps = cfg.minKbps;
    const startKbps = cfg.startKbps;

    const sections = sdpStr.split("m=");
    for (let i = 1; i < sections.length; i++) {
      if (!sections[i].startsWith("video ")) continue;
      let lines = sections[i].split("\r\n");

      // Replace or insert b=AS:<maxKbps> right after c=IN line
      lines = lines.filter((l) => !l.startsWith("b=AS:") && !l.startsWith("b=TIAS:"));
      const cIdx = lines.findIndex((l) => l.startsWith("c=IN "));
      const insertAt = cIdx >= 0 ? cIdx + 1 : 1;
      lines.splice(insertAt, 0, `b=AS:${maxKbps}`, `b=TIAS:${maxKbps * 1000}`);

      // Append x-google bitrate hints on video fmtp lines
      lines = lines.map((l) => {
        if (l.startsWith("a=fmtp:") && !l.includes("x-google-min-bitrate")) {
          return `${l};x-google-min-bitrate=${minKbps};x-google-start-bitrate=${startKbps};x-google-max-bitrate=${maxKbps}`;
        }
        return l;
      });
      sections[i] = lines.join("\r\n");
    }
    return sections.join("m=");
  }

  async function boostScreenShareSender(pc, videoTrack) {
    const cfg = getHighBitrateScreenConfig();
    try {
      if (videoTrack) {
        try { videoTrack.contentHint = "detail"; } catch (e) {}
        if (typeof videoTrack.applyConstraints === "function") {
          await videoTrack.applyConstraints({
            width: { min: 1280, ideal: cfg.width },
            height: { min: 720, ideal: cfg.height },
            frameRate: { ideal: cfg.frameRate, max: 60 }
          }).catch(() => {});
        }
      }

      if (window.TournyxNative?.applyHighQualityScreenSender) {
        await window.TournyxNative.applyHighQualityScreenSender(pc, videoTrack);
      } else if (pc && typeof pc.getSenders === "function") {
        for (const sender of pc.getSenders()) {
          if (!sender.track || sender.track.kind !== "video") continue;
          const params = sender.getParameters ? sender.getParameters() : {};
          if (!Array.isArray(params.encodings) || !params.encodings.length) params.encodings = [{}];
          params.encodings[0].maxBitrate = cfg.maxKbps * 1000;
          params.encodings[0].maxFramerate = cfg.frameRate;
          params.encodings[0].scaleResolutionDownBy = 1.0;
          params.encodings[0].priority = "high";
          params.encodings[0].networkPriority = "high";
          params.degradationPreference = "maintain-resolution";
          await sender.setParameters(params).catch(() => {});
        }
      }
    } catch (e) {}
    return cfg;
  }

  // =========================================================================
  // 2. ZERO-FLICKER 4-SOURCE UNION-MERGE PARTICIPANT REGISTRY
  //    Merges: (1) Local Self + (2) Active WebRTC PeerConnections +
  //            (3) Realtime Presence + (4) 60s DB Heartbeat Rows
  //    Result: An audible peer NEVER disappears or flickers out of the grid!
  // =========================================================================
  function mergeParticipants({ selfUser = null, peerConnections = null, presenceList = [], dbRows = [] } = {}) {
    const now = Date.now();
    const map = new Map();

    const upsert = (raw, sourcePriority) => {
      const email = normStr(raw?.email || raw?.user_email);
      if (!email) return;
      const prev = map.get(email) || {};
      peerGraceTimestamps.set(email, now);

      map.set(email, {
        email,
        ign: String(raw?.ign || raw?.username || prev.ign || email.split("@")[0] || "Player").trim(),
        avatar: String(raw?.avatar || prev.avatar || ""),
        role: String(raw?.role || prev.role || "PLAYER").toUpperCase(),
        is_muted: raw?.is_muted !== undefined ? Boolean(raw.is_muted) : Boolean(prev.is_muted),
        is_sharing: raw?.is_sharing !== undefined ? Boolean(raw.is_sharing) : Boolean(prev.is_sharing),
        is_self: Boolean(raw?.is_self || prev.is_self),
        connected_webrtc: Boolean(raw?.connected_webrtc || prev.connected_webrtc),
        priority: Math.max(prev.priority || 0, sourcePriority || 0)
      });
    };

    // Source 1: DB Heartbeat Rows (60s grace)
    (Array.isArray(dbRows) ? dbRows : []).forEach((r) => upsert(r, 1));

    // Source 2: Supabase Realtime Presence
    (Array.isArray(presenceList) ? presenceList : []).forEach((p) => upsert(p, 2));

    // Source 3: Active WebRTC PeerConnections (connected / completed / checking / recent disconnected)
    if (peerConnections) {
      const entries = peerConnections instanceof Map
        ? Array.from(peerConnections.entries())
        : Object.entries(peerConnections);

      for (const [peerKey, pcObj] of entries) {
        const pc = pcObj?.pc || pcObj;
        const ice = String(pc?.iceConnectionState || pc?.connectionState || "").toLowerCase();
        const email = normStr(pcObj?.email || peerKey);
        if (!email) continue;
        const isLive = ["connected", "completed", "checking", "new"].includes(ice);
        const withinGrace = ice === "disconnected" && (now - (peerGraceTimestamps.get(email) || 0) < GRACE_PEER_MS);
        if (isLive || withinGrace) {
          upsert({
            email,
            ign: pcObj?.ign || pcObj?.username,
            avatar: pcObj?.avatar,
            role: pcObj?.role,
            connected_webrtc: true
          }, 3);
        }
      }
    }

    // Source 4: Local Self (always pinned first when in room)
    if (selfUser?.email) {
      upsert({
        email: selfUser.email,
        ign: selfUser.ign || selfUser.username || "You",
        avatar: selfUser.avatar || "",
        role: selfUser.role || "PLAYER",
        is_muted: Boolean(selfUser.is_muted),
        is_sharing: Boolean(selfUser.is_sharing),
        is_self: true,
        connected_webrtc: true
      }, 4);
    }

    const merged = Array.from(map.values()).sort((a, b) => {
      if (a.is_self && !b.is_self) return -1;
      if (!a.is_self && b.is_self) return 1;
      if (a.is_sharing && !b.is_sharing) return -1;
      if (!a.is_sharing && b.is_sharing) return 1;
      return a.ign.localeCompare(b.ign);
    });

    lastMergedParticipants = merged;
    return merged;
  }

  // =========================================================================
  // 3. SERVER HEARTBEAT + CLAN PUSH NOTIFIER + ATOMIC CHALLENGE ACTION HELPER
  // =========================================================================
  async function syncRoomHeartbeat(ctx) {
    const sb = ensureSupabaseClient();
    if (!sb || !ctx?.roomId || !ctx?.userEmail) return null;
    try {
      const { data } = await sb.rpc("tx_voice_participant_heartbeat", {
        p_room_id: String(ctx.roomId),
        p_clan_id: String(ctx.clanId || ""),
        p_clan_name: String(ctx.clanName || "Tournyx Clan"),
        p_room_name: String(ctx.roomName || "Scrim Comms #1"),
        p_user_email: normStr(ctx.userEmail),
        p_ign: String(ctx.ign || "Player"),
        p_avatar: String(ctx.avatar || ""),
        p_role: String(ctx.role || "PLAYER"),
        p_is_muted: Boolean(ctx.isMuted),
        p_is_sharing: Boolean(ctx.isSharing)
      });
      if (data?.ok) {
        window.dispatchEvent(new CustomEvent("tournyx:voice-participants-sync", { detail: data }));
      }
      return data;
    } catch (e) {
      return null;
    }
  }

  function startRoomHeartbeat(ctx) {
    stopRoomHeartbeat(false);
    activeRoomContext = Object.assign({}, ctx || {});
    try {
      localStorage.setItem(ACTIVE_VOICE_STORAGE_KEY, JSON.stringify({
        roomId: activeRoomContext.roomId,
        clanId: activeRoomContext.clanId,
        clanName: activeRoomContext.clanName,
        roomName: activeRoomContext.roomName,
        startedAt: Date.now()
      }));
    } catch (e) {}

    syncRoomHeartbeat(activeRoomContext);
    // 14s heartbeat paired with 60s server grace window = 4 missed beats tolerated cleanly
    heartbeatTimer = setInterval(() => {
      if (activeRoomContext?.roomId) syncRoomHeartbeat(activeRoomContext);
    }, 14000);
  }

  function updateActiveRoomContext(patch) {
    if (!activeRoomContext) return;
    activeRoomContext = Object.assign({}, activeRoomContext, patch || {});
    syncRoomHeartbeat(activeRoomContext);
  }

  async function stopRoomHeartbeat(sendLeaveRpc = true, disband = false) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
    const prev = activeRoomContext;
    activeRoomContext = null;
    peerGraceTimestamps.clear();
    lastMergedParticipants = [];
    try { localStorage.removeItem(ACTIVE_VOICE_STORAGE_KEY); } catch (e) {}

    if (sendLeaveRpc && prev?.roomId && prev?.userEmail) {
      const sb = ensureSupabaseClient();
      if (sb) {
        try {
          await sb.rpc("tx_voice_room_leave", {
            p_room_id: String(prev.roomId),
            p_user_email: normStr(prev.userEmail),
            p_disband: Boolean(disband)
          });
        } catch (e) {}
      }
    }
  }

  // Sends OneSignal App/Web Push to every clanmate when a Voice Room opens
  async function notifyClanMembers({ clanId, clanName, roomId, roomName, hostEmail, hostIgn }) {
    const sb = ensureSupabaseClient();
    if (!sb || !clanId) return { ok: false, notified: 0 };
    try {
      const { data: tRes } = await sb.rpc("tx_voice_get_clan_notify_targets", {
        p_clan_id: String(clanId),
        p_exclude_email: normStr(hostEmail)
      });
      const targets = Array.isArray(tRes?.emails) ? tRes.emails : [];
      if (!targets.length) return { ok: true, notified: 0 };

      const joinUrl = `${PUBLIC_ORIGIN}/clans.html?join_voice=${encodeURIComponent(String(roomId || ""))}`;
      await sb.functions.invoke("tournyx-push-notify", {
        body: {
          target_emails: targets,
          heading: `🎙️ ${clanName || "Clan"} Voice Room LIVE!`,
          content: `${hostIgn || "Squadmate"} started "${roomName || "Scrim Comms"}" — tap to join HD voice now!`,
          url: joinUrl
        }
      });
      return { ok: true, notified: targets.length };
    } catch (e) {
      return { ok: false, notified: 0 };
    }
  }

  // Atomic Clan Challenge Action (Fixes Cancel / Postpone / Finish / Accept / Decline on Web & App!)
  async function runChallengeAction({ challengeId, action, newSchedule = "", winnerClan = "", reason = "" }) {
    const sb = ensureSupabaseClient();
    const user = getCurrentUser();
    if (!sb || !user?.email) return { ok: false, error: "Sign in required." };
    try {
      const { data, error } = await sb.rpc("tx_clan_challenge_action", {
        p_challenge_id: String(challengeId || ""),
        p_actor_email: normStr(user.email),
        p_action: String(action || "").toUpperCase(),
        p_new_schedule: String(newSchedule || ""),
        p_winner_clan: String(winnerClan || ""),
        p_reason: String(reason || "")
      });
      if (error) return { ok: false, error: error.message || "Could not update challenge." };
      return data || { ok: false, error: "Unexpected response." };
    } catch (err) {
      return { ok: false, error: err?.message || "Network error updating challenge." };
    }
  }

  // =========================================================================
  // 4. GLOBAL CROSS-PAGE LIVE VOICE ROOM ALERT BANNER (WEB + APP)
  // =========================================================================
  function getSeenAlertIds() {
    try { return JSON.parse(sessionStorage.getItem(SEEN_ALERT_KEY) || "{}"); } catch (e) { return {}; }
  }

  function markAlertSeen(roomId) {
    try {
      const seen = getSeenAlertIds();
      seen[String(roomId)] = Date.now();
      sessionStorage.setItem(SEEN_ALERT_KEY, JSON.stringify(seen));
    } catch (e) {}
  }

  function navigateToVoiceRoom(roomId) {
    const dest = roomId ? `clans.html?join_voice=${encodeURIComponent(roomId)}` : "clans.html?tab=voice";
    if (window.TournyxNative?.navigate) {
      window.TournyxNative.navigate(dest);
    } else {
      window.location.href = dest;
    }
  }

  function showWebCrossPageVoiceBanner(roomInfo) {
    if (localStorage.getItem("tournyx_dnd") === "true") return;
    if (activeRoomContext?.roomId && activeRoomContext.roomId === roomInfo.roomId) return;

    // Inside app-shell.html, forward cleanly to the shell's top-level native alert banner!
    if (isInDedicatedShell() && window.TournyxNative?.notifyClanVoiceRoom) {
      window.TournyxNative.notifyClanVoiceRoom(roomInfo);
      return;
    }

    // Website / Standalone Browser Obsidian Liquid Glass Alert Banner
    let banner = document.getElementById("tx-web-voice-live-banner");
    if (!banner) {
      banner = document.createElement("div");
      banner.id = "tx-web-voice-live-banner";
      banner.style.cssText = [
        "position:fixed;top:14px;left:50%;transform:translate3d(-50%,-150%,0);z-index:9800;",
        "width:min(calc(100vw - 24px),440px);padding:11px 12px;border-radius:18px;",
        "background:linear-gradient(145deg,rgba(14,24,36,0.96),rgba(9,11,22,0.98));",
        "border:1px solid rgba(16,185,129,0.55);box-shadow:0 18px 44px rgba(0,0,0,0.88);",
        "display:flex;align-items:center;justify-content:space-between;gap:10px;",
        "transition:transform 0.3s cubic-bezier(0.22,1.25,0.36,1),opacity 0.2s ease;opacity:0;"
      ].join("");
      document.body.appendChild(banner);
    }

    const cntLabel = Number(roomInfo.memberCount || 1);
    banner.innerHTML = `
      <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;">
        <div style="width:38px;height:38px;border-radius:12px;background:rgba(16,185,129,0.18);border:1px solid rgba(16,185,129,0.48);color:#10B981;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
          <i class="fa-solid fa-headset"></i>
        </div>
        <div style="min-width:0;">
          <div style="font-family:'JetBrains Mono',monospace;font-size:9.5px;font-weight:900;color:#10B981;text-transform:uppercase;">
            ● ${escapeHtml(roomInfo.clanName || "CLAN VOICE")} • ${cntLabel} IN ROOM
          </div>
          <div style="font-size:13px;font-weight:800;color:#FFFFFF;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
            ${escapeHtml(roomInfo.roomName || "Scrim Comms")} (${escapeHtml(roomInfo.hostIgn || "Squadmate")})
          </div>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
        <button id="txWebVoiceJoinBtn" type="button" style="min-height:36px;padding:0 14px;border-radius:11px;border:none;background:linear-gradient(135deg,#10B981,#0EA5E9);color:#050508;font-weight:900;font-size:11px;cursor:pointer;">JOIN</button>
        <button id="txWebVoiceDismissBtn" type="button" aria-label="Dismiss" style="width:32px;height:32px;border-radius:10px;border:1px solid rgba(255,255,255,0.14);background:rgba(255,255,255,0.06);color:#94A3B8;cursor:pointer;"><i class="fa-solid fa-xmark"></i></button>
      </div>
    `;

    banner.querySelector("#txWebVoiceJoinBtn")?.addEventListener("click", () => {
      clearTimeout(webBannerHideTimer);
      banner.style.transform = "translate3d(-50%,-150%,0)";
      banner.style.opacity = "0";
      navigateToVoiceRoom(roomInfo.roomId);
    });
    banner.querySelector("#txWebVoiceDismissBtn")?.addEventListener("click", () => {
      clearTimeout(webBannerHideTimer);
      banner.style.transform = "translate3d(-50%,-150%,0)";
      banner.style.opacity = "0";
    });

    requestAnimationFrame(() => {
      banner.style.transform = "translate3d(-50%,0,0)";
      banner.style.opacity = "1";
    });

    clearTimeout(webBannerHideTimer);
    webBannerHideTimer = setTimeout(() => {
      banner.style.transform = "translate3d(-50%,-150%,0)";
      banner.style.opacity = "0";
    }, 12000);
  }

  function handleIncomingLiveRoom(row) {
    const user = getCurrentUser();
    if (!user || !row || !row.id) return;
    if (row.is_active === false) return;
    const myEmail = normStr(user.email);
    if (normStr(row.host_email) === myEmail) return;

    const myClans = getUserClanIds(user);
    if (myClans.size > 0 && row.clan_id && !myClans.has(String(row.clan_id).trim())) return;

    const seen = getSeenAlertIds();
    const lastSeen = Number(seen[String(row.id)] || 0);
    if (Date.now() - lastSeen < 5 * 60 * 1000) return;

    markAlertSeen(row.id);
    showWebCrossPageVoiceBanner({
      roomId: String(row.id),
      clanId: String(row.clan_id || ""),
      clanName: String(row.clan_name || "Your Clan"),
      roomName: String(row.room_name || "Scrim Comms #1"),
      hostIgn: String(row.host_ign || "Squadmate"),
      memberCount: Number(row.active_count || 1)
    });
  }

  async function pollActiveClanVoiceRooms() {
    if (document.hidden || !navigator.onLine) return;
    const user = getCurrentUser();
    const sb = ensureSupabaseClient();
    if (!user || !sb) return;

    const myClans = Array.from(getUserClanIds(user));
    if (!myClans.length) return;

    try {
      const cutoff = new Date(Date.now() - 120000).toISOString();
      const { data } = await sb
        .from("clan_voice_rooms")
        .select("id, clan_id, clan_name, room_name, host_email, host_ign, active_count, is_active, updated_at")
        .in("clan_id", myClans)
        .eq("is_active", true)
        .gte("updated_at", cutoff)
        .order("updated_at", { ascending: false })
        .limit(3);

      if (Array.isArray(data) && data.length) {
        handleIncomingLiveRoom(data[0]);
      }
    } catch (e) {}
  }

  function initGlobalVoiceListener() {
    const page = getCurrentPageFile();
    if (page === "login.html") return;
    const user = getCurrentUser();
    const sb = ensureSupabaseClient();
    if (!user || !sb) return;

    // Inside app-shell.html, the shell already runs the single master Realtime monitor on non-clans tabs!
    if (isInDedicatedShell() && page !== "clans.html") return;

    try {
      if (globalVoiceChannel) { try { sb.removeChannel(globalVoiceChannel); } catch (e) {} }
      globalVoiceChannel = sb.channel(`tx-voice-watch-${normStr(user.email)}`)
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "clan_voice_rooms" }, (payload) => {
          handleIncomingLiveRoom(payload?.new);
        })
        .subscribe();
    } catch (e) {}

    // Lightweight fallback poll every 25s in case WebSocket briefly sleeps
    clearInterval(globalVoicePollTimer);
    globalVoicePollTimer = setInterval(pollActiveClanVoiceRooms, 25000);
    setTimeout(pollActiveClanVoiceRooms, 2500);
  }

  // Expose Public API for clans.html & All Pages
  window.TournyxVoice = {
    version: "11.3.0",
    getHighBitrateScreenConfig,
    boostSdpVideoBitrate,
    boostScreenShareSender,
    mergeParticipants,
    getAccurateCount: () => lastMergedParticipants.length,
    getMergedParticipants: () => lastMergedParticipants.slice(),
    startRoomHeartbeat,
    updateActiveRoomContext,
    stopRoomHeartbeat,
    notifyClanMembers,
    runChallengeAction,
    showVoiceBanner: showWebCrossPageVoiceBanner,
    navigateToVoiceRoom
  };

  window.addEventListener("pagehide", () => {
    clearInterval(globalVoicePollTimer);
    clearTimeout(webBannerHideTimer);
    if (globalVoiceChannel && voiceSbClient) {
      try { voiceSbClient.removeChannel(globalVoiceChannel); } catch (e) {}
    }
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initGlobalVoiceListener);
  } else {
    initGlobalVoiceListener();
  }
})();
