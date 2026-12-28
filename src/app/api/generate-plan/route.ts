import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';
import { checkRateLimit, isRetryableGeminiError, requireSupabaseUser, sleep } from '@/lib/api-security';
import { consumeFlowCredits, refundFlowCredits } from '@/lib/flow-credits-server';

// Smart offline schedule fallback when Gemini is overloaded
const generateFallbackSchedule = (goal: string) => [
  { time: '6:00 AM - 7:30 AM', subject: 'Core Focus', topic: goal || 'Deep Work Block', status: 'pending', color: 'bg-purple-500/20 text-purple-400 border-purple-500/30' },
  { time: '8:00 AM - 9:30 AM', subject: 'Mathematics', topic: 'Problem Solving Practice', status: 'pending', color: 'bg-blue-500/20 text-blue-400 border-blue-500/30' },
  { time: '10:00 AM - 11:30 AM', subject: 'Physics', topic: 'Concept Review & DPP', status: 'pending', color: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30' },
  { time: '2:00 PM - 3:30 PM', subject: 'Chemistry', topic: 'Theory + Reactions', status: 'pending', color: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' },
  { time: '5:00 PM - 6:00 PM', subject: 'Revision', topic: 'Quick Recap & Error Matrix Review', status: 'pending', color: 'bg-amber-500/20 text-amber-400 border-amber-500/30' },
];

export async function POST(req: Request) {
  const MAX_RETRIES = 3;
  const RETRY_DELAYS = [1500, 3000, 5000];

  try {
    const auth = await requireSupabaseUser(req);
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const rate = checkRateLimit(`plan:${auth.user.id}`, 8, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Rate limit reached. Please wait ${rate.retryAfterSec}s.` },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } },
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }
    const goal = String((body as Record<string, unknown>)?.goal || '').trim().slice(0, 300);

    const requestId = req.headers.get('x-request-id')?.trim() || crypto.randomUUID();
    const charge = await consumeFlowCredits({
      userId: auth.user.id,
      requestId,
      feature: 'generate_plan',
      modelUsed: 'gemini-3.5-flash',
    });
    if (!charge.ok) {
      return NextResponse.json(
        { error: charge.error, creditsRemaining: charge.creditsRemaining },
        { status: charge.status },
      );
    }

    const startedAt = Date.now();

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      const refundedBalance = await refundFlowCredits({
        userId: auth.user.id,
        requestId,
        feature: 'generate_plan',
        credits: charge.creditsSpent,
      });
      return NextResponse.json({
        schedule: generateFallbackSchedule(goal),
        creditsRemaining: refundedBalance ?? charge.creditsRemaining,
        creditsSpent: 0,
      });
    }

    const ai = new GoogleGenAI({ apiKey });
    const prompt = `Create a realistic, optimized daily study schedule for a student whose primary goal today is: "${goal || 'General Studies'}". Return exactly 4-5 study slots.`;

    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: 'gemini-3.5-flash',
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  time: { type: Type.STRING, description: "Time slot, e.g., '6:00 AM - 7:30 AM'" },
                  subject: { type: Type.STRING },
                  topic: { type: Type.STRING },
                  status: { type: Type.STRING, description: "Always return 'pending'" },
                  color: { type: Type.STRING, description: "A tailwind classes string for styling, e.g., 'bg-purple-500/20 text-purple-400 border-purple-500/30'. Pick from purple, blue, cyan, emerald, or amber." }
                },
                required: ['time', 'subject', 'topic', 'status', 'color']
              }
            }
          }
        });

        let schedule = [];
        if (response.text) {
          try { schedule = JSON.parse(response.text); } catch (e) { console.error('Parse error:', e); }
        }
        return NextResponse.json({
          schedule: schedule.length > 0 ? schedule : generateFallbackSchedule(goal),
          creditsRemaining: charge.creditsRemaining,
          creditsSpent: charge.creditsSpent,
          latencyMs: Date.now() - startedAt,
        });

      } catch (err: any) {
        if (isRetryableGeminiError(err) && attempt < MAX_RETRIES - 1) {
          console.warn(`Gemini 503 on planner — retry ${attempt + 1} after ${RETRY_DELAYS[attempt]}ms`);
          await sleep(RETRY_DELAYS[attempt]);
          continue;
        }
        break;
      }
    }

    // All retries failed — refund credits cleanly and return offline fallback instead of crashing
    console.warn('Gemini unavailable — refunding credits and using offline schedule fallback');
    const refundedBalance = await refundFlowCredits({
      userId: auth.user.id,
      requestId,
      feature: 'generate_plan',
      credits: charge.creditsSpent,
    });
    return NextResponse.json({
      schedule: generateFallbackSchedule(goal),
      creditsRemaining: refundedBalance ?? charge.creditsRemaining,
      creditsSpent: 0,
    });

  } catch (error: any) {
    console.error('Generate plan error:', error?.message || error);
    return NextResponse.json({ error: 'Failed to generate study schedule. Please try again.' }, { status: 500 });
  }
}
