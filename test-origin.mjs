/**
 * Standalone mood board test — Origin USA / Quality Quester persona
 * Usage: GEMINI_API_KEY=<key> node test-origin.mjs
 */
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import { generateMoodBoard, cleanProductImage } from "./src/services/asset-generator.mjs";
import { compositeMoodBoard } from "./src/services/compositor.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ── Assets ────────────────────────────────────────────────────────
const avatarPath      = "/Users/ericwood/Downloads/Visual_Categories_Fleece_Training.webp";
const productHeroPath = "/Users/ericwood/Downloads/Visual_Categories_Fleece_Training.webp";
const logoPath        = "/Users/ericwood/Downloads/ORIGIN_Black_and_White_Logo.jpg";
const outDir          = path.join(__dirname, "output/origin-test");

// ── Brand ─────────────────────────────────────────────────────────
const brand = {
  name: "Origin USA",
  product: "Origin USA fleece hoodie",
  tagline: "MADE IN AMERICA.",
  colors: ["#0A0A0A", "#F5F0E8", "#8B8680", "#2D4A3E", "#B22234"],
};

// ── Persona ───────────────────────────────────────────────────────
const persona = {
  name: "Cole",
  age: 36,
  appearance: "athletic, rugged build, strong hands — the kind of man who works hard and takes care of himself",
  style: "Heritage American workwear meets performance. Origin fleece hoodie, worn-in denim, trail boots. Understated and purposeful.",
  environment: "old-growth Pacific Northwest forest at golden hour, towering conifers, soft morning mist on the trail",
  lifestyle: "Outdoor adventure — hiking, hunting, time in the woods. Buys American-made gear because it matters to him, not to broadcast it.",
  sceneBrief: "Man at the trailhead, first light breaking through old-growth pines. Origin hoodie on, pack strapped. Quiet confidence before the climb.",
  sceneConfig: {
    basePersona: {
      gender: "male",
      ethnicity: "Caucasian American",
    },
    worlds: [
      "Pacific Northwest old-growth forest, towering Douglas firs, soft morning mist, golden hour light filtering through the canopy. Empty trail, no people. Cinematic, cool greens and warm gold.",
      "Rugged Appalachian ridgeline, autumn hardwood forest, morning fog in the valleys below, golden light on rust-colored foliage. No people, no text, no words, no numbers anywhere. Only sky, rock, trees, and light.",
    ],
  },
};

// ── Run ───────────────────────────────────────────────────────────
async function main() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) { console.error("Set GEMINI_API_KEY"); process.exit(1); }

  const ai = new GoogleGenAI({ apiKey });
  await fs.mkdir(outDir, { recursive: true });

  console.log("\n  Cleaning product image...\n");
  const cleanedProductPath = await cleanProductImage(ai, productHeroPath, brand, outDir);
  console.log("  Clean product shot:", cleanedProductPath);

  console.log("\n  Generating Origin mood board...\n");
  const rawPath = await generateMoodBoard(ai, brand, persona, avatarPath, outDir, cleanedProductPath);
  console.log("  Raw mood board:", rawPath);

  console.log("  Compositing logo + product into tiles...");
  const finalPath = await compositeMoodBoard(rawPath, logoPath, cleanedProductPath, outDir);
  console.log("  Final mood board:", finalPath);

  console.log("\n  Done. Open output/origin-test/ to review.\n");
}

main().catch(err => { console.error(err); process.exit(1); });
