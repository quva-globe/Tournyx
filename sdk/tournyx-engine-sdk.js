/**
 * Tournyx Engine 3.0 — Global B2B Embeddable Player System SDK (v3.0.0)
 * Zero dependencies • Shadow DOM isolated • Inline SVG 5-Stat Radar
 * Usage:
 *   <script src="https://tournyx.in/sdk/tournyx-engine-sdk.js" defer></script>
 *   <tournyx-system-hud api-key="tx_pub_demo_global_v3" player-id="player_01" username="Shadow" role="Rusher" theme="monarch-cyan"></tournyx-system-hud>
 */
(() => {
  "use strict";

  if (customElements.get("tournyx-system-hud")) return;

  const DEFAULT_SUPABASE_URL = "https://zuatrwfrejnwfnldqqgy.supabase.co";
  const DEFAULT_SUPABASE_ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp1YXRyd2ZyZWpud2ZubGRxcWd5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQwNDE5NjEsImV4cCI6MjA5OTYxNzk2MX0.zcJO4Es-DnuUKR-L_Eu44xIwmz4PxsFVCgs-t492t1g";

  const THEMES = {
    "monarch-cyan": {
      bg: "linear-gradient(155deg, #0F1428 0%, #070912 100%)",
      accent: "#00F0FF",
      secondary: "#8B5CF6",
      border: "rgba(0, 240, 255, 0.34)",
      polyFill: "rgba(0, 240, 255, 0.24)"
    },
    "crimson-apex": {
      bg: "linear-gradient(155deg, #1E0D16 0%, #0A070D 100%)",
      accent: "#FB7185",
      secondary: "#F59E0B",
      border: "rgba(244, 63, 94, 0.42)",
      polyFill: "rgba(244, 63, 94, 0.24)"
    },
    "minimal-pro": {
      bg: "linear-gradient(155deg, #121520 0%, #0A0C12 100%)",
      accent: "#38BDF8",
      secondary: "#10B981",
      border: "rgba(148, 163, 184, 0.28)",
      polyFill: "rgba(56, 189, 248, 0.22)"
    }
  };

  function esc(str) {
    return String(str ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function buildSvgRadar(stats, theme) {
    const cx = 115;
    const cy = 104;
    const maxR = 68;
    const axes = [
      { key: "lethality", label: "LETH" },
      { key: "perception", label: "PERC" },
      { key: "endurance", label: "ENDU" },
      { key: "agility", label: "AGIL" },
      { key: "tactics", label: "TACT" }
    ];

    const pt = (idx, ratio) => {
      const rad = ((-90 + idx * 72) * Math.PI) / 180;
      return [cx + maxR * ratio * Math.cos(rad), cy + maxR * ratio * Math.sin(rad)];
    };

    const rings = [0.25, 0.5, 0.75, 1].map((r) => {
      const pts = axes.map((_, i) => pt(i, r).map((v) => v.toFixed(1)).join(",")).join(" ");
      return `<polygon points="${pts}" fill="none" stroke="${theme.secondary}" stroke-opacity="0.32" stroke-width="1"/>`;
    }).join("");

    const spokes = axes.map((_, i) => {
      const [x, y] = pt(i, 1);
      return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${theme.secondary}" stroke-opacity="0.36" stroke-width="1"/>`;
    }).join("");

    const dataPts = axes.map((a, i) => {
      const val = Math.max(10, Math.min(100, Number(stats?.[a.key]) || 40)) / 100;
      return pt(i, val);
    });

    const polyStr = dataPts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
    const dots = dataPts.map((p) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.4" fill="#FFFFFF" stroke="${theme.accent}" stroke-width="1.8"/>`).join("");

    const labels = axes.map((a, i) => {
      const [x, y] = pt(i, 1.24);
      const val = Math.round(Number(stats?.[a.key]) || 40);
      return `<text x="${x.toFixed(1)}" y="${(y + 3).toFixed(1)}" text-anchor="middle" fill="#CBD5E1" font-family="monospace" font-size="9" font-weight="700">${a.label} ${val}</text>`;
    }).join("");

    return `
      <svg viewBox="0 0 230 208" width="100%" style="max-width:250px;display:block;margin:0 auto;">
        ${rings}
        ${spokes}
        <polygon points="${polyStr}" fill="${theme.polyFill}" stroke="${theme.accent}" stroke-width="2.2"/>
        ${dots}
        ${labels}
      </svg>
    `;
  }

  class TournyxSystemHud extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: "open" });
      this.state = {
        loading: true,
        error: "",
        sdkMeta: null,
        profile: null,
        stats: { lethality: 42, perception: 40, endurance: 45, agility: 41, tactics: 44 },
        tasks: [],
        toast: ""
      };
    }

    static get observedAttributes() {
      return ["api-key", "player-id", "username", "game", "role", "theme", "endpoint"];
    }

    connectedCallback() {
      this.render();
      this.boot();
    }

    get cfg() {
      return {
        apiKey: (this.getAttribute("api-key") || "").trim(),
        playerId: (this.getAttribute("player-id") || "guest_hunter").trim().toLowerCase(),
        username: (this.getAttribute("username") || "Hunter").trim(),
        game: (this.getAttribute("game") || "Free Fire MAX").trim(),
        role: (this.getAttribute("role") || "Rusher").trim(),
        themeKey: THEMES[this.getAttribute("theme")] ? this.getAttribute("theme") : "monarch-cyan",
        endpoint: (this.getAttribute("endpoint") || "").trim().replace(/\/+$/, "")
      };
    }

    async callRpcDirect(fnName, params) {
      const resp = await fetch(`${DEFAULT_SUPABASE_URL}/rest/v1/rpc/${fnName}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": DEFAULT_SUPABASE_ANON,
          "Authorization": `Bearer ${DEFAULT_SUPABASE_ANON}`
        },
        body: JSON.stringify(params)
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok) return { ok: false, error: data?.message || "SDK request failed." };
      return data;
    }

    async callSdk(path, rpcName, rpcParams, workerPayload) {
      const { endpoint, apiKey } = this.cfg;
      if (endpoint && endpoint.startsWith("http")) {
        const resp = await fetch(`${endpoint}/sdk${path}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-tournyx-api-key": apiKey
          },
          body: JSON.stringify(workerPayload)
        });
        return await resp.json();
      }
      return this.callRpcDirect(rpcName, rpcParams);
    }

    scopedKey() {
      const tid = this.state.sdkMeta?.tenant_id || "global_demo_partner";
      return `${tid}:${this.cfg.playerId}`;
    }

    flashToast(msg) {
      this.state.toast = msg;
      this.render();
      clearTimeout(this._toastT);
      this._toastT = setTimeout(() => {
        this.state.toast = "";
        this.render();
      }, 3200);
    }

    async boot() {
      const { apiKey, playerId, username, game, role, endpoint } = this.cfg;
      this.state.loading = true;
      this.state.error = "";
      this.render();

      try {
        if (!endpoint) {
          const val = await this.callRpcDirect("tx_sdk_validate_key", {
            p_api_key: apiKey,
            p_origin: window.location.origin || "*"
          });
          if (!val?.ok) {
            this.state.loading = false;
            this.state.error = val?.error || "Invalid Tournyx SDK API Key.";
            this.render();
            return;
          }
          this.state.sdkMeta = val;
        }

        const key = this.scopedKey();
        const tid = this.state.sdkMeta?.tenant_id || "global_demo_partner";
        const res = await this.callSdk(
          "/bootstrap",
          "tx_engine_bootstrap",
          { p_player_key: key, p_username: username, p_game: game, p_role: role, p_tenant_id: tid },
          { player_id: playerId, username, game, role }
        );

        if (!res?.ok) {
          this.state.loading = false;
          this.state.error = res?.error || "Could not initialize Player System.";
          this.render();
          return;
        }

        if (res.sdk) this.state.sdkMeta = res.sdk;
        this.state.profile = res.profile;
        this.state.stats = res.stats || this.state.stats;
        this.state.tasks = Array.isArray(res.tasks) ? res.tasks.slice(0, 3) : [];
        this.state.loading = false;
        this.render();
      } catch (e) {
        this.state.loading = false;
        this.state.error = "Network unreachable. Check your internet connection.";
        this.render();
      }
    }

    async switchRole(newRole) {
      const res = await this.callSdk(
        "/role",
        "tx_engine_switch_role",
        { p_player_key: this.scopedKey(), p_new_role: newRole },
        { player_id: this.cfg.playerId, role: newRole }
      );
      if (!res?.ok) { this.flashToast(res?.error || "Role switch failed."); return; }
      if (this.state.profile) this.state.profile.active_role = res.active_role || newRole;
      this.state.tasks = Array.isArray(res.tasks) ? res.tasks.slice(0, 3) : [];
      this.flashToast(`Role shifted to ${newRole}!`);
    }

    async claimTask(taskId) {
      const res = await this.callSdk(
        "/claim",
        "tx_engine_claim_task",
        { p_player_key: this.scopedKey(), p_task_id: taskId },
        { player_id: this.cfg.playerId, task_id: taskId }
      );
      if (!res?.ok) { this.flashToast(res?.error || "Could not claim directive."); return; }
      this.state.tasks = this.state.tasks.filter((t) => t.id !== taskId);
      if (res.profile) this.state.profile = res.profile;
      this.flashToast(`+${res.xp_reward} System XP claimed!`);
    }

    async submitQuickMatch(kills, damage, won) {
      const res = await this.callSdk(
        "/score",
        "tx_engine_process_telemetry",
        {
          p_player_key: this.scopedKey(),
          p_game: this.cfg.game,
          p_won: won,
          p_placement: won ? 1 : 5,
          p_kills: kills,
          p_headshots: Math.min(kills, Math.round(kills * 0.45)),
          p_damage: damage,
          p_accuracy: 38,
          p_first_shot_pct: 40,
          p_survival_sec: 720,
          p_gloo_avg_ms: 410,
          p_assists: 2,
          p_revives: 1,
          p_source_ip: "global_sdk",
          p_bypass_cooldown: true
        },
        {
          player_id: this.cfg.playerId,
          game: this.cfg.game,
          won,
          placement: won ? 1 : 5,
          kills,
          headshots: Math.min(kills, Math.round(kills * 0.45)),
          damage,
          accuracy: 38,
          survival_sec: 720,
          gloo_avg_ms: 410,
          demo_mode: true
        }
      );
      if (!res?.ok) { this.flashToast(res?.error || "Match log blocked."); return; }
      if (res.profile) this.state.profile = res.profile;
      await this.boot();
      this.flashToast(`+${res.xp_awarded} XP • Power Level ${res.power_level}!`);
    }

    render() {
      const theme = THEMES[this.cfg.themeKey];
      const { loading, error, profile, stats, tasks, sdkMeta, toast } = this.state;
      const showBadge = sdkMeta?.features?.show_tournyx_badge !== false;
      const roles = ["Rusher", "Sniper", "Support", "IGL"];

      this.shadowRoot.innerHTML = `
        <style>
          :host { display: block; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #F8FAFC; }
          * { box-sizing: border-box; margin: 0; padding: 0; }
          .shell {
            background: ${theme.bg};
            border: 1.5px solid ${theme.border};
            border-radius: 22px;
            padding: 18px;
            box-shadow: 0 20px 44px rgba(0,0,0,0.65);
            max-width: 440px;
            width: 100%;
          }
          .head { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 14px; }
          .rank-pill {
            padding: 4px 10px; border-radius: 999px; font-size: 10px; font-weight: 900; letter-spacing: 0.08em;
            background: rgba(0, 240, 255, 0.14); border: 1px solid ${theme.accent}; color: ${theme.accent}; font-family: monospace;
          }
          .name { font-size: 16px; font-weight: 900; color: #FFFFFF; letter-spacing: 0.04em; }
          .meta { font-size: 11px; color: #94A3B8; font-family: monospace; margin-top: 2px; }
          .pl-box {
            display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 12px;
          }
          .kpi {
            background: rgba(5,7,14,0.72); border: 1px solid rgba(255,255,255,0.08);
            border-radius: 14px; padding: 10px; text-align: center;
          }
          .kpi-lbl { font-size: 9px; color: #94A3B8; font-family: monospace; text-transform: uppercase; display: block; }
          .kpi-val { font-size: 18px; font-weight: 900; color: ${theme.accent}; font-family: monospace; }
          .roles { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin: 12px 0; }
          .rbtn {
            padding: 7px 4px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.12);
            background: rgba(255,255,255,0.04); color: #CBD5E1; font-size: 10.5px; font-weight: 800; cursor: pointer;
          }
          .rbtn.active { border-color: ${theme.accent}; background: rgba(0,240,255,0.16); color: #FFFFFF; }
          .task {
            background: rgba(5,7,14,0.72); border: 1px solid rgba(255,255,255,0.08); border-radius: 12px;
            padding: 10px; display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 7px;
          }
          .t-title { font-size: 12px; font-weight: 700; color: #FFFFFF; }
          .t-sub { font-size: 10px; color: #94A3B8; font-family: monospace; margin-top: 2px; }
          .cbtn {
            border: none; border-radius: 9px; padding: 7px 11px; font-size: 10px; font-weight: 900;
            background: linear-gradient(135deg, ${theme.accent}, ${theme.secondary}); color: #050508; cursor: pointer; flex-shrink: 0;
          }
          .locked {
            margin-top: 10px; padding: 10px 12px; border-radius: 14px;
            background: rgba(139, 92, 246, 0.12); border: 1px dashed rgba(139, 92, 246, 0.50);
            display: flex; align-items: center; justify-content: space-between; gap: 8px;
          }
          .locked-txt { font-size: 10.5px; color: #E2E8F0; line-height: 1.35; }
          .locked-cta {
            text-decoration: none; padding: 7px 10px; border-radius: 9px; font-size: 10px; font-weight: 900;
            background: #FFFFFF; color: #050508; white-space: nowrap;
          }
          .foot {
            margin-top: 12px; padding-top: 10px; border-top: 1px solid rgba(255,255,255,0.08);
            display: flex; justify-content: space-between; align-items: center; font-size: 10px; color: #94A3B8; font-family: monospace;
          }
          .foot a { color: ${theme.accent}; text-decoration: none; font-weight: 800; }
          .toast {
            margin-bottom: 10px; padding: 8px 10px; border-radius: 10px; font-size: 11px; font-family: monospace;
            background: rgba(16, 185, 129, 0.16); border: 1px solid rgba(16, 185, 129, 0.55); color: #34D399;
          }
          .err {
            padding: 14px; border-radius: 14px; background: rgba(244,63,94,0.14); border: 1px solid rgba(244,63,94,0.5);
            color: #FDA4AF; font-size: 12px; font-family: monospace; text-align: center;
          }
          .quick-row { display: flex; gap: 6px; margin-top: 8px; }
          .qbtn {
            flex: 1; padding: 8px; border-radius: 10px; border: 1px solid ${theme.border};
            background: rgba(0,240,255,0.08); color: #FFFFFF; font-size: 10.5px; font-weight: 800; cursor: pointer;
          }
        </style>
        <div class="shell">
          ${loading ? `<div style="padding:36px 10px;text-align:center;font-family:monospace;font-size:12px;color:${theme.accent};">INITIALIZING TOURNYX PLAYER SYSTEM...</div>` :
            error ? `<div class="err">⚠ ${esc(error)}</div>` : `
            ${toast ? `<div class="toast">⚡ ${esc(toast)}</div>` : ""}
            <div class="head">
              <div>
                <div class="name">${esc(profile?.username || "HUNTER")}</div>
                <div class="meta">LVL ${profile?.level || 1} • ${esc(profile?.active_role || "Rusher")} • ${esc(sdkMeta?.partner_name || "Global SDK")}</div>
              </div>
              <span class="rank-pill">${esc(profile?.hunter_rank || "C-RANK")}</span>
            </div>

            <div class="pl-box">
              <div class="kpi"><span class="kpi-lbl">Power Level</span><span class="kpi-val">${Number(profile?.power_level || 1000).toLocaleString()}</span></div>
              <div class="kpi"><span class="kpi-lbl">System XP</span><span class="kpi-val" style="color:#C4B5FD;">${Number(profile?.xp || 0).toLocaleString()}</span></div>
            </div>

            ${buildSvgRadar(stats, theme)}

            <div class="roles">
              ${roles.map((r) => `<button type="button" class="rbtn ${profile?.active_role === r ? "active" : ""}" data-role="${r}">${r}</button>`).join("")}
            </div>

            <div>
              ${tasks.length ? tasks.map((t) => `
                <div class="task">
                  <div>
                    <div class="t-title">${esc(t.title)}</div>
                    <div class="t-sub">${esc(t.task_type)} • +${t.xp_reward} XP</div>
                  </div>
                  <button type="button" class="cbtn" data-claim="${esc(t.id)}">CLAIM</button>
                </div>
              `).join("") : `<div class="task"><div class="t-sub">All daily directives cleared! Log a match or switch role.</div></div>`}
            </div>

            <div class="quick-row">
              <button type="button" class="qbtn" id="txQuickWinBtn">+ Log Win (8 Kills)</button>
              <button type="button" class="qbtn" id="txQuickMatchBtn">+ Log Scrim (4 Kills)</button>
            </div>

            <div class="locked">
              <div class="locked-txt"><strong>Unlock Live Game Overlay &amp; AI Voice Coach</strong><br/>Float HUD over Free Fire, BGMI &amp; Valorant.</div>
              <a class="locked-cta" href="https://tournyx.in/engine.html" target="_blank" rel="noopener">Get App ↗</a>
            </div>

            ${showBadge ? `
              <div class="foot">
                <span>GLOBAL PLUGIN • ${esc(sdkMeta?.plan_tier || "FREE")}</span>
                <a href="https://tournyx.in" target="_blank" rel="noopener">Powered by TOURNYX.IN</a>
              </div>
            ` : ""}
          `}
        </div>
      `;

      this.shadowRoot.querySelectorAll("[data-role]").forEach((btn) => {
        btn.addEventListener("click", () => this.switchRole(btn.dataset.role));
      });
      this.shadowRoot.querySelectorAll("[data-claim]").forEach((btn) => {
        btn.addEventListener("click", () => this.claimTask(btn.dataset.claim));
      });
      this.shadowRoot.getElementById("txQuickWinBtn")?.addEventListener("click", () => this.submitQuickMatch(8, 2450, true));
      this.shadowRoot.getElementById("txQuickMatchBtn")?.addEventListener("click", () => this.submitQuickMatch(4, 1300, false));
    }
  }

  customElements.define("tournyx-system-hud", TournyxSystemHud);
})();
