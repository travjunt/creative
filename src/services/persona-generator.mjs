/**
 * Persona Generator — builds audience personas using Agility's framework
 * Based on: AI Persona Generator Feature Specification
 *
 * Stages (cumulative context):
 * demographics → interests → influencers → brand affinities →
 * geography → values → buying priorities → name/description
 */
const TEXT_MODEL = "gemini-2.5-flash";

function extractJSON(text) {
  try { return JSON.parse(text); } catch {}
  const cleaned = text.replace(/^```(?:json)?\n?/m, '').replace(/\n?```$/m, '').trim();
  try { return JSON.parse(cleaned); } catch {}
  const match = cleaned.match(/(\[[\s\S]*\]|\{[\s\S]*\})/);
  if (match) return JSON.parse(match[1]);
  throw new Error('Could not parse JSON from model response');
}

export async function generatePersonas(ai, brand, count = 3) {
  const prompt = `You are building audience personas for ${brand.name} following a structured framework.

BRAND CONTEXT:
- Positioning: ${brand.positioning}
- Value Proposition: ${brand.valueProposition}
- Target Audience Overview: ${brand.targetAudience}
- Product: ${brand.productOffering}
- Brand Voice: ${brand.brandVoice}
- Creative Themes: ${(brand.creativeThemes || []).join(', ')}

Generate ${count} distinct audience personas. Each should represent a meaningfully different segment — different demographics, motivations, and relationships with the brand.

Build each persona through these stages (cumulative — each stage informs the next):
1. Demographics
2. Interests (core + secondary)
3. Influencers they follow
4. Brand affinities
5. Geographic context
6. Values and motivations
7. Buying priorities
8. Narrative summary

Also include physical appearance for visual/creative use.

Return ONLY a JSON array:
[
  {
    "id": "persona-1",
    "name": "First name only",
    "description": "ONE sentence, max 20 words. Who they are and their relationship to ${brand.name}. No demographic recitation.",
    "demographics": {
      "ageRange": "e.g. 35-45",
      "gender": "Male/Female/Non-binary",
      "income": "e.g. $75K-$125K",
      "maritalStatus": "e.g. Married with kids"
    },
    "occupation": "specific job title",
    "location": "city, state — be specific",
    "appearance": "Image generation prompt. Format: [height/build], [hair color and style], [skin tone], [eye color], [one distinctive feature]. Max 30 words. Specific, not poetic.",
    "style": "What they typically wear day-to-day",
    "environment": "Natural settings where they'd be photographed — specific landscapes, colors, lighting",
    "interests": {
      "core": ["top 3 interests"],
      "secondary": ["3-4 secondary interests"]
    },
    "influencers": ["3-4 real people or accounts they follow"],
    "brandAffinities": ["5-6 brands they love — mix of aspirational and everyday"],
    "geography": ["3-4 types of places they frequent, e.g. 'CrossFit gyms', 'REI stores'"],
    "values": ["3-4 core values that drive decisions"],
    "motivations": "One sentence, max 15 words. The single thing that fundamentally drives their decisions.",
    "buyingPriorities": ["4-5 factors that influence their purchases, ranked by importance"]
  }
]`;

  const response = await ai.models.generateContent({
    model: TEXT_MODEL,
    contents: prompt,
  });

  const text = response.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const personas = extractJSON(text);

  // Ensure array
  return Array.isArray(personas) ? personas : [personas];
}
