/**
 * Brief Parser — extracts structured brand + persona data from raw text or PDF.
 * Each field is returned with a source tag:
 *   "extracted" — found explicitly in the document
 *   "inferred"  — implied by context, not stated directly
 *   "generated" — nothing in the doc; AI filled it in
 */

const MODEL = "gemini-2.5-flash";

const SCHEMA = `{
  "brand": {
    "name":             { "value": string, "source": "extracted"|"inferred"|"generated" },
    "website":          { "value": string, "source": "extracted"|"inferred"|"generated" },
    "tagline":          { "value": string, "source": "extracted"|"inferred"|"generated" },
    "positioning":      { "value": string, "source": "extracted"|"inferred"|"generated" },
    "valueProposition": { "value": string, "source": "extracted"|"inferred"|"generated" },
    "productOffering":  { "value": string, "source": "extracted"|"inferred"|"generated" },
    "targetAudience":   { "value": string, "source": "extracted"|"inferred"|"generated" },
    "brandVoice":       { "value": string, "source": "extracted"|"inferred"|"generated" },
    "competitiveSet":   { "value": string[], "source": "extracted"|"inferred"|"generated" },
    "creativeThemes":   { "value": string[], "source": "extracted"|"inferred"|"generated" },
    "colors":           { "value": string[], "source": "extracted"|"inferred"|"generated" },
    "isProductBrand":   { "value": boolean, "source": "extracted"|"inferred"|"generated" }
  },
  "persona": {
    "name":             { "value": string, "source": "extracted"|"inferred"|"generated" },
    "ageRange":         { "value": string, "source": "extracted"|"inferred"|"generated" },
    "gender":           { "value": string, "source": "extracted"|"inferred"|"generated" },
    "description":      { "value": string, "source": "extracted"|"inferred"|"generated" },
    "occupation":       { "value": string, "source": "extracted"|"inferred"|"generated" },
    "location":         { "value": string, "source": "extracted"|"inferred"|"generated" },
    "lifestyle":        { "value": string, "source": "extracted"|"inferred"|"generated" },
    "values":           { "value": string, "source": "extracted"|"inferred"|"generated" },
    "painPoints":       { "value": string, "source": "extracted"|"inferred"|"generated" },
    "buyingMotivation": { "value": string, "source": "extracted"|"inferred"|"generated" }
  }
}`;

const PROMPT = `You are extracting structured brand and persona data from a document.

For each field return a "value" and a "source":
- "extracted" → the value appears explicitly in the document
- "inferred"  → the value is implied by context but not stated directly
- "generated" → the document had nothing relevant; you filled it in using general knowledge

Rules:
- Extract ONE persona only — the most prominent or primary one described.
- For "colors": return hex codes if mentioned; infer approximate hex from color names if named; if nothing, return 5 sensible brand colors as "generated".
- For "isProductBrand": true if the brand sells physical products, false if service-based.
- For "website": include the full URL if present (with https://). If only a domain is mentioned, add https://.
- Never leave "value" as null — always provide something, using "generated" as the source if needed.
- Return ONLY valid JSON matching the schema exactly. No markdown, no explanation.

Schema:
${SCHEMA}

Document:
`;

export async function parseBrief(ai, content, mimeType = "text/plain") {
  const parts = [];

  if (mimeType === "application/pdf") {
    parts.push({ inlineData: { mimeType: "application/pdf", data: content } });
    parts.push({ text: PROMPT + "\n(See the PDF above)" });
  } else {
    parts.push({ text: PROMPT + content });
  }

  const response = await ai.models.generateContent({
    model: MODEL,
    contents: [{ role: "user", parts }],
    config: { responseMimeType: "application/json" },
  });

  const raw = response.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!raw) throw new Error("No response from brief parser");

  try {
    return JSON.parse(raw);
  } catch {
    // Strip markdown fences if present
    const cleaned = raw.replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim();
    return JSON.parse(cleaned);
  }
}
