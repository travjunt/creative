/**
 * Brand Researcher — scrapes website + runs Gemini strategist analysis
 */
const TEXT_MODEL = "gemini-2.5-flash";

function extractJSON(text) {
  try { return JSON.parse(text); } catch {}
  const cleaned = text.replace(/^```(?:json)?\n?/m, '').replace(/\n?```$/m, '').trim();
  try { return JSON.parse(cleaned); } catch {}
  const match = cleaned.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
  if (match) return JSON.parse(match[1]);
  throw new Error('Could not parse JSON from model response');
}

async function scrapeWebsite(url) {
  try {
    const base = url.startsWith('http') ? url : `https://${url}`;
    const html = await fetch(base, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ProposalBuilder/1.0)' }
    }).then(r => r.text());

    return html
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 6000);
  } catch {
    return '';
  }
}

export async function researchBrand(ai, name, websiteUrl) {
  const websiteText = await scrapeWebsite(websiteUrl);

  const prompt = `Tell me everything I need to know about ${name} from a marketing and brand strategy perspective.
${websiteText ? `\nHere is content scraped from their website:\n${websiteText}\n` : ''}
Include:
- Brand positioning and core value proposition
- Target audience and key personas (behaviors, income, lifestyle)
- Product offering and differentiators
- Competitive set (direct + aspirational brands)
- Marketing channels they prioritize
- Creative strategy and messaging themes
- Strengths, weaknesses, and gaps
- Opportunities for growth

Return ONLY a JSON object with these exact fields:
{
  "positioning": "one sentence brand positioning statement",
  "valueProposition": "core customer promise",
  "targetAudience": "who they are and what drives them",
  "productOffering": "what they sell and key differentiators",
  "competitiveSet": ["brand1", "brand2", "brand3"],
  "marketingChannels": ["channel1", "channel2"],
  "brandVoice": "2-3 adjectives describing brand tone and personality",
  "creativeThemes": ["theme1", "theme2", "theme3"],
  "tagline": "actual or suggested tagline",
  "suggestedColors": ["#hex1", "#hex2", "#hex3", "#hex4", "#hex5"],
  "strengths": ["strength1", "strength2"],
  "weaknesses": ["weakness1", "weakness2"],
  "opportunities": ["opportunity1", "opportunity2"]
}`;

  const response = await ai.models.generateContent({
    model: TEXT_MODEL,
    contents: prompt,
  });

  const text = response.candidates?.[0]?.content?.parts?.[0]?.text || '';
  return extractJSON(text);
}
