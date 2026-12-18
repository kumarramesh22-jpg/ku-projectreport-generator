import { GoogleGenerativeAI } from '@google/generative-ai';
import type { Course } from '@types';
import { getChapters } from '@lib/chapters';

export interface GenerationContext {
  studentName: string;
  hallTicketNumber: string;
  course: Course;
  specialization: string;
  projectTopic: string;
}

export interface ChapterResult {
  number: number;
  title: string;
  content: string;
}

const MODEL_NAME = 'gemini-2.5-flash';

function getStoredApiKey(): string {
  // Check common localStorage keys used by the settings modal, fallback to Vite env
  const possibleKeys = [
    'gemini_api_key',
    'GEMINI_API_KEY',
    'apiKey',
    'google_gemini_api_key',
  ];

  for (const storageKey of possibleKeys) {
    const val = localStorage.getItem(storageKey);
    if (val && val.trim()) {
      return val.trim();
    }
  }

  // Scan all localStorage entries for any saved AIza or AQ. key
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    const val = k ? localStorage.getItem(k) : null;
    if (val && (val.trim().startsWith('AIza') || val.trim().startsWith('AQ.'))) {
      return val.trim();
    }
  }

  return import.meta.env.VITE_GEMINI_API_KEY || '';
}

function buildSystemPrompt(): string {
  return `You are an expert academic writer specializing in Indian Higher Education parameters.
WRITING STYLE REQUIREMENTS — STRICTLY ADHERE TO THE FOLLOWING:
- Write in a strict, formal, third-person academic tone throughout.
- Use Indian English spelling and conventions (e.g., organisation, programme, colour).
- Write in a scholarly, authoritative manner appropriate for a final year university project.`;
}

export async function generateChapter(
  context: GenerationContext,
  chapterNum: number,
  onProgress?: (status: string) => void
): Promise<string> {
  try {
    const chapters = getChapters(context.course);
    const chapter = chapters.find((c) => c.number === chapterNum);

    if (!chapter) {
      throw new Error(`Chapter ${chapterNum} configuration not found.`);
    }

    const apiKey = getStoredApiKey();
    if (!apiKey) {
      throw new Error('Gemini API key is missing. Please add your key in Gemini API Settings.');
    }

    if (typeof onProgress === 'function') {
      onProgress('generating');
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: MODEL_NAME,
      systemInstruction: buildSystemPrompt(),
    });

    const prompt = `
      Project Topic: ${context.projectTopic}
      Course: ${context.course}
      Specialization: ${context.specialization}
      Student Name: ${context.studentName}
      Hall Ticket Number: ${context.hallTicketNumber}

      Generate full comprehensive content for:
      Chapter ${chapter.number}: ${chapter.title}
      Focus Guidelines: ${chapter.description}
      
      Provide exhaustive academic material with sections, sub-sections, and technical depth.
    `;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();

    if (!text) {
      throw new Error('Received empty response from the AI model.');
    }

    if (typeof onProgress === 'function') {
      onProgress('done');
    }
    return text;
  } catch (error) {
    if (typeof onProgress === 'function') {
      onProgress('error');
    }
    console.error(`Generation error in Chapter ${chapterNum}:`, error);
    throw error;
  }
}
