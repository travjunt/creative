/**
 * Pipeline — runs the full asset generation for each persona, sequentially
 */
import { GoogleGenAI } from "@google/genai";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import {
  generateAvatar,
  generateTransparentAvatar,
  generateWhiteHeadshot,
  generateBokehHeadshot,
  generateSceneBanner,
  cleanProductImage,
  generateMoodBoard,
  generateAspirationTile,
} from "./services/asset-generator.mjs";
import { fetchLogo } from "./services/logo-fetcher.mjs";
import { compositeMoodBoard } from "./services/compositor.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUTPUT_ROOT = path.join(__dirname, "../output");

function slugify(str) {
  return str.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function buildSceneBrief(sc, idx) {
  // Builds a single-scene brief for the selected banner scene
  const lines = [];
  const bp = sc.basePersona;
  if (bp) {
    lines.push(`${bp.age}-year-old ${bp.gender} (${bp.ethnicity}). ${bp.bodyType}. ${bp.distinctiveFeatures}`);
  }
  const world = sc.worlds?.[idx] || '';
  const activity = sc.activities?.[idx] || '';
  const wardrobe = sc.wardrobe?.[idx] || '';
  if (world) lines.push(`Setting: ${world}`);
  if (activity) lines.push(`Activity: ${activity}`);
  if (wardrobe) lines.push(`Wardrobe: ${wardrobe}`);
  // socialContext intentionally excluded — it causes family members to appear in unrelated scenes
  return lines.join('\n');
}

function normalizePersona(persona) {
  const ageMatch = (persona.demographics?.ageRange || '').match(/(\d+)/);
  const age = ageMatch ? parseInt(ageMatch[1]) + 2 : 35;
  const sc = persona.sceneConfig;
  let appearance, style, environment, sceneBrief = null;

  if (sc?.basePersona) {
    appearance = [sc.basePersona.bodyType, sc.basePersona.distinctiveFeatures, persona.appearance].filter(Boolean).join('. ');
    style = sc.wardrobe?.[0] || persona.style || '';
    environment = sc.worlds?.[0] || persona.environment || '';
    const bannerIdx = sc.bannerScene ?? 0;
    sceneBrief = buildSceneBrief(sc, bannerIdx);
  } else {
    appearance = persona.appearance || '';
    style = persona.style || '';
    environment = persona.environment || '';
  }

  console.log(`[Persona] ${persona.name} — persona.style: "${persona.style}" | sceneWardrobe[0]: "${sc?.wardrobe?.[0] || '(none)'}"`);

  return {
    name: persona.name,
    age,
    location: persona.location || '',
    occupation: persona.occupation || '',
    appearance,
    // avatarStyle always uses the persona's day-to-day style, never scene wardrobe
    avatarStyle: persona.style || '',
    style,
    environment,
    lifestyle: persona.description || '',
    sceneBrief,
    sceneConfig: sc || null,
  };
}

async function withRetry(fn, retries = 3, delayMs = 8000) {
  for (let i = 1; i <= retries; i++) {
    try { return await fn(); }
    catch (err) {
      if (i === retries) throw err;
      await new Promise(r => setTimeout(r, delayMs));
    }
  }
}

async function runPersonaPipeline(ai, jobId, brand, persona, productImagePath, logoPath, callbacks) {
  const { onStep, onOutput, onAvatarReady, waitForAvatarApproval } = callbacks;

  const personaSlug = slugify(persona.name);
  const outputDir = path.join(OUTPUT_ROOT, jobId, personaSlug);
  await fs.mkdir(outputDir, { recursive: true });

  const norm = normalizePersona(persona);

  // Copy logo to persona dir if available
  let personaLogoPath;
  if (logoPath) {
    personaLogoPath = path.join(outputDir, 'brand-logo.png');
    await fs.copyFile(logoPath, personaLogoPath);
    onOutput(persona.name, 'Brand Logo', `${personaSlug}/brand-logo.png`);
  }

  // ── Clean product image (optional) ────────────────────────────
  let productHeroPath;
  if (productImagePath) {
    onStep(persona.name, 'Product', 'running', 'Relighting product image');
    try {
      productHeroPath = await withRetry(() => cleanProductImage(ai, productImagePath, brand, outputDir));
      // If Gemini returns a white-background image, retry once more against the result
      const sharpLib = (await import('sharp')).default;
      const { data } = await sharpLib(productHeroPath).resize(20, 20).raw().toBuffer({ resolveWithObject: true });
      const avgBrightness = data.reduce((s, v) => s + v, 0) / data.length;
      if (avgBrightness > 180) {
        onStep(persona.name, 'Product', 'running', 'Retrying for dark background…');
        productHeroPath = await withRetry(() => cleanProductImage(ai, productHeroPath, brand, outputDir));
      }
      onStep(persona.name, 'Product', 'done', 'Product hero ready');
      onOutput(persona.name, 'Product Hero', `${personaSlug}/product-hero.png`);
    } catch (err) {
      onStep(persona.name, 'Product', 'error', err.message);
    }
  }

  // ── Avatar (with approval loop) ────────────────────────────────
  let avatarPath;
  let avatarApproved = false;
  let regenNotes = '';

  while (!avatarApproved) {
    onStep(persona.name, 'Avatar', 'running', 'Creating persona avatar');
    try {
      avatarPath = await withRetry(() => generateAvatar(ai, norm, outputDir, regenNotes));
      onStep(persona.name, 'Avatar', 'done', 'Avatar generated — awaiting approval');

      // Notify UI and wait for decision — do NOT emit onOutput yet
      onAvatarReady(persona.name, `/output/${jobId}/${personaSlug}/avatar-fullbody.png`);
      onStep(persona.name, 'Avatar Approval', 'running', 'Waiting for your approval…');

      const result = await waitForAvatarApproval(persona.name);
      const decision = result?.decision ?? result;
      regenNotes = result?.notes || '';

      if (decision === 'approve') {
        onStep(persona.name, 'Avatar Approval', 'done', 'Avatar approved');
        // Only register the accepted avatar as an output
        onOutput(persona.name, 'Avatar — Full Body', `${personaSlug}/avatar-fullbody.png`);

        // Background-removed transparent version of the approved avatar
        onStep(persona.name, 'Avatar (Transparent)', 'running', 'Removing background');
        try {
          await generateTransparentAvatar(avatarPath, outputDir);
          onStep(persona.name, 'Avatar (Transparent)', 'done', 'Transparent avatar ready');
          onOutput(persona.name, 'Avatar — Transparent PNG', `${personaSlug}/avatar-fullbody-transparent.png`);
        } catch (err) {
          onStep(persona.name, 'Avatar (Transparent)', 'error', err.message);
        }

        avatarApproved = true;
      } else {
        // Regenerate — loop back with notes
        onStep(persona.name, 'Avatar Approval', 'running', 'Regenerating avatar…');
      }
    } catch (err) {
      onStep(persona.name, 'Avatar', 'error', err.message);
      throw new Error(`Avatar failed for ${persona.name} — cannot continue.`);
    }
  }

  // ── White headshot ─────────────────────────────────────────────
  onStep(persona.name, 'Headshot (White)', 'running', 'Creating studio headshot');
  let whiteHeadshotPath;
  try {
    whiteHeadshotPath = await withRetry(() => generateWhiteHeadshot(ai, norm, avatarPath, outputDir));
    onStep(persona.name, 'Headshot (White)', 'done');
    onOutput(persona.name, 'Headshot — White Backdrop', `${personaSlug}/headshot-white.png`);
  } catch (err) {
    onStep(persona.name, 'Headshot (White)', 'error', err.message);
  }

  // ── Bokeh headshot ─────────────────────────────────────────────
  onStep(persona.name, 'Headshot (Bokeh)', 'running', 'Creating lifestyle headshot');
  try {
    const ref = whiteHeadshotPath || avatarPath;
    await withRetry(() => generateBokehHeadshot(ai, norm, ref, outputDir));
    onStep(persona.name, 'Headshot (Bokeh)', 'done');
    onOutput(persona.name, 'Headshot — Bokeh Lifestyle', `${personaSlug}/headshot-bokeh.png`);
  } catch (err) {
    onStep(persona.name, 'Headshot (Bokeh)', 'error', err.message);
  }

  // ── Scene banner ───────────────────────────────────────────────
  onStep(persona.name, 'Scene Banner', 'running', 'Creating cinematic banner');
  try {
    await withRetry(() => generateSceneBanner(ai, brand, norm, avatarPath, outputDir, productHeroPath));
    onStep(persona.name, 'Scene Banner', 'done');
    onOutput(persona.name, 'Scene Banner', `${personaSlug}/scene-banner.png`);
  } catch (err) {
    onStep(persona.name, 'Scene Banner', 'error', err.message);
  }

  // ── Aspiration tile (when no product image provided) ──────────
  let tile3Path = productHeroPath || null;
  if (!tile3Path) {
    onStep(persona.name, 'Aspiration Tile', 'running', 'Generating aspirational lifestyle tile');
    try {
      tile3Path = await withRetry(() => generateAspirationTile(ai, brand, norm, avatarPath, outputDir));
      onStep(persona.name, 'Aspiration Tile', 'done', 'Aspiration tile ready');
    } catch (err) {
      onStep(persona.name, 'Aspiration Tile', 'error', err.message);
    }
  }

  // ── Mood board ─────────────────────────────────────────────────
  onStep(persona.name, 'Mood Board', 'running', 'Generating mood board');
  let moodBoardRaw;
  try {
    moodBoardRaw = await withRetry(() => generateMoodBoard(ai, brand, norm, avatarPath, outputDir, tile3Path));
    onStep(persona.name, 'Mood Board', 'done');
  } catch (err) {
    onStep(persona.name, 'Mood Board', 'error', err.message);
  }

  // ── Composite ──────────────────────────────────────────────────
  if (moodBoardRaw) {
    onStep(persona.name, 'Compositing', 'running', 'Adding logo and product to mood board');
    try {
      await compositeMoodBoard(moodBoardRaw, personaLogoPath, tile3Path, outputDir);
      onStep(persona.name, 'Compositing', 'done', 'Mood board finalized');
      onOutput(persona.name, 'Mood Board', `${personaSlug}/mood-board-final.png`);
    } catch (err) {
      onStep(persona.name, 'Compositing', 'error', err.message);
    }
  }
}

export async function runPipeline(jobId, brand, personas, productImagePath, preApprovedLogoPath, callbacks) {
  const { onPersonaStart, onPersonaDone, onStep, onOutput, onAvatarReady, waitForAvatarApproval, onDone, onError } = callbacks;

  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error('GEMINI_API_KEY is not set');

    const ai = new GoogleGenAI({ apiKey });
    const jobDir = path.join(OUTPUT_ROOT, jobId);
    await fs.mkdir(jobDir, { recursive: true });

    let logoPath = preApprovedLogoPath || null;
    if (!logoPath && brand.website) {
      try {
        logoPath = await fetchLogo(brand.website, jobDir);
      } catch (err) {
        console.log('[Logo] Auto-fetch failed:', err.message);
      }
    } else if (logoPath) {
      // Copy pre-approved logo into the job dir
      const dest = path.join(jobDir, 'brand-logo.png');
      await fs.copyFile(logoPath, dest);
      logoPath = dest;
    }

    for (let i = 0; i < personas.length; i++) {
      const persona = personas[i];
      onPersonaStart(i, persona.name, personas.length);

      try {
        await runPersonaPipeline(ai, jobId, brand, persona, productImagePath, logoPath, {
          onStep,
          onOutput,
          onAvatarReady,
          waitForAvatarApproval,
        });
      } catch (err) {
        onStep(persona.name, 'Pipeline', 'error', err.message);
      }

      onPersonaDone(i, persona.name);
    }

    onDone();
  } catch (err) {
    onError(err);
  }
}
