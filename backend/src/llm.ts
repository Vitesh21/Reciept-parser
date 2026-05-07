import { ParseResponseSchema, type ParseResponse } from "./schemas.js";

const PROMPT = `Extract receipt fields from this image and return valid JSON only.
Required shape:
{
  "merchant": "string",
  "date": "ISO-8601 date string when possible",
  "lineItems": [{"name":"string","amount":number}],
  "total": number,
  "confidence": number between 0 and 1,
  "notes": ["uncertain field explanations"],
  "rawText": "short OCR-like text summary"
}
Only include purchasable items in lineItems (exclude subtotal/tax/tip/discount/service charges).`;

export function parseModelOutput(raw: string): ParseResponse {
  const cleaned = raw
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const parsed = JSON.parse(cleaned) as {
    merchant?: unknown;
    date?: unknown;
    lineItems?: unknown;
    total?: unknown;
    confidence?: unknown;
    notes?: unknown;
    rawText?: unknown;
  };

  const normalized = {
    merchant: typeof parsed.merchant === "string" && parsed.merchant.trim().length > 0
      ? parsed.merchant
      : "Unknown Merchant",
    date: typeof parsed.date === "string" ? parsed.date : "",
    lineItems: Array.isArray(parsed.lineItems)
      ? parsed.lineItems
      : [],
    total: typeof parsed.total === "number" ? parsed.total : 0,
    confidence: typeof parsed.confidence === "number" ? parsed.confidence : undefined,
    notes: Array.isArray(parsed.notes)
      ? parsed.notes.filter((n): n is string => typeof n === "string")
      : undefined,
    rawText: typeof parsed.rawText === "string" ? parsed.rawText : undefined,
  };

  return ParseResponseSchema.parse(normalized);
}

async function parseWithGemini(
  imageBuffer: Buffer,
  mimeType: string,
): Promise<ParseResponse> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing.");
  }

  const model = process.env.GEMINI_MODEL ?? "gemini-2.5-flash";
  const base64Image = imageBuffer.toString("base64");
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const instructions =
      attempt === 0
        ? PROMPT
        : `${PROMPT}\n\nYour last output was invalid. Return valid JSON only. No markdown fences.`;

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: instructions },
                {
                  inline_data: {
                    mime_type: mimeType,
                    data: base64Image,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
          },
        }),
      });

      const payload = (await response.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
        error?: { message?: string };
      };

      if (!response.ok) {
        throw new Error(payload.error?.message ?? "Gemini request failed.");
      }

      const outputText =
        payload.candidates?.[0]?.content?.parts
          ?.map((part) => part.text ?? "")
          .join("")
          .trim() ?? "";

      if (!outputText) {
        throw new Error("Gemini returned empty output.");
      }

      return parseModelOutput(outputText);
    } catch (error) {
      lastError = error;
    }
  }

  throw new Error(
    `Gemini parsing failed: ${String(lastError)}`,
  );
}

export async function parseReceiptWithLLM(
  imageBuffer: Buffer,
  mimeType = "image/jpeg",
): Promise<ParseResponse> {
  return parseWithGemini(imageBuffer, mimeType);
}
