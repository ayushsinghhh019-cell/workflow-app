import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { checkRateLimit, isRetryableGeminiError, requireSupabaseUser, sleep } from '@/lib/api-security';
import { consumeFlowCredits } from '@/lib/flow-credits-server';

export const maxDuration = 30;

// Friendly fallbacks by mode when AI is overloaded
const FALLBACK_RESPONSES: Record<string, string> = {
  counselor: `🧘 I hear you, and your feelings are completely valid. Sometimes the best thing to do when feeling overwhelmed is to take one small step at a time.\n\n💡 **Quick reset:** Close your books for 10 minutes. Breathe deeply. Have some water.\n\nI'm temporarily experiencing high traffic right now, but I'll be back fully operational in a few seconds. Please try sending your message again! 🤍`,
  tutor: `📚 Great question! I'm currently experiencing a brief surge in demand across all sessions.\n\n⏱️ **This is temporary** — usually resolves in 30-60 seconds. Please try again in a moment!\n\nWhile you wait: try re-reading the question yourself and writing down what you *do* know about it. That pre-thinking makes AI explanations 3x more effective! 🧠`,
};

export async function POST(req: Request) {
  try {
    const auth = await requireSupabaseUser(req);
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const rate = checkRateLimit(`chat:${auth.user.id}`, 20, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Rate limit reached. Please wait ${rate.retryAfterSec}s before sending another message.` },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } },
      );
    }

    const body = await req.json();
    const rawMessages = Array.isArray(body?.messages) ? body.messages.slice(-30) : [];
    const mode = body?.mode === 'counselor' ? 'counselor' : 'academic';
    const mistakeContext = body?.mistakeContext && typeof body.mistakeContext === 'object' ? body.mistakeContext : null;

    if (rawMessages.length === 0) {
      return NextResponse.json({ error: 'Messages array is required.' }, { status: 400 });
    }

    const requestId = req.headers.get('x-request-id')?.trim() || crypto.randomUUID();
    const featureKey = mode === 'counselor' ? 'chat_counselor' : 'chat_tutor';
    const charge = await consumeFlowCredits({
      userId: auth.user.id,
      requestId,
      feature: featureKey,
      modelUsed: 'gemini-3.5-flash-lite',
    });
    if (!charge.ok) {
      return NextResponse.json(
        { error: charge.error, creditsRemaining: charge.creditsRemaining },
        { status: charge.status },
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({
        message: {
          role: 'ai',
          content: '⚠️ AI service is not configured. Please contact the Study Flow AI team.'
        }
      });
    }

    const ai = new GoogleGenAI({ apiKey });

    let systemInstruction = '';
    if (mode === 'counselor') {
      systemInstruction = 'You are a highly empathetic, supportive, and non-judgmental student counselor. Your job is to listen to the student, validate their feelings regarding stress, anxiety, or burnout, and provide gentle, actionable advice. Keep responses concise, warm, and conversational. Keep responses under 150 words.';
    } else if (mistakeContext) {
      const safeSub = String(mistakeContext.subject || 'General').slice(0, 80);
      const safeChap = String(mistakeContext.chapter || 'General').slice(0, 120);
      const safeReason = String(mistakeContext.error_reason || 'conceptual').slice(0, 40);
      const safeQuestion = String(mistakeContext.question_text || '').slice(0, 1200);
      const safeAns = String(mistakeContext.correct_answer || 'Not recorded').slice(0, 1200);
      const safeTakeaway = String(mistakeContext.ai_takeaway || 'None').slice(0, 400);
      systemInstruction = `You are a patient, crystal-clear academic tutor explaining a mistake from the student's Mistake Vault.
Mistake Details:
- Subject: ${safeSub}
- Chapter: ${safeChap}
- Root Error Type: ${safeReason}
- Question: ${safeQuestion}
- Recorded Correct Solution: ${safeAns}
- Previous Golden Rule: ${safeTakeaway}

Break down: (1) Why this ${safeReason} slip happens, (2) clear step-by-step reasoning to solve it cleanly, and (3) one quick memory anchor to avoid repeating it. Keep under 220 words.`;
    } else {
      systemInstruction = 'You are a brilliant, encouraging academic tutor. Explain complex concepts simply and clearly. Use analogies when helpful. Ask guiding questions to check understanding instead of just giving the answer immediately. Keep responses concise and engaging. Keep responses under 200 words.';
    }

    const contents = rawMessages.map((msg: any) => ({
      role: msg?.role === 'ai' ? 'model' : 'user',
      parts: [{ text: String(msg?.content ?? '').slice(0, 4000) }]
    }));

    // Fast multi-model fallback chain bounded well inside serverless timeouts
    const MODELS_TO_TRY = [
      'gemini-3.5-flash-lite',
      'gemini-3.5-flash',
      'gemini-3.7-flash',
      'gemini-3.8-flash',
    ];
    const startedAt = Date.now();

    for (let i = 0; i < MODELS_TO_TRY.length; i++) {
      if (Date.now() - startedAt > 18000) break;
      const model = MODELS_TO_TRY[i];
      try {
        const response = await ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
            temperature: 0.7,
          }
        });

        const aiResponse = response.text || "I'm not sure how to respond to that. Could you try rephrasing?";
        const latencyMs = Date.now() - startedAt;
        return NextResponse.json({
          message: { role: 'ai', content: aiResponse },
          creditsRemaining: charge.creditsRemaining,
          creditsSpent: charge.creditsSpent,
          latencyMs,
          modelUsed: model,
        });
      } catch (err: any) {
        console.warn(`Gemini chat error on ${model}:`, err?.status || err?.message || err);
        if (isRetryableGeminiError(err) && i < MODELS_TO_TRY.length - 1) {
          await sleep(250);
          continue;
        }
        // Try next model on model-not-found or transient errors too
        if (i < MODELS_TO_TRY.length - 1) {
          continue;
        }
      }
    }

    // All models exhausted — return mistake-aware guidance if available, else general fallback
    if (mistakeContext) {
      const subject = mistakeContext.subject || 'this topic';
      const reason = mistakeContext.error_reason || 'conceptual';
      const takeaway = mistakeContext.ai_takeaway ? `\n\n**Key takeaway:** ${mistakeContext.ai_takeaway}` : '';
      const answer = mistakeContext.correct_answer ? `\n**Target solution:** ${mistakeContext.correct_answer}` : '';
      return NextResponse.json({
        message: {
          role: 'ai',
          content: `Live AI capacity is briefly busy right now, so here is your stored Mistake Vault breakdown for **${subject}** (${reason} slip):${answer}${takeaway}\n\nReview the exact step where your assumption diverged, then hit retry in a moment if you want a deeper walkthrough.`
        }
      });
    }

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
