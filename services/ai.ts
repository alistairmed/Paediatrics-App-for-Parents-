import { APP_PROMPTS, withSafetyInstruction } from './prompts';

export { withSafetyInstruction };
import { AI_ENABLED, PREMIUM_ENABLED } from '../config/features';
import { apiUrl } from '../config/platform';
import { AI_FEATURES, AiFeature } from '../config/aiFeatures';
import { ensureAiConsent, takeAiQuota, refundAiQuota, AI_DAILY_LIMIT, getPremiumCode } from './aiGuard';
import { deidentifiedSummary, SummaryInput } from './deidentify';
import { splitCitations, withCitationInstruction } from './citations';
import type { TrustedSource } from '../clinical/trustedSources';
import { Appointment, MedicalHistory } from '../types';

export type AiErrorType = 'RATE_LIMIT' | 'AUTH' | 'TIMEOUT' | 'NETWORK' | 'DISABLED' | 'CONSENT' | 'PREMIUM' | 'BUSY' | 'UNKNOWN';

export class AiError extends Error {
  type: AiErrorType;
  status?: number;

  constructor(message: string, type: AiErrorType = 'UNKNOWN', status?: number) {
    super(message);
    this.name = 'AiError';
    this.type = type;
    this.status = status;
    Object.setPrototypeOf(this, AiError.prototype);
  }
}

/** What /api/ai returns, whichever provider answered. */
export interface AiResponse {
  text: string;
  sources: { web: { uri: string; title?: string } }[];
  audio?: string;
}

/** An AI answer for parents to read, with the trusted sources it names. */
export interface SourcedAnswer {
  text: string;
  /** Web pages from Google Search grounding, when the feature searches. */
  sources: { web: { uri: string; title?: string } }[];
  /** Trusted sources the answer says it is based on (clinical/trustedSources.ts). */
  cited: TrustedSource[];
}

const sourced = (data: AiResponse): SourcedAnswer => {
  const { text, cited } = splitCitations(data.text || '');
  return { text, sources: data.sources || [], cited };
};

/**
 * Calls the single AI endpoint (/api/ai) with a 30s timeout. The tier comes
 * from config/aiFeatures.ts, and the server checks it again; premium
 * requests carry the parent's premium access code. Keys stay on the server.
 */
export async function callAi(payload: { feature: AiFeature; [key: string]: any }, timeoutMs = 30000): Promise<AiResponse> {
  if (!AI_ENABLED) {
    throw new AiError('AI features are switched off in this version.', 'DISABLED');
  }
  const tier = AI_FEATURES[payload.feature].tier;
  if (tier === 'premium' && !PREMIUM_ENABLED) {
    throw new AiError('Premium features are coming soon.', 'PREMIUM', 503);
  }
  if (!(await ensureAiConsent())) {
    throw new AiError('Nothing was sent. AI features need your permission first.', 'CONSENT');
  }
  if (!takeAiQuota()) {
    throw new AiError(`You've used today's ${AI_DAILY_LIMIT} AI requests on this device. Please try again tomorrow.`, 'RATE_LIMIT', 429);
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const code = tier === 'premium' ? getPremiumCode() : null;
    if (code) headers.Authorization = `Bearer ${code}`;
    const res = await fetch(apiUrl('/api/ai'), {
      method: 'POST',
      headers,
      body: JSON.stringify(withSafetyInstruction({ ...payload, tier })),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!res.ok) {
      // The server returns a generic message and the status code only.
      const status = res.status;
      if (status === 429) {
        throw new AiError(
          tier === 'premium'
            ? "You've used this month's premium requests, or too many requests were sent. Please try again later."
            : 'The AI service is busy or over its limit right now. Please try again in a minute.',
          'RATE_LIMIT',
          429
        );
      }
      if (tier === 'premium' && (status === 401 || status === 503)) {
        throw new AiError(
          status === 401 ? "Your premium access code isn't valid or has expired." : "Premium features aren't available right now.",
          'PREMIUM',
          status
        );
      }
      if (status === 401 || status === 403) {
        throw new AiError("The AI service couldn't be used right now.", 'AUTH', status);
      }
      if (status === 503) {
        throw new AiError('The AI service is busy right now. Please try again in a minute.', 'BUSY', 503);
      }
      throw new AiError("The AI service couldn't answer. Please try again later.", 'UNKNOWN', status);
    }

    return await res.json();
  } catch (err: any) {
    clearTimeout(timeoutId);
    // A request that failed doesn't count against today's cap.
    refundAiQuota();

    if (err instanceof AiError) {
      console.error('[Paeds Pouch Error]', { type: err.type, status: err.status, message: err.message });
      throw err;
    }

    if (err.name === 'AbortError') {
      const timeoutError = new AiError(
        'Request timed out. The AI service took too long to respond (30s limit).',
        'TIMEOUT',
        408
      );
      console.error('[Paeds Pouch Error]', { type: timeoutError.type, message: timeoutError.message });
      throw timeoutError;
    }

    const netError = new AiError(
      'Unable to connect to AI services. Please check your network connection and try again.',
      'NETWORK'
    );
    console.error('[Paeds Pouch Error]', { type: netError.type, originalError: err?.message || String(err) });
    throw netError;
  }
}

export const analyzeScreening = async (testName: string, responses: any) => {
  const prompt = `${APP_PROMPTS.v1.screeningAnalysis.replace('{testName}', testName)}\n\nRESPONSES: ${JSON.stringify(responses)}`;

  const data = await callAi({
    feature: 'screening-summary',
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT',
        properties: {
          overallSummary: { type: 'STRING' },
          resilienceBuffers: { type: 'ARRAY', items: { type: 'STRING' } },
          riskScores: { type: 'OBJECT', description: 'Key value pairs of categories and scores' },
          actionableTips: { type: 'ARRAY', items: { type: 'STRING' } },
        },
        required: ['overallSummary', 'resilienceBuffers', 'actionableTips'],
      },
    },
  });

  const text = data.text || '{}';
  return JSON.parse(text);
};

/**
 * Premium: a handover / GP letter summary. Only a de-identified summary is
 * sent (services/deidentify.ts): no name, date of birth or contact details.
 */
export const analyzeMedicalProfile = async (input: SummaryInput) => {
  const prompt = `${APP_PROMPTS.v1.isbarHandover}\n\nDE-IDENTIFIED SUMMARY: ${JSON.stringify(deidentifiedSummary(input))}`;

  const data = await callAi({
    feature: 'handover',
    contents: prompt,
  });

  return { text: data.text || '', sources: data.sources || [] };
};

/**
 * The child's name is never sent. Two steps: the text model writes the story for
 * "a young child", then the speech model reads it aloud. Each step counts as a request.
 */
export const generateCalmingStory = async (theme: string) => {
  const prompt = APP_PROMPTS.v1.calmingStory.replace('{theme}', theme);

  const written = await callAi({
    feature: 'calm-story-text',
    contents: [{ parts: [{ text: prompt }] }],
  });
  const story = (written.text || '').trim();
  if (!story) return undefined;

  // Reading a story aloud takes longer than writing it, so this step gets 90 seconds.
  const spoken = await callAi({
    feature: 'calm-story',
    contents: [{ parts: [{ text: story }] }],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
    },
  }, 90000);

  return spoken.audio;
};

export const getVaccineAdvice = async (vaccineName: string): Promise<SourcedAnswer> => {
  const prompt = `Provide a general explanation of the ${vaccineName} vaccine in the context of the Australian National Immunisation Program. Include what it protects against, common side effects, and why it is important. Base it on the Australian Immunisation Handbook. Do not advise delaying, skipping or changing any vaccine; for questions about this child's vaccines, refer the parent to their GP or immunisation provider. Spell out "degree Celsius" for any temperature mentions.`;

  const data = await callAi({
    feature: 'vaccine-information',
    contents: withCitationInstruction(prompt),
    config: { tools: [{ googleSearch: {} }] },
  });

  return sourced(data);
};

export const getParentingAdvice = async (ageGroup: string, challenge: string): Promise<SourcedAnswer> => {
  const prompt = `Provide evidence-based parenting strategies for a child in the ${ageGroup} age group facing the following challenge: "${challenge}". Reference reliable Australian resources like the Raising Children Network or RCH Melbourne.`;

  const data = await callAi({
    feature: 'parenting-tips',
    contents: withCitationInstruction(prompt),
    config: { tools: [{ googleSearch: {} }] },
  });

  return sourced(data);
};

/** Premium: longer, structured parenting guidance. No child details are sent. */
export const getParentingGuidance = async (ageGroup: string, challenge: string): Promise<SourcedAnswer> => {
  const prompt = `Write in-depth, evidence-based parenting guidance for a child in the ${ageGroup} age group, about this challenge: "${challenge}".
  Structure it as: what is typical at this age; why it may be happening; practical strategies to try over the next few weeks; how to look after yourself as a parent; and questions to ask your GP or child health nurse.
  Refer to reliable Australian resources such as the Raising Children Network and RCH Melbourne. Do not diagnose, and do not give medicine or dose advice.`;

  const data = await callAi({
    feature: 'parenting-guidance',
    contents: withCitationInstruction(prompt),
  });

  return { ...sourced(data), sources: [] };
};

export const explainMedicalTerm = async (term: string, ageGroup: string = 'infant'): Promise<SourcedAnswer> => {
  const prompt = `Explain the medical term or condition "${term}" for a parent with a child in the "${ageGroup}" group.
  Use simple, supportive language.
  Format your response clearly with:
  1. Simple Definition
  2. Common Symptoms
  3. Questions the parent could ask their GP or child health nurse
  Do not give advice about treatment, doses or when to seek care.
  Reference reliable Australian sources (RCH Melbourne, Raising Children Network).`;

  const data = await callAi({
    feature: 'medical-term',
    contents: withCitationInstruction(prompt),
  });

  return sourced(data);
};

/** The prompt for appointment questions: practical questions for the parent, no clinical judgement. */
export function appointmentQuestionsPrompt(history: MedicalHistory, appointment: Appointment, notedToDiscuss: string[] = []): string {
  const context = {
    pastMedicalHistory: history.pastMedicalHistory,
    currentMedications: history.currentMedications,
    recentAcuteLogs: history.acuteLogs?.slice(0, 10),
    notedToDiscuss,
    appointment: {
      provider: appointment.provider,
      specialty: appointment.specialty,
      purpose: appointment.purpose,
    },
  };

  return `Based on the following medical history and the purpose of the upcoming appointment, generate 5-7 practical questions for the parent to ask the specialist (${appointment.specialty}) during the visit.
  Include questions about anything the parent has noted to discuss: ${notedToDiscuss.join(', ') || 'nothing noted'}.

  CONTEXT:
  ${JSON.stringify(context)}

  FORMAT: Provide a bulleted list of questions.`;
}

export const prepareAppointmentQuestions = async (
  history: MedicalHistory,
  appointment: Appointment,
  notedToDiscuss: string[] = []
) => {
  const prompt = appointmentQuestionsPrompt(history, appointment, notedToDiscuss);

  const data = await callAi({
    feature: 'appointment-questions',
    contents: prompt,
  });

  const text = data.text || '';
  return text || 'No questions generated.';
};

export const analyzeMedicalReport = async (imageBase64: string) => {
  const data = await callAi({
    feature: 'report-reading',
    contents: [
      {
        parts: [
          { inlineData: { mimeType: 'image/jpeg', data: imageBase64.split(',')[1] || imageBase64 } },
          { text: 'OCR and synthesize this pediatric medical document. Extract clinical details. Always spell out "degree Celsius".' },
        ],
      },
    ],
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT',
        properties: {
          specialist: {
            type: 'OBJECT',
            properties: { name: { type: 'STRING' }, specialty: { type: 'STRING' } },
            required: ['name'],
          },
          foundDiagnoses: { type: 'ARRAY', items: { type: 'STRING' } },
          foundMedications: {
            type: 'ARRAY',
            items: { type: 'OBJECT', properties: { name: { type: 'STRING' }, dose: { type: 'STRING' } } },
          },
          summary: { type: 'STRING' },
          actionItems: { type: 'ARRAY', items: { type: 'STRING' } },
        },
      },
    },
  });

  const text = data.text || '{}';
  return JSON.parse(text);
};
