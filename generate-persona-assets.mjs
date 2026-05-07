/**
 * Creative Proposal Builder — Persona Asset Generator
 * =====================================================
 * Generates a full set of persona-driven creative assets
 * using Nano Banana Pro (Gemini 3 Pro Image).
 *
 * Assets: avatar, white headshot, bokeh headshot, scene banner, mood board
 *
 * Usage:
 *   GEMINI_API_KEY=your-key node generate-persona-assets.mjs
 */
import { GoogleGenAI } from "@google/genai";
import fs from "fs/promises";
import path from "path";

const MODEL = "gemini-3-pro-image-preview";
const OUTPUT_DIR = "./output/ride-rfn-performance-dad";

const PERSONA = {
  name: "Jake",
  age: 41,
  location: "Lehi, Utah",
  appearance: "6'0\", athletic-stocky build, short dark brown hair, light stubble, tan from weekends outside. Ruggedly handsome in an approachable way — looks like a guy who coaches his kids' sports teams and works with his hands on weekends. Strong jaw, warm brown eyes, slight crow's feet from squinting in the sun.",
  occupation: "Regional sales manager, construction equipment",
  style: "Weekend: Carhartt work jacket, broken-in jeans, boots. Weekday: business casual — button-down, no tie, clean boots.",
  environment: "Utah suburban — red rock desert nearby, Wasatch mountains visible, new-build neighborhood with a garage full of gear",
};

const BRAND = {
  name: "Ride RFN",
  colors: "RFN red, cobalt blue, black, white, metallic silver",
  vibe: "Bold, performance-first, outdoorsy, real riding culture. Not luxury — rugged credibility.",
  product: "High-performance electric dirt bikes for trail, motocross, and family riding",
};

async function generateImage(ai, prompt, outputPath) {
  console.log(`    Generating ${path.basename(outputPath)}...`);

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: prompt,
    config: {
      responseModalities: ["TEXT", "IMAGE"],
    },
  });

  const parts = response.candidates?.[0]?.content?.parts;
  if (!parts) throw new Error("No response from Nano Banana Pro");

  let imageBuffer = null;
  for (const part of parts) {
    if (part.inlineData) {
      imageBuffer = Buffer.from(part.inlineData.data, "base64");
      break;
    }
  }

  if (!imageBuffer) throw new Error("No image in response");

  await fs.writeFile(outputPath, imageBuffer);
  console.log(`    ✓ Saved (${(imageBuffer.length / 1024).toFixed(0)} KB)`);
  return outputPath;
}

async function run() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error("\n  Error: GEMINI_API_KEY environment variable is required.\n");
    process.exit(1);
  }

  const ai = new GoogleGenAI({ apiKey });
  await fs.mkdir(OUTPUT_DIR, { recursive: true });

  console.log(`\n╔══════════════════════════════════════════════════╗`);
  console.log(`║   CREATIVE PROPOSAL — Persona Asset Generator   ║`);
  console.log(`╚══════════════════════════════════════════════════╝\n`);
  console.log(`  Brand: ${BRAND.name}`);
  console.log(`  Persona: ${PERSONA.name}, ${PERSONA.age}, ${PERSONA.location}`);
  console.log(`  Output: ${path.resolve(OUTPUT_DIR)}\n`);

  // ── Step 1B: Full-Body Studio Avatar (9:16) ──────────────────
  console.log("  Step 1B: Full-Body Studio Avatar (9:16 portrait)...");
  try {
    await generateImage(ai,
      `Create a photorealistic full-body studio portrait photograph in 9:16 vertical portrait orientation.

SUBJECT: A ${PERSONA.age}-year-old American man named Jake. ${PERSONA.appearance}

WARDROBE: Wearing a fitted dark charcoal Carhartt work jacket over a black henley shirt, well-worn dark indigo jeans, and tan leather work boots. Sleeves slightly pushed up showing forearms.

POSE: Standing confidently, relaxed but strong posture. Weight slightly on one leg, arms relaxed at sides or one hand in jacket pocket. Looking directly at camera with a slight, confident half-smile. This is a man who's comfortable in his own skin.

PHOTOGRAPHY STYLE: Clean studio portrait. Seamless medium gray background. Professional studio lighting — key light from camera-left creating subtle shadow on right side of face. Fill light softening shadows. Rim light separating subject from background. Shot on 85mm lens, shallow depth of field on background, subject tack-sharp.

IMPORTANT: Photorealistic. This must look like an actual photograph taken in a professional studio. No illustration, no AI artifacts, no uncanny valley. Natural skin texture, realistic fabric wrinkles, genuine expression.`,
      path.join(OUTPUT_DIR, "avatar-fullbody.png")
    );
  } catch (err) {
    console.error(`    ✗ Failed: ${err.message}`);
  }

  // ── Step 2A: White Backdrop Headshot (1:1) ───────────────────
  console.log("\n  Step 2A: White Backdrop Headshot (1:1 square)...");
  try {
    await generateImage(ai,
      `Create a photorealistic professional headshot photograph in 1:1 square format.

SUBJECT: A ${PERSONA.age}-year-old American man. ${PERSONA.appearance} He is the same man from a professional portrait session — this is the headshot crop.

FRAMING: Head and shoulders, cropped from mid-chest up. Face centered in frame. Square 1:1 composition.

WARDROBE: Dark charcoal jacket over a black henley. Collar visible.

EXPRESSION: Warm, approachable, direct eye contact with camera. Slight confident smile — not corporate-forced, genuinely relaxed. The kind of face you'd trust to coach your kid's team.

BACKGROUND: Clean white/very light gray seamless backdrop. No texture, no gradient, just clean white.

LIGHTING: Professional studio. Soft key light from camera-left, fill light from camera-right. Catchlights visible in eyes. Clean, even skin tones. No harsh shadows.

PHOTOGRAPHY: Shot on 85mm portrait lens. Tack-sharp focus on eyes. Natural skin texture — pores, light stubble, sun lines around eyes. Absolutely photorealistic. No illustration, no AI look.`,
      path.join(OUTPUT_DIR, "headshot-white.png")
    );
  } catch (err) {
    console.error(`    ✗ Failed: ${err.message}`);
  }

  // ── Step 2B: Bokeh Headshot (1:1) ────────────────────────────
  console.log("\n  Step 2B: Bokeh Lifestyle Headshot (1:1 square)...");
  try {
    await generateImage(ai,
      `Create a photorealistic lifestyle headshot photograph in 1:1 square format.

SUBJECT: A ${PERSONA.age}-year-old American man. ${PERSONA.appearance} Same man as in a studio session, now photographed outdoors.

FRAMING: Head and shoulders, cropped from mid-chest up. Face centered. Square 1:1 composition.

WARDROBE: Same dark charcoal Carhartt jacket, slightly unzipped. Relaxed outdoor look.

EXPRESSION: Natural, candid-feeling smile. Looking at camera but relaxed — like he just turned to face the photographer mid-conversation. Genuine warmth.

BACKGROUND: Shot outdoors in late afternoon golden hour. Background is a beautiful bokeh blur of a Utah landscape — warm earth tones, hints of red rock, scattered desert brush, golden light. The background should be creamy and out of focus (f/1.8 bokeh), with the subject sharp.

LIGHTING: Natural golden hour side-lighting from camera-right. Warm skin tones. Subtle rim light from the setting sun. No artificial flash look.

PHOTOGRAPHY: Shot on 85mm at f/1.8. Shallow depth of field, background completely soft. Photorealistic — natural skin, real texture, genuine expression. Editorial lifestyle quality like Patagonia or REI catalog photography.`,
      path.join(OUTPUT_DIR, "headshot-bokeh.png")
    );
  } catch (err) {
    console.error(`    ✗ Failed: ${err.message}`);
  }

  // ── Step 3: Scene Banner (21:9 cinematic) ────────────────────
  console.log("\n  Step 3: Scene Banner (21:9 cinematic wide)...");
  try {
    await generateImage(ai,
      `Create a photorealistic cinematic wide banner photograph in 21:9 ultra-wide aspect ratio.

SCENE: A ${PERSONA.age}-year-old athletic father (${PERSONA.appearance}) standing at the edge of a Utah desert trail overlook at golden hour. He's looking out over a sweeping vista of red rock formations and desert valley below. His 12-year-old son stands next to him — both wearing riding gear (motocross jerseys, one in RFN red/black, the other in blue/black). Two electric dirt bikes (sleek, modern, red and blue) are parked behind them on the trail, slightly out of focus.

COMPOSITION: Ultra-wide cinematic framing. Father and son positioned at the left third of the frame. The vast Utah landscape stretches across the right two-thirds. Sky takes up the top 40% — dramatic golden hour clouds with warm orange and purple tones. The scale emphasizes the epic setting.

MOOD: Quiet moment of connection after a ride. Not action — reflection. Father's hand on son's shoulder. Both looking at the view, not the camera. The feeling is aspirational: "this is what life could look like."

LIGHTING: Golden hour, 30 minutes before sunset. Long shadows. Warm light hitting their faces and gear from the left. Lens flare acceptable. Rich, cinematic color grading — warm highlights, cool shadows.

PHOTOGRAPHY: Shot on 35mm wide-angle lens. Deep depth of field — everything reasonably sharp. Cinematic color grade. Photorealistic. This should look like a frame from a high-budget outdoor brand commercial. No illustration.`,
      path.join(OUTPUT_DIR, "scene-banner.png")
    );
  } catch (err) {
    console.error(`    ✗ Failed: ${err.message}`);
  }

  // ── Bonus: Mood Board (3x3 grid) ────────────────────────────
  console.log("\n  Bonus: Mood Board (3x3 editorial grid, 1:1 square)...");
  try {
    await generateImage(ai,
      `Create a photorealistic 3x3 editorial mood board grid image in 1:1 square format. The grid should have 9 equal tiles arranged in 3 rows of 3, with thin white borders (about 4px) between each tile. Each tile should be a distinct, high-quality photographic image.

BRAND: Ride RFN — electric dirt bikes. Colors: red, cobalt blue, black, white, silver.
PERSONA: Jake, 41, Utah dad, construction sales, outdoorsy, rides dirt bikes with his sons.

THE 9 TILES (describe each precisely):

TOP ROW:
1. Top-left: A 41-year-old athletic man in a dark Carhartt jacket, arms crossed, standing against a red rock wall. Confident half-smile. Portrait crop, outdoor natural light.
2. Top-center: Utah desert landscape at golden hour — dramatic red rock formations, wide open trail disappearing into the distance. No people. Cinematic, warm tones.
3. Top-right: Close-up of a sleek electric dirt bike wheel and suspension fork — red and black colorway, mechanical detail, studio-quality lighting on dark background. Product photography style.

MIDDLE ROW:
4. Middle-left: Father and young son fist-bumping while wearing motocross helmets. Both smiling. Outdoor setting, dust in the air. Authentic moment, not staged.
5. Middle-center: The words "RIDE RFN" in bold, condensed sans-serif typography — white text on solid black background. Clean, centered, stark. Minimal brand mark.
6. Middle-right: Overhead flat-lay of riding gear on concrete: motocross helmet (red/black), gloves, goggles, knee guards, water bottle. Organized, editorial styling.

BOTTOM ROW:
7. Bottom-left: A dirt trail winding through Utah scrub brush and red dirt, tire tracks visible. Late afternoon light. Inviting, adventurous.
8. Bottom-center: Color palette strip — 5 vertical swatches side by side: RFN red (#CC0000), cobalt blue (#0047AB), black (#0A0A0A), white (#FFFFFF), metallic silver (#C0C0C0). Clean graphic design style.
9. Bottom-right: Close-up of a man's weathered hands gripping dirt bike handlebars. Knuckles slightly dirty. Action-ready grip. Shallow depth of field.

IMPORTANT: Each tile must be a distinct image. The grid must be clearly organized with visible white borders between tiles. Photorealistic quality throughout. This should look like a professional creative agency's mood board for a brand pitch.`,
      path.join(OUTPUT_DIR, "mood-board.png")
    );
  } catch (err) {
    console.error(`    ✗ Failed: ${err.message}`);
  }

  console.log(`\n  ✓ Asset generation complete.`);
  console.log(`  📁 Output: ${path.resolve(OUTPUT_DIR)}\n`);
}

run().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
