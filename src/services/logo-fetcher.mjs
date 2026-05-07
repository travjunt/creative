/**
 * Logo Fetcher — finds and downloads a brand's logo from their website
 */
import path from "path";
import fs from "fs/promises";

export async function fetchLogo(websiteUrl, outputDir) {
  const outputPath = path.join(outputDir, "brand-logo.png");

  // Normalize URL
  const base = websiteUrl.startsWith("http") ? websiteUrl : `https://${websiteUrl}`;

  // ── Try Clearbit Logo API first (most reliable) ──────────────
  try {
    const domain = new URL(base).hostname.replace(/^www\./, '');
    const clearbitUrl = `https://logo.clearbit.com/${domain}`;
    const res = await fetch(clearbitUrl, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; ProposalBuilder/1.0)" },
    });
    if (res.ok) {
      const contentType = res.headers.get("content-type") || "";
      if (contentType.match(/image/)) {
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length > 500) {
          await fs.writeFile(outputPath, buf);
          return outputPath;
        }
      }
    }
  } catch {}

  // ── Fall back to HTML scraping ───────────────────────────────

  // Fetch homepage HTML
  const html = await fetch(base, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; ProposalBuilder/1.0)" },
  }).then((r) => r.text());

  // Extract candidate logo URLs from common patterns
  const candidates = [];

  // <img> tags with logo/brand/mark in src, alt, class, or id
  const imgRegex = /<img[^>]+>/gi;
  let match;
  while ((match = imgRegex.exec(html)) !== null) {
    const tag = match[0];
    if (/logo|brand|mark|emblem/i.test(tag)) {
      const srcMatch = tag.match(/src=["']([^"']+)["']/i);
      if (srcMatch) candidates.push(srcMatch[1]);
    }
  }

  // <link rel="logo">, apple-touch-icon, or standard favicon
  const linkRegex = /<link[^>]+(?:logo|icon|apple-touch)[^>]*href=["']([^"']+)["'][^>]*>/gi;
  while ((match = linkRegex.exec(html)) !== null) {
    candidates.push(match[1]);
  }

  // og:image meta tag
  const ogMatch = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)
    || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
  if (ogMatch) candidates.push(ogMatch[1]);

  // twitter:image meta tag
  const twMatch = html.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i)
    || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image["']/i);
  if (twMatch) candidates.push(twMatch[1]);

  // SVG logos: <img src="*.svg"> in header/nav area
  const svgRegex = /src=["']([^"']*\.svg[^"']*?)["']/gi;
  while ((match = svgRegex.exec(html)) !== null) {
    const src = match[1];
    if (/logo|brand|mark|header|nav/i.test(src)) candidates.push(src);
  }

  if (!candidates.length) {
    throw new Error(`No logo found on ${base}. Please upload a logo file manually.`);
  }

  // Resolve relative URLs and try candidates until one works
  for (const candidate of candidates) {
    try {
      const logoUrl = candidate.startsWith("http")
        ? candidate
        : new URL(candidate, base).href;

      const res = await fetch(logoUrl, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; ProposalBuilder/1.0)" },
      });

      if (!res.ok) continue;

      const contentType = res.headers.get("content-type") || "";
      // Accept PNG, JPG, SVG, WebP, or unknown binary
      if (!contentType.match(/image|octet-stream|svg/)) continue;

      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 500) continue; // skip tiny/blank responses

      await fs.writeFile(outputPath, buf);
      return outputPath;
    } catch {
      continue;
    }
  }

  throw new Error(`Could not download logo from ${base}. Please upload a logo file manually.`);
}
