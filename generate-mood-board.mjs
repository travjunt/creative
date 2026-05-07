/**
 * Mood Board Generator — with avatar reference image
 * Retries up to 3 times on 500/503 errors
 */
import { GoogleGenAI } from "@google/genai";
import fs from "fs/promises";
import path from "path";

const MODEL = "gemini-3-pro-image-preview";
const AVATAR_PATH = "./output/ride-rfn-performance-dad/avatar-fullbody.png";
const OUTPUT_PATH = "./output/ride-rfn-performance-dad/mood-board.png";

const PROMPT = `Using the man in the reference photo, create a photorealistic 3x3 editorial mood board, 1:1 square format. Thin white borders between 9 equal tiles.

TOP ROW:
1. This exact man — candid portrait, Carhartt jacket, confident half-smile, outdoor natural light. Head-and-shoulders crop. No labels or text overlays.
2. Sweeping Utah canyon at golden hour. Empty red rock trail, no people. Cinematic, warm tones. No labels or text overlays.
3. Sleek electric dirt bike, red and black colorway, studio lighting on dark background. Clean product shot. No labels or text overlays.

MIDDLE ROW:
4. Utah outdoor environment — red rock desert, Wasatch mountains, late afternoon. No people. No labels or text overlays.
5. Solid black rectangle. No text, no imagery. Pure black only.
6. Extreme close-up of dirt bike part — grip, chain, or suspension. Metallic, mechanical, sharp focus. No labels or text overlays.

BOTTOM ROW:
7. Five color swatches side by side: RFN red, cobalt blue, charcoal black, white, metallic silver. Graphic design style. No labels or text overlays.
8. Bold condensed white headline "BUILT FOR THE RIDE" on solid black. Performance brand type. No other text.
9. This man and his young son, helmets off after a ride, genuine laugh. Authentic, late afternoon light. No labels or text overlays.

Photorealistic throughout. Professional creative agency quality.`;

async function tryGenerate(ai, attempt) {
  console.log(`  Attempt ${attempt}/3...`);

  const avatarData = await fs.readFile(AVATAR_PATH);
  const avatarB64 = avatarData.toString("base64");

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: [
      {
        role: "user",
        parts: [
          { inlineData: { mimeType: "image/png", data: avatarB64 } },
          { text: PROMPT },
        ],
      },
    ],
    config: {
      responseModalities: ["TEXT", "IMAGE"],
    },
  });

  const parts = response.candidates?.[0]?.content?.parts;
  if (!parts) throw new Error("No response parts");

  for (const part of parts) {
    if (part.inlineData) {
      const buf = Buffer.from(part.inlineData.data, "base64");
      await fs.writeFile(OUTPUT_PATH, buf);
      console.log(`  ✓ Saved (${(buf.length / 1024).toFixed(0)} KB)`);
      return true;
    }
  }
  throw new Error("No image in response");
}

async function run() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error("Error: GEMINI_API_KEY required");
    process.exit(1);
  }

  const ai = new GoogleGenAI({ apiKey });

  console.log("\n  Generating mood board with avatar reference...\n");
  console.log(`  Prompt length: ${PROMPT.length} chars\n`);

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await tryGenerate(ai, attempt);
      console.log(`\n  Done. Output: ${path.resolve(OUTPUT_PATH)}\n`);
      return;
    } catch (err) {
      console.error(`  ✗ Attempt ${attempt} failed: ${err.message}`);
      if (attempt < 3) {
        console.log("  Waiting 8 seconds before retry...");
        await new Promise(r => setTimeout(r, 8000));
      }
    }
  }

  console.error("\n  All attempts failed. Try running again later.\n");
  process.exit(1);
}

run();
