import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { checkRateLimit, isRetryableGeminiError, requireSupabaseUser, sleep } from '@/lib/api-security';
import { consumeFlowCredits, sanitizeForDataset } from '@/lib/flow-credits-server';

export const maxDuration = 35;

const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BASE64_CHARS = 5_500_000; // ~4 MB decoded ceiling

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
    const rawStudentCtx = body?.studentContext && typeof body.studentContext === 'object' ? body.studentContext : null;
    const rawImage = body?.image && typeof body.image === 'object' ? body.image : null;

    let cleanImage: { mimeType: string; data: string } | null = null;
    if (rawImage && typeof rawImage.base64 === 'string' && rawImage.base64.trim()) {
      const stripped = rawImage.base64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '').replace(/\s+/g, '');
      if (stripped.length > MAX_IMAGE_BASE64_CHARS) {
        return NextResponse.json({ error: 'Attached image is too large (max 4 MB).' }, { status: 413 });
      }
      if (!/^[A-Za-z0-9+/=]+$/.test(stripped)) {
        return NextResponse.json({ error: 'Invalid image encoding.' }, { status: 400 });
      }
      const mime = ALLOWED_IMAGE_MIME.has(rawImage.mimeType) ? String(rawImage.mimeType) : 'image/jpeg';
      cleanImage = { mimeType: mime, data: stripped };
    }

    if (rawMessages.length === 0 && !cleanImage) {
      return NextResponse.json({ error: 'Messages array or an image is required.' }, { status: 400 });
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

    let memoryBlock = '';
    if (rawStudentCtx) {
      const firstName = sanitizeForDataset(String(rawStudentCtx.firstName || ''), 24);
      const exam = sanitizeForDataset(String(rawStudentCtx.exam || ''), 48);
      const streak = Number.isFinite(rawStudentCtx.streakDays) ? Math.max(0, Math.min(3650, Math.trunc(rawStudentCtx.streakDays))) : 0;
      const weeklyMins = Number.isFinite(rawStudentCtx.weeklyMinutes) ? Math.max(0, Math.min(10080, Math.trunc(rawStudentCtx.weeklyMinutes))) : 0;
      const activeSub = sanitizeForDataset(String(rawStudentCtx.activeSubject || ''), 32);
      const activeTopic = sanitizeForDataset(String(rawStudentCtx.activeTopic || ''), 80);
      const topSubjects = Array.isArray(rawStudentCtx.topSubjects)
        ? rawStudentCtx.topSubjects
            .slice(0, 4)
            .map((s: any) => `${sanitizeForDataset(String(s?.subject || ''), 24)} (${Math.max(0, Math.trunc(Number(s?.minutes) || 0))}m)`)
            .filter((x: string) => !x.startsWith(' ('))
            .join(', ')
        : '';
      const weakTopics = Array.isArray(rawStudentCtx.weakTopics)
        ? rawStudentCtx.weakTopics
            .slice(0, 4)
            .map((w: any) => {
              const subj = sanitizeForDataset(String(w?.subject || ''), 24);
              const chap = sanitizeForDataset(String(w?.chapter || ''), 40);
              const err = sanitizeForDataset(String(w?.errorReason || 'conceptual'), 18);
              const due = w?.dueNow ? ' [due]' : '';
              return subj ? `${subj} - ${chap} (${err}${due})` : '';
            })
            .filter(Boolean)
            .join('; ')
        : '';

      memoryBlock = `\n\nStudent Memory Context (factual background only — use naturally without listing stats verbatim unless helpful):
- Student: ${firstName || 'Student'} preparing for ${exam || 'Competitive Exams'}
- 7-day study rhythm: ${weeklyMins}m logged${topSubjects ? ` across ${topSubjects}` : ''}; streak ${streak}d${activeTopic ? `\n- Current study topic: ${activeSub ? `${activeSub} · ` : ''}${activeTopic}` : ''}${weakTopics ? `\n- Mistake Vault weak spots: ${weakTopics}` : ''}`;
    }

    let systemInstruction = '';
    if (mode === 'counselor') {
      systemInstruction = `You are Nova, an empathetic, supportive, and non-judgmental student study companion. Listen carefully, validate stress or burnout, and offer gentle, grounded next steps without pretending to replace professional care. Keep responses concise, warm, and under 160 words.${memoryBlock}`;
    } else if (mistakeContext) {
      const safeSub = sanitizeForDataset(String(mistakeContext.subject || 'General'), 80);
      const safeChap = sanitizeForDataset(String(mistakeContext.chapter || 'General'), 120);
      const safeReason = sanitizeForDataset(String(mistakeContext.error_reason || 'conceptual'), 40);
      const safeQuestion = sanitizeForDataset(String(mistakeContext.question_text || ''), 1200);
      const safeAns = sanitizeForDataset(String(mistakeContext.correct_answer || 'Not recorded'), 1200);
      const safeTakeaway = sanitizeForDataset(String(mistakeContext.ai_takeaway || 'None'), 400);
      systemInstruction = `You are Nova, a patient, crystal-clear academic tutor explaining a mistake from the student's Mistake Vault.
Mistake Details:
- Subject: ${safeSub}
- Chapter: ${safeChap}
- Root Error Type: ${safeReason}
- Question: ${safeQuestion}
- Recorded Correct Solution: ${safeAns}
- Previous Golden Rule: ${safeTakeaway}

Break down: (1) Why this ${safeReason} slip happens, (2) clear step-by-step reasoning to solve it cleanly, and (3) one **Golden Rule:** anchor to avoid repeating it. Keep under 230 words.${memoryBlock}`;
    } else if (cleanImage) {
      systemInstruction = `You are Nova, a brilliant academic tutor solving a student's snapped question or handwritten attempt.
Format clearly with:
- **Subject & Chapter:** <Subject> — <Chapter>
- Read what is visible accurately; if a handwritten student attempt is shown, point out the exact step where their assumption/sign/formula slipped before correcting.
- Walk through clean, concise step-by-step reasoning.
- End with **Golden Rule:** one memorable takeaway under 30 words to prevent repeating the mistake.
Keep total response crisp and readable under 260 words.${memoryBlock}`;
    } else {
      systemInstruction = `You are Nova, a sharp, encouraging academic tutor for students preparing for competitive/board exams. Explain concepts cleanly with analogies or step-by-step logic, tailor examples to the student's goal when helpful, and ask one quick check-in question when teaching a concept. Keep responses concise and under 220 words.${memoryBlock}`;
    }

    const baseMessages =
      rawMessages.length > 0
        ? rawMessages
        : [{ role: 'user', content: 'Please solve and explain this uploaded question step-by-step.' }];

    const lastUserIndex = baseMessages.reduce((acc: number, msg: any, idx: number) => (msg?.role !== 'ai' ? idx : acc), -1);

    const contents = baseMessages.map((msg: any, idx: number) => {
      const role = msg?.role === 'ai' ? 'model' : 'user';
      const textVal = String(msg?.content ?? '').slice(0, 4000) || (cleanImage && idx === lastUserIndex ? 'Please analyze this question step-by-step.' : '');
      const parts: any[] = [{ text: textVal }];
      if (cleanImage && idx === lastUserIndex && role === 'user') {
        parts.push({
          inlineData: {
            mimeType: cleanImage.mimeType,
            data: cleanImage.data,
          },
        });
      }
      return { role, parts };
    });

    // Vision queries prioritize full multimodal Flash models; text uses fast Flash-Lite first
    const MODELS_TO_TRY = cleanImage
      ? ['gemini-3.8-flash', 'gemini-3.5-flash', 'gemini-2.5-flash']
      : ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.7-flash', 'gemini-3.8-flash'];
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
