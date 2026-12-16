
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
}

// --- Configuration & Helpers ---

const LS_GOOGLE_KEY = 'qm_google_key';
const LS_OPENAI_KEY = 'qm_openai_key';
const LS_PREFERRED_PROVIDER = 'qm_preferred_provider';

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
        openaiMasked: openaiConfigured ? maskKey(oKey) : ""
    };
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

// --- GEMINI DRIVER ---

const geminiDriver = {
    getClient: async () => {
        const key = getGoogleKey();
        if (!key) return null;
        const { GoogleGenAI, Type } = await import("@google/genai");
        return { ai: new GoogleGenAI({ apiKey: key }), Type };
    },

    getExplanation: async (question: Question, userAnswer: string | string[] | null, useWebSearch: boolean): Promise<AIExplanationResult> => {
        const client = await geminiDriver.getClient();
        if (!client) throw new Error("Gemini Client Init Failed");
        const { ai } = client;

        const prompt = `
          You are an expert CISSP instructor and mentor. 
          A student is practicing for their exam and needs a deep conceptual explanation for the following question.
          
          QUESTION: ${question.question_text}
          CHOICES: ${JSON.stringify(question.choices)}
          CORRECT ANSWER: ${question.correct_answer}
          STUDENT ANSWER: ${userAnswer || "None provided"}
          DATABASE EXPLANATION: ${question.explanation}
          DOMAIN: ${question.domain} / ${question.subDomain}
          
          ${useWebSearch ? "CRITICAL: The student has requested a REAL-TIME WEB VERIFICATION. Use Google Search to verify if the technical details in this question/explanation match the LATEST 2024/2025 CISSP exam objectives and security standards. If the database info is outdated, point it out explicitly." : ""}

          Please provide:
          1. A simplified "In Plain English" summary of the core concept.
          2. Why the correct answer is right and why the specific student answer (if provided and incorrect) was wrong.
          3. A real-world scenario illustrating this principle.
          4. A "Memory Hook" or mnemonic to remember this concept.
          
          Keep the tone encouraging, professional, and concise. Format with clear headings and bullet points.
        `;

        const response = await ai.models.generateContent({
          model: 'gemini-2.5-pro',
          contents: prompt,
          config: {
            maxOutputTokens: 6000,
            thinkingConfig: { thinkingBudget: 2000 },
            tools: useWebSearch ? [{ googleSearch: {} }] : []
          }
        });

        const text = response.text || "No explanation generated.";
        const links: GroundingLink[] = [];

        const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
        if (groundingChunks) {
          groundingChunks.forEach((chunk: any) => {
            if (chunk.web) links.push({ uri: chunk.web.uri, title: chunk.web.title });
          });
        }

        return { text, links: links.length > 0 ? links : undefined };
    },

    getStudyPlan: async (performanceData: any) => {
        const client = await geminiDriver.getClient();
        if (!client) throw new Error("Gemini Client Init Failed");
        const { ai, Type } = client;

        const prompt = `
          You are an expert CISSP Study Coach. Analyze the following quiz results and create a personalized study plan.
          RESULTS: ${JSON.stringify(performanceData)}
          
          Please provide a structured response in JSON format with the following keys:
          - "overallAssessment": A brief summary of the user's current readiness.
          - "topWeaknesses": An array of the top 3 domains or subdomains to focus on, with a brief reason why for each.
          - "studyStrategy": 3 actionable steps to improve before the next session.
          - "encouragement": A motivational closing sentence.
        `;

        const response = await ai.models.generateContent({
          model: "gemini-2.5-flash",
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                overallAssessment: { type: Type.STRING },
                topWeaknesses: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: { topic: { type: Type.STRING }, reason: { type: Type.STRING } },
                    required: ["topic", "reason"]
                  }
                },
                studyStrategy: { type: Type.ARRAY, items: { type: Type.STRING } },
                encouragement: { type: Type.STRING }
              },
              required: ["overallAssessment", "topWeaknesses", "studyStrategy", "encouragement"]
            }
          }
        });

        return JSON.parse(cleanJsonOutput(response.text || "{}"));
    },

    getContextAnalysis: async (frictionPoints: any) => {
        const client = await geminiDriver.getClient();
        if (!client) throw new Error("Gemini Client Init Failed");
        const { ai } = client;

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

        const response = await ai.models.generateContent({
          model: "gemini-2.5-pro",
          contents: prompt,
          config: {
            maxOutputTokens: 8000,
            thinkingConfig: { thinkingBudget: 2000 }
          }
        });

        return response.text || "No analysis available.";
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
            model: "gpt-4o",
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
            model: "gpt-4o",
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
            model: "gpt-4o",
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
        return { text: `Error generating explanation: ${error.message || "Unknown error"}` };
    }
};

export const getAIStudyPlan = async (answers: UserAnswer[]) => {
    const provider = getActiveProvider();

    if (!provider) {
        return {
            overallAssessment: "AI Study Plan Unavailable",
            topWeaknesses: [],
            studyStrategy: ["To enable AI analysis, please configure a valid API Key."],
            encouragement: "API Key Missing"
        };
    }

    try {
        const performanceData = answers.map(a => ({
            domain: a.question.domain,
            subDomain: a.question.subDomain,
            isCorrect: a.isCorrect,
            confidence: a.confidence,
            isSkipped: a.isSkipped
        }));

        if (provider === 'GEMINI') {
            return await geminiDriver.getStudyPlan(performanceData);
        } else {
            return await openAIDriver.getStudyPlan(performanceData);
        }
    } catch (error: any) {
        console.error(`${provider} Study Plan Error:`, error);
        return {
            overallAssessment: "Could not generate AI analysis due to an error.",
            topWeaknesses: [],
            studyStrategy: ["Please try again in a few moments."],
            encouragement: "Keep pushing forward!"
        };
    }
};

export const getAIContextualAnalysis = async (answers: UserAnswer[]) => {
    const provider = getActiveProvider();

    if (!provider) {
        return "Contextual Analysis is disabled. No valid API Key found. Please provide an API Key below to activate AI features.";
    }

    try {
        const frictionPoints = answers.filter(a => !a.isCorrect || a.confidence !== 'high').map(a => ({
            text: a.question.question_text,
            explanation: a.question.explanation,
            domain: a.question.domain,
            subDomain: a.question.subDomain,
            topic: a.question.topic,
            isCorrect: a.isCorrect,
            confidence: a.confidence
        }));

        if (frictionPoints.length === 0) return "No friction points detected. You need to answer some questions incorrectly or with low confidence to generate an analysis.";

        if (provider === 'GEMINI') {
            return await geminiDriver.getContextAnalysis(frictionPoints);
        } else {
            return await openAIDriver.getContextAnalysis(frictionPoints);
        }
    } catch (error: any) {
        console.error(`${provider} Contextual Analysis Error:`, error);
        return `Error: ${error.message || "Analysis failed"}`;
    }
};
