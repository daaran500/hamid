
import { GoogleGenAI, Type, Modality } from "@google/genai";
import { MediaItem, MediaType } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Robustly extract a JavaScript object literal from an AI response string.
 */
const cleanCode = (code: string) => {
  let c = code.replace(/```javascript/g, '').replace(/```js/g, '').replace(/```json/g, '').replace(/```/g, '').trim();
  const start = c.indexOf('{');
  const end = c.lastIndexOf('}');
  if (start !== -1 && end !== -1 && end > start) {
    c = c.substring(start, end + 1);
  }
  return c.replace(/;+$/, '').trim();
};

const cleanJsonArray = (text: string) => {
  let c = text.replace(/```json/g, '').replace(/```/g, '').trim();
  const start = c.indexOf('[');
  const end = c.lastIndexOf(']');
  if (start !== -1 && end !== -1 && end >= start) {
    c = c.substring(start, end + 1);
    return JSON.parse(c);
  }
  throw new Error("Could not find JSON array in response");
};

/**
 * AI Stock Discovery
 */
export const browseWebAssets = async (query: string, filter?: 'sticker' | 'gif'): Promise<MediaItem[]> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Find high-quality ${filter || 'media'} assets for: "${query}". 
      List 6 descriptive sources including titles and conceptual descriptions.`,
      config: { tools: [{ googleSearch: {} }] }
    });

    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const sourceUrls = groundingChunks.filter(chunk => chunk.web?.uri).map(chunk => chunk.web!.uri);

    return Array.from({ length: 6 }).map((_, i) => ({
      id: `cloud_${Date.now()}_${i}`,
      name: `${query} ${filter || 'Asset'} ${i + 1}`,
      type: filter === 'gif' ? 'gif' : filter === 'sticker' ? 'sticker' : (i % 2 === 0 ? 'video' : 'image'),
      url: sourceUrls[i % sourceUrls.length] || 'https://www.pexels.com',
      thumbnail: `https://loremflickr.com/400/400/${query.replace(/\s+/g, ',')}?lock=${i}`,
      duration: 5,
      tags: ['cloud']
    }));
  } catch (error) { 
    console.error("Web Search Error:", error);
    return []; 
  }
};

/**
 * AI Script to Storyboard
 */
export interface StoryboardScene {
  title: string;
  description: string;
  duration: number;
  searchQuery: string;
}

export const assembleStoryboardFromScript = async (script: string, enhanced: boolean = false): Promise<StoryboardScene[]> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: `Transform this script into a professional storyboard sequence: "${script}". 
      ${enhanced ? 'CRITICAL: Create highly detailed, visual image generation prompts for each scene description, specifying lighting, camera angles, and textures.' : ''}
      Return a JSON array of objects, each with:
      - title: Short scene name.
      - description: Visual description (highly descriptive if enhanced).
      - duration: Seconds (integer).
      - searchQuery: Specific stock footage keyword.

      Output ONLY raw JSON.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              duration: { type: Type.NUMBER },
              searchQuery: { type: Type.STRING }
            },
            required: ["title", "description", "duration", "searchQuery"]
          }
        }
      }
    });

    return cleanJsonArray(response.text);
  } catch (error) {
    console.error("Storyboard Assembly Error:", error);
    return [];
  }
};

/**
 * Script Utility: Polish
 */
export const polishScriptAI = async (script: string): Promise<string> => {
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `You are a professional film visualizer. Rewrite the following script lines to be more visually descriptive prompts suitable for AI image generation. Keep the structure, but enhance the visual details (lighting, angle, mood). Return ONLY the refined lines.\n\nScript:\n${script}`
  });
  return response.text || script;
};

/**
 * Script Utility: Analyze Mood
 */
export const analyzeMoodAI = async (script: string): Promise<string> => {
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Analyze this script. Provide a concise summary (max 2 sentences), suggested Color Palette (hex codes), and Key Visual Themes. Format with HTML tags like <b>, <br> for readability. Script: "${script}"`
  });
  return response.text || "Analysis failed.";
};

/**
 * AI Background Remover
 */
export const removeBackgroundAI = async (imageData: string): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          { inlineData: { data: imageData.split(',')[1], mimeType: 'image/png' } },
          { text: "Identify the main subject and provide a CSS clip-path or simple SVG path that isolates it from the background. Output ONLY the raw path string." }
        ]
      }
    });
    return response.text || "inset(0%)";
  } catch (error) { return "inset(0%)"; }
};

/**
 * Edit Storyboard Panel Image (Image-to-Image editing)
 */
export const editStoryboardPanelAI = async (base64ImageData: string, editPrompt: string): Promise<string | null> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          {
            inlineData: {
              data: base64ImageData.split(',')[1],
              mimeType: 'image/png',
            },
          },
          {
            text: `Edit this storyboard image as follows: ${editPrompt}. Maintain consistent cinematic lighting and style.`,
          },
        ],
      },
    });
    
    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    return null;
  } catch (error) {
    console.error("Panel Edit Error:", error);
    return null;
  }
};

/**
 * Generate Executable Effect Code
 */
export const generateEffectCode = async (prompt: string, type: string) => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: `You are a professional Creative Technologist. 
      Synthesize a high-performance JS object for a "${type}" visual effect: "${prompt}". 

      Structure:
      {
        render: (ctx, time, width, height, props) => { ... }
      }

      Output only the object.`,
      config: { thinkingConfig: { thinkingBudget: 1000 } }
    });
    return cleanCode(response.text || '');
  } catch (error) { return `({ render: (ctx) => { } })`; }
};

export const generateAIImage = async (
  prompt: string, 
  aspectRatio: "1:1" | "3:4" | "4:3" | "9:16" | "16:9" = "16:9",
  style: string = ""
) => {
  try {
    const finalPrompt = style ? `In the style of ${style}: ${prompt}` : prompt;
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: [{ parts: [{ text: finalPrompt }] }],
      config: { imageConfig: { aspectRatio } }
    });
    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) return `data:image/png;base64,${part.inlineData.data}`;
    }
    return null;
  } catch (error) { return null; }
};

export const generateAISpeech = async (text: string) => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
      },
    });
    return response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data || null;
  } catch (error) { return null; }
};

export const generateAISoundFX = async (prompt: string) => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-native-audio-preview-09-2025',
      contents: [{ parts: [{ text: `Generate a short high-quality sound effect for: ${prompt}. Return pure audio only.` }] }],
      config: { responseModalities: [Modality.AUDIO] }
    });
    return response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data || null;
  } catch (error) { return generateAISpeech(`Sound of: ${prompt}`); }
};
