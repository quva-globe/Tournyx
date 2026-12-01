import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const ASSETS_DIR = path.join(ROOT, "assets");
const MODE = (process.argv[2] || "source").toLowerCase();

const FALLBACK_LOGO_URL =
  "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEg_20wCR-WBMpQmw3vxcYUf-vxIO1PYDJoQN_Sid3UDjA9tf0cuX0eH40jbzHoJad4cxbnjhPjqfCw1Z5V1LhgN9zFuIQC0fJjecTy3D9PFu5WjR2H1wHwTD1bUGnXY_NiApWn5gMs6velcQngSzKoP1yHzX0cVsFSUFM8zIefcbiPayY7680Kz0V0ZAAE/s1264/1000093706.png";

const BG_OBS = { r: 7, g: 8, b: 18, alpha: 1 };
const BG_PURE_BLACK = { r: 0, g: 0, b: 0, alpha: 1 };
const BG_TRANS = { r: 0, g: 0, b: 0, alpha: 0 };

async function resolveMasterLogo() {
  fs.mkdirSync(ASSETS_DIR, { recursive: true });

  // Priority 1: User-uploaded clean transparent PNG in repo root
  const rootTransparent = path.join(ROOT, "logo-transparent.png");
  if (fs.existsSync(rootTransparent) && fs.statSync(rootTransparent).size > 2000) {
    const meta = await sharp(rootTransparent).metadata();
    if ((meta.width || 0) >= 128) {
      console.log(`🎨 Using clean root logo: logo-transparent.png (${meta.width}x${meta.height})`);
      return { filePath: rootTransparent, isRootTransparent: true };
    }
  }

  // Priority 2: Transparent PNG inside assets/
  const assetsTransparent = path.join(ASSETS_DIR, "logo-transparent.png");
  if (fs.existsSync(assetsTransparent) && fs.statSync(assetsTransparent).size > 2000) {
    const meta = await sharp(assetsTransparent).metadata();
    if ((meta.width || 0) >= 128) {
      console.log(`🎨 Using assets/logo-transparent.png (${meta.width}x${meta.height})`);
      return { filePath: assetsTransparent, isRootTransparent: false };
    }
  }

  // Priority 3: Legacy custom asset paths
  const customCandidates = [
    path.join(ASSETS_DIR, "images", "tx_logo.png"),
    path.join(ASSETS_DIR, "tournyx-icon.png"),
    path.join(ROOT, "favicon.png")
  ];
  for (const candidate of customCandidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).size > 2000) {
      const meta = await sharp(candidate).metadata();
      if ((meta.width || 0) >= 128) {
        console.log(`🎨 Using fallback asset: ${path.relative(ROOT, candidate)} (${meta.width}x${meta.height})`);
        return { filePath: candidate, isRootTransparent: false };
      }
    }
  }

  // Priority 4: Remote fallback download
  const downloaded = path.join(ASSETS_DIR, "tournyx-icon.png");
  console.log("⬇️ Downloading fallback Tournyx emblem...");
  const res = await fetch(FALLBACK_LOGO_URL);
  if (!res.ok) {
    throw new Error(`Failed to fetch logo (HTTP ${res.status}). Upload logo-transparent.png to repo root.`);
  }
  fs.writeFileSync(downloaded, Buffer.from(await res.arrayBuffer()));
  return { filePath: downloaded, isRootTransparent: false };
}

/**
 * High-resolution 1024x1024 master normalizer:
 * - If the source already has real alpha transparency (like logo-transparent.png),
 *   preserves 100% of original artwork pixels untouched (ZERO destructive flood-fill).
 * - Only runs gentle corner-backdrop removal if the source image is completely opaque.
 */
async function prepareTransparentMaster(sourcePath, outPath, preferPreserveAlpha = false) {
  const { data, info } = await sharp(sourcePath)
    .ensureAlpha()
    .resize(1024, 1024, { fit: "contain", background: BG_TRANS, kernel: sharp.kernel.lanczos3 })
    .raw()
    .toBuffer({ resolveWithObject: true });

  const w = info.width;
  const h = info.height;
  const total = w * h;
  const px = new Uint8ClampedArray(data);

  let transparentCount = 0;
  for (let i = 0; i < total; i++) {
    if (px[i * 4 + 3] < 24) transparentCount++;
  }
  const hasRealAlpha = (transparentCount / total) > 0.03;

  let masterBuf;
  if (hasRealAlpha || preferPreserveAlpha) {
    // Source already has clean alpha — preserve original crisp edges untouched
    masterBuf = await sharp(sourcePath).ensureAlpha().png().toBuffer();
  } else {
    // Opaque fallback image only: gentle border-connected near-black backdrop strip
    const corners = [
      [2, 2], [w - 3, 2], [2, h - 3], [w - 3, h - 3]
    ].map(([cx, cy]) => {
      const o = (cy * w + cx) * 4;
      return [px[o], px[o + 1], px[o + 2]];
    });

    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    const isCornerBg = (idx) => {
      const o = idx * 4;
      const r = px[o], g = px[o + 1], b = px[o + 2], a = px[o + 3];
      if (a < 24) return true;
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      if (luma > 34) return false;
      for (let k = 0; k < corners.length; k++) {
        const dr = r - corners[k][0];
        const dg = g - corners[k][1];
        const db = b - corners[k][2];
        if ((dr * dr + dg * dg + db * db) <= 900) return true;
      }
      return false;
    };

    const seed = (x, y) => {
      const idx = y * w + x;
      if (!visited[idx] && isCornerBg(idx)) {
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
      if (x > 0 && !visited[idx - 1] && isCornerBg(idx - 1)) { visited[idx - 1] = 1; queue[tail++] = idx - 1; }
      if (x < w - 1 && !visited[idx + 1] && isCornerBg(idx + 1)) { visited[idx + 1] = 1; queue[tail++] = idx + 1; }
      if (y > 0 && !visited[idx - w] && isCornerBg(idx - w)) { visited[idx - w] = 1; queue[tail++] = idx - w; }
      if (y < h - 1 && !visited[idx + w] && isCornerBg(idx + w)) { visited[idx + w] = 1; queue[tail++] = idx + w; }
    }

    masterBuf = await sharp(px, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
  }

  let trimmedBuf = masterBuf;
  try {
    trimmedBuf = await sharp(masterBuf).trim({ threshold: 4 }).png().toBuffer();
  } catch (e) {}

  const centeredLogo = await sharp(trimmedBuf)
    .resize(960, 960, { fit: "contain", background: BG_TRANS, kernel: sharp.kernel.lanczos3 })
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
  const innerSize = Math.max(16, Math.round(size * innerRatio));
  const logoBuf = await sharp(logoPath)
    .resize(innerSize, innerSize, { fit: "contain", background: BG_TRANS, kernel: sharp.kernel.lanczos3 })
    .png()
    .toBuffer();

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  let pipeline = sharp({ create: { width: size, height: size, channels: 4, background } })
    .composite([{ input: logoBuf, gravity: "center" }]);
  if (flattenHex) pipeline = pipeline.flatten({ background: flattenHex });
  await pipeline.png().toFile(outPath);
}

// Clean Obsidian Launcher Icon with subtle deep-violet center depth (Zero Halo Artifacts)
async function renderLauncherBadgeIcon(logoPath, size, innerRatio, outPath) {
  const bgSvg = Buffer.from(`
    <svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="ig" cx="50%" cy="50%" r="58%">
          <stop offset="0%" stop-color="#191038"/>
          <stop offset="65%" stop-color="#090A14"/>
          <stop offset="100%" stop-color="#050508"/>
        </radialGradient>
      </defs>
      <rect width="${size}" height="${size}" fill="url(#ig)"/>
    </svg>
  `);

  const innerSize = Math.max(16, Math.round(size * innerRatio));
  const logoBuf = await sharp(logoPath)
    .resize(innerSize, innerSize, { fit: "contain", background: BG_TRANS, kernel: sharp.kernel.lanczos3 })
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
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(entries.length, 4);

  const dirBuffers = [];
  let offset = 6 + entries.length * 16;

  for (const item of entries) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(item.size >= 256 ? 0 : item.size, 0);
    entry.writeUInt8(item.size >= 256 ? 0 : item.size, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(item.buf.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirBuffers.push(entry);
    offset += item.buf.length;
  }

  return Buffer.concat([header, ...dirBuffers, ...entries.map((e) => e.buf)]);
}

async function generateWebsiteRootIcons(cleanTransparentPath, hadRootTransparent) {
  const rootTransparentOut = path.join(ROOT, "logo-transparent.png");
  if (!hadRootTransparent) {
    fs.copyFileSync(cleanTransparentPath, rootTransparentOut);
  }

  await renderLauncherBadgeIcon(cleanTransparentPath, 512, 0.80, path.join(ROOT, "logo-full.png"));
  await renderLauncherBadgeIcon(cleanTransparentPath, 512, 0.80, path.join(ROOT, "favicon.png"));
  await renderLauncherBadgeIcon(cleanTransparentPath, 180, 0.80, path.join(ROOT, "apple-touch-icon.png"));

  const ico48 = await sharp(path.join(ROOT, "favicon.png")).resize(48, 48, { kernel: sharp.kernel.lanczos3 }).png().toBuffer();
  const ico256 = await sharp(path.join(ROOT, "favicon.png")).resize(256, 256, { kernel: sharp.kernel.lanczos3 }).png().toBuffer();
  fs.writeFileSync(
    path.join(ROOT, "favicon.ico"),
    buildMultiSizeIcoBuffer([
      { size: 48, buf: ico48 },
      { size: 256, buf: ico256 }
    ])
  );

  const glowSvg = Buffer.from(`
    <svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="g1" cx="50%" cy="46%" r="52%">
          <stop offset="0%" stop-color="#8B5CF6" stop-opacity="0.44"/>
          <stop offset="48%" stop-color="#38BDF8" stop-opacity="0.15"/>
          <stop offset="100%" stop-color="#050508" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="1200" height="630" fill="#050508"/>
      <rect width="1200" height="630" fill="url(#g1)"/>
    </svg>
  `);

  const emblemBuf = await sharp(cleanTransparentPath)
    .resize(400, 400, { fit: "contain", background: BG_TRANS, kernel: sharp.kernel.lanczos3 })
    .png()
    .toBuffer();

  await sharp(glowSvg)
    .composite([{ input: emblemBuf, gravity: "center" }])
    .flatten({ background: "#050508" })
    .png()
    .toFile(path.join(ROOT, "og-banner.png"));

  console.log("✅ Website icons, multi-size favicon.ico & OG banner updated cleanly.");
}

async function generateSourceAssets(cleanTransparentPath) {
  await renderLauncherBadgeIcon(cleanTransparentPath, 1024, 0.80, path.join(ASSETS_DIR, "icon-only.png"));
  await renderSquareIcon(cleanTransparentPath, 1024, 0.58, BG_TRANS, path.join(ASSETS_DIR, "icon-foreground.png"));
  await sharp({ create: { width: 1024, height: 1024, channels: 4, background: BG_OBS } })
    .png()
    .toFile(path.join(ASSETS_DIR, "icon-background.png"));
  await renderSquareIcon(cleanTransparentPath, 2732, 0.24, BG_PURE_BLACK, path.join(ASSETS_DIR, "splash.png"), "#000000");
  console.log("✅ Crisp 1024px icons & pure-black splash built in assets/.");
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
    fs.mkdirSync(outDir, { recursive: true });
    for (const f of fs.readdirSync(outDir)) {
      if (f.endsWith(".webp")) fs.unlinkSync(path.join(outDir, f));
    }
    await renderLauncherBadgeIcon(cleanTransparentPath, d.legacy, 0.78, path.join(outDir, "ic_launcher.png"));
    await renderLauncherBadgeIcon(cleanTransparentPath, d.legacy, 0.74, path.join(outDir, "ic_launcher_round.png"));
    // 0.58 innerRatio fits cleanly inside Android 66dp/108dp adaptive circular & squircle safe zones
    await renderSquareIcon(cleanTransparentPath, d.fg, 0.58, BG_TRANS, path.join(outDir, "ic_launcher_foreground.png"));
  }

  const valuesDir = path.join(resDir, "values");
  fs.mkdirSync(valuesDir, { recursive: true });
  fs.writeFileSync(
    path.join(valuesDir, "ic_launcher_background.xml"),
    '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#070812</color>\n</resources>\n',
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

  // Android 12+ SplashScreen API icon (transparent, centered inside 160dp/288dp circular safe zone)
  await renderSquareIcon(
    cleanTransparentPath,
    512,
    0.56,
    BG_TRANS,
    path.join(resDir, "drawable", "splash_icon.png")
  );

  // Legacy Android <= 11 pure-black splash drawables
  const splashTargets = [
    path.join(resDir, "drawable", "splash.png"),
    path.join(resDir, "drawable-port-xxhdpi", "splash.png"),
    path.join(resDir, "drawable-land-xxhdpi", "splash.png")
  ];
  for (const sp of splashTargets) {
    if (fs.existsSync(path.dirname(sp)) || sp.endsWith(path.join("drawable", "splash.png"))) {
      await renderSquareIcon(cleanTransparentPath, 1080, 0.28, BG_PURE_BLACK, sp, "#000000");
    }
  }
  console.log("✅ Android adaptive icons, splash_icon.png (Android 12+) & pure-black splash built cleanly.");
}

async function writeIOSIcons(cleanTransparentPath) {
  const iconSetDir = path.join(ROOT, "ios", "App", "App", "Assets.xcassets", "AppIcon.appiconset");
  if (!fs.existsSync(iconSetDir)) throw new Error("iOS AppIcon.appiconset not found.");

  await renderLauncherBadgeIcon(cleanTransparentPath, 1024, 0.78, path.join(iconSetDir, "AppIcon-512@2x.png"));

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
  if (MODE === "android" || MODE === "all") await writeAndroidIcons(cleanTransparentPath);
  if (MODE === "ios" || MODE === "all") await writeIOSIcons(cleanTransparentPath);
}

main().catch((err) => {
  console.error("❌ Icon build failed:", err.message);
  process.exit(1);
});
