import { GoogleGenerativeAI } from '@google/generative-ai';
import { env } from '../../config/env.js';
import { AiLog } from './aiLog.model.js';

let genAI = null;
if (env.GEMINI_API_KEY && env.GEMINI_API_KEY !== 'your_gemini_api_key_here') {
  genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);
}

/**
 * Calls Gemini with JSON output enforcement and logs latency/status.
 * Returns null if Gemini is unconfigured or fails so callers can run deterministic fallbacks.
 */
export async function generateStructuredJSON({
  organizationId,
  userId,
  feature,
  prompt,
}) {
  const start = Date.now();

  if (!genAI) {
    await AiLog.create({
      organizationId,
      userId,
      feature,
      model: env.GEMINI_MODEL,
      latencyMs: Date.now() - start,
      status: 'fallback',
    });
    return null;
  }

  try {
    const model = genAI.getGenerativeModel({
      model: env.GEMINI_MODEL,
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.3,
      },
    });

    const result = await Promise.race([
      model.generateContent(prompt),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Gemini API timeout')), 15000)
      ),
    ]);

    const text = result.response.text();
    const parsed = JSON.parse(text);

    await AiLog.create({
      organizationId,
      userId,
      feature,
      model: env.GEMINI_MODEL,
      latencyMs: Date.now() - start,
      status: 'success',
    });

    return parsed;
  } catch (err) {
    console.warn(`[AI:${feature}] Gemini fallback triggered:`, err.message);
    await AiLog.create({
      organizationId,
      userId,
      feature,
      model: env.GEMINI_MODEL,
      latencyMs: Date.now() - start,
      status: 'fallback',
    });
    return null;
  }
}
