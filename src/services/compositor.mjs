/**
 * Compositor — composites brand logo and product hero into the mood board
 * Tile 3 (top-right) = product hero
 * Tile 5 (center)    = brand logo on black
 *
 * Uses pixel-scanning to detect actual separator positions so the overlay
 * tiles fit perfectly regardless of what border thickness Gemini generates.
 */
import sharp from "sharp";
import path from "path";

const COLS = 3;
const ROWS = 3;

/**
 * Scan inward from an edge to find where the outer white border ends.
 * Returns the first pixel index that is NOT part of the border (i.e. content starts).
 * edge: 'top' | 'bottom' | 'left' | 'right'
 * scanPos: position along the perpendicular axis to sample.
 */
async function findOuterBorderEdge(boardPath, W, H, edge, scanPos) {
  const THRESHOLD = 160;
  let extractOpts, size;

  if (edge === 'top') {
    extractOpts = { left: Math.min(scanPos, W - 1), top: 0, width: 1, height: H };
    size = H;
  } else if (edge === 'right') {
    extractOpts = { left: 0, top: Math.min(scanPos, H - 1), width: W, height: 1 };
    size = W;
  }

  const { data } = await sharp(boardPath)
    .extract(extractOpts)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  if (edge === 'top') {
    for (let i = 0; i < size; i++) {
      if ((data[i*4] + data[i*4+1] + data[i*4+2]) / 3 < THRESHOLD) return i;
    }
    return 0;
  } else { // right — scan backwards from the right edge
    for (let i = size - 1; i >= 0; i--) {
      if ((data[i*4] + data[i*4+1] + data[i*4+2]) / 3 < THRESHOLD) return i + 1;
    }
    return size;
  }
}

/**
 * Scan a 1-pixel strip for a bright band (separator) near `expected`.
 * Returns { start, end } pixel indices of the band.
 */
function findSepBand(data, size, expected) {
  const search = Math.floor(size * 0.12); // search ±12% of dimension
  const THRESHOLD = 160; // brightness to qualify as separator

  let start = null;
  let end = null;

  for (let i = Math.max(0, expected - search); i < Math.min(size, expected + search); i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    const bright = (r + g + b) / 3 > THRESHOLD;

    if (bright) {
      if (start === null) start = i;
      end = i;
    } else if (start !== null && i > start + 2) {
      // Only stop after we've moved past the band (2px tolerance for noise)
      break;
    }
  }

  // Fallback: use proportional estimate if detection fails
  if (start === null) {
    const half = Math.max(2, Math.round(size * 0.004));
    start = expected - half;
    end = expected + half;
  }

  return { start, end };
}

/**
 * Find the best separator band by scanning multiple strips and picking the
 * one where the separator is most clearly defined (highest peak brightness).
 */
async function findBestSep(boardPath, isHorizontal, size, expected, stripPositions) {
  let best = null;
  let bestBrightness = -1;

  for (const pos of stripPositions) {
    const extractOpts = isHorizontal
      ? { left: 0, top: Math.min(pos, size - 1), width: size, height: 1 }
      : { left: Math.min(pos, size - 1), top: 0, width: 1, height: size };

    const { data } = await sharp(boardPath)
      .extract(extractOpts)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const result = findSepBand(data, size, expected);
    // Score by the brightness at the expected position
    const idx = expected * 4;
    const brightness = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
    if (brightness > bestBrightness) {
      bestBrightness = brightness;
      best = result;
    }
  }

  return best;
}

/**
 * Detect the 9 tile regions by sampling the board image for separator lines.
 * Scans multiple strips to handle cases where Gemini merges tiles in one row.
 */
async function detectTilePositions(boardPath) {
  const meta = await sharp(boardPath).metadata();
  const W = meta.width;
  const H = meta.height;

  // Column separators: scan at top-row (H/6), mid (H/2), bottom-row (5H/6)
  // Use whichever strip has the brightest separator signal
  const hPositions = [Math.floor(H / 6), Math.floor(H / 2), Math.floor(5 * H / 6)];
  const col1 = await findBestSep(boardPath, true, W, Math.floor(W / 3), hPositions);
  const col2 = await findBestSep(boardPath, true, W, Math.floor(2 * W / 3), hPositions);

  // Row separators: scan at left-col (W/6), mid (W/2), right-col (5W/6)
  const vPositions = [Math.floor(W / 6), Math.floor(W / 2), Math.floor(5 * W / 6)];
  const row1 = await findBestSep(boardPath, false, H, Math.floor(H / 3), vPositions);
  const row2 = await findBestSep(boardPath, false, H, Math.floor(2 * H / 3), vPositions);

  const colBounds = [
    { x: 0,             w: col1.start },
    { x: col1.end + 1,  w: col2.start - col1.end - 1 },
    { x: col2.end + 1,  w: W - col2.end - 1 },
  ];
  const rowBounds = [
    { y: 0,             h: row1.start },
    { y: row1.end + 1,  h: row2.start - row1.end - 1 },
    { y: row2.end + 1,  h: H - row2.end - 1 },
  ];

  return { colBounds, rowBounds };
}

async function detectLogoBg(imagePath) {
  // Auto-detect appropriate tile background for a logo image
  const meta = await sharp(imagePath).metadata();
  if (!meta.hasAlpha) {
    // JPEG or opaque image — sample brightness to decide bg
    const { data } = await sharp(imagePath).resize(50, 50, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) sum += (data[i] + data[i+1] + data[i+2]) / 3;
    const avg = sum / (data.length / 4);
    // Light image (white-bg JPEG) → dark tile; dark image → white tile
    return avg > 160 ? { r: 18, g: 24, b: 38, alpha: 1 } : { r: 255, g: 255, b: 255, alpha: 1 };
  }
  // PNG with alpha: check non-transparent pixel brightness
  const { data } = await sharp(imagePath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let sum = 0, count = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i+3] > 10) { sum += (data[i] + data[i+1] + data[i+2]) / 3; count++; }
  }
  const avg = count > 0 ? sum / count : 0;
  // Dark logo (black mark on transparent) → white tile; light logo → dark tile
  return avg < 100 ? { r: 255, g: 255, b: 255, alpha: 1 } : { r: 18, g: 24, b: 38, alpha: 1 };
}

/**
 * Convert any logo (transparent PNG, white-bg JPEG, color, etc.) into a white
 * knockout silhouette on transparent background. Used for tile 5 (always black)
 * so the logo is readable regardless of its native color.
 */
async function makeKnockoutLogo(logoPath) {
  const meta = await sharp(logoPath).metadata();
  const W = meta.width;
  const H = meta.height;

  let alphaBuf;
  if (meta.hasAlpha) {
    // PNG with transparency — existing alpha channel IS the silhouette
    alphaBuf = await sharp(logoPath).extractChannel('alpha').raw().toBuffer();
  } else {
    // Opaque image (JPEG, etc.) — assume dark mark on light bg.
    // Inverted luminance gives: white bg → 0 alpha, dark logo → high alpha
    alphaBuf = await sharp(logoPath).greyscale().negate().raw().toBuffer();
  }

  // Solid white RGB + the silhouette alpha = white-on-transparent silhouette
  return sharp({
    create: { width: W, height: H, channels: 3, background: { r: 255, g: 255, b: 255 } },
  })
    .joinChannel(alphaBuf, { raw: { width: W, height: H, channels: 1 } })
    .png()
    .toBuffer();
}

async function makeTileWithImage(imagePath, tileW, tileH, options = {}) {
  const { pad = 0.08, bg: bgOverride, cover = false } = options;

  // cover mode: fill the tile edge-to-edge, cropping to center — no background needed
  if (cover) {
    return sharp(imagePath)
      .resize(tileW, tileH, { fit: "cover", position: "centre" })
      .png()
      .toBuffer();
  }

  const bg = bgOverride ?? await detectLogoBg(imagePath);

  const bgTile = await sharp({
    create: { width: tileW, height: tileH, channels: 4, background: bg },
  }).png().toBuffer();

  const maxW = Math.round(tileW * (1 - pad * 2));
  const maxH = Math.round(tileH * (1 - pad * 2));

  const resized = await sharp(imagePath)
    .resize(maxW, maxH, { fit: "inside", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  const resizedMeta = await sharp(resized).metadata();
  const left = Math.round((tileW - resizedMeta.width) / 2);
  const top = Math.round((tileH - resizedMeta.height) / 2);

  return sharp(bgTile)
    .composite([{ input: resized, left, top }])
    .png()
    .toBuffer();
}

export async function compositeMoodBoard(boardPath, logoPath, productHeroPath, outputDir) {
  const meta = await sharp(boardPath).metadata();
  const W = meta.width;
  const H = meta.height;

  // Use geometric bounds for both composited tiles — separator detection is unreliable
  // when adjacent tiles are black (tile 3) or when tile content brightness matches the
  // separator (tile 6 fleece texture bleeds into the row1 scan, pushing end too far down).
  const sep = Math.max(3, Math.round(Math.min(W, H) * 0.006)); // ~6px on 1024px board

  // Tile 3: scan for the outer top and right board borders so we don't bleed into them.
  // scanPos picks a point known to be inside tile 3's area.
  const t3ScanX = Math.floor(W * 5 / 6); // center of right column
  const t3ScanY = Math.floor(H / 6);     // center of top row
  const outerTop   = await findOuterBorderEdge(boardPath, W, H, 'top',   t3ScanX);
  const outerRight = await findOuterBorderEdge(boardPath, W, H, 'right', t3ScanY);

  const t3col = { x: Math.floor(2 * W / 3) + sep, w: outerRight - Math.floor(2 * W / 3) - sep };
  const t3row = { y: outerTop, h: Math.floor(H / 3) - sep - outerTop };

  const t5col = { x: Math.floor(W / 3) + sep, w: Math.floor(W / 3) - sep * 2 };
  const t5row = { y: Math.floor(H / 3) + sep, h: Math.floor(H / 3) - sep * 2 };

  const productTile = await makeTileWithImage(
    productHeroPath, t3col.w, t3row.h, { cover: true }
  );

  const overlays = [{ input: productTile, left: t3col.x, top: t3row.y }];

  if (logoPath) {
    // Tile 5 is always black — convert logo to white knockout silhouette for
    // readability regardless of source logo color (handles black-on-transparent,
    // white-bg JPEG, colored marks, etc.)
    const knockoutBuf = await makeKnockoutLogo(logoPath);
    const logoTile = await makeTileWithImage(
      knockoutBuf, t5col.w, t5row.h, { pad: 0.18, bg: { r: 0, g: 0, b: 0, alpha: 1 } }
    );
    overlays.push({ input: logoTile, left: t5col.x, top: t5row.y });
  }

  const outputPath = path.join(outputDir, "mood-board-final.png");
  await sharp(boardPath)
    .composite(overlays)
    .toFile(outputPath);

  return outputPath;
}
