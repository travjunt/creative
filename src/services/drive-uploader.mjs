/**
 * Drive Uploader — uploads job assets to Google Drive, one subfolder per persona
 *
 * Requires env vars:
 *   GOOGLE_SERVICE_ACCOUNT_JSON  — path to service account key file
 *   GOOGLE_DRIVE_FOLDER_ID       — ID of the parent Drive folder
 */
import { google } from "googleapis";
import fs from "fs";
import fsP from "fs/promises";
import path from "path";

const ASSET_NAMES = {
  "avatar-fullbody.png":  "Avatar — Full Body",
  "headshot-white.png":   "Headshot — White Backdrop",
  "headshot-bokeh.png":   "Headshot — Bokeh Lifestyle",
  "scene-banner.png":     "Scene Banner",
  "product-hero.png":     "Product Hero",
  "mood-board-final.png": "Mood Board",
  "brand-logo.png":       "Brand Logo",
};

async function uploadFolder(drive, localDir, parentId) {
  const files = await fsP.readdir(localDir).catch(() => []);
  for (const filename of files) {
    if (!ASSET_NAMES[filename]) continue;
    const filePath = path.join(localDir, filename);
    await drive.files.create({
      requestBody: { name: ASSET_NAMES[filename], parents: [parentId] },
      media: { mimeType: "image/png", body: fs.createReadStream(filePath) },
    });
  }
}

export async function createDriveFolder(name) {
  const keyPath = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  const parentFolderId = process.env.GOOGLE_DRIVE_FOLDER_ID;
  if (!keyPath || !parentFolderId) throw new Error("Google Drive not configured.");

  const auth = new google.auth.GoogleAuth({
    keyFile: keyPath,
    scopes: ["https://www.googleapis.com/auth/drive"],
  });
  const drive = google.drive({ version: "v3", auth });
  const res = await drive.files.create({
    requestBody: {
      name,
      mimeType: "application/vnd.google-apps.folder",
      parents: [parentFolderId],
    },
    fields: "id",
  });
  return res.data.id;
}

export async function listDriveFolders() {
  const keyPath = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  const parentFolderId = process.env.GOOGLE_DRIVE_FOLDER_ID;
  if (!keyPath || !parentFolderId) return [];

  const auth = new google.auth.GoogleAuth({
    keyFile: keyPath,
    scopes: ["https://www.googleapis.com/auth/drive"],
  });
  const drive = google.drive({ version: "v3", auth });
  const res = await drive.files.list({
    q: `'${parentFolderId}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
    fields: "files(id, name)",
    orderBy: "name",
  });
  return res.data.files || [];
}

export async function uploadToDrive(jobDir, jobId, brandName = "Proposal", personaNames = [], targetFolderId = null) {
  const keyPath = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  const parentFolderId = targetFolderId || process.env.GOOGLE_DRIVE_FOLDER_ID;

  if (!keyPath || !parentFolderId) {
    throw new Error(
      "Google Drive not configured. Set GOOGLE_SERVICE_ACCOUNT_JSON and GOOGLE_DRIVE_FOLDER_ID in your .env file."
    );
  }

  const auth = new google.auth.GoogleAuth({
    keyFile: keyPath,
    scopes: ["https://www.googleapis.com/auth/drive"],
  });
  const drive = google.drive({ version: "v3", auth });

  // Create root folder: "BrandName — YYYY-MM-DD"
  const date = new Date().toISOString().split("T")[0];
  const folderName = `${brandName} — ${date}`;

  const rootRes = await drive.files.create({
    requestBody: {
      name: folderName,
      mimeType: "application/vnd.google-apps.folder",
      parents: [parentFolderId],
    },
    fields: "id, webViewLink",
  });

  const rootId = rootRes.data.id;
  const folderUrl = rootRes.data.webViewLink;

  // Create a subfolder per persona and upload assets
  const subdirs = await fsP.readdir(jobDir).catch(() => []);

  for (const subdir of subdirs) {
    const subdirPath = path.join(jobDir, subdir);
    const stat = await fsP.stat(subdirPath).catch(() => null);
    if (!stat?.isDirectory()) continue;

    // Use matching persona name if available, else use dir name
    const personaName = personaNames.find(n =>
      n.toLowerCase().replace(/[^a-z0-9]+/g, '-').startsWith(subdir.slice(0, 4))
    ) || subdir;

    const subRes = await drive.files.create({
      requestBody: {
        name: personaName,
        mimeType: "application/vnd.google-apps.folder",
        parents: [rootId],
      },
      fields: "id",
    });

    await uploadFolder(drive, subdirPath, subRes.data.id);
  }

  return { folderUrl, folderName, rootId };
}

export async function uploadTextFile(content, filename, parentFolderId) {
  const keyPath = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!keyPath || !parentFolderId) return;

  const { Readable } = await import("stream");
  const auth = new google.auth.GoogleAuth({
    keyFile: keyPath,
    scopes: ["https://www.googleapis.com/auth/drive"],
  });
  const drive = google.drive({ version: "v3", auth });
  await drive.files.create({
    requestBody: { name: filename, parents: [parentFolderId], mimeType: "text/plain" },
    media: { mimeType: "text/plain", body: Readable.from([content]) },
  });
}
