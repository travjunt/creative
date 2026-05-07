/**
 * Quick mood board test — generates just the mood board using existing assets.
 * Usage: GEMINI_API_KEY=<key> node test-mood-board.mjs
 */
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import { generateMoodBoard } from "./src/services/asset-generator.mjs";
import { compositeMoodBoard } from "./src/services/compositor.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PREV_RUN = path.join(__dirname, "output/106e1ad8-9788-4c51-9c08-46f79b459a05/david");
const avatarPath      = path.join(PREV_RUN, "avatar-fullbody.png");
const productHeroPath = path.join(PREV_RUN, "product-hero.png");
const logoPath        = path.join(PREV_RUN, "brand-logo.png");
const outDir          = path.join(__dirname, "output/mood-board-test");

const brand = {
  name: "Ride RFN",
  product: "RFN electric dirt bike",
  tagline: "MORE THAN A BIKE IT'S A LEGACY.",
  colors: ["#0A0A0A", "#FFFFFF", "#CC0000", "#4CAF50", "#00BFFF"],
};

const persona = {
  name: "David",
  environment: "open desert trails at golden hour, wide skies, red rock terrain",
  lifestyle: "Outdoor adventure with family on rugged terrain.",
};

async function main() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) { console.error("Set GEMINI_API_KEY"); process.exit(1); }

  const ai = new GoogleGenAI({ apiKey });
  await fs.mkdir(outDir, { recursive: true });

  console.log("Generating mood board raw…");
  const rawPath = await generateMoodBoard(ai, brand, persona, avatarPath, outDir, productHeroPath);
  console.log("Raw mood board saved:", rawPath);

  // Check if logo exists for compositing
  try {
    await fs.access(logoPath);
    console.log("Compositing logo + product into tiles…");
    const finalPath = await compositeMoodBoard(rawPath, logoPath, productHeroPath, outDir);
    console.log("Final mood board:", finalPath);
  } catch {
    console.log("No logo found — skipping composite. Raw board only:", rawPath);
  }

  console.log("\nDone. Open output/mood-board-test/ to review.");
}

main().catch(err => { console.error(err); process.exit(1); });
