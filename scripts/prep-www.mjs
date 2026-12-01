import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "www");
const VENDOR_DIR = path.join(OUT_DIR, "vendor");

const DEFAULT_VERSION = "11.3.2";
const DEFAULT_BUILD_CODE = 1132;

const EXCLUDE_DIRS = new Set([
  ".git",
  ".github",
  ".well-known",
  "node_modules",
  "www",
  "android",
  "ios",
  "src-tauri",
  "scripts",
  "styles",
  "assets",
  "supabase",
  "native-overrides",
  "dist",
  "build",
  "release-out",
  "release-artifacts",
  "win-out",
  "mac-out",
  "ios-out",
  "lib",
  "test"
]);

const EXCLUDE_FILES = new Set([
  "package.json",
  "package-lock.json",
  "capacitor.config.json",
  "capacitor.config.ts",
  "tailwind.config.cjs",
  "tailwind.config.js",
  "pubspec.yaml",
  "_headers",
  "_redirects",
  ".gitignore",
  ".env",
  ".env.example",
  ".env.r2.example",
  ".env.local",
  ".env.production",
  "README.md",
  "DESIGN.md"
]);

const ALLOWED_EXTS = new Set([
  ".html", ".js", ".mjs", ".css", ".json",
  ".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg", ".ico",
  ".mp4", ".webm", ".mp3", ".wav", ".woff", ".woff2", ".ttf", ".webmanifest"
]);

function readAppVersionMeta() {
  const verPath = path.join(ROOT, "app-version.json");
  if (fs.existsSync(verPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(verPath, "utf8"));
      return {
        version: String(parsed.latest_version || DEFAULT_VERSION),
        buildCode: Number(parsed.build_code || DEFAULT_BUILD_CODE)
      };
    } catch (e) {}
  }
  return { version: DEFAULT_VERSION, buildCode: DEFAULT_BUILD_CODE };
}

/**
 * LOGO PROTECTION:
 * Prioritizes your clean root logo-transparent.png directly and NEVER lets
 * any auto-cutout overwrite it.
 */
function ensureFramelessCutoutReady() {
  const manualLogo = path.join(ROOT, "logo-transparent.png");
  const cleanCutout = path.join(ROOT, "assets", "logo-transparent-clean.png");

  if (fs.existsSync(manualLogo) && fs.statSync(manualLogo).size > 2000) {
    fs.mkdirSync(path.dirname(cleanCutout), { recursive: true });
    fs.copyFileSync(manualLogo, cleanCutout);
    console.log("✅ Preserved clean manual logo-transparent.png.");
    return;
  }

  const iconScript = path.join(ROOT, "scripts", "build-icons.mjs");
  if (!fs.existsSync(iconScript)) return;
  try {
    execFileSync(process.execPath, [iconScript, "source"], {
      cwd: ROOT,
      stdio: "inherit"
    });
  } catch (err) {
    console.warn("⚠️ Frameless icon pre-pass skipped:", err?.message || err);
  }
}

function cleanOutDir() {
  if (fs.existsSync(OUT_DIR)) {
    fs.rmSync(OUT_DIR, { recursive: true, force: true });
  }
  fs.mkdirSync(VENDOR_DIR, { recursive: true });
}

function copyDirRecursive(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDirRecursive(s, d);
    else fs.copyFileSync(s, d);
  }
}

function bundleLocalVendors() {
  const flags = {
    tailwind: false,
    supabase: false,
    hls: false,
    fa: false,
    themeCss: false,
    appShellCss: false,
    videoCss: false
  };

  // 1. Pre-compile Tailwind CSS into static www/vendor/tournyx.min.css (Eliminates runtime JIT lag)
  const twInput = path.join(ROOT, "styles", "tailwind-input.css");
  const twOut = path.join(VENDOR_DIR, "tournyx.min.css");
  if (fs.existsSync(twInput)) {
    const twPkgPath = path.join(ROOT, "node_modules", "tailwindcss", "package.json");
    if (fs.existsSync(twPkgPath)) {
      const twPkg = JSON.parse(fs.readFileSync(twPkgPath, "utf8"));
      const binRel = typeof twPkg.bin === "string" ? twPkg.bin : (twPkg.bin?.tailwindcss || "lib/cli.js");
      const twCli = path.join(ROOT, "node_modules", "tailwindcss", binRel);
      execFileSync(process.execPath, [twCli, "-i", twInput, "-o", twOut, "--minify"], {
        cwd: ROOT,
        stdio: "inherit"
      });
      flags.tailwind = fs.existsSync(twOut);
    }
  }

  // 2. Bundle Supabase UMD locally (0ms cold boot, zero CDN stalls)
  const supaSrc = path.join(ROOT, "node_modules", "@supabase", "supabase-js", "dist", "umd", "supabase.js");
  if (fs.existsSync(supaSrc)) {
    fs.copyFileSync(supaSrc, path.join(VENDOR_DIR, "supabase.min.js"));
    flags.supabase = true;
  }

  // 3. Bundle HLS.js locally
  const hlsSrc = path.join(ROOT, "node_modules", "hls.js", "dist", "hls.min.js");
  if (fs.existsSync(hlsSrc)) {
    fs.copyFileSync(hlsSrc, path.join(VENDOR_DIR, "hls.min.js"));
    flags.hls = true;
  }

  // 4. Bundle FontAwesome CSS + Webfonts locally (0ms offline icons)
  const faRoot = path.join(ROOT, "node_modules", "@fortawesome", "fontawesome-free");
  if (fs.existsSync(path.join(faRoot, "css", "all.min.css"))) {
    fs.mkdirSync(path.join(VENDOR_DIR, "fa", "css"), { recursive: true });
    fs.copyFileSync(path.join(faRoot, "css", "all.min.css"), path.join(VENDOR_DIR, "fa", "css", "all.min.css"));
    if (fs.existsSync(path.join(faRoot, "webfonts"))) {
      copyDirRecursive(path.join(faRoot, "webfonts"), path.join(VENDOR_DIR, "fa", "webfonts"));
    }
    flags.fa = true;
  }

  // 5. Copy Shared Theme CSS, Native App Shell CSS & Video Player CSS
  //    Mirrored to BOTH www/vendor/ AND www/styles/ so zero path can ever 404
  const stylesOutDir = path.join(OUT_DIR, "styles");
  fs.mkdirSync(stylesOutDir, { recursive: true });

  const cssPairs = [
    { file: "tournyx-theme.css", flag: "themeCss" },
    { file: "native-app-shell.css", flag: "appShellCss" },
    { file: "video-player.css", flag: "videoCss" }
  ];

  for (const item of cssPairs) {
    const src = path.join(ROOT, "styles", item.file);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(VENDOR_DIR, item.file));
      fs.copyFileSync(src, path.join(stylesOutDir, item.file));
      flags[item.flag] = true;
    }
  }

  return flags;
}

function patchHtmlForNative(html, flags, fileName) {
  let out = html;
  const lowerName = fileName.toLowerCase();
  const isShell = lowerName === "app-shell.html";

  // 1. Strip Google AdSense web scripts inside native binaries
  out = out.replace(/<script[^>]*pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js[^>]*><\/script>\s*/gi, "");
  out = out.replace(/<meta[^>]*name=["']google-adsense-account["'][^>]*>\s*/gi, "");

  // 2. Replace runtime Tailwind CDN with pre-compiled static local CSS
  if (flags.tailwind) {
    out = out.replace(/<script[^>]*cdn\.tailwindcss\.com[^>]*><\/script>\s*/gi, '<link rel="stylesheet" href="vendor/tournyx.min.css">\n');
    out = out.replace(/<script[^>]*id=["']tailwind-config["'][^>]*>[\s\S]*?<\/script>\s*/gi, "");
  }

  // 3. Rewrite CDN libraries & styles/ paths to local zero-latency vendor copies
  if (flags.supabase) {
    out = out.replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@2/gi, "vendor/supabase.min.js");
  }
  if (flags.hls) {
    out = out.replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/hls\.js@[^"']+\/dist\/hls\.min\.js/gi, "vendor/hls.min.js");
  }
  if (flags.fa) {
    out = out.replace(/https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/font-awesome\/[^"']+\/css\/all\.min\.css/gi, "vendor/fa/css/all.min.css");
  }
  if (flags.themeCss) {
    out = out.replace(/href=["']\/?styles\/tournyx-theme\.css["']/gi, 'href="vendor/tournyx-theme.css"');
  }
  if (flags.appShellCss) {
    out = out.replace(/href=["']\/?styles\/native-app-shell\.css["']/gi, 'href="vendor/native-app-shell.css"');
  }
  if (flags.videoCss) {
    out = out.replace(/href=["']\/?styles\/video-player\.css["']/gi, 'href="vendor/video-player.css"');
  }

  // 4. Make existing native-bridge.js tags execute immediately in <head> (prevents early phantom haptics / unstyled paint)
  if (!isShell) {
    out = out.replace(/<script\b([^>]*\bsrc=["']\/?native-bridge\.js["'][^>]*)\s+defer\b([^>]*)><\/script>/gi, "<script$1$2></script>");
  }

  // 5. Rewrite extensionless /reels links & JS redirects to reels.html cleanly
  out = out.replace(/(<a\b[^>]*\bhref=["'])\/reels(\?[^"']*)?(["'])/gi, "$1reels.html$2$3");
  out = out.replace(/window\.location\.href\s*=\s*`\/reels\?id=/g, "window.location.href = `reels.html?id=");
  out = out.replace(/window\.history\.replaceState\(\s*null\s*,\s*""\s*,\s*`\/reels\?id=/g, 'window.history.replaceState(null, "", `reels.html?id=');

  // 6. Strip passive haptic calls inside showToast() so notifications/toasts never buzz randomly
  out = out.replace(/(function\s+showToast\s*\([^)]*\)\s*\{\s*)doHaptic\([^)]*\)\s*;/g, "$1");

  // 7. Inject pre-paint dark/footer lock + guaranteed shell CSS & native-bridge.js (no duplicates)
  const bootCss = isShell
    ? "html,body{background-color:#000000!important;color:#F8FAFC;}"
    : "html,body{background-color:#050508!important;color:#F8FAFC;}html.is-native-app footer,body.is-native-app footer,html.is-native-app main>footer,body.is-native-app main>footer{display:none!important;}";

  const injections = [
    `<style id="tx-native-boot-lock">${bootCss}</style>`
  ];

  if (flags.themeCss && !out.includes("tournyx-theme.css")) {
    injections.push('<link rel="stylesheet" href="vendor/tournyx-theme.css">');
  }
  if (flags.appShellCss && !out.includes("native-app-shell.css")) {
    injections.push('<link rel="stylesheet" href="vendor/native-app-shell.css">');
  }
  if (!isShell && !out.includes("native-bridge.js")) {
    injections.push('<script src="native-bridge.js"></script>');
  }
  if (!isShell && fs.existsSync(path.join(ROOT, "js", "tournyx-cache-shield.js")) && !out.includes("tournyx-cache-shield.js")) {
    injections.push('<script src="js/tournyx-cache-shield.js" defer></script>');
  }
  if (!isShell && flags.videoCss && !out.includes("video-player.css")) {
    injections.push('<link rel="stylesheet" href="vendor/video-player.css">');
  }
  if (!isShell && fs.existsSync(path.join(ROOT, "js", "tournyx-video-engine.js")) && !out.includes("tournyx-video-engine.js")) {
    injections.push('<script src="js/tournyx-video-engine.js" defer></script>');
  }
  if (lowerName === "index.html" && fs.existsSync(path.join(ROOT, "js", "tournyx-festival-banner.js")) && !out.includes("tournyx-festival-banner.js")) {
    injections.push('<script src="js/tournyx-festival-banner.js" defer></script>');
  }

  if (/<\/head>/i.test(out)) {
    out = out.replace(/<\/head>/i, `  ${injections.join("\n  ")}\n</head>`);
  }

  return out;
}

let htmlCount = 0;
let assetCount = 0;

function copyTree(srcDir, dstDir, flags) {
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    if (/^PayoutPortel/i.test(entry.name)) continue;

    const srcPath = path.join(srcDir, entry.name);
    const dstPath = path.join(dstDir, entry.name);

    if (entry.isDirectory()) {
      if (EXCLUDE_DIRS.has(entry.name)) continue;
      fs.mkdirSync(dstPath, { recursive: true });
      copyTree(srcPath, dstPath, flags);
      continue;
    }

    if (EXCLUDE_FILES.has(entry.name)) continue;
    if (/\.env(\.|$)/i.test(entry.name)) continue;
    if (/\.(sql|jks|keystore|p12|mobileprovision|pem|key|apk|aab|exe|msi|dmg|ipa)$/i.test(entry.name)) continue;

    const ext = path.extname(entry.name).toLowerCase();
    if (!ALLOWED_EXTS.has(ext)) continue;

    if (ext === ".html") {
      const raw = fs.readFileSync(srcPath, "utf8");
      fs.writeFileSync(dstPath, patchHtmlForNative(raw, flags, entry.name), "utf8");
      htmlCount++;
    } else {
      fs.copyFileSync(srcPath, dstPath);
      assetCount++;
    }
  }
}

function ensureAppVersionFile(meta) {
  const dst = path.join(OUT_DIR, "app-version.json");
  if (fs.existsSync(dst)) return;
  fs.writeFileSync(
    dst,
    JSON.stringify({
      latest_version: meta.version,
      build_code: meta.buildCode,
      android: { download_url: "https://tournyx.in/download.html" },
      windows: { download_url: "https://tournyx.in/download.html" },
      macos: { download_url: "https://tournyx.in/download.html" }
    }, null, 2),
    "utf8"
  );
}

function ensureOfflineFallbackPage() {
  const offlineDst = path.join(OUT_DIR, "offline.html");
  if (fs.existsSync(offlineDst)) return;
  const offlineHtml = `<!DOCTYPE html>
<html lang="en-IN" style="color-scheme:dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1.0,viewport-fit=cover">
  <meta name="theme-color" content="#050508">
  <title>Offline — Tournyx Esports</title>
  <style>
    *{box-sizing:border-box}
    body{margin:0;min-height:100dvh;background:#050508;color:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Inter',sans-serif;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center}
    .card{max-width:360px;width:100%;padding:28px 22px;border-radius:24px;background:linear-gradient(155deg,#131628,#090B14);border:1px solid rgba(56,189,248,.35);box-shadow:0 24px 56px rgba(0,0,0,.85)}
    img{width:68px;height:68px;object-fit:contain;margin-bottom:14px}
    h1{margin:0 0 8px;font-size:19px;font-weight:800}
    p{margin:0 0 20px;font-size:13px;color:#94A3B8;line-height:1.5}
    button{width:100%;min-height:46px;border:none;border-radius:14px;background:linear-gradient(135deg,#8B5CF6,#38BDF8);color:#fff;font-weight:800;font-size:13px;cursor:pointer}
  </style>
</head>
<body>
  <div class="card">
    <img src="logo-transparent.png" onerror="this.onerror=null;this.src='logo-full.png'" alt="Tournyx">
    <h1>Connection Interrupted</h1>
    <p>Reconnect to mobile data or Wi-Fi to enter the Tournyx Esports live arena.</p>
    <button onclick="location.reload()">Reconnect Now</button>
  </div>
</body>
</html>`;
  fs.writeFileSync(offlineDst, offlineHtml, "utf8");
}

function verifyCriticalBundleFiles(meta) {
  const required = [
    "index.html",
    "app-shell.html",
    "login.html",
    "clans.html",
    "reels.html",
    "offline.html",
    "native-bridge.js",
    "tournyx-voice.js",
    "app-version.json",
    "vendor/native-app-shell.css",
    "styles/native-app-shell.css"
  ];

  const missing = required.filter((rel) => !fs.existsSync(path.join(OUT_DIR, rel)));
  if (missing.length > 0) {
    console.error(`❌ Missing critical v${meta.version} files in www/ bundle:`, missing.join(", "));
    process.exit(1);
  }

  console.log(`✅ Verified all ${required.length} core v${meta.version} bundle files in www/.`);
}

// --- Execute Build Pipeline ---
const appMeta = readAppVersionMeta();
ensureFramelessCutoutReady();
cleanOutDir();
const flags = bundleLocalVendors();
copyTree(ROOT, OUT_DIR, flags);
ensureAppVersionFile(appMeta);
ensureOfflineFallbackPage();

// Strictly prioritize clean manual logo-transparent.png over any generated cutout
const manualLogo = path.join(ROOT, "logo-transparent.png");
const cleanCutout = path.join(ROOT, "assets", "logo-transparent-clean.png");
if (fs.existsSync(manualLogo) && fs.statSync(manualLogo).size > 2000) {
  fs.copyFileSync(manualLogo, path.join(OUT_DIR, "logo-transparent.png"));
} else if (fs.existsSync(cleanCutout)) {
  fs.copyFileSync(cleanCutout, path.join(OUT_DIR, "logo-transparent.png"));
}
const rootLogoFull = path.join(ROOT, "logo-full.png");
if (fs.existsSync(rootLogoFull)) {
  fs.copyFileSync(rootLogoFull, path.join(OUT_DIR, "logo-full.png"));
}

// Generate dynamic version-synced asset manifest for instant 0ms Cache Storage pre-warming
const assetManifestList = [];
function collectLocalAssets(dir, relBase = "") {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = relBase ? `${relBase}/${entry.name}` : entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectLocalAssets(full, rel);
    } else if (/\.(css|js|png|svg|ico|woff2|json)$/i.test(entry.name) && entry.name !== "tx-asset-manifest.json") {
      assetManifestList.push(rel);
    }
  }
}
collectLocalAssets(OUT_DIR);
fs.writeFileSync(
  path.join(OUT_DIR, "tx-asset-manifest.json"),
  JSON.stringify({
    version: appMeta.version,
    buildCode: appMeta.buildCode,
    builtAt: new Date().toISOString(),
    assets: assetManifestList.slice(0, 180)
  }, null, 2),
  "utf8"
);

verifyCriticalBundleFiles(appMeta);

console.log(
  `✅ Tournyx v${appMeta.version} (build ${appMeta.buildCode}) www/ bundle ready: ` +
  `${htmlCount} HTML page(s), ${assetCount} asset(s), ${assetManifestList.length} cached assets. Vendors:`,
  flags
);
