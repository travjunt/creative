/**
 * Scene Config Generator — auto-fills the 5-layer scene config from persona data
 */
const TEXT_MODEL = "gemini-2.5-flash";

function extractJSON(text) {
  try { return JSON.parse(text); } catch {}
  const cleaned = text.replace(/^```(?:json)?\n?/m, '').replace(/\n?```$/m, '').trim();
  try { return JSON.parse(cleaned); } catch {}
  const match = cleaned.match(/(\{[\s\S]*\})/);
  if (match) return JSON.parse(match[1]);
  throw new Error('Could not parse JSON from scene config response');
}

export async function generateSceneConfig(ai, brand, persona) {
  const prompt = `You are building a visual scene configuration for an ad campaign persona. Use ALL available persona information to construct 3 distinct, authentic scenes this person would actually live in.

BRAND: ${brand.name} — ${brand.positioning || ''}
PRODUCT: ${brand.productOffering || brand.product || ''}

PERSONA:
Name: ${persona.name}
Age: ${persona.demographics?.ageRange || ''}
Gender: ${persona.demographics?.gender || ''}
Occupation: ${persona.occupation || ''}
Location: ${persona.location || ''}
Description: ${persona.description || ''}
Appearance: ${persona.appearance || ''}
Style: ${persona.style || ''}
Natural Environment: ${persona.environment || ''}
Interests: ${[...(persona.interests?.core || []), ...(persona.interests?.secondary || [])].join(', ')}
Values: ${(persona.values || []).join(', ')}
Motivations: ${persona.motivations || ''}
Income: ${persona.demographics?.income || ''}
Marital Status: ${persona.demographics?.maritalStatus || ''}

Return ONLY a JSON object:
{
  "basePersona": {
    "age": "specific age (single number, mid-range of ageRange)",
    "gender": "Male/Female/Non-binary",
    "ethnicity": "specific ethnicity inferred from name/context",
    "bodyType": "specific build description for image generation, max 8 words",
    "distinctiveFeatures": "1-2 specific visual features, max 10 words"
  },
  "worlds": ["scene 1 world", "scene 2 world", "scene 3 world"],
  "activities": ["scene 1 activity", "scene 2 activity", "scene 3 activity"],
  "wardrobe": ["scene 1 wardrobe", "scene 2 wardrobe", "scene 3 wardrobe"],
  "socialContext": "one of: Alone | With partner | With partner and kids | With kids | With close friends | In a group"
}

RULES:
- worlds: specific physical environments (lighting, terrain, setting). Max 10 words each.
  Example: "Open red rock desert trail, golden hour light"
- activities: what they are actively doing with or near the product. Max 8 words each.
  Example: "Trail riding rocky switchbacks, leaning into turn"
- wardrobe: specific clothing for that activity in that world. Max 10 words each.
  Example: "Padded riding shorts, moisture-wicking jersey, full-face helmet"
- All 3 arrays must have exactly 3 items, parallel (index 0 = one complete scene).
- socialContext: choose based on marital status and values. Default to what fits naturally.
- basePersona fields: be specific and concrete — these go directly into image generation prompts.`;

  const response = await ai.models.generateContent({
    model: TEXT_MODEL,
    contents: prompt,
  });

  const text = response.candidates?.[0]?.content?.parts?.[0]?.text || '';
  return extractJSON(text);
}
