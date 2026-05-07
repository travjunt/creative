/**
 * Profile Saver — saves brand profiles to the Obsidian vault
 * and lists existing saved profiles for the dropdown.
 *
 * Vault path: ~/Documents/Brand Studio/Brand Profiles/
 * Each brand gets a subfolder with a .md (human-readable) and .json (machine-readable) file.
 */
import fsP from 'fs/promises';
import path from 'path';
import os from 'os';

const VAULT_PATH = path.join(os.homedir(), 'Documents', 'Brand Studio', 'Brand Profiles');

export async function saveBrandProfile(brand, personas = []) {
  const brandName = (brand.name || 'Unknown Brand').trim();
  const safeName = brandName.replace(/[^a-zA-Z0-9 &\-]/g, '').trim();
  const brandDir = path.join(VAULT_PATH, safeName);

  await fsP.mkdir(brandDir, { recursive: true });

  const date = new Date().toISOString().split('T')[0];
  const colors = (brand.colors || []).length
    ? (brand.colors).map(c => `  - ${c}`).join('\n')
    : '  - (none saved)';
  const competitive = Array.isArray(brand.competitiveSet)
    ? brand.competitiveSet.join(', ')
    : brand.competitiveSet || '—';
  const themes = Array.isArray(brand.creativeThemes)
    ? brand.creativeThemes.join(', ')
    : brand.creativeThemes || '—';

  const personaSummaries = personas.map(p => {
    const demo = p.demographics || {};
    return `### ${p.name}
- **Age:** ${demo.ageRange || '—'} | **Gender:** ${demo.gender || '—'} | **Income:** ${demo.income || '—'}
- **Occupation:** ${p.occupation || '—'}
- **Location:** ${p.location || '—'}
- **Description:** ${p.description || '—'}
- **Values:** ${Array.isArray(p.values) ? p.values.join(', ') : p.values || '—'}
- **Motivations:** ${p.motivations || '—'}`;
  }).join('\n\n');

  const markdown = `---
name: ${brandName}
website: ${brand.website || ''}
saved: ${date}
---

# ${brandName}

## Brand Overview
- **Website:** ${brand.website || '—'}
- **Positioning:** ${brand.positioning || '—'}
- **Value Proposition:** ${brand.valueProposition || '—'}
- **Product Offering:** ${brand.productOffering || '—'}
- **Target Audience:** ${brand.targetAudience || '—'}
- **Brand Voice:** ${brand.brandVoice || '—'}
- **Tagline:** ${brand.tagline || '—'}

## Visual Identity
- **Colors:**
${colors}
- **Competitive Set:** ${competitive}
- **Creative Themes:** ${themes}

## Personas
${personaSummaries || '(none saved)'}

## AI Prompt Notes
(Add notes here about what works well when generating content for this brand)

## Linked Prompts
- [[../../AI Prompts/Mood Board/Mood Board Layout Rules]]
- [[../../AI Prompts/Scene Banners/Scene Banner Prompt]]
`;

  const mdPath  = path.join(brandDir, `${safeName}.md`);
  const jsonPath = path.join(brandDir, `${safeName}.json`);

  await fsP.writeFile(mdPath, markdown, 'utf8');
  await fsP.writeFile(jsonPath, JSON.stringify({
    name: brandName,
    website: brand.website || '',
    positioning: brand.positioning || '',
    valueProposition: brand.valueProposition || '',
    productOffering: brand.productOffering || '',
    targetAudience: brand.targetAudience || '',
    brandVoice: brand.brandVoice || '',
    tagline: brand.tagline || '',
    competitiveSet: brand.competitiveSet || [],
    creativeThemes: brand.creativeThemes || [],
    colors: brand.colors || [],
    saved: date,
    personas: personas.map(p => ({
      name: p.name,
      demographics: p.demographics || {},
      occupation: p.occupation || '',
      location: p.location || '',
      description: p.description || '',
    })),
  }, null, 2), 'utf8');

  return { markdown, mdPath, safeName };
}

export async function listBrandProfiles() {
  try {
    const entries = await fsP.readdir(VAULT_PATH, { withFileTypes: true });
    const profiles = [];
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith('_')) continue;
      const jsonPath = path.join(VAULT_PATH, entry.name, `${entry.name}.json`);
      try {
        const raw = await fsP.readFile(jsonPath, 'utf8');
        profiles.push(JSON.parse(raw));
      } catch {
        // no sidecar yet — skip
      }
    }
    return profiles.sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return [];
  }
}
