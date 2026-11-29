import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "www");
const VENDOR_DIR = path.join(OUT_DIR, "vendor");

const EXCLUDE_DIRS = new Set([
  ".git",
  ".github",
  "node_modules",
  "www",
  "android",
  "ios",
  "src-tauri",
  "scripts",
  "styles",
  "assets",
  "supabase",
  "dist",
  "build",
  "release-out",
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
  "pubspec.yaml",
  ".gitignore",
  ".env",
  ".env.example",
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

function ensureFramelessCutoutReady() {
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

  // 1. Pre-compile Tailwind CSS into static www/vendor/tournyx.min.css
  const twInput = path.join(ROOT, "styles", "tailwind-input.css");
  const twOut = path.join(VENDOR_DIR, "tournyx.min.css");
  if (fs.existsSync(twInput)) {
    const twPkgPath = path.join(ROOT, "node_modules", "tailwindcss", "package.json");
    const twPkg = JSON.parse(fs.readFileSync(twPkgPath, "utf8"));
    const binRel = typeof twPkg.bin === "string" ? twPkg.bin : (twPkg.bin?.tailwindcss || "lib/cli.js");
    const twCli = path.join(ROOT, "node_modules", "tailwindcss", binRel);
    execFileSync(process.execPath, [twCli, "-i", twInput, "-o", twOut, "--minify"], {
      cwd: ROOT,
      stdio: "inherit"
    });
    flags.tailwind = fs.existsSync(twOut);
  }

  // 2. Bundle Supabase UMD locally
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

  // 5. Copy Shared Theme CSS, Dedicated Native App Shell CSS & Video Player CSS
  const themeCssSrc = path.join(ROOT, "styles", "tournyx-theme.css");
  if (fs.existsSync(themeCssSrc)) {
    fs.copyFileSync(themeCssSrc, path.join(VENDOR_DIR, "tournyx-theme.css"));
    flags.themeCss = true;
  }

  const shellCssSrc = path.join(ROOT, "styles", "native-app-shell.css");
  if (fs.existsSync(shellCssSrc)) {
    fs.copyFileSync(shellCssSrc, path.join(VENDOR_DIR, "native-app-shell.css"));
    flags.appShellCss = true;
  }

  const videoCssSrc = path.join(ROOT, "styles", "video-player.css");
  if (fs.existsSync(videoCssSrc)) {
    fs.copyFileSync(videoCssSrc, path.join(VENDOR_DIR, "video-player.css"));
    flags.videoCss = true;
  }

  return flags;
}

function patchHtmlForNative(html, flags, fileName) {
  let out = html;
  const lowerName = fileName.toLowerCase();

  // 1. Strip Google AdSense web scripts inside native binaries
  out = out.replace(/<script[^>]*pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js[^>]*><\/script>\s*/gi, "");
  out = out.replace(/<meta[^>]*name=["']google-adsense-account["'][^>]*>\s*/gi, "");

  // 2. Replace runtime Tailwind CDN with pre-compiled static local CSS
  if (flags.tailwind) {
    out = out.replace(/<script[^>]*cdn\.tailwindcss\.com[^>]*><\/script>\s*/gi, '<link rel="stylesheet" href="vendor/tournyx.min.css">\n');
    out = out.replace(/<script[^>]*id=["']tailwind-config["'][^>]*>[\s\S]*?<\/script>\s*/gi, "");
  }

  // 3. Rewrite CDN libraries to local zero-latency vendor copies
  if (flags.supabase) {
    out = out.replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@2/gi, "vendor/supabase.min.js");
  }
  if (flags.hls) {
    out = out.replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/hls\.js@[^"']+\/dist\/hls\.min\.js/gi, "vendor/hls.min.js");
  }
  if (flags.fa) {
    out = out.replace(/https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/font-awesome\/[^"']+\/css\/all\.min\.css/gi, "vendor/fa/css/all.min.css");
  }

  // 4. Inject anti-white-flash dark lock + theme + app-shell CSS + bridge + high-cache shield
  const isShell = lowerName === "app-shell.html";
  const injections = [
    `<style id="tx-native-boot-lock">html,body{background-color:${isShell ? "#000000" : "#050508"}!important;color:#F8FAFC;}</style>`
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
    injections.push('<script src="js/tournyx-cache-shield.js"></script>');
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
    if (entry.name.startsWith(".") && entry.name !== ".well-known") continue;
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
    if (/\.(jks|keystore|p12|mobileprovision|pem|key)$/i.test(entry.name)) continue;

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

ensureFramelessCutoutReady();
cleanOutDir();
const flags = bundleLocalVendors();
copyTree(ROOT, OUT_DIR, flags);

// Copy edge-safe frameless transparent cutout for pure-black metallic splash
const cleanCutout = path.join(ROOT, "assets", "logo-transparent-clean.png");
if (fs.existsSync(cleanCutout)) {
  fs.copyFileSync(cleanCutout, path.join(OUT_DIR, "logo-transparent.png"));
}
const rootLogoFull = path.join(ROOT, "logo-full.png");
if (fs.existsSync(rootLogoFull)) {
  fs.copyFileSync(rootLogoFull, path.join(OUT_DIR, "logo-full.png"));
}

// Generate bundled device asset manifest for instant 0ms Cache Storage pre-warming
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
  JSON.stringify({ version: "11.0.0", builtAt: new Date().toISOString(), assets: assetManifestList.slice(0, 140) }, null, 2),
  "utf8"
);

if (!fs.existsSync(path.join(OUT_DIR, "index.html"))) {
  console.error("❌ Error: index.html was not found in repository root!");
  process.exit(1);
}

console.log(`✅ Tournyx v11.0 www/ bundle ready: ${htmlCount} HTML page(s), ${assetCount} asset(s), ${assetManifestList.length} cached assets. Vendors:`, flags);
