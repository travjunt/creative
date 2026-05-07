import { GoogleGenAI } from "@google/genai";
import { generateSceneBanner } from "./src/services/asset-generator.mjs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const brand = {
  name: "ABC Warehouse",
  tagline: "Build More. Spend Less.",
  positioning: "The go-to destination for deal-savvy DIYers who take their homes and budgets seriously — premium appliances, electronics, and home tech at prices that make every project feel like a win.",
  product: "large-screen TVs, appliances, and smart home tech",
  voice: "Confident, practical, straightforward, no-nonsense",
  isProductBrand: false,
};

const persona = {
  name: "Confident Social Woman",
  ageRange: "28–42",
  gender: "Female",
  description: "A polished, socially vibrant woman who commands a room effortlessly. She invests in her appearance as an expression of confidence and identity.",
  occupation: "Professional",
  lifestyle: "Upscale nights out with close friends, city skyline views, cocktail bars.",
  values: "Self-expression, confidence, quality, presence.",
  sceneBrief: "She is at an upscale rooftop cocktail bar at night — city skyline glittering behind floor-to-ceiling glass. She is wearing an elegant jewel-toned midi dress with statement earrings, touching up bold lipstick in a compact mirror, mid-laugh with close girlfriends nearby. Dim amber and jewel-toned ambient lighting. The mood is confident, glamorous, and effortlessly social — a woman fully in her element. Cinematic, warm, rich.",
};

const avatarPath = "/Users/ericwood/Downloads/Avatar — Full Body (1).png";
const outputDir = path.join(__dirname, "test-output");

import fs from "fs/promises";
await fs.mkdir(outputDir, { recursive: true });

console.log("Generating scene banner...");
const result = await generateSceneBanner(ai, brand, persona, avatarPath, outputDir);
console.log("Done:", result);
