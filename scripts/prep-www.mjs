#!/usr/bin/env node
/**
 * Tournyx Esports — Cross-Platform Native Bundle Compiler (v13.1.0)
 * Compiles local zero-lag www/ bundle for Capacitor 8 (Android 16 / iOS 26 SPM) & Tauri 2 (Windows / macOS).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");
const WWW = path.join(ROOT, "www");
const VENDOR = path.join(WWW, "vendor");
const require = createRequire(import.meta.url);

// Web-only files that must NEVER be bundled into Capacitor/Tauri native packages
const BLOCKED_ROOT_FILES = new Set([
  "sw.js",
  "service-worker.js",
  "app-redirect.js",
  "OneSignalSDKWorker.js",
  "OneSignalSDKUpdaterWorker.js",
  "OneSignalSDK.sw.js",
  "ads.txt",
  "robots.txt",
  "sitemap.xml",
  "CNAME",
  "package.json",
  "package-lock.json",
  "capacitor.config.json",
  "tsconfig.json"
]);

const ALLOWED_STATIC_EXTS = new Set([
  ".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".ico",
  ".json", ".woff", ".woff2", ".ttf", ".otf", ".mp3", ".wav", ".ogg", ".webm", ".mp4"
]);

const STATIC_DIRS_TO_COPY = [
  "js",
  "styles",
  "assets",
  "images",
  "img",
  "icons",
  "audio",
  "sounds",
  "fonts",
  "media"
];

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function copyFileSafe(src, dest) {
  if (!fs.existsSync(src)) return false;
  ensureDir(path.dirname(dest));
  fs.copyFileSync(src, dest);
  return true;
}

function copyDirFiltered(srcDir, destDir) {
  if (!fs.existsSync(srcDir) || !fs.statSync(srcDir).isDirectory()) return 0;
  let copied = 0;
  ensureDir(destDir);
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copied += copyDirFiltered(srcPath, destPath);
    } else if (entry.isFile()) {
      const lower = entry.name.toLowerCase();
      if (BLOCKED_ROOT_FILES.has(entry.name) || lower === "sw.js" || lower === "app-redirect.js") continue;
      fs.copyFileSync(srcPath, destPath);
      copied++;
    }
  }
  return copied;
}

function toPosix(p) {
  return p.split(path.sep).join("/");
}

/**
 * Inserts a snippet immediately before the LAST occurrence of </head> or </body>.
 * Prevents breaking inline JavaScript strings such as doc.write("</body></html>") in redeem.html!
 */
function insertBeforeLastTag(html, closingTagLower, snippet) {
  const idx = html.toLowerCase().lastIndexOf(closingTagLower);
  if (idx === -1) return `${html}\n${snippet}`;
  return `${html.slice(0, idx)}${snippet}\n${html.slice(idx)}`;
}

// =========================================================================
// 1. LOCAL VENDOR ASSETS (FontAwesome 6, Supabase v2, HLS.js, Core Styles)
// =========================================================================
function copyLocalVendorAssets() {
  ensureDir(VENDOR);

  const faRoot = path.join(ROOT, "node_modules", "@fortawesome", "fontawesome-free");
  if (fs.existsSync(faRoot)) {
    copyDirFiltered(path.join(faRoot, "css"), path.join(VENDOR, "fa", "css"));
    copyDirFiltered(path.join(faRoot, "webfonts"), path.join(VENDOR, "fa", "webfonts"));
  } else {
    console.warn("[prep-www] Warning: @fortawesome/fontawesome-free not found in node_modules.");
  }

  const sbCandidates = [
    path.join(ROOT, "node_modules", "@supabase", "supabase-js", "dist", "umd", "supabase.js"),
    path.join(ROOT, "node_modules", "@supabase", "supabase-js", "dist", "umd", "supabase.min.js")
  ];
  const sbSrc = sbCandidates.find((p) => fs.existsSync(p));
  if (sbSrc) {
    copyFileSafe(sbSrc, path.join(VENDOR, "supabase.js"));
  } else {
    console.warn("[prep-www] Warning: @supabase/supabase-js UMD bundle not found in node_modules.");
  }

  const hlsCandidates = [
    path.join(ROOT, "node_modules", "hls.js", "dist", "hls.min.js"),
    path.join(ROOT, "node_modules", "hls.js", "dist", "hls.js")
  ];
  const hlsSrc = hlsCandidates.find((p) => fs.existsSync(p));
  if (hlsSrc) {
    copyFileSafe(hlsSrc, path.join(VENDOR, "hls.min.js"));
  }

  const themeSrc = path.join(ROOT, "styles", "tournyx-theme.css");
  const shellCssSrc = path.join(ROOT, "styles", "native-app-shell.css");

  if (fs.existsSync(themeSrc)) {
    copyFileSafe(themeSrc, path.join(VENDOR, "tournyx-theme.css"));
    copyFileSafe(themeSrc, path.join(WWW, "styles", "tournyx-theme.css"));
  } else {
    fs.writeFileSync(path.join(VENDOR, "tournyx-theme.css"), "/* Tournyx Theme Placeholder */\n", "utf8");
    ensureDir(path.join(WWW, "styles"));
    fs.writeFileSync(path.join(WWW, "styles", "tournyx-theme.css"), "/* Tournyx Theme Placeholder */\n", "utf8");
  }

  if (!fs.existsSync(shellCssSrc)) {
    throw new Error("Missing required stylesheet: styles/native-app-shell.css");
  }
  copyFileSafe(shellCssSrc, path.join(VENDOR, "native-app-shell.css"));
  copyFileSafe(shellCssSrc, path.join(WWW, "styles", "native-app-shell.css"));
}

// =========================================================================
// 2. STATIC TAILWIND CSS COMPILATION (REPLACES SLOW RUNTIME cdn.tailwindcss.com)
// =========================================================================
function compileLocalTailwindCss() {
  const outCss = path.join(VENDOR, "tournyx.min.css");
  let twCliPath = "";

  try {
    twCliPath = require.resolve("tailwindcss/lib/cli.js");
  } catch (e) {
    const fallback = path.join(ROOT, "node_modules", "tailwindcss", "lib", "cli.js");
    if (fs.existsSync(fallback)) twCliPath = fallback;
  }

  if (!twCliPath) {
    const prebuilt = path.join(ROOT, "styles", "tournyx.min.css");
    if (fs.existsSync(prebuilt)) {
      copyFileSafe(prebuilt, outCss);
      console.log("[prep-www] Copied prebuilt styles/tournyx.min.css");
      return;
    }
    throw new Error("tailwindcss CLI not found in node_modules. Run `npm install` first.");
  }

  const tmpDir = path.join(ROOT, ".tx-tw-tmp");
  ensureDir(tmpDir);
  const tmpInput = path.join(tmpDir, "input.css");
  const tmpConfig = path.join(tmpDir, "tailwind.config.cjs");

  const rootPosix = toPosix(ROOT);
  const contentGlobs = [
    `${rootPosix}/*.html`,
    `${rootPosix}/js/**/*.js`,
    `${rootPosix}/native-bridge.js`,
    `${rootPosix}/tournyx-voice.js`
  ];

  const configBody = `
module.exports = {
  darkMode: "class",
  content: ${JSON.stringify(contentGlobs)},
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Inter"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        body: ['"Plus Jakarta Sans"', '"Inter"', 'sans-serif'],
        display: ['"Orbitron"', '"Plus Jakarta Sans"', 'sans-serif'],
        orbitron: ['"Orbitron"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace']
      },
      colors: {
        obsidian: "#050508",
        surface: "#0B0D18",
        "tx-purple": "#8B5CF6",
        "tx-cyan": "#38BDF8",
        "tx-emerald": "#10B981",
        "tx-amber": "#FBBF24",
        "tx-rose": "#F43F5E"
      }
    }
  },
  safelist: [
    "hidden", "block", "flex", "inline-flex", "grid", "active", "show", "modal-open",
    "overflow-hidden", "pointer-events-none", "opacity-0", "opacity-100",
    "translate-y-0", "scale-95", "scale-100"
  ],
  plugins: []
};
`;

  const inputCss = `
@tailwind base;
@tailwind components;
@tailwind utilities;
`;

  try {
    fs.writeFileSync(tmpInput, inputCss, "utf8");
    fs.writeFileSync(tmpConfig, configBody, "utf8");

    execFileSync(
      process.execPath,
      [twCliPath, "-c", tmpConfig, "-i", tmpInput, "-o", outCss, "--minify"],
      { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"] }
    );

    if (!fs.existsSync(outCss) || fs.statSync(outCss).size < 2000) {
      throw new Error("Compiled vendor/tournyx.min.css is unexpectedly small or missing.");
    }
    const kb = (fs.statSync(outCss).size / 1024).toFixed(1);
    console.log(`[prep-www] Compiled static Tailwind CSS -> www/vendor/tournyx.min.css (${kb} KB)`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

// =========================================================================
// 3. HTML PATCHER FOR NATIVE APPS (SAFE LAST-TAG INJECTION + PRE-PAINT INSETS)
// =========================================================================
function buildHeadNativeShim(lowerName) {
  if (lowerName === "app-shell.html") return "";

  const fastBootRedirect =
    `if((window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform())||window.__TAURI_INTERNALS__||window.__TAURI__){` +
    `if(window.self===window.top&&!sessionStorage.getItem("tx_shell_bypass")){` +
    `window.location.replace("app-shell.html?page="+encodeURIComponent(${JSON.stringify(lowerName)}+(window.location.search||"")+(window.location.hash||"")));` +
    `}}`;

  // Propagate real Android/iOS safe-area insets synchronously into every child iframe before first paint
  const safeInsetSync =
    `var ab=(window.TournyxAndroidBridge||(window.top&&window.top.TournyxAndroidBridge));` +
    `if(ab&&typeof ab.getSafeAreaInsets==="function"){` +
    `var si=JSON.parse(ab.getSafeAreaInsets()||"{}");` +
    `if(si.top>=0)d.style.setProperty("--tx-native-safe-top",si.top+"px");` +
    `if(si.bottom>=0)d.style.setProperty("--tx-native-safe-bottom",si.bottom+"px");` +
    `}else if(window.parent&&window.parent!==window){` +
    `var pr=window.parent.document&&window.parent.document.documentElement;` +
    `if(pr){var pt=pr.style.getPropertyValue("--tx-native-safe-top");var pb=pr.style.getPropertyValue("--tx-native-safe-bottom");` +
    `if(pt)d.style.setProperty("--tx-native-safe-top",pt);if(pb)d.style.setProperty("--tx-native-safe-bottom",pb);}}`;

  return [
    `<script data-tx-prepaint="1">`,
    `(function(){try{`,
    `window.tailwind=window.tailwind||{config:{}};`,
    `var d=document.documentElement;d.classList.add("is-native-app");d.dataset.txNative="true";d.dataset.txDedicatedApp="1";d.style.backgroundColor="#050508";`,
    safeInsetSync,
    fastBootRedirect,
    `}catch(e){}})();`,
    `</script>`,
    `<link rel="stylesheet" href="vendor/tournyx-theme.css">`,
    `<link rel="stylesheet" href="vendor/native-app-shell.css">`
  ].join("\n  ");
}

function patchHtmlForNative(html, filename) {
  const lowerName = filename.toLowerCase();
  let out = html;

  if (lowerName === "app-shell.html") {
    if (fs.existsSync(path.join(VENDOR, "supabase.js"))) {
      out = out.replace(
        /<script[^>]*cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js[^>]*><\/script>/gi,
        '<script src="vendor/supabase.js" defer></script>'
      );
    }
    return out;
  }

  // 1. Strip Web-Only AdSense, OneSignal Web SDK, Web Redirect & Service Worker Registration
  out = out.replace(/<script[^>]*pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js[^>]*><\/script>\s*/gi, "");
  out = out.replace(/<meta[^>]*name=["']google-adsense-account["'][^>]*>\s*/gi, "");
  out = out.replace(/<script[^>]*cdn\.onesignal\.com[^>]*><\/script>\s*/gi, "");
  out = out.replace(/<script>\s*window\.OneSignalDeferred[\s\S]*?<\/script>\s*/gi, "");
  out = out.replace(/<script[^>]*app-redirect\.js[^>]*><\/script>\s*/gi, "");
  out = out.replace(
    /<script>\s*if\s*\(\s*["']serviceWorker["']\s+in\s+navigator\s*\)[\s\S]*?<\/script>\s*/gi,
    ""
  );

  // Bulletproof escape for ANY </script>, </body>, or </html> inside JS strings / doc.write (fixes desktop redeem.html crash!)
  out = out.replace(/^([^\r\n]*doc\.write[^\r\n]*)$/gim, (line) =>
    line
      .replace(/<\/script>/gi, "<\\/script>")
      .replace(/<\/body>/gi, "<\\/body>")
      .replace(/<\/html>/gi, "<\\/html>")
  );
  out = out.replace(/<\/script>(?=\s*["'`+;,)])/gi, "<\\/script>");
  out = out.replace(/<\/body><\/html>(?=\s*["'`+;,)])/gi, "<\\/body><\\/html>");

  // In native apps, disable web-only partner ad frame injector in redeem.html completely
  if (lowerName === "redeem.html") {
    out = out.replace(
      /function\s+injectWebsitePartnerFrame\s*\([^)]*\)\s*\{/,
      "function injectWebsitePartnerFrame() { return;\n"
    );
  }

  // 2. Replace Heavy/Slow Remote CDNs With Pre-Compiled Local Vendor Files
  out = out.replace(
    /<script[^>]*https?:\/\/cdn\.tailwindcss\.com[^>]*><\/script>/gi,
    '<link rel="stylesheet" href="vendor/tournyx.min.css">'
  );

  if (fs.existsSync(path.join(VENDOR, "fa", "css", "all.min.css"))) {
    out = out.replace(
      /<link[^>]*href=["']https?:\/\/(?:cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|use\.fontawesome\.com)[^"']*font-?awesome[^"']*\.css["'][^>]*>/gi,
      '<link rel="stylesheet" href="vendor/fa/css/all.min.css">'
    );
  }

  if (fs.existsSync(path.join(VENDOR, "supabase.js"))) {
    out = out.replace(
      /<script([^>]*)src=["']https?:\/\/(?:cdn\.jsdelivr\.net|unpkg\.com)\/npm\/@supabase\/supabase-js[^"']*["']([^>]*)><\/script>/gi,
      (_, pre, post) => {
        const hasDefer = /\bdefer\b/i.test(`${pre} ${post}`);
        return `<script src="vendor/supabase.js"${hasDefer ? " defer" : ""}></script>`;
      }
    );
  }

  if (fs.existsSync(path.join(VENDOR, "hls.min.js"))) {
    out = out.replace(
      /<script([^>]*)src=["']https?:\/\/(?:cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|unpkg\.com)[^"']*hls(?:\.min)?\.js["']([^>]*)><\/script>/gi,
      (_, pre, post) => {
        const hasDefer = /\bdefer\b/i.test(`${pre} ${post}`);
        return `<script src="vendor/hls.min.js"${hasDefer ? " defer" : ""}></script>`;
      }
    );
  }

  // Remove duplicate direct references to native-app-shell.css / tournyx-theme.css before injecting single canonical pair
  out = out.replace(/<link[^>]*href=["'](?:\.?\/)?(?:styles|vendor)\/native-app-shell\.css["'][^>]*>\s*/gi, "");
  out = out.replace(/<link[^>]*href=["'](?:\.?\/)?(?:styles|vendor)\/tournyx-theme\.css["'][^>]*>\s*/gi, "");

  // 3. Inject Pre-Paint Native Shim + Canonical Local Styles in <head>
  const headShim = buildHeadNativeShim(lowerName);
  if (/<meta[^>]*name=["']viewport["'][^>]*>/i.test(out)) {
    out = out.replace(/(<meta[^>]*name=["']viewport["'][^>]*>)/i, `$1\n  ${headShim}`);
  } else if (/<head[^>]*>/i.test(out)) {
    out = out.replace(/(<head[^>]*>)/i, `$1\n  ${headShim}`);
  }

  // Inject Cache Shield safely before the LAST </head>
  if (!/tournyx-cache-shield\.js/i.test(out) && fs.existsSync(path.join(ROOT, "js", "tournyx-cache-shield.js"))) {
    out = insertBeforeLastTag(out, "</head>", '  <script src="js/tournyx-cache-shield.js"></script>');
  }

  // Inject Native Bridge & Page Guide safely before the LAST </body>
  const footerInjections = [];
  if (!/native-bridge\.js/i.test(out) && fs.existsSync(path.join(ROOT, "native-bridge.js"))) {
    footerInjections.push('  <script src="native-bridge.js" defer></script>');
  }
  if (!/tournyx-guide\.js/i.test(out) && fs.existsSync(path.join(ROOT, "js", "tournyx-guide.js"))) {
    footerInjections.push('  <script src="js/tournyx-guide.js" defer></script>');
  }
  if (footerInjections.length > 0) {
    out = insertBeforeLastTag(out, "</body>", footerInjections.join("\n"));
  }

  // 4. Page-Specific Native Fixes
  if (lowerName === "index.html") {
    out = out.replace(
      /if\s*\(\s*festSlot\s*&&\s*!isNativeApp\(\)\s*\)\s*\{\s*festSlot\.innerHTML\s*=\s*"";\s*festSlot\.style\.display\s*=\s*"none";\s*\}\s*\{\s*const\s+fest\s*=/m,
      'if (festSlot && !isNativeApp()) {\n          festSlot.innerHTML = "";\n          festSlot.style.display = "none";\n        } else if (festSlot && !festSlot.dataset.txPongalMounted && !festSlot.querySelector("#txPongalFireworksCanvas")) {\n          const fest ='
    );
    if (!/tournyx-festival-banner\.js/i.test(out) && fs.existsSync(path.join(ROOT, "js", "tournyx-festival-banner.js"))) {
      out = insertBeforeLastTag(out, "</body>", '  <script src="js/tournyx-festival-banner.js" defer></script>');
    }
  }

  if (lowerName === "login.html") {
    out = out.replace(
      /window\.location\.origin\s*\+\s*["']\/login\.html["']/g,
      '"https://tournyx.in/login.html"'
    );
    out = out.replace(
      /https?:\/\/app\.tournyx\.in\/login\.html/gi,
      "https://tournyx.in/login.html"
    );
  }

  return out;
}

// =========================================================================
// 4. OFFLINE FALLBACK PAGE GENERATOR (For capacitor.config.json errorPath)
// =========================================================================
function ensureOfflinePage() {
  const dest = path.join(WWW, "offline.html");
  if (fs.existsSync(dest)) return;
  const offlineHtml = `<!DOCTYPE html>
<html lang="en" class="dark" style="color-scheme:dark;background:#050508;">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1.0,viewport-fit=cover">
  <title>Offline — Tournyx Esports</title>
  <style>
    *{box-sizing:border-box}
    body{margin:0;min-height:100dvh;background:#050508;color:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center}
    .card{width:100%;max-width:360px;padding:28px 22px;border-radius:24px;background:linear-gradient(155deg,#14182D 0%,#090B14 100%);border:1px solid rgba(56,189,248,.35);box-shadow:0 24px 60px rgba(0,0,0,.85)}
    img{width:64px;height:64px;object-fit:contain;margin-bottom:12px}
    h1{font-size:18px;margin:0 0 8px;font-weight:800}
    p{font-size:13px;color:#94A3B8;line-height:1.5;margin:0 0 18px}
    .btns{display:flex;flex-direction:column;gap:10px}
    button{min-height:44px;border-radius:14px;font-weight:800;font-size:13px;cursor:pointer;border:none}
    .primary{background:linear-gradient(135deg,#8B5CF6,#38BDF8);color:#fff}
    .ghost{background:rgba(255,255,255,.08);color:#E2E8F0;border:1px solid rgba(255,255,255,.16)}
  </style>
</head>
<body>
  <div class="card">
    <img src="logo-transparent.png" onerror="this.style.display='none'" alt="Tournyx Esports">
    <h1>You're Offline</h1>
    <p>Check your internet connection to sync live lobbies, or open your saved Offline Match Vault.</p>
    <div class="btns">
      <button class="primary" onclick="window.location.replace('app-shell.html')">Retry Connection</button>
      <button class="ghost" onclick="window.location.replace('matches.html')">Open Saved Matches</button>
    </div>
  </div>
</body>
</html>`;
  fs.writeFileSync(dest, offlineHtml, "utf8");
}

// =========================================================================
// 5. MAIN BUILD PIPELINE + STRICT STORE-COMPLIANCE INTEGRITY CHECKS
// =========================================================================
function main() {
  const startedAt = Date.now();
  console.log("[prep-www] Compiling Tournyx Esports v13.1.0 local bundle...");

  fs.rmSync(WWW, { recursive: true, force: true });
  ensureDir(WWW);

  copyLocalVendorAssets();
  compileLocalTailwindCss();

  let staticFileCount = 0;
  for (const dirName of STATIC_DIRS_TO_COPY) {
    staticFileCount += copyDirFiltered(path.join(ROOT, dirName), path.join(WWW, dirName));
  }

  copyFileSafe(path.join(ROOT, "styles", "native-app-shell.css"), path.join(VENDOR, "native-app-shell.css"));
  copyFileSafe(path.join(ROOT, "styles", "native-app-shell.css"), path.join(WWW, "styles", "native-app-shell.css"));
  if (fs.existsSync(path.join(ROOT, "styles", "tournyx-theme.css"))) {
    copyFileSafe(path.join(ROOT, "styles", "tournyx-theme.css"), path.join(VENDOR, "tournyx-theme.css"));
    copyFileSafe(path.join(ROOT, "styles", "tournyx-theme.css"), path.join(WWW, "styles", "tournyx-theme.css"));
  }

  let htmlCount = 0;
  const rootEntries = fs.readdirSync(ROOT, { withFileTypes: true });
  for (const entry of rootEntries) {
    if (!entry.isFile()) continue;
    const name = entry.name;
    if (name.startsWith(".") || BLOCKED_ROOT_FILES.has(name)) continue;

    const ext = path.extname(name).toLowerCase();
    const srcPath = path.join(ROOT, name);
    const destPath = path.join(WWW, name);

    if (ext === ".html") {
      const rawHtml = fs.readFileSync(srcPath, "utf8");
      const patched = patchHtmlForNative(rawHtml, name);
      fs.writeFileSync(destPath, patched, "utf8");
      htmlCount++;
    } else if (ext === ".js") {
      if (name.toLowerCase().includes("onesignal") || name.toLowerCase() === "sw.js") continue;
      fs.copyFileSync(srcPath, destPath);
      staticFileCount++;
    } else if (ALLOWED_STATIC_EXTS.has(ext)) {
      fs.copyFileSync(srcPath, destPath);
      staticFileCount++;
    }
  }

  ensureOfflinePage();

  if (fs.existsSync(path.join(WWW, "sw.js"))) {
    throw new Error("INTEGRITY FAILURE: www/sw.js must never be bundled in native apps!");
  }

  const requiredOutputs = [
    "app-shell.html",
    "index.html",
    "native-bridge.js",
    "offline.html",
    "vendor/tournyx.min.css",
    "vendor/tournyx-theme.css",
    "vendor/native-app-shell.css",
    "styles/native-app-shell.css"
  ];
  const missing = requiredOutputs.filter((rel) => !fs.existsSync(path.join(WWW, rel)));
  if (missing.length > 0) {
    throw new Error(`INTEGRITY FAILURE: Missing required bundle outputs: ${missing.join(", ")}`);
  }

  const bundledIndex = fs.readFileSync(path.join(WWW, "index.html"), "utf8");
  if (/cdn\.onesignal\.com|pagead2\.googlesyndication\.com|app-redirect\.js/i.test(bundledIndex)) {
    throw new Error("INTEGRITY FAILURE: Web-only SDK (OneSignal/AdSense/app-redirect) leaked into www/index.html!");
  }

  // Verify redeem.html script integrity (catches mid-script </body> injection bugs before build)
  const redeemPath = path.join(WWW, "redeem.html");
  if (fs.existsSync(redeemPath)) {
    const bundledRedeem = fs.readFileSync(redeemPath, "utf8");
    const bridgeIdx = bundledRedeem.indexOf('src="native-bridge.js"');
    const lastBodyIdx = bundledRedeem.toLowerCase().lastIndexOf("</body>");
    if (bridgeIdx !== -1 && lastBodyIdx !== -1 && (lastBodyIdx - bridgeIdx) > 400) {
      throw new Error("INTEGRITY FAILURE: native-bridge.js was injected too early inside www/redeem.html!");
    }
  }

  const elapsedMs = Date.now() - startedAt;
  console.log(
    `[prep-www] Success in ${elapsedMs}ms — ${htmlCount} HTML pages patched, ${staticFileCount} assets bundled into www/.`
  );
}

try {
  main();
} catch (err) {
  console.error("[prep-www] FATAL:", err?.message || err);
  process.exit(1);
}
