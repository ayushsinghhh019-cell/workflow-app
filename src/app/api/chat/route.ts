import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

// Helper: sleep for ms milliseconds
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Helper: detect if error is retryable (503 overload, 429 rate limit)
const isRetryableError = (error: any): boolean => {
  const msg = error?.message || JSON.stringify(error) || '';
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('rate limit')
  );
};

// Friendly fallbacks by mode when AI is overloaded
const FALLBACK_RESPONSES: Record<string, string> = {
  counselor: `🧘 I hear you, and your feelings are completely valid. Sometimes the best thing to do when feeling overwhelmed is to take one small step at a time.\n\n💡 **Quick reset:** Close your books for 10 minutes. Breathe deeply. Have some water.\n\nI'm temporarily experiencing high traffic right now, but I'll be back fully operational in a few seconds. Please try sending your message again! 🤍`,
  tutor: `📚 Great question! I'm currently experiencing a brief surge in demand across all sessions.\n\n⏱️ **This is temporary** — usually resolves in 30-60 seconds. Please try again in a moment!\n\nWhile you wait: try re-reading the question yourself and writing down what you *do* know about it. That pre-thinking makes AI explanations 3x more effective! 🧠`,
};

export async function POST(req: Request) {
  const MAX_RETRIES = 3;
  const RETRY_DELAYS = [1500, 3000, 5000]; // ms between retries

  try {
    const { messages, mode, mistakeContext } = await req.json();

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({
        message: {
          role: 'ai',
          content: '⚠️ AI service is not configured. Please contact the WORK FLOW team.'
        }
      });
    }

    const ai = new GoogleGenAI({ apiKey });

    let systemInstruction = '';
    if (mode === 'counselor') {
      systemInstruction = 'You are a highly empathetic, supportive, and non-judgmental student counselor. Your job is to listen to the student, validate their feelings regarding stress, anxiety, or burnout, and provide gentle, actionable advice. Keep responses concise, warm, and conversational. Keep responses under 150 words.';
    } else if (mistakeContext) {
      systemInstruction = `You are a patient, crystal-clear academic tutor explaining a mistake from the student's Mistake Vault.
Mistake Details:
- Subject: ${mistakeContext.subject || 'General'}
- Chapter: ${mistakeContext.chapter || 'General'}
- Root Error Type: ${mistakeContext.error_reason || 'conceptual'}
- Question: ${mistakeContext.question_text || ''}
- Recorded Correct Solution: ${mistakeContext.correct_answer || 'Not recorded'}
- Previous Golden Rule: ${mistakeContext.ai_takeaway || 'None'}

Break down: (1) Why this ${mistakeContext.error_reason || 'conceptual'} slip happens, (2) clear step-by-step reasoning to solve it cleanly, and (3) one quick memory anchor to avoid repeating it. Keep under 220 words.`;
    } else {
      systemInstruction = 'You are a brilliant, encouraging academic tutor. Explain complex concepts simply and clearly. Use analogies when helpful. Ask guiding questions to check understanding instead of just giving the answer immediately. Keep responses concise and engaging. Keep responses under 200 words.';
    }

    const contents = messages.map((msg: any) => ({
      role: msg.role === 'ai' ? 'model' : 'user',
      parts: [{ text: msg.content }]
    }));

    // Retry loop with exponential back-off
    let lastError: any = null;
    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: 'gemini-3.5-flash',
          contents,
          config: {
            systemInstruction,
            temperature: 0.7,
          }
        });

        const aiResponse = response.text || "I'm not sure how to respond to that. Could you try rephrasing?";
        return NextResponse.json({ message: { role: 'ai', content: aiResponse } });

      } catch (err: any) {
        lastError = err;
        if (isRetryableError(err) && attempt < MAX_RETRIES - 1) {
          console.warn(`Gemini 503/429 — retrying attempt ${attempt + 1} after ${RETRY_DELAYS[attempt]}ms...`);
          await sleep(RETRY_DELAYS[attempt]);
          continue;
        }
        break;
      }
    }

    // All retries exhausted — return a helpful fallback message instead of a raw error
    const fallback = FALLBACK_RESPONSES[mode] || FALLBACK_RESPONSES.tutor;
    return NextResponse.json({
      message: { role: 'ai', content: fallback }
    });

  } catch (error: any) {
    console.error('Chat route error:', error?.message || error);
    return NextResponse.json({
      message: {
        role: 'ai',
        content: '⚠️ Our AI tutor is briefly unavailable due to high demand. Please try again in 30 seconds! 🙏'
      }
    });
  }
}
