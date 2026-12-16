
import { Question, UserAnswer, GroundingLink } from "../types";

export type AIProvider = 'GEMINI' | 'OPENAI';

export interface AIExplanationResult {
  text: string;
  links?: GroundingLink[];
}

export interface ApiKeyStatus {
  activeProvider: AIProvider | null;
  preferredProvider: AIProvider | null;
  geminiConfigured: boolean;
  openaiConfigured: boolean;
  geminiSource: 'local' | 'env' | null;
  openaiSource: 'local' | 'env' | null;
  geminiMasked: string;
  openaiMasked: string;
  geminiModel: string;
  openaiModel: string;
}

export interface ModelOption {
  id: string;
  label: string;
}

export const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen';
export const DEFAULT_OPENAI_MODEL = 'gpt-4o';

export const RECOMMENDED_MODELS: Record<AIProvider, ModelOption[]> = {
  GEMINI: [
    { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen (Default — Fast & Balanced)' },
    { id: 'gemini-4-argon', label: 'Gemini 4 Argon (Efficient Frontier Reasoning)' },
    { id: 'gemini-4-neon', label: 'Gemini 4 Neon (Frontier — Paid Tier)' },
    { id: 'gemini-4-carbon', label: 'Gemini 4 Carbon (Deepest Reasoning)' },
    { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (Fastest / Low Cost)' },
  ],
  OPENAI: [
    { id: 'gpt-4o', label: 'GPT-4o (Default)' },
    { id: 'gpt-4o-mini', label: 'GPT-4o Mini (Fast / Low Cost)' },
  ],
};

// --- Configuration & Helpers ---

const LS_GOOGLE_KEY = 'qm_google_key';
const LS_OPENAI_KEY = 'qm_openai_key';
const LS_PREFERRED_PROVIDER = 'qm_preferred_provider';
const LS_GEMINI_MODEL = 'qm_gemini_model';
const LS_OPENAI_MODEL = 'qm_openai_model';

export const getSelectedModel = (provider: AIProvider): string => {
    if (typeof window !== 'undefined') {
        const stored = localStorage.getItem(provider === 'GEMINI' ? LS_GEMINI_MODEL : LS_OPENAI_MODEL);
        if (stored && stored.trim()) return stored.trim();
    }
    return provider === 'GEMINI' ? DEFAULT_GEMINI_MODEL : DEFAULT_OPENAI_MODEL;
};

export const saveSelectedModel = (provider: AIProvider, model: string) => {
    if (typeof window === 'undefined') return;
    const cleaned = model.trim().replace(/^models\//, '');
    const key = provider === 'GEMINI' ? LS_GEMINI_MODEL : LS_OPENAI_MODEL;
    if (!cleaned) {
        localStorage.removeItem(key);
    } else {
        localStorage.setItem(key, cleaned);
    }
    window.dispatchEvent(new CustomEvent('qm_key_updated', { detail: { provider, model: cleaned } }));
};

const maskKey = (key: string): string => {
    if (!key) return "";
    if (key.length <= 8) return "••••••••";
    return `${key.slice(0, 4)}••••••••${key.slice(-4)}`;
};

export const saveApiKey = (provider: AIProvider, key: string) => {
    if (typeof window === 'undefined') return;
    const trimmed = key.trim();
    if (provider === 'GEMINI') localStorage.setItem(LS_GOOGLE_KEY, trimmed);
    else localStorage.setItem(LS_OPENAI_KEY, trimmed);
    localStorage.setItem(LS_PREFERRED_PROVIDER, provider);
    window.dispatchEvent(new CustomEvent('qm_key_updated', { detail: { provider } }));
};

export const setPreferredProvider = (provider: AIProvider) => {
    if (typeof window === 'undefined') return;
    localStorage.setItem(LS_PREFERRED_PROVIDER, provider);
    window.dispatchEvent(new CustomEvent('qm_key_updated', { detail: { provider } }));
};

export const clearApiKey = (provider: AIProvider) => {
    if (typeof window === 'undefined') return;
    if (provider === 'GEMINI') localStorage.removeItem(LS_GOOGLE_KEY);
    else localStorage.removeItem(LS_OPENAI_KEY);
    if (localStorage.getItem(LS_PREFERRED_PROVIDER) === provider) {
        localStorage.removeItem(LS_PREFERRED_PROVIDER);
    }
    window.dispatchEvent(new CustomEvent('qm_key_updated', { detail: { provider, cleared: true } }));
};

export const clearApiKeys = () => {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(LS_GOOGLE_KEY);
    localStorage.removeItem(LS_OPENAI_KEY);
    localStorage.removeItem(LS_PREFERRED_PROVIDER);
    window.dispatchEvent(new CustomEvent('qm_key_updated', { detail: { cleared: true } }));
};

const getGoogleKey = (): string => {
    // 1. Check LocalStorage (Manual Override)
    if (typeof window !== 'undefined') {
        const stored = localStorage.getItem(LS_GOOGLE_KEY);
        if (stored) return stored;
    }

    // 2. Check VITE prefixes (Most common for React/Vite apps)
    try {
        // @ts-ignore
        if (typeof import.meta !== 'undefined' && import.meta.env) {
            // @ts-ignore
            if (import.meta.env.VITE_GOOGLE_API_KEY) return import.meta.env.VITE_GOOGLE_API_KEY;
            // @ts-ignore
            if (import.meta.env.GOOGLE_API_KEY) return import.meta.env.GOOGLE_API_KEY;
            // @ts-ignore
            if (import.meta.env.VITE_API_KEY) return import.meta.env.VITE_API_KEY;
        }
    } catch(e) {}

    // 3. Check process.env (Standard Node/Webpack)
    try {
        if (typeof process !== 'undefined' && process.env) {
            // @ts-ignore
            if (process.env.GOOGLE_API_KEY) return process.env.GOOGLE_API_KEY;
            // @ts-ignore
            if (process.env.REACT_APP_GOOGLE_API_KEY) return process.env.REACT_APP_GOOGLE_API_KEY;
            // @ts-ignore
            if (process.env.NEXT_PUBLIC_GOOGLE_API_KEY) return process.env.NEXT_PUBLIC_GOOGLE_API_KEY;
            // @ts-ignore
            if (process.env.API_KEY) return process.env.API_KEY;
        }
    } catch(e) {}

    return "";
};

const getOpenAIKey = (): string => {
    // 1. Check LocalStorage
    if (typeof window !== 'undefined') {
        const stored = localStorage.getItem(LS_OPENAI_KEY);
        if (stored) return stored;
    }

    // 2. Check VITE prefixes
    try {
        // @ts-ignore
        if (typeof import.meta !== 'undefined' && import.meta.env) {
            // @ts-ignore
            if (import.meta.env.VITE_OPENAI_API_KEY) return import.meta.env.VITE_OPENAI_API_KEY;
            // @ts-ignore
            if (import.meta.env.OPENAI_API_KEY) return import.meta.env.OPENAI_API_KEY;
        }
    } catch(e) {}

    // 3. Check process.env
    try {
        if (typeof process !== 'undefined' && process.env) {
            // @ts-ignore
            if (process.env.OPENAI_API_KEY) return process.env.OPENAI_API_KEY;
            // @ts-ignore
            if (process.env.REACT_APP_OPENAI_API_KEY) return process.env.REACT_APP_OPENAI_API_KEY;
        }
    } catch(e) {}

    return "";
};

// Determine active provider based on preferred selection & available keys
const isValidKey = (k: string) => Boolean(k && !k.includes("PasteAPIKey"));

const getPreferredProviderInternal = (): AIProvider | null => {
    if (typeof window === 'undefined') return null;
    const pref = localStorage.getItem(LS_PREFERRED_PROVIDER);
    return pref === 'GEMINI' || pref === 'OPENAI' ? pref : null;
};

const getActiveProvider = (): AIProvider | null => {
    const gKey = getGoogleKey();
    const oKey = getOpenAIKey();
    const hasGemini = isValidKey(gKey);
    const hasOpenAI = isValidKey(oKey);
    const pref = getPreferredProviderInternal();

    if (pref === 'GEMINI' && hasGemini) return 'GEMINI';
    if (pref === 'OPENAI' && hasOpenAI) return 'OPENAI';
    if (hasGemini) return 'GEMINI';
    if (hasOpenAI) return 'OPENAI';
    return null;
};

export const getApiKeyStatus = (): ApiKeyStatus => {
    const localG = typeof window !== 'undefined' ? (localStorage.getItem(LS_GOOGLE_KEY) || "") : "";
    const localO = typeof window !== 'undefined' ? (localStorage.getItem(LS_OPENAI_KEY) || "") : "";
    const gKey = getGoogleKey();
    const oKey = getOpenAIKey();
    const geminiConfigured = isValidKey(gKey);
    const openaiConfigured = isValidKey(oKey);

    return {
        activeProvider: getActiveProvider(),
        preferredProvider: getPreferredProviderInternal(),
        geminiConfigured,
        openaiConfigured,
        geminiSource: geminiConfigured ? (isValidKey(localG) ? 'local' : 'env') : null,
        openaiSource: openaiConfigured ? (isValidKey(localO) ? 'local' : 'env') : null,
        geminiMasked: geminiConfigured ? maskKey(gKey) : "",
        openaiMasked: openaiConfigured ? maskKey(oKey) : "",
        geminiModel: getSelectedModel('GEMINI'),
        openaiModel: getSelectedModel('OPENAI')
    };
};

export const fetchAvailableModels = async (provider: AIProvider): Promise<ModelOption[]> => {
    if (provider === 'GEMINI') {
        const ai = await geminiDriver.getClient();
        if (!ai) throw new Error("Save a Gemini API key first to load available models.");
        const pager = await ai.models.list({ config: { pageSize: 100 } });
        const excluded = /(embedding|imagen|veo|lyria|tts|image|live|omni|transcribe|robotics|decision|aqa|bison|gecko|learnlm|vision)/i;
        const found: ModelOption[] = [];
        const seen = new Set<string>();
        for await (const m of pager) {
            const rawName = (m.name || '').replace(/^models\//, '');
            if (!rawName || !rawName.startsWith('gemini-') || excluded.test(rawName)) continue;
            if (seen.has(rawName)) continue;
            seen.add(rawName);
            found.push({
                id: rawName,
                label: m.displayName && m.displayName !== rawName ? `${m.displayName} (${rawName})` : rawName,
            });
        }
        return found.sort((a, b) => b.id.localeCompare(a.id, undefined, { numeric: true }));
    } else {
        const client = await openAIDriver.getClient();
        if (!client) throw new Error("Save an OpenAI API key first to load available models.");
        const list = await client.models.list();
        const excluded = /(audio|realtime|transcribe|tts|image|dall-e|whisper|embedding|moderation|babbage|davinci|instruct)/i;
        const found: ModelOption[] = [];
        const seen = new Set<string>();
        for (const m of list.data || []) {
            const id = m.id || '';
            if (!id || !/^(gpt-|o\d)/i.test(id) || excluded.test(id)) continue;
            if (seen.has(id)) continue;
            seen.add(id);
            found.push({ id, label: id });
        }
        return found.sort((a, b) => b.id.localeCompare(a.id, undefined, { numeric: true }));
    }
};

const formatAIError = (error: any): string => {
    const raw = error?.message || "Unknown error";
    if (/404|NOT_FOUND|no longer available|model_not_found|does not exist/i.test(raw)) {
        return `${raw}\n\nTip: This model may be unavailable or retired for your account. Open Menu → AI Settings to switch or fetch available models.`;
    }
    return raw;
};

// Utility to clean markdown fences from JSON responses
const cleanJsonOutput = (text: string): string => {
  let clean = text.replace(/^```json\s*|\s*```$/g, '').replace(/^```\s*|\s*```$/g, '');
  const firstOpen = clean.indexOf('{');
  const lastClose = clean.lastIndexOf('}');
  if (firstOpen !== -1 && lastClose !== -1 && lastClose > firstOpen) {
    clean = clean.substring(firstOpen, lastClose + 1);
  }
  return clean;
};

// --- GEMINI DRIVER (Interactions API) ---

const extractInteractionGroundingLinks = (interaction: any): GroundingLink[] => {
    const seen = new Set<string>();
    const links: GroundingLink[] = [];
    const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];

    for (const step of steps) {
        if (step?.type !== 'model_output' || !Array.isArray(step.content)) continue;
        for (const block of step.content) {
            if (!Array.isArray(block?.annotations)) continue;
            for (const ann of block.annotations) {
                const uri = ann?.url || ann?.uri;
                if (ann?.type === 'url_citation' && uri && !seen.has(uri)) {
                    seen.add(uri);
                    links.push({ uri, title: ann.title || uri });
                }
            }
        }
    }
    return links;
};

const extractInteractionText = (interaction: any): string => {
    if (typeof interaction?.output_text === 'string' && interaction.output_text.trim()) {
        return interaction.output_text;
    }
    const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
    const parts: string[] = [];
    for (const step of steps) {
        if (step?.type === 'model_output' && Array.isArray(step.content)) {
            for (const block of step.content) {
                if (block?.type === 'text' && typeof block.text === 'string') {
                    parts.push(block.text);
                }
            }
        }
    }
    return parts.join('\n').trim();
};

const geminiDriver = {
    getClient: async () => {
        const key = getGoogleKey();
        if (!key) return null;
        const { GoogleGenAI } = await import("@google/genai");
        return new GoogleGenAI({ apiKey: key });
    },

    getExplanation: async (question: Question, userAnswer: string | string[] | null, useWebSearch: boolean): Promise<AIExplanationResult> => {
        const ai = await geminiDriver.getClient();
        if (!ai) throw new Error("Gemini Client Init Failed");

        const prompt = `
          You are an expert CISSP instructor and mentor. 
          A student is practicing for their exam and needs a deep conceptual explanation for the following question.
          
          QUESTION: ${question.question_text}
          CHOICES: ${JSON.stringify(question.choices)}
          CORRECT ANSWER: ${question.correct_answer}
          STUDENT ANSWER: ${userAnswer || "None provided"}
          DATABASE EXPLANATION: ${question.explanation}
          DOMAIN: ${question.domain} / ${question.subDomain}
          
          ${useWebSearch ? "CRITICAL: The student has requested a REAL-TIME WEB VERIFICATION. Use Google Search to verify if the technical details in this question/explanation match the latest CISSP exam objectives and security standards. If the database info is outdated, point it out explicitly." : ""}

          Please provide:
          1. A simplified "In Plain English" summary of the core concept.
          2. Why the correct answer is right and why the specific student answer (if provided and incorrect) was wrong.
          3. A real-world scenario illustrating this principle.
          4. A "Memory Hook" or mnemonic to remember this concept.
          
          Keep the tone encouraging, professional, and concise. Format with clear headings and bullet points.
        `;

        const interaction = await ai.interactions.create({
          model: getSelectedModel('GEMINI'),
          input: prompt,
          store: false,
          generation_config: {
            thinking_level: 'medium',
            max_output_tokens: 32768,
          },
          ...(useWebSearch ? { tools: [{ type: 'google_search' }] } : {}),
        });

        const text = extractInteractionText(interaction) || "No explanation generated.";
        const links = extractInteractionGroundingLinks(interaction);

        return { text, links: links.length > 0 ? links : undefined };
    },

    getStudyPlan: async (performanceData: any) => {
        const ai = await geminiDriver.getClient();
        if (!ai) throw new Error("Gemini Client Init Failed");

        const prompt = `
          You are an expert CISSP Study Coach. Analyze the following aggregated quiz results and create a personalized study plan.
          RESULTS: ${JSON.stringify(performanceData)}
          
          Please provide a structured response in JSON format with the following keys:
          - "overallAssessment": A brief summary of the user's current readiness.
          - "topWeaknesses": An array of the top 3 domains or subdomains to focus on, with a brief reason why for each.
          - "studyStrategy": 3 actionable steps to improve before the next session.
          - "encouragement": A motivational closing sentence.
        `;

        const interaction = await ai.interactions.create({
          model: getSelectedModel('GEMINI'),
          input: prompt,
          store: false,
          generation_config: {
            thinking_level: 'low',
            max_output_tokens: 32768,
          },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                overallAssessment: { type: 'string' },
                topWeaknesses: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      topic: { type: 'string' },
                      reason: { type: 'string' },
                    },
                    required: ['topic', 'reason'],
                  },
                },
                studyStrategy: {
                  type: 'array',
                  items: { type: 'string' },
                },
                encouragement: { type: 'string' },
              },
              required: ['overallAssessment', 'topWeaknesses', 'studyStrategy', 'encouragement'],
            },
          },
        });

        return JSON.parse(cleanJsonOutput(extractInteractionText(interaction) || "{}"));
    },

    getContextAnalysis: async (frictionPoints: any) => {
        const ai = await geminiDriver.getClient();
        if (!ai) throw new Error("Gemini Client Init Failed");

        const prompt = `
          You are an elite CISSP diagnostician. Your task is to perform "Contextual Cross-Referencing" on a student's mistakes.
          Look beyond simple Domain labels and identify the semantic "connective tissue" or "friction points" that are causing errors.
          
          DATA: ${JSON.stringify(frictionPoints)}
          
          Provide a response with:
          1. "The Root Misconception": A clear description of the specific technical link or conceptual thread the student is misunderstanding.
          2. "Evidence": Briefly reference 2-3 specific questions from the data that prove this pattern exists.
          3. "The 'Mental Pivot'": A specific shift in thinking required to resolve this pattern.
          
          Format with clean, professional Markdown. Use bolding for emphasis. Keep it targeted and impactful.
        `;

        const interaction = await ai.interactions.create({
          model: getSelectedModel('GEMINI'),
          input: prompt,
          store: false,
          generation_config: {
            thinking_level: 'medium',
            max_output_tokens: 32768,
          },
        });

        return extractInteractionText(interaction) || "No analysis available.";
    }
};

// --- OPENAI DRIVER ---

const openAIDriver = {
    getClient: async () => {
        const key = getOpenAIKey();
        if (!key) return null;
        const { default: OpenAI } = await import("openai");
        return new OpenAI({ apiKey: key, dangerouslyAllowBrowser: true });
    },

    getExplanation: async (question: Question, userAnswer: string | string[] | null, useWebSearch: boolean): Promise<AIExplanationResult> => {
        const client = await openAIDriver.getClient();
        if (!client) throw new Error("OpenAI Client Init Failed");

        // OpenAI does not natively support Search Grounding in the base chat API without external tools.
        // We will notify the prompt about the inability to search if requested.
        const searchContext = useWebSearch 
            ? "NOTE: Real-time web search is unavailable in this mode. Rely on your training data (cutoff late 2023) to provide the most current standard interpretation available." 
            : "";

        const systemPrompt = `You are an expert CISSP instructor and mentor. Provide a deep conceptual explanation. ${searchContext}`;
        
        const userPrompt = `
            QUESTION: ${question.question_text}
            CHOICES: ${JSON.stringify(question.choices)}
            CORRECT ANSWER: ${question.correct_answer}
            STUDENT ANSWER: ${userAnswer || "None provided"}
            DATABASE EXPLANATION: ${question.explanation}
            DOMAIN: ${question.domain} / ${question.subDomain}

            Please provide:
            1. A simplified "In Plain English" summary of the core concept.
            2. Why the correct answer is right and why the student answer (if wrong) was wrong.
            3. A real-world scenario illustrating this principle.
            4. A "Memory Hook" or mnemonic.
            
            Keep the tone encouraging, professional, and concise. Format with clear Markdown headings and bullet points.
        `;

        const response = await client.chat.completions.create({
            model: getSelectedModel('OPENAI'),
            messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: userPrompt }
            ]
        });

        return { 
            text: response.choices[0]?.message?.content || "No explanation generated.",
            links: undefined // OpenAI Standard API does not return source links
        };
    },

    getStudyPlan: async (performanceData: any) => {
        const client = await openAIDriver.getClient();
        if (!client) throw new Error("OpenAI Client Init Failed");

        const prompt = `
          You are an expert CISSP Study Coach. Analyze the quiz results and create a personalized study plan.
          RESULTS: ${JSON.stringify(performanceData)}
          
          Respond in valid JSON format with:
          {
             "overallAssessment": "string",
             "topWeaknesses": [{"topic": "string", "reason": "string"}], // Top 3
             "studyStrategy": ["string", "string", "string"], // 3 steps
             "encouragement": "string"
          }
        `;

        const response = await client.chat.completions.create({
            model: getSelectedModel('OPENAI'),
            response_format: { type: "json_object" },
            messages: [
                { role: "system", content: "You are a helpful study coach who outputs strict JSON." },
                { role: "user", content: prompt }
            ]
        });

        const raw = response.choices[0]?.message?.content || "{}";
        return JSON.parse(raw);
    },

    getContextAnalysis: async (frictionPoints: any) => {
        const client = await openAIDriver.getClient();
        if (!client) throw new Error("OpenAI Client Init Failed");

        const prompt = `
          You are an elite CISSP diagnostician. Perform "Contextual Cross-Referencing" on a student's mistakes.
          Identify semantic "friction points".
          
          DATA: ${JSON.stringify(frictionPoints)}
          
          Provide:
          1. "The Root Misconception"
          2. "Evidence" (Reference 2-3 specific questions)
          3. "The 'Mental Pivot'": A specific shift in thinking required to resolve this pattern.
          
          Format with clean, professional Markdown. Bold for emphasis.
        `;

        const response = await client.chat.completions.create({
            model: getSelectedModel('OPENAI'),
            messages: [
                { role: "system", content: "You are a precise technical analyst." },
                { role: "user", content: prompt }
            ]
        });

        return response.choices[0]?.message?.content || "No analysis available.";
    }
};

// --- PUBLIC API DISPATCHER ---

export const getAIExplanation = async (question: Question, userAnswer?: string | string[] | null, useWebSearch: boolean = false): Promise<AIExplanationResult> => {
    const provider = getActiveProvider();
    
    if (!provider) {
        return { text: "AI features are disabled. No valid API Key found. Please configure it in the settings below." };
    }

    try {
        if (provider === 'GEMINI') {
            return await geminiDriver.getExplanation(question, userAnswer || null, useWebSearch);
        } else {
            return await openAIDriver.getExplanation(question, userAnswer || null, useWebSearch);
        }
    } catch (error: any) {
        console.error(`${provider} AI Error:`, error);
        return { text: `Error generating explanation: ${formatAIError(error)}` };
    }
};

export const getAIStudyPlan = async (answers: UserAnswer[]) => {
    const provider = getActiveProvider();

    if (!provider) {
        return {
            isError: true,
            overallAssessment: "AI Study Plan Unavailable — configure a Gemini or OpenAI key in Menu → AI Settings.",
            topWeaknesses: [],
            studyStrategy: ["Open Menu → AI Settings to add your API key, then click Retry."],
            encouragement: "API Key Missing"
        };
    }

    try {
        // Aggregate results by domain & sub-domain so large sessions (1,700+ questions) stay compact and fast
        const summaryMap = new Map<string, { domain: string; subDomain: string; total: number; correct: number; danger: number; gap: number; lucky: number; mastery: number; skipped: number }>();
        answers.forEach(a => {
            const domain = a.question.domain || 'Uncategorized';
            const subDomain = a.question.subDomain || 'General';
            const key = `${domain}||${subDomain}`;
            if (!summaryMap.has(key)) {
                summaryMap.set(key, { domain, subDomain, total: 0, correct: 0, danger: 0, gap: 0, lucky: 0, mastery: 0, skipped: 0 });
            }
            const bucket = summaryMap.get(key)!;
            bucket.total += 1;
            if (a.isSkipped) {
                bucket.skipped += 1;
            } else if (a.isCorrect) {
                bucket.correct += 1;
                if (a.confidence === 'high') bucket.mastery += 1;
                else if (a.confidence !== null) bucket.lucky += 1;
            } else {
                if (a.confidence === 'high') bucket.danger += 1;
                else if (a.confidence !== null) bucket.gap += 1;
            }
        });

        const performanceData = {
            totalQuestions: answers.length,
            totalCorrect: answers.filter(a => a.isCorrect).length,
            breakdown: Array.from(summaryMap.values())
                .sort((a, b) => (b.danger + b.gap) - (a.danger + a.gap))
                .slice(0, 60)
        };

        if (provider === 'GEMINI') {
            return await geminiDriver.getStudyPlan(performanceData);
        } else {
            return await openAIDriver.getStudyPlan(performanceData);
        }
    } catch (error: any) {
        console.error(`${provider} Study Plan Error:`, error);
        return {
            isError: true,
            overallAssessment: `Error generating study plan: ${formatAIError(error)}`,
            topWeaknesses: [],
            studyStrategy: ["Verify your API key, model selection, and quota in Menu → AI Settings, then retry."],
            encouragement: "Request Failed"
        };
    }
};

export const getAIContextualAnalysis = async (answers: UserAnswer[]) => {
    const provider = getActiveProvider();

    if (!provider) {
        return "Contextual Analysis is disabled. No valid API Key found. Please configure an API Key in Menu → AI Settings.";
    }

    try {
        // Prioritize high-confidence mistakes ("Danger Zone"), then Known Gaps, capped to keep requests fast & within rate limits
        const rawFriction = answers.filter(a => !a.isCorrect || (a.confidence !== null && a.confidence !== 'high'));
        if (rawFriction.length === 0) return "No friction points detected. You need to answer some questions incorrectly or with low confidence to generate an analysis.";

        const prioritized = [
            ...rawFriction.filter(a => !a.isCorrect && a.confidence === 'high'),
            ...rawFriction.filter(a => !a.isCorrect && a.confidence !== 'high'),
            ...rawFriction.filter(a => a.isCorrect),
        ].slice(0, 50);

        const frictionPoints = prioritized.map(a => ({
            text: a.question.question_text.slice(0, 300),
            explanation: (a.question.explanation || "").slice(0, 300),
            domain: a.question.domain,
            subDomain: a.question.subDomain,
            topic: a.question.topic,
            isCorrect: a.isCorrect,
            confidence: a.confidence
        }));

        if (provider === 'GEMINI') {
            return await geminiDriver.getContextAnalysis(frictionPoints);
        } else {
            return await openAIDriver.getContextAnalysis(frictionPoints);
        }
    } catch (error: any) {
        console.error(`${provider} Contextual Analysis Error:`, error);
        return `Error: ${formatAIError(error)}`;
    }
};
