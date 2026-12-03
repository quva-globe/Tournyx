import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const ASSETS_DIR = path.join(ROOT, "assets");
const TAURI_ICONS_DIR = path.join(ROOT, "src-tauri", "icons");
const MODE = (process.argv[2] || "source").toLowerCase();

const FALLBACK_LOGO_URL =
  "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEg_20wCR-WBMpQmw3vxcYUf-vxIO1PYDJoQN_Sid3UDjA9tf0cuX0eH40jbzHoJad4cxbnjhPjqfCw1Z5V1LhgN9zFuIQC0fJjecTy3D9PFu5WjR2H1wHwTD1bUGnXY_NiApWn5gMs6velcQngSzKoP1yHzX0cVsFSUFM8zIefcbiPayY7680Kz0V0ZAAE/s1264/1000093706.png";

const BG_OBS = { r: 5, g: 5, b: 8, alpha: 1 };
const BG_PURE_BLACK = { r: 0, g: 0, b: 0, alpha: 1 };
const BG_TRANS = { r: 0, g: 0, b: 0, alpha: 0 };

async function resolveMasterLogo() {
  fs.mkdirSync(ASSETS_DIR, { recursive: true });

  // PRIORITY 1: Always prefer the manually uploaded clean transparent logo at repo root
  for (const fname of ["logo-transparent.png", "logo-transpernt.png"]) {
    const candidate = path.join(ROOT, fname);
    if (fs.existsSync(candidate) && fs.statSync(candidate).size > 2000) {
      const meta = await sharp(candidate).metadata();
      if ((meta.width || 0) >= 128) {
        console.log(`🎨 Using verified root transparent logo: ${fname} (${meta.width}x${meta.height})`);
        return { filePath: candidate, isRootTransparent: true };
      }
    }
  }

  const newUploadedCrest = path.join(ASSETS_DIR, "images", "tx_logo.png");
  if (fs.existsSync(newUploadedCrest)) {
    const meta = await sharp(newUploadedCrest).metadata();
    if ((meta.width || 0) >= 128) {
      console.log(`🎨 Using crest: assets/images/tx_logo.png (${meta.width}x${meta.height})`);
      return { filePath: newUploadedCrest, isRootTransparent: false };
    }
  }

  const customAsset = path.join(ASSETS_DIR, "tournyx-icon.png");
  if (fs.existsSync(customAsset)) {
    const meta = await sharp(customAsset).metadata();
    if ((meta.width || 0) >= 256) {
      console.log(`🎨 Using assets/tournyx-icon.png (${meta.width}x${meta.height})`);
      return { filePath: customAsset, isRootTransparent: false };
    }
  }

  const rootFavicon = path.join(ROOT, "favicon.png");
  if (fs.existsSync(rootFavicon)) {
    const meta = await sharp(rootFavicon).metadata();
    if ((meta.width || 0) >= 512) {
      return { filePath: rootFavicon, isRootTransparent: false };
    }
  }

  console.log("⬇️ Downloading fallback Tournyx emblem...");
  const res = await fetch(FALLBACK_LOGO_URL);
  if (!res.ok) throw new Error(`Failed to fetch logo (HTTP ${res.status}). Upload logo-transparent.png to root.`);
  fs.writeFileSync(customAsset, Buffer.from(await res.arrayBuffer()));
  return { filePath: customAsset, isRootTransparent: false };
}

/**
 * Clean 1024x1024 frameless transparent crest builder:
 * - Preserves 100% of original alpha pixels untouched when clean transparency exists.
 * - Only runs backdrop removal on opaque square images.
 */
async function prepareTransparentMaster(sourcePath, outPath, isManualTransparent = false) {
  const { data, info } = await sharp(sourcePath)
    .ensureAlpha()
    .resize(512, 512, { fit: "contain", background: BG_TRANS })
    .raw()
    .toBuffer({ resolveWithObject: true });

  const w = info.width;
  const h = info.height;
  const total = w * h;
  const px = new Uint8ClampedArray(data);

  let transparentCount = 0;
  for (let i = 0; i < total; i++) {
    if (px[i * 4 + 3] < 20) transparentCount++;
  }

  const alreadyCleanAlpha = isManualTransparent || (transparentCount / total > 0.08);

  if (alreadyCleanAlpha) {
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    let trimmedBuf = await sharp(sourcePath).ensureAlpha().png().toBuffer();
    try {
      trimmedBuf = await sharp(trimmedBuf).trim({ threshold: 4 }).png().toBuffer();
    } catch (e) {}

    const centeredLogo = await sharp(trimmedBuf)
      .resize(960, 960, { fit: "contain", background: BG_TRANS })
      .png()
      .toBuffer();

    await sharp({ create: { width: 1024, height: 1024, channels: 4, background: BG_TRANS } })
      .composite([{ input: centeredLogo, gravity: "center" }])
      .png()
      .toFile(outPath);

    console.log("✅ Preserved crisp 1024px transparent crest without destructive cutout.");
    return outPath;
  }

  const anchors = [
    [2, 2], [w - 3, 2], [2, h - 3], [w - 3, h - 3],
    [Math.floor(w / 2), 2], [Math.floor(w / 2), h - 3],
    [2, Math.floor(h / 2)], [w - 3, Math.floor(h / 2)]
  ].map(([ax, ay]) => {
    const o = (ay * w + ax) * 4;
    return [px[o], px[o + 1], px[o + 2]];
  });

  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isBackdropPixel = (idx) => {
    const o = idx * 4;
    const r = px[o], g = px[o + 1], b = px[o + 2], a = px[o + 3];
    if (a < 24) return true;
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    for (let k = 0; k < anchors.length; k++) {
      const dr = r - anchors[k][0];
      const dg = g - anchors[k][1];
      const db = b - anchors[k][2];
      if ((dr * dr + dg * dg + db * db) <= 2500) return true;
    }
    if (luma < 32 && sat < 40) return true;
    return false;
  };

  const seed = (x, y) => {
    const idx = y * w + x;
    if (!visited[idx] && isBackdropPixel(idx)) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) { seed(x, 0); seed(x, h - 1); }
  for (let y = 1; y < h - 1; y++) { seed(0, y); seed(w - 1, y); }

  while (head < tail) {
    const idx = queue[head++];
    px[idx * 4 + 3] = 0;
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0 && !visited[idx - 1] && isBackdropPixel(idx - 1)) { visited[idx - 1] = 1; queue[tail++] = idx - 1; }
    if (x < w - 1 && !visited[idx + 1] && isBackdropPixel(idx + 1)) { visited[idx + 1] = 1; queue[tail++] = idx + 1; }
    if (y > 0 && !visited[idx - w] && isBackdropPixel(idx - w)) { visited[idx - w] = 1; queue[tail++] = idx - w; }
    if (y < h - 1 && !visited[idx + w] && isBackdropPixel(idx + w)) { visited[idx + w] = 1; queue[tail++] = idx + w; }
  }

  const cutoutBuf = await sharp(px, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
  let trimmedBuf = cutoutBuf;
  try {
    trimmedBuf = await sharp(cutoutBuf).trim({ threshold: 10 }).png().toBuffer();
  } catch (e) {}

  const centeredLogo = await sharp(trimmedBuf)
    .resize(960, 960, { fit: "contain", background: BG_TRANS })
    .png()
    .toBuffer();

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await sharp({ create: { width: 1024, height: 1024, channels: 4, background: BG_TRANS } })
    .composite([{ input: centeredLogo, gravity: "center" }])
    .png()
    .toFile(outPath);

  return outPath;
}

async function renderSquareIcon(logoPath, size, innerRatio, background, outPath, flattenHex = null) {
  const innerSize = Math.round(size * innerRatio);
  const logoBuf = await sharp(logoPath)
    .resize(innerSize, innerSize, { fit: "contain", background: BG_TRANS })
    .png()
    .toBuffer();

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  let pipeline = sharp({ create: { width: size, height: size, channels: 4, background } })
    .composite([{ input: logoBuf, gravity: "center" }]);
  if (flattenHex) pipeline = pipeline.flatten({ background: flattenHex });
  await pipeline.png().toFile(outPath);
}

async function renderLauncherBadgeIcon(logoPath, size, innerRatio, outPath) {
  const bgSvg = Buffer.from(`
    <svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="ig" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stop-color="#1E1142"/>
          <stop offset="68%" stop-color="#090A14"/>
          <stop offset="100%" stop-color="#050508"/>
        </radialGradient>
      </defs>
      <rect width="${size}" height="${size}" fill="url(#ig)"/>
    </svg>
  `);

  const innerSize = Math.round(size * innerRatio);
  const logoBuf = await sharp(logoPath)
    .resize(innerSize, innerSize, { fit: "contain", background: BG_TRANS })
    .png()
    .toBuffer();

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await sharp(bgSvg)
    .composite([{ input: logoBuf, gravity: "center" }])
    .flatten({ background: "#050508" })
    .png()
    .toFile(outPath);
}

function buildMultiSizeIcoBuffer(entries) {
  const count = entries.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(count, 4);

  const dir = Buffer.alloc(16 * count);
  let offset = 6 + 16 * count;

  entries.forEach(({ size, pngBuf }, idx) => {
    const base = idx * 16;
    dir.writeUInt8(size >= 256 ? 0 : size, base);
    dir.writeUInt8(size >= 256 ? 0 : size, base + 1);
    dir.writeUInt8(0, base + 2);
    dir.writeUInt8(0, base + 3);
    dir.writeUInt16LE(1, base + 4);
    dir.writeUInt16LE(32, base + 6);
    dir.writeUInt32LE(pngBuf.length, base + 8);
    dir.writeUInt32LE(offset, base + 12);
    offset += pngBuf.length;
  });

  return Buffer.concat([header, dir, ...entries.map((e) => e.pngBuf)]);
}

async function generateWebsiteRootIcons(cleanTransparentPath, hadRootTransparent) {
  const rootTransparentOut = path.join(ROOT, "logo-transparent.png");
  if (!hadRootTransparent) {
    fs.copyFileSync(cleanTransparentPath, rootTransparentOut);
  }

  await renderLauncherBadgeIcon(cleanTransparentPath, 512, 0.84, path.join(ROOT, "logo-full.png"));
  await renderLauncherBadgeIcon(cleanTransparentPath, 512, 0.84, path.join(ROOT, "favicon.png"));
  await renderLauncherBadgeIcon(cleanTransparentPath, 180, 0.84, path.join(ROOT, "apple-touch-icon.png"));

  const webIcoSizes = [16, 32, 48];
  const webIcoEntries = [];
  for (const s of webIcoSizes) {
    const pngBuf = await sharp(cleanTransparentPath)
      .resize(s, s, { fit: "contain", background: BG_TRANS })
      .png()
      .toBuffer();
    webIcoEntries.push({ size: s, pngBuf });
  }
  fs.writeFileSync(path.join(ROOT, "favicon.ico"), buildMultiSizeIcoBuffer(webIcoEntries));

  const glowSvg = Buffer.from(`
    <svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="g1" cx="50%" cy="46%" r="52%">
          <stop offset="0%" stop-color="#8B5CF6" stop-opacity="0.48"/>
          <stop offset="48%" stop-color="#38BDF8" stop-opacity="0.16"/>
          <stop offset="100%" stop-color="#050508" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="1200" height="630" fill="#050508"/>
      <rect width="1200" height="630" fill="url(#g1)"/>
    </svg>
  `);

  const emblemBuf = await sharp(cleanTransparentPath)
    .resize(420, 420, { fit: "contain", background: BG_TRANS })
    .png()
    .toBuffer();

  await sharp(glowSvg)
    .composite([{ input: emblemBuf, gravity: "center" }])
    .flatten({ background: "#050508" })
    .png()
    .toFile(path.join(ROOT, "og-banner.png"));

  console.log("✅ Website icons, clean launcher crest & OG banner updated.");
}

async function generateSourceAssets(cleanTransparentPath) {
  // Opaque 1024px icon for mobile badges/stores
  await renderLauncherBadgeIcon(cleanTransparentPath, 1024, 0.82, path.join(ASSETS_DIR, "icon-only.png"));
  // Pure transparent 1024px crest for Windows/macOS/Linux Desktop Apps (ZERO black box!)
  await renderSquareIcon(cleanTransparentPath, 1024, 0.94, BG_TRANS, path.join(ASSETS_DIR, "desktop-icon.png"));
  await renderSquareIcon(cleanTransparentPath, 1024, 0.64, BG_TRANS, path.join(ASSETS_DIR, "icon-foreground.png"));
  await sharp({ create: { width: 1024, height: 1024, channels: 4, background: BG_OBS } })
    .png()
    .toFile(path.join(ASSETS_DIR, "icon-background.png"));
  await renderSquareIcon(cleanTransparentPath, 2732, 0.24, BG_PURE_BLACK, path.join(ASSETS_DIR, "splash.png"), "#000000");
  console.log("✅ Clean 1024px mobile icons, transparent desktop-icon.png & pure-black splash built in assets/.");
}

async function writeDesktopTransparentIcons(cleanTransparentPath) {
  if (!fs.existsSync(path.join(ROOT, "src-tauri"))) return;
  fs.mkdirSync(TAURI_ICONS_DIR, { recursive: true });

  // Transparent PNG icons for Tauri Window, Tray, macOS & Linux
  await renderSquareIcon(cleanTransparentPath, 32, 0.94, BG_TRANS, path.join(TAURI_ICONS_DIR, "32x32.png"));
  await renderSquareIcon(cleanTransparentPath, 128, 0.94, BG_TRANS, path.join(TAURI_ICONS_DIR, "128x128.png"));
  await renderSquareIcon(cleanTransparentPath, 256, 0.94, BG_TRANS, path.join(TAURI_ICONS_DIR, "128x128@2x.png"));
  await renderSquareIcon(cleanTransparentPath, 512, 0.94, BG_TRANS, path.join(TAURI_ICONS_DIR, "icon.png"));

  // Multi-resolution 100% transparent Windows .ico (16 -> 256px — ZERO black box on Desktop shortcuts!)
  const icoSizes = [16, 24, 32, 48, 64, 128, 256];
  const entries = [];
  for (const s of icoSizes) {
    const inner = Math.max(12, Math.round(s * 0.94));
    const crest = await sharp(cleanTransparentPath)
      .resize(inner, inner, { fit: "contain", background: BG_TRANS })
      .png()
      .toBuffer();
    const pngBuf = await sharp({ create: { width: s, height: s, channels: 4, background: BG_TRANS } })
      .composite([{ input: crest, gravity: "center" }])
      .png()
      .toBuffer();
    entries.push({ size: s, pngBuf });
  }
  fs.writeFileSync(path.join(TAURI_ICONS_DIR, "icon.ico"), buildMultiSizeIcoBuffer(entries));
  console.log("✅ Transparent Windows icon.ico & Tauri PNG icons written to src-tauri/icons/.");
}

async function writeAndroidIcons(cleanTransparentPath) {
  const resDir = path.join(ROOT, "android", "app", "src", "main", "res");
  if (!fs.existsSync(resDir)) throw new Error("android/app/src/main/res not found.");

  const densities = [
    { dir: "mipmap-mdpi", legacy: 48, fg: 108 },
    { dir: "mipmap-hdpi", legacy: 72, fg: 162 },
    { dir: "mipmap-xhdpi", legacy: 96, fg: 216 },
    { dir: "mipmap-xxhdpi", legacy: 144, fg: 324 },
    { dir: "mipmap-xxxhdpi", legacy: 192, fg: 432 }
  ];

  for (const d of densities) {
    const outDir = path.join(resDir, d.dir);
    if (fs.existsSync(outDir)) {
      for (const f of fs.readdirSync(outDir)) {
        if (f.endsWith(".webp")) fs.unlinkSync(path.join(outDir, f));
      }
    }
    await renderLauncherBadgeIcon(cleanTransparentPath, d.legacy, 0.82, path.join(outDir, "ic_launcher.png"));
    await renderLauncherBadgeIcon(cleanTransparentPath, d.legacy, 0.78, path.join(outDir, "ic_launcher_round.png"));
    await renderSquareIcon(cleanTransparentPath, d.fg, 0.64, BG_TRANS, path.join(outDir, "ic_launcher_foreground.png"));
  }

  const valuesDir = path.join(resDir, "values");
  fs.mkdirSync(valuesDir, { recursive: true });
  fs.writeFileSync(
    path.join(valuesDir, "ic_launcher_background.xml"),
    '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#090A14</color>\n</resources>\n',
    "utf8"
  );

  const adaptiveXml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
`;
  const anydpiDir = path.join(resDir, "mipmap-anydpi-v26");
  fs.mkdirSync(anydpiDir, { recursive: true });
  fs.writeFileSync(path.join(anydpiDir, "ic_launcher.xml"), adaptiveXml, "utf8");
  fs.writeFileSync(path.join(anydpiDir, "ic_launcher_round.xml"), adaptiveXml, "utf8");

  await renderSquareIcon(
    cleanTransparentPath,
    512,
    0.62,
    BG_TRANS,
    path.join(resDir, "drawable", "splash_icon.png")
  );

  const splashTargets = [
    path.join(resDir, "drawable", "splash.png"),
    path.join(resDir, "drawable-port-xxhdpi", "splash.png"),
    path.join(resDir, "drawable-land-xxhdpi", "splash.png")
  ];
  for (const sp of splashTargets) {
    if (fs.existsSync(path.dirname(sp)) || sp.endsWith(path.join("drawable", "splash.png"))) {
      await renderSquareIcon(cleanTransparentPath, 1080, 0.30, BG_PURE_BLACK, sp, "#000000");
    }
  }
  console.log("✅ Android adaptive icons, drawable/splash_icon.png & pure-black splash built cleanly.");
}

async function writeIOSIcons(cleanTransparentPath) {
  const iconSetDir = path.join(ROOT, "ios", "App", "App", "Assets.xcassets", "AppIcon.appiconset");
  if (!fs.existsSync(iconSetDir)) throw new Error("iOS AppIcon.appiconset not found.");

  await renderLauncherBadgeIcon(cleanTransparentPath, 1024, 0.82, path.join(iconSetDir, "AppIcon-512@2x.png"));

  const splashSetDir = path.join(ROOT, "ios", "App", "App", "Assets.xcassets", "Splash.imageset");
  if (fs.existsSync(splashSetDir)) {
    for (const f of fs.readdirSync(splashSetDir)) {
      if (f.endsWith(".png")) {
        await renderSquareIcon(cleanTransparentPath, 1242, 0.28, BG_PURE_BLACK, path.join(splashSetDir, f), "#000000");
      }
    }
  }
  console.log("✅ iOS opaque 1024px AppIcon & pure-black splash built cleanly.");
}

async function main() {
  const { filePath, isRootTransparent } = await resolveMasterLogo();
  const cleanTransparentPath = await prepareTransparentMaster(
    filePath,
    path.join(ASSETS_DIR, "logo-transparent-clean.png"),
    isRootTransparent
  );
  await generateSourceAssets(cleanTransparentPath);
  if (MODE === "web" || MODE === "all" || MODE === "source") {
    await generateWebsiteRootIcons(cleanTransparentPath, isRootTransparent);
  }
  if (MODE === "desktop" || MODE === "all" || MODE === "source") {
    await writeDesktopTransparentIcons(cleanTransparentPath);
  }
  if (MODE === "android" || MODE === "all") await writeAndroidIcons(cleanTransparentPath);
  if (MODE === "ios" || MODE === "all") await writeIOSIcons(cleanTransparentPath);
}

main().catch((err) => {
  console.error("❌ Icon build failed:", err.message);
  process.exit(1);
});
