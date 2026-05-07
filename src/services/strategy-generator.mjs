/**
 * Strategy Generator — value props + buying priorities per persona
 */
const TEXT_MODEL = "gemini-2.5-flash";

function extractJSON(text) {
  // Strip markdown code fences
  const cleaned = text
    .replace(/^```(?:json)?\n?/m, '')
    .replace(/\n?```$/m, '')
    .trim();

  try { return JSON.parse(cleaned); } catch {}

  // Extract just the JSON object/array
  const match = cleaned.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
  if (!match) throw new Error('No JSON found in model response');

  const jsonStr = match[1];
  try { return JSON.parse(jsonStr); } catch {}

  // Fix literal newlines/tabs inside JSON string values (common model output issue)
  let result = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < jsonStr.length; i++) {
    const ch = jsonStr[i];
    if (escaped) {
      result += ch;
      escaped = false;
    } else if (ch === '\\' && inString) {
      result += ch;
      escaped = true;
    } else if (ch === '"') {
      result += ch;
      inString = !inString;
    } else if (inString && (ch === '\n' || ch === '\r' || ch === '\t')) {
      result += ' ';
    } else {
      result += ch;
    }
  }

  try { return JSON.parse(result); } catch (e) {
    throw new Error('Could not parse JSON from model response: ' + e.message);
  }
}

export async function generateStrategy(ai, brand, persona) {
  const prompt = `You are a senior brand strategist and creative director at a top advertising agency. Connect this brand to this specific persona with both strategic precision and creative vision.

BRAND: ${brand.name}
Positioning: ${brand.positioning}
Value Proposition: ${brand.valueProposition}
Brand Voice: ${brand.brandVoice}
Creative Themes: ${(brand.creativeThemes || []).join(', ')}
Tagline: ${brand.tagline || ''}

PERSONA: ${persona.name}
Description: ${persona.description}
Demographics: ${persona.demographics?.ageRange}, ${persona.demographics?.gender}, ${persona.demographics?.income}
Occupation: ${persona.occupation}
Values: ${(persona.values || []).join(', ')}
Motivations: ${persona.motivations}
Buying Priorities: ${(persona.buyingPriorities || []).join(', ')}
Brand Affinities: ${(persona.brandAffinities || []).join(', ')}${persona.sceneConfig?.worlds?.length ? `
Scene Contexts:
${persona.sceneConfig.worlds.map((w, i) => `- ${w} (activity: ${persona.sceneConfig.activities?.[i] || 'unspecified'})`).join('\n')}` : ''}

Return ONLY a JSON object with exactly these fields:
{
  "personaId": "${persona.id}",
  "personaName": "${persona.name}",
  "valueProps": ["reason 1", "reason 2", "reason 3", "reason 4", "reason 5"],
  "buyingTriggers": ["trigger 1", "trigger 2", "trigger 3", "trigger 4"],
  "creativeDirection": "paragraph here",
  "emotionalThemes": ["theme 1", "theme 2", "theme 3"],
  "ctas": ["CTA 1", "CTA 2", "CTA 3"],
  "sampleMessaging": ["headline or copy line 1", "headline or copy line 2", "headline or copy line 3", "headline or copy line 4"],
  "storyWorlds": ["story world 1", "story world 2", "story world 3"]
}

valueProps: 4-5 items. MAX 12 words each. Format: benefit + reason. No full sentences. No generic claims.
Example: "Outperforms carbon frames at half the price point"

buyingTriggers: 4 items. MAX 10 words each. Concrete moment or stimulus, not abstract concept.
Example: "Sees a trail race posted in local Facebook group"

creativeDirection: Exactly 3 sentences. Sentence 1: visual style (photography approach, lighting, color palette). Sentence 2: emotional register (what the viewer should feel after seeing the ad). Sentence 3: content approach (narrative vs. product-forward, aspirational vs. documentary).

emotionalThemes: 3 items. 2–4 words each. Evocative phrase, not a sentence. These are the emotional underpinnings, not features.
Example: "Earned solitude" / "First one on the trail" / "Built for the unplanned"

ctas: 3 items. MAX 6 words each. Action-led. Speak to this persona's specific friction point.
Example: "Find your local dealer" / "See it on your trail"

sampleMessaging: 4 items. MAX 10 words each. Real ad headline format — punchy, on-brand. Vary the angle: one benefit-led, one emotion-led, one challenger, one aspirational.
Example: "Built for the trail you haven't found yet."

storyWorlds: 3 items. Format: [SETTING] — [CHARACTER MOMENT] — [EMOTIONAL PAYOFF]. MAX 25 words each. Campaign concept seeds, not essays.
Example: "Desert trail at 5am — He's the only one out here — This is his church."`;

  const response = await ai.models.generateContent({
    model: TEXT_MODEL,
    contents: prompt,
  });

  const text = response.candidates?.[0]?.content?.parts?.[0]?.text || '';
  return extractJSON(text);
}
