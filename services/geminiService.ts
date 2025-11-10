// FIX: Import GenerateContentResponse to correctly type API responses.
import { GoogleGenAI, Modality, GenerateContentResponse } from "@google/genai";
import type { PrebuiltVoice } from '../types';
import { chunkText, extractCoreContent } from '../utils/textUtils';

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// A character limit that safely fits within the model's token limit.
// 8192 tokens is the limit. A token is roughly 4 characters, but can be less.
// Let's use 20000 characters to be safe and account for prompt overhead.
const SUMMARY_CHUNK_LIMIT = 20000;

/**
 * A wrapper function to add retry logic with exponential backoff to an async function.
 * @param fn The async function to execute.
 * @param retries The maximum number of retries.
 * @param delay The initial delay in milliseconds.
 * @param finalErr The error message to throw after all retries fail.
 * @returns The result of the async function.
 */
const withRetry = async <T>(
  fn: () => Promise<T>,
  retries = 3,
  delay = 1000,
  finalErr = "API call failed after multiple retries"
): Promise<T> => {
  let lastError: unknown;
  for (let i = 0; i < retries; i++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (i < retries - 1) {
        const waitTime = delay * Math.pow(2, i);
        console.warn(`API call failed. Retrying in ${waitTime}ms... (Attempt ${i + 1}/${retries})`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
      }
    }
  }
  console.error(finalErr, lastError);
  if (lastError instanceof Error) {
      throw new Error(`${finalErr}: ${lastError.message}`);
  }
  throw new Error(finalErr);
};


async function summarizeChunk(text: string): Promise<string> {
  // FIX: Explicitly type the response from withRetry to resolve type errors.
  const response = await withRetry<GenerateContentResponse>(() => ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: `Please provide a concise summary of the following section of an AI research paper. Focus on the key contributions, methodology, and results presented in this part of the text:\n\n---\n\n${text}`,
  }), 3, 1000, "Failed to summarize chunk from AI.");
  return response.text;
}

export async function generateSummary(text: string): Promise<string> {
  try {
    // First, extract the core content to ignore references, acknowledgements, etc.
    const coreContent = extractCoreContent(text);

    const chunks = chunkText(coreContent, SUMMARY_CHUNK_LIMIT);

    if (chunks.length === 0) {
      return "Could not extract any content to summarize.";
    }

    if (chunks.length === 1) {
      // If the text is short enough, summarize it directly.
      // FIX: Explicitly type the response from withRetry to resolve type errors.
      const response = await withRetry<GenerateContentResponse>(() => ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: `Please provide a concise summary of the following AI research paper text. Focus on the key contributions, methodology, and results. The summary should be easy to understand for someone familiar with the AI field:\n\n---\n\n${coreContent}`,
      }), 3, 1000, "Failed to generate summary from AI.");
      return response.text;
    }

    // MAP step: Summarize each chunk in parallel.
    const summaryPromises = chunks.map(chunk => summarizeChunk(chunk));
    const chunkSummaries = await Promise.all(summaryPromises);

    // REDUCE step: Combine the summaries and create a final summary.
    const combinedSummaries = chunkSummaries.join('\n\n---\n\n');
    // FIX: Explicitly type the response from withRetry to resolve type errors.
    const finalResponse = await withRetry<GenerateContentResponse>(() => ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: `You have been given a series of summaries from different sections of a research paper. Your task is to synthesize these into a single, cohesive, and comprehensive summary of the entire paper. Ensure the final summary flows logically and covers the key points from all sections.\n\nHere are the section summaries:\n\n${combinedSummaries}`,
    }), 3, 1000, "Failed to generate final summary from AI.");
    
    return finalResponse.text;

  } catch (error) {
    console.error("Error generating summary:", error);
    if (error instanceof Error && error.message.includes('token')) {
        throw new Error(`Failed to generate summary due to token limits, even after chunking. The document may be too large. Original error: ${error.message}`);
    }
    // Re-throw the error from withRetry, which is more specific.
    if (error instanceof Error) {
        throw error;
    }
    throw new Error("An unknown error occurred while generating summary.");
  }
}

/**
 * Removes non-printable control characters from text that can cause issues with APIs.
 * This is important for text extracted from PDFs, which can contain such characters.
 * @param text The input string.
 * @returns A sanitized string.
 */
function sanitizeTextForTTS(text: string): string {
  if (!text) return '';
  // This regex removes most non-printable ASCII control characters,
  // but keeps common whitespace like tabs, newlines, and carriage returns.
  return text.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
}


export async function generateSpeech(text: string, voiceName: PrebuiltVoice): Promise<string> {
  const sanitizedText = sanitizeTextForTTS(text);

  if (!sanitizedText.trim()) {
    // If the text is empty after sanitization, we can't send it to the API.
    // Throw an error which will be caught in the `generateAllAudio` loop,
    // allowing the process to skip this chunk gracefully.
    throw new Error("Text chunk is empty or only contains control characters after sanitization.");
  }

  try {
    // FIX: Explicitly type the response from withRetry to resolve type errors.
    const response = await withRetry<GenerateContentResponse>(() => ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: sanitizedText }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: voiceName },
          },
        },
      },
    }), 3, 1000, "Failed to synthesize audio from AI.");
    
    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      throw new Error("No audio data received from API.");
    }
    return base64Audio;
  } catch (error) {
    console.error("Error generating speech:", error);
    // Re-throw the error from withRetry, which is more specific.
    if (error instanceof Error) {
      throw error;
    }
    throw new Error("Failed to synthesize audio from AI.");
  }
}