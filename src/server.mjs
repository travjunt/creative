/**
 * Creative Proposal Builder — Express server
 */
import express from "express";
import multer from "multer";
import { randomUUID } from "crypto";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import { researchBrand } from "./services/brand-researcher.mjs";
import { parseBrief } from "./services/brief-parser.mjs";
import { generatePersonas } from "./services/persona-generator.mjs";
import { generateStrategy } from "./services/strategy-generator.mjs";
import { generateSceneConfig } from "./services/scene-config-generator.mjs";
import { runPipeline } from "./pipeline.mjs";
import { uploadToDrive, listDriveFolders, uploadTextFile } from "./services/drive-uploader.mjs";
import { saveBrandProfile, listBrandProfiles } from "./services/profile-saver.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

const jobs = new Map();
const listeners = new Map();
const avatarApprovals = new Map(); // `${jobId}:${personaName}` → resolve fn

app.use(express.json());
app.use(express.static(path.join(__dirname, "../public")));
app.use("/output", express.static(path.join(__dirname, "../output")));

const upload = multer({ dest: path.join(__dirname, "../uploads/") });

function getAI() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
  return new GoogleGenAI({ apiKey });
}

// ── POST /api/parse-brief ────────────────────────────────────────
app.post("/api/parse-brief", upload.single("file"), async (req, res) => {
  try {
    const ai = getAI();
    let content, mimeType;

    if (req.file) {
      // PDF upload
      const fs = await import("fs/promises");
      const buf = await fs.readFile(req.file.path);
      content = buf.toString("base64");
      mimeType = "application/pdf";
      // Clean up temp file
      fs.unlink(req.file.path).catch(() => {});
    } else if (req.body.text) {
      content = req.body.text;
      mimeType = "text/plain";
    } else {
      return res.status(400).json({ error: "Provide a file or text" });
    }

    const result = await parseBrief(ai, content, mimeType);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/research-brand ─────────────────────────────────────
app.post("/api/research-brand", async (req, res) => {
  const { name, website } = req.body;
  if (!name || !website) return res.status(400).json({ error: "name and website required" });
  try {
    const ai = getAI();
    const data = await researchBrand(ai, name, website);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/generate-personas ──────────────────────────────────
app.post("/api/generate-personas", async (req, res) => {
  const { brand, count } = req.body;
  if (!brand) return res.status(400).json({ error: "brand required" });
  try {
    const ai = getAI();
    const personas = await generatePersonas(ai, brand, count || 3);
    res.json(personas);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/generate-strategy ──────────────────────────────────
app.post("/api/generate-strategy", async (req, res) => {
  const { brand, personas } = req.body;
  if (!brand || !personas?.length) return res.status(400).json({ error: "brand and personas required" });
  try {
    const ai = getAI();
    const strategies = await Promise.all(
      personas.map(p => generateStrategy(ai, brand, p))
    );
    console.log("Strategy result sample:", JSON.stringify(strategies[0]).slice(0, 200));
    res.json(strategies);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/generate-scene-config ─────────────────────────────
app.post("/api/generate-scene-config", async (req, res) => {
  const { brand, persona } = req.body;
  if (!persona) return res.status(400).json({ error: "persona required" });
  try {
    const ai = getAI();
    const sceneConfig = await generateSceneConfig(ai, brand || {}, persona);
    res.json(sceneConfig);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/fetch-logo ─────────────────────────────────────────
app.post("/api/fetch-logo", async (req, res) => {
  const { website } = req.body;
  if (!website) return res.status(400).json({ error: "website required" });
  try {
    const tmpDir = path.join(__dirname, "../uploads");
    await import("fs/promises").then(fs => fs.mkdir(tmpDir, { recursive: true }));
    const { fetchLogo } = await import("./services/logo-fetcher.mjs");
    const logoPath = await fetchLogo(website, tmpDir);
    const buf = await import("fs/promises").then(fs => fs.readFile(logoPath));
    const base64 = buf.toString("base64");
    const ext = path.extname(logoPath).toLowerCase();
    const mime = ext === ".svg" ? "image/svg+xml" : ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" : "image/png";
    res.json({ dataUrl: `data:${mime};base64,${base64}`, path: logoPath });
  } catch (err) {
    res.status(404).json({ error: err.message });
  }
});

// ── POST /api/generate ───────────────────────────────────────────
const uploadFields = upload.fields([
  { name: "productImage", maxCount: 1 },
  { name: "logoFile", maxCount: 1 },
]);
app.post("/api/generate", uploadFields, (req, res) => {
  const jobId = randomUUID();
  let brand, personas;
  try {
    brand = JSON.parse(req.body.brand);
    personas = JSON.parse(req.body.personas);
  } catch {
    return res.status(400).json({ error: "Invalid JSON in brand or personas" });
  }

  const productFile = req.files?.["productImage"]?.[0];
  const logoFile = req.files?.["logoFile"]?.[0];

  if (!personas?.length) return res.status(400).json({ error: "At least one persona required" });

  // Init job — outputs keyed by persona name
  const outputMap = {};
  personas.forEach(p => { outputMap[p.name] = []; });

  jobs.set(jobId, {
    status: "running",
    personas: personas.map(p => ({ name: p.name, status: "queued", steps: [] })),
    outputs: outputMap,
  });
  listeners.set(jobId, new Set());

  res.json({ jobId });

  runPipeline(jobId, brand, personas, productFile?.path || null, logoFile?.path || null, {
    onAvatarReady(personaName, url) {
      broadcast(jobId, { type: 'avatar-ready', personaName, url });
    },
    waitForAvatarApproval(personaName) {
      return new Promise(resolve => {
        avatarApprovals.set(`${jobId}:${personaName}`, resolve);
      });
    },
    onPersonaStart(index, name) {
      const job = jobs.get(jobId);
      job.personas[index].status = "running";
      broadcast(jobId, { type: "persona-start", index, name, total: personas.length });
    },
    onStep(personaName, stepName, status, message) {
      const job = jobs.get(jobId);
      const p = job.personas.find(p => p.name === personaName);
      if (!p) return;
      const existing = p.steps.find(s => s.name === stepName);
      if (existing) { existing.status = status; existing.message = message; }
      else p.steps.push({ name: stepName, status, message });
      broadcast(jobId, { type: "step", personaName, steps: p.steps });
    },
    onOutput(personaName, assetName, filePath) {
      const job = jobs.get(jobId);
      if (job.outputs[personaName]) {
        job.outputs[personaName].push({ name: assetName, url: `/output/${jobId}/${filePath}` });
      }
      broadcast(jobId, { type: "output", personaName, outputs: job.outputs });
    },
    onPersonaDone(index, name) {
      const job = jobs.get(jobId);
      job.personas[index].status = "done";
      broadcast(jobId, { type: "persona-done", index, name });
    },
    onDone() {
      const job = jobs.get(jobId);
      job.status = "done";
      broadcast(jobId, { type: "done", outputs: job.outputs });
      closeListeners(jobId);
    },
    onError(err) {
      const job = jobs.get(jobId);
      job.status = "error";
      broadcast(jobId, { type: "error", message: err.message });
      closeListeners(jobId);
    },
  });
});

// ── GET /api/progress/:jobId — SSE ──────────────────────────────
app.get("/api/progress/:jobId", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  const job = jobs.get(req.params.jobId);
  if (!job) {
    res.write(`data: ${JSON.stringify({ type: "error", message: "Job not found" })}\n\n`);
    return res.end();
  }

  res.write(`data: ${JSON.stringify({ type: "state", job })}\n\n`);

  if (job.status === "done" || job.status === "error") return res.end();

  const set = listeners.get(req.params.jobId);
  set.add(res);
  req.on("close", () => { const s = listeners.get(req.params.jobId); if (s) s.delete(res); });
});

// ── POST /api/avatar-decision/:jobId/:personaName ────────────────
app.post("/api/avatar-decision/:jobId/:personaName", (req, res) => {
  const key = `${req.params.jobId}:${decodeURIComponent(req.params.personaName)}`;
  const resolve = avatarApprovals.get(key);
  if (!resolve) return res.status(404).json({ error: "No pending avatar approval" });
  avatarApprovals.delete(key);
  resolve({ decision: req.body.decision, notes: req.body.notes || '' });
  res.json({ ok: true });
});

// ── GET /api/jobs/:jobId ─────────────────────────────────────────
app.get("/api/jobs/:jobId", (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ error: "Not found" });
  res.json(job);
});

// ── GET /api/drive-folders ───────────────────────────────────────
app.get("/api/drive-folders", async (req, res) => {
  try {
    const folders = await listDriveFolders();
    res.json(folders);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/brand-profiles ──────────────────────────────────────
app.get("/api/brand-profiles", async (req, res) => {
  try {
    const profiles = await listBrandProfiles();
    res.json(profiles);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/approve/:jobId ─────────────────────────────────────
app.post("/api/approve/:jobId", async (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ error: "Not found" });
  const outputDir = path.join(__dirname, "../output", req.params.jobId);
  const { brandName, brand, personas, folderId, newFolderName } = req.body;

  try {
    // Resolve destination: use selected folder, or create a new one
    let targetFolderId = folderId || null;
    if (!targetFolderId && newFolderName) {
      const { createDriveFolder } = await import("./services/drive-uploader.mjs");
      targetFolderId = await createDriveFolder(newFolderName);
    }

    // 1. Upload assets to Drive (to the user-selected folder)
    const result = await uploadToDrive(
      outputDir, req.params.jobId,
      brandName || "Proposal",
      job.personas.map(p => p.name),
      targetFolderId
    );

    // 2. Save brand profile to Obsidian vault
    if (brand) {
      const { markdown, safeName } = await saveBrandProfile(brand, personas || []);

      // 3. Upload brand profile markdown into the same Drive folder
      if (result.rootId) {
        await uploadTextFile(markdown, `${safeName} — Brand Profile.md`, result.rootId);
      }
    }

    res.json({ success: true, folderUrl: result.folderUrl, folderName: result.folderName });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

function broadcast(jobId, data) {
  const set = listeners.get(jobId);
  if (!set) return;
  const msg = `data: ${JSON.stringify(data)}\n\n`;
  for (const res of set) { try { res.write(msg); } catch {} }
}

function closeListeners(jobId) {
  const set = listeners.get(jobId);
  if (!set) return;
  for (const res of set) { try { res.end(); } catch {} }
  set.clear();
}

app.listen(PORT, () => {
  console.log(`\n  Creative Proposal Builder`);
  console.log(`  → http://localhost:${PORT}\n`);
});
