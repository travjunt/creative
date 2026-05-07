/**
 * Composites the RFN logo into the center tile of the mood board,
 * replacing the "RIDE RFN" text.
 */
import sharp from "sharp";
import path from "path";

const MOOD_BOARD = "./output/ride-rfn-performance-dad/mood-board.png";
const LOGO      = "./output/ride-rfn-performance-dad/rfn-logo.png";
const OUTPUT    = "./output/ride-rfn-performance-dad/mood-board-logo.png";

async function run() {
  // ── Measure both images ──────────────────────────────────────
  const boardMeta = await sharp(MOOD_BOARD).metadata();
  const logoMeta  = await sharp(LOGO).metadata();

  const W = boardMeta.width;   // 1024
  const H = boardMeta.height;  // 1024

  // 3×3 grid with 2 internal 4px white borders each direction
  const BORDER = 4;
  const COLS   = 3;
  const ROWS   = 3;

  const tileW = Math.round((W - (COLS - 1) * BORDER) / COLS);  // ≈338
  const tileH = Math.round((H - (ROWS - 1) * BORDER) / ROWS);

  // Center tile (row 1, col 1) top-left corner
  const tileX = tileW + BORDER;
  const tileY = tileH + BORDER;

  console.log(`Board: ${W}×${H}  |  Tile: ${tileW}×${tileH}  |  Center tile origin: (${tileX}, ${tileY})`);

  // ── Black background for center tile ────────────────────────
  const blackTile = await sharp({
    create: { width: tileW, height: tileH, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 1 } }
  }).png().toBuffer();

  // ── Scale logo to 68% of tile width, preserve aspect ratio ──
  const logoTargetW = Math.round(tileW * 0.68);
  const logoTargetH = Math.round(logoTargetW * (logoMeta.height / logoMeta.width));

  const logoResized = await sharp(LOGO)
    .resize(logoTargetW, logoTargetH, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  // ── Center logo within the black tile ───────────────────────
  const logoX = Math.round((tileW - logoTargetW) / 2);
  const logoY = Math.round((tileH - logoTargetH) / 2);

  const centeredTile = await sharp(blackTile)
    .composite([{ input: logoResized, left: logoX, top: logoY }])
    .png()
    .toBuffer();

  // ── Composite tile onto mood board ──────────────────────────
  await sharp(MOOD_BOARD)
    .composite([{ input: centeredTile, left: tileX, top: tileY }])
    .toFile(OUTPUT);

  console.log(`✓ Saved: ${path.resolve(OUTPUT)}`);
  console.log(`  Logo scaled to ${logoTargetW}×${logoTargetH}px, centered at (${tileX + logoX}, ${tileY + logoY})`);
}

run().catch(err => {
  console.error("Error:", err.message);
  process.exit(1);
});
