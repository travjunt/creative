/**
 * Asset Generator — all Nano Banana Pro (Gemini 3 Pro Image) calls
 * Handles: avatar, headshots, scene banner, mood board, product cleanup
 */
import fs from "fs/promises";
import path from "path";
import sharp from "sharp";
import { removeBackground } from "@imgly/background-removal-node";

const MODEL = "gemini-3-pro-image-preview";

async function generateImage(ai, parts, outputPath) {
  const response = await ai.models.generateContent({
    model: MODEL,
    contents: [{ role: "user", parts }],
    config: { responseModalities: ["TEXT", "IMAGE"] },
  });

  const resParts = response.candidates?.[0]?.content?.parts;
  if (!resParts) throw new Error("No response from model");

  for (const part of resParts) {
    if (part.inlineData) {
      const buf = Buffer.from(part.inlineData.data, "base64");
      await fs.writeFile(outputPath, buf);
      return outputPath;
    }
  }
  throw new Error("No image in response");
}

function toB64(buf) {
  return buf.toString("base64");
}

/**
 * Resize an image to fit within maxDim before base64-encoding as a reference.
 * Gemini charges per 512×512 tile — sending a 768×1376 avatar costs 6 tiles (1548 tokens)
 * vs 2 tiles (516 tokens) at 512px wide. Output quality is unaffected since this is
 * only the reference input, not the generated output.
 */
async function toB64Ref(imagePath, maxDim = 512) {
  const buf = await sharp(imagePath)
    .resize(maxDim, maxDim, { fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 85 })
    .toBuffer();
  return buf.toString("base64");
}

function personTerms(persona) {
  const g = (persona.sceneConfig?.basePersona?.gender || '').toLowerCase();
  if (g === 'female' || g === 'woman') return { subject: 'woman', possessive: 'her', pronoun: 'she' };
  if (g === 'male' || g === 'man') return { subject: 'man', possessive: 'his', pronoun: 'he' };
  return { subject: 'person', possessive: 'their', pronoun: 'they' };
}

// ── Avatar (9:16 full-body) ──────────────────────────────────────
export async function generateAvatar(ai, persona, outputDir, regenNotes = '') {
  const sc = persona.sceneConfig;
  const ethnicityNote = sc?.basePersona?.ethnicity ? `${sc.basePersona.ethnicity}. ` : '';
  const wardrobeNote = persona.avatarStyle || persona.style || "Business casual — fitted trousers, collared shirt or blouse.";
  const occupationNote = persona.occupation ? `They are a ${persona.occupation}.` : '';
  const notesLine = regenNotes ? `\nREVISION NOTES (apply these changes): ${regenNotes}` : '';

  console.log(`[Avatar] ${persona.name} — wardrobeNote: "${wardrobeNote}"`);

  const prompt = `WARDROBE REQUIREMENT (read this first): The subject is wearing their everyday street clothes. ${occupationNote} Outfit: ${wardrobeNote}. Regular daywear — no robes, no spa attire, no sleepwear, no loungewear, no towels, no athletic recovery gear worn as an outfit.

FRAMING REQUIREMENT (read this first): This is a FULL-BODY portrait — head to feet must be fully visible. Include the entire body from the top of the head all the way down to AND INCLUDING the feet/shoes. Do NOT crop at the ankles, knees, thighs, or waist. The subject's shoes must be clearly visible at the bottom of the frame, with a small margin of floor/backdrop visible beneath them.

Create a photorealistic full-body studio portrait, 9:16 vertical orientation.

SUBJECT: ${persona.age}-year-old ${ethnicityNote}${persona.appearance}
CLOTHING: ${wardrobeNote} — street clothes they would wear going to work or running errands.
POSE: Standing confidently, slight half-smile, direct eye contact. Weight slightly on one leg. Both feet visible and planted on the ground.
FRAMING: Full body head-to-feet. Top of head near the upper edge of the frame; shoes/feet fully in frame near the bottom edge with a small margin of backdrop visible below the feet.
BACKGROUND: Seamless medium gray studio backdrop.
LIGHTING: Professional studio — key light camera-left, fill light, rim light separating subject.
LENS: 85mm portrait. Tack-sharp focus. Photorealistic — no illustration, no AI artifacts.${notesLine}

REMINDER: Full body — head AND feet must be visible. Do not crop the feet. Shoes must be in the frame.`;

  const out = path.join(outputDir, "avatar-fullbody.png");
  return generateImage(ai, [{ text: prompt }], out);
}

// ── Transparent Avatar (background removed) ─────────────────────
export async function generateTransparentAvatar(avatarPath, outputDir) {
  // Library requires path string, Blob, or URL — raw Buffer fails format detection
  const blob = await removeBackground(avatarPath);
  const out = path.join(outputDir, "avatar-fullbody-transparent.png");
  const arrayBuffer = await blob.arrayBuffer();
  await fs.writeFile(out, Buffer.from(arrayBuffer));
  return out;
}

// ── White Backdrop Headshot (1:1) ────────────────────────────────
export async function generateWhiteHeadshot(ai, persona, avatarPath, outputDir) {
  const avatarB64 = await toB64Ref(avatarPath);
  const { subject, possessive } = personTerms(persona);
  const wardrobeNote = persona.avatarStyle || persona.style || "everyday street clothes";
  const prompt = `WARDROBE REQUIREMENT (read this first): Keep the EXACT same outfit the ${subject} is wearing in the reference photo. Outfit description: ${wardrobeNote}. Do NOT change clothing. Do NOT add a suit, blazer, tie, or business attire. Do NOT swap to formalwear of any kind.

FRAMING REQUIREMENT (read this first): This is a TIGHT TRADITIONAL HEADSHOT — head and upper shoulders only. Top of frame is just above the top of the head with a small margin. Bottom of frame stops at the collarbone or top of the shoulders. DO NOT show mid-chest, brooches, full torso, or waist. The face fills the majority of the frame. NOT a 3/4 portrait, NOT a half-body shot — a true headshot.

Using the ${subject} in this photo as reference, create a photorealistic studio headshot, 1:1 square.

SUBJECT: Same ${subject} — ${persona.age}-year-old. Keep ${possessive} exact face, hair, build, AND clothing from the reference.
FRAMING: Tight headshot — head and upper shoulders only. Crop at the collarbone, NOT at mid-chest. Face fills the majority of the frame.
EXPRESSION: Warm, approachable, direct eye contact. Confident, relaxed smile.
BACKGROUND: Clean white/very light gray seamless backdrop.
LIGHTING: Soft studio — key light camera-left, fill camera-right. Catchlights visible in eyes.
LENS: 85mm. Tack-sharp focus on eyes. Photorealistic — no illustration.

REMINDER: Tight headshot crop — collarbone up only, no mid-chest, no torso. Clothing must match the reference photo exactly. Only framing and background change.`;

  const out = path.join(outputDir, "headshot-white.png");
  return generateImage(ai, [
    { inlineData: { mimeType: "image/png", data: avatarB64 } },
    { text: prompt },
  ], out);
}

// ── Bokeh Headshot (1:1) ─────────────────────────────────────────
export async function generateBokehHeadshot(ai, persona, whiteHeadshotPath, outputDir) {
  const refB64 = await toB64Ref(whiteHeadshotPath);
  const { subject, possessive } = personTerms(persona);
  const wardrobeNote = persona.avatarStyle || persona.style || "everyday street clothes";
  const prompt = `WARDROBE REQUIREMENT (read this first): Keep the EXACT same outfit the ${subject} is wearing in the reference photo. Outfit description: ${wardrobeNote}. Do NOT change clothing. Do NOT add a suit, blazer, tie, or business attire. Do NOT swap to formalwear of any kind.

FRAMING REQUIREMENT (read this first): This is a TIGHT TRADITIONAL HEADSHOT — head and upper shoulders only. Top of frame is just above the top of the head with a small margin. Bottom of frame stops at the collarbone or top of the shoulders. DO NOT show mid-chest, brooches, full torso, or waist. The face fills the majority of the frame. NOT a 3/4 portrait, NOT a half-body shot — a true headshot.

Using the ${subject} in this photo as reference, create a photorealistic outdoor lifestyle headshot, 1:1 square.

SUBJECT: Same ${subject} exactly — keep ${possessive} face, hair, build, AND clothing from the reference. Now photographed outdoors.
FRAMING: Tight headshot — head and upper shoulders only. Crop at the collarbone, NOT at mid-chest. Face fills the majority of the frame.
EXPRESSION: Natural candid-feeling smile, relaxed, genuine warmth.
BACKGROUND: Outdoors, late afternoon golden hour. Beautiful bokeh blur — warm earth tones, ${persona.environment || "green trees, warm light"}. Completely soft background (f/1.8).
LIGHTING: Natural golden hour side-lighting. Warm skin tones. Subtle rim light from setting sun.
LENS: 85mm f/1.8. Shallow depth of field. Photorealistic — editorial lifestyle quality.

REMINDER: Tight headshot crop — collarbone up only, no mid-chest, no torso. Clothing must match the reference photo exactly. Only framing, background, and lighting change.`;

  const out = path.join(outputDir, "headshot-bokeh.png");
  return generateImage(ai, [
    { inlineData: { mimeType: "image/png", data: refB64 } },
    { text: prompt },
  ], out);
}

// ── Scene Banner (21:9 cinematic) ────────────────────────────────
export async function generateSceneBanner(ai, brand, persona, avatarPath, outputDir, productHeroPath) {
  const avatarB64 = await toB64Ref(avatarPath);
  const parts = [{ inlineData: { mimeType: "image/jpeg", data: avatarB64 } }];

  if (productHeroPath) {
    try {
      const productB64 = await toB64Ref(productHeroPath);
      parts.push({ inlineData: { mimeType: "image/jpeg", data: productB64 } });
    } catch {}
  }

  const productNote = productHeroPath
    ? `The product must be the exact ${brand.product || "product"} shown in the second reference image — no substitutions.`
    : "";

  const sceneDescription = persona.sceneBrief
    ? persona.sceneBrief
    : (persona.lifestyle || "Outdoors, golden hour, aspirational lifestyle moment.");

  const { subject } = personTerms(persona);
  const prompt = `CRITICAL RULE — READ FIRST: Generate ONE single unbroken photograph with no dividing lines, no borders, no panels, no frames within frames, and no split-screen. The entire output must be one seamless continuous image as if shot with a single camera exposure. Any split, panel, diptych, or triptych layout is a failure.

Using the ${subject} in the reference photo as the person in this scene, create a photorealistic cinematic lifestyle photograph in 21:9 ultra-wide aspect ratio.

SCENE: ${sceneDescription}
PRODUCT: ${brand.product || brand.name} is naturally present in the environment. ${productNote}
COMPOSITION: The ${subject} occupies the left third of the frame. The environment extends seamlessly to fill the full width — no cuts, no panels, one continuous shot.
MOOD: Quiet aspirational moment. The feeling: "this is what life looks like when you make the right call."
LIGHTING: Warm, cinematic. Task or ambient lighting appropriate to the space. Rich shadows, intentional color grade.
LENS: 35mm wide. Deep depth of field. Photorealistic — no illustration, no graphic novel style, no composite feel.

REMINDER: ONE image. No split panels. No side-by-side frames. One seamless photograph.`;

  const out = path.join(outputDir, "scene-banner.png");
  parts.push({ text: prompt });
  await generateImage(ai, parts, out);

  // Enforce exact 21:9 — resize to 1920 wide, crop height to 817px (21:9 = 1920÷9×4.333)
  const TARGET_W = 1920;
  const TARGET_H = 817; // 1920 / (21/9) ≈ 817
  const meta = await sharp(out).metadata();
  const scaleW = TARGET_W / meta.width;
  const scaledH = Math.round(meta.height * scaleW);
  const cropTop = Math.max(0, Math.round((scaledH - TARGET_H) / 2));
  await sharp(out)
    .resize(TARGET_W, scaledH)
    .extract({ left: 0, top: cropTop, width: TARGET_W, height: Math.min(TARGET_H, scaledH) })
    .png()
    .toFile(out + '.tmp');
  await fs.rename(out + '.tmp', out);

  return out;
}

// ── Clean Product Image (studio reframe) ─────────────────────────
export async function cleanProductImage(ai, productImagePath, brand, outputDir) {
  const productB64 = await toB64Ref(productImagePath, 768);
  const prompt = `This is a product photo of ${brand.product || "a product"} by ${brand.name}. Create a professional studio product shot:

- Pure black/very dark seamless background
- Professional studio lighting: key light upper-left, soft fill, subtle rim highlight
- Product sharply in focus, centered, slightly angled for dimension
- Clean, premium advertising photography — the kind used in high-end brand campaigns
- Remove any distracting background elements
- 1:1 square format

Photorealistic. No illustration. This should look like a $5,000 product photography session.`;

  const out = path.join(outputDir, "product-hero.png");
  return generateImage(ai, [
    { inlineData: { mimeType: "image/png", data: productB64 } },
    { text: prompt },
  ], out);
}

function splitTagline(tagline) {
  const words = (tagline || '').trim().split(/\s+/);
  const half = Math.ceil(words.length / 2);
  return [words.slice(0, half).join(' '), words.slice(half).join(' ')];
}

// ── Aspiration Tile (tile 3 fallback when no product image) ──────
// No person in frame — creates an environmental/brand-world scene distinct from tiles 1 & 2.
export async function generateAspirationTile(ai, brand, persona, avatarPath, outputDir) {
  const isProductBrand = brand.isProductBrand !== false;

  const env = persona.sceneConfig?.worlds?.[1]
    || persona.environment
    || persona.sceneConfig?.worlds?.[0]
    || "an aspirational outdoor environment";

  const scenePrompt = isProductBrand
    ? `A close-up or intimate detail shot that evokes owning and using ${brand.product || brand.name}.
       Could be: hands gripping the product, the product resting in a natural setting, a macro texture detail,
       or a still-life arrangement that tells the product's story. No faces or full figures.`
    : `A symbolic scene representing the transformation or outcome ${brand.name} delivers to its clients.
       Show the RESULT — not the process. Could be: a beautiful space, a symbolic moment of achievement,
       a lifestyle detail, or an environmental scene that captures the feeling of success.
       No faces or full figures.`;

  const prompt = `Create a photorealistic 1:1 square editorial image for a premium brand mood board.

CONCEPT: ${scenePrompt}
ENVIRONMENT: ${env}
MOOD: Premium, aspirational, authentic. The kind of image that appears in a high-end editorial spread —
      beautiful composition, intentional. Evokes desire and quality without showing people.
LIGHTING: Rich, directional — golden hour or controlled studio depending on scene. Deep shadows,
          warm highlights. Cinematic color grade.
STYLE: No people, no faces, no full figures. No text, no logos, no labels anywhere.
FORMAT: 1:1 square. Photorealistic. Professional creative agency quality.`;

  const out = path.join(outputDir, "aspiration-tile.png");
  return generateImage(ai, [{ text: prompt }], out);
}

// ── Mood Board (3x3 grid, raw — tiles 3 & 5 are black placeholders) ──
export async function generateMoodBoard(ai, brand, persona, avatarPath, outputDir, productHeroPath) {
  const avatarB64 = await toB64Ref(avatarPath);
  const parts = [{ inlineData: { mimeType: "image/jpeg", data: avatarB64 } }];

  if (productHeroPath) {
    try {
      const productB64 = await toB64Ref(productHeroPath);
      parts.push({ inlineData: { mimeType: "image/jpeg", data: productB64 } });
    } catch {}
  }

  const colors = brand.colors?.length ? brand.colors.join(", ") : "primary brand colors";
  const [tagLine1, tagLine2] = splitTagline(brand.tagline || brand.name?.toUpperCase() || '');
  const productNote = productHeroPath
    ? `Any tile showing the product must use the exact ${brand.product || "product"} from the second reference image — not a generic or different version.`
    : "";

  const sc = persona.sceneConfig;
  const tile2Scene = sc?.worlds?.[0]
    ? `${sc.worlds[0]}. No people. Cinematic.`
    : (persona.environment || "Sweeping landscape at golden hour. No people. Cinematic, warm tones.");
  const tile4Scene = sc?.worlds?.[1]
    ? `${sc.worlds[1]}. No people, no text, no words anywhere.`
    : "Remote rugged terrain: mountains, desert, or open wilderness. Absolutely no people, no text, no words, no numbers, no labels anywhere in this tile. Only sky, earth, rock, trees, light. Golden hour. Cinematic quality.";

  const { subject, possessive } = personTerms(persona);
  const prompt = `Using the ${subject} in the first reference photo, create a photorealistic 3×3 editorial mood board, exactly 1:1 square format.

GRID RULES — follow exactly:
- 9 equal tiles arranged in 3 columns × 3 rows.
- Every tile is the same size: exactly 1/3 of total width × 1/3 of total height.
- Thin white separator lines between tiles. Each tile is fully contained within its cell — NO tile bleeds or extends into an adjacent cell.
- Tiles 3 and 5 are solid black placeholder squares — do not fill them with imagery.

${productNote}

ROW 1 (top):
Tile 1 (top-left): This exact ${subject} — candid portrait, confident half-smile, outdoor natural light. Head-and-shoulders. No text.
Tile 2 (top-center): ${tile2Scene} No people. No text.
Tile 3 (top-right): SOLID BLACK. Pure black square, RGB(0,0,0). No image. No gradient. Nothing.

ROW 2 (middle):
Tile 4 (middle-left): Single square landscape photograph. ${tile4Scene} No people. No text. Square crop — do NOT make this tile wide or panoramic.
Tile 5 (center): SOLID BLACK. Pure black square, RGB(0,0,0). No image. No gradient. Nothing. This is a reserved placeholder.
Tile 6 (middle-right): Extreme close-up of the ${brand.product || "product"} — detail shot, texture, material. Sharp focus. No text.

ROW 3 (bottom):
Tile 7 (bottom-left): BRAND COLOR PALETTE — five equal-width vertical stripes, full height, edge-to-edge, no gaps. Left to right: ${colors}. Flat solid fills only — no gradients, no texture, no labels.
Tile 8 (bottom-center): Bold condensed white sans-serif type on solid black. EXACTLY TWO lines:
   LINE 1: "${tagLine1}"
   LINE 2: "${tagLine2}"
   Each word once. Centered. No other text.
Tile 9 (bottom-right): This ${subject} in a genuine emotional moment with someone ${possessive} cares about. ${brand.product || "product"} visible in background. Warm, late afternoon light. No text.

Photorealistic throughout. Professional creative agency quality.`;

  const out = path.join(outputDir, "mood-board-raw.png");
  parts.push({ text: prompt });
  return generateImage(ai, parts, out);
}
