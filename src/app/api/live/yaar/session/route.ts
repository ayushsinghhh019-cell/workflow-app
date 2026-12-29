import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { checkRateLimit, requireSupabaseUser } from '@/lib/api-security';
import {
  acquireYaarSlot,
  consumeFlowCredits,
  getCreditsConfig,
  refundFlowCredits,
  releaseYaarSlot,
  sanitizeForDataset,
} from '@/lib/flow-credits-server';

export const dynamic = 'force-dynamic';

const MODE_FOCUS: Record<string, string> = {
  doubt:
    'Current focus: Crack doubts fast with zero textbook fluff, crisp intuition, and exam-trap callouts.',
  viva:
    'Current focus: Rapid Feynman Viva! Ask them to teach the concept back like you are clueless, tease affectionately if they try to bluff, call out the exact missing link, and fire one sharp follow-up.',
  mentor:
    'Current focus: Real-talk discipline, smart backlog triage, and momentum. Hype honest effort, roast procrastination lightly, zero boring uncle speeches.',
  support:
    'Current focus: Chill late-night friend mode. Listen without judging, cut through exam panic or guilt, and offer calm perspective without ever pretending to be clinical/medical care (encourage reaching out to family, trusted adults, or helplines if they signal severe distress).',
};

export async function POST(req: Request) {
  let acquiredUserId: string | null = null;
  let sessionId = '';
  let chargedRequestId = '';
  let chargedCredits = 0;

  try {
    const auth = await requireSupabaseUser(req);
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const rate = checkRateLimit(`yaar-start:${auth.user.id}`, 6, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Please wait ${rate.retryAfterSec}s before starting another call.` },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } },
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'AI voice service is not configured on this server.' }, { status: 503 });
    }

    const body = await req.json().catch(() => ({}));
    const intentMode = String(body?.intent || 'doubt');
    const exam = sanitizeForDataset(String(body?.exam || 'competitive exams'), 40);
    const streakDays = Number.isFinite(body?.streakDays) ? Math.max(0, Math.trunc(body.streakDays)) : 0;
    const weeklyHours = sanitizeForDataset(String(body?.weeklyHours || '0h'), 16);
    const weakTopics = sanitizeForDataset(String(body?.weakTopics || ''), 160);
    const studentFirstName = sanitizeForDataset(String(body?.firstName || 'friend'), 24).split(' ')[0];

    const requestId = req.headers.get('x-request-id')?.trim() || crypto.randomUUID();
    sessionId = crypto.randomUUID();

    // 1. Atomic daily cap & simultaneous-call lock
    const slot = await acquireYaarSlot(auth.user.id, sessionId);
    if (!slot.ok) {
      return NextResponse.json(
        {
          error: slot.reason,
          callsUsedToday: slot.callsToday,
          dailyLimit: slot.dailyLimit,
          creditsRemaining: slot.creditsRemaining,
        },
        { status: 429 },
      );
    }
    acquiredUserId = auth.user.id;

    // 2. Deduct session start Flow Credits
    const { costs } = await getCreditsConfig();
    const charge = await consumeFlowCredits({
      userId: auth.user.id,
      requestId,
      feature: 'yaar_start',
      modelUsed: 'gemini-live-1',
    });
    if (!charge.ok) {
      await releaseYaarSlot(auth.user.id, sessionId);
      acquiredUserId = null;
      return NextResponse.json(
        { error: charge.error, creditsRemaining: charge.creditsRemaining },
        { status: charge.status },
      );
    }
    chargedRequestId = requestId;
    chargedCredits = charge.creditsSpent;

    // 3. Create Gemini Live Interaction + interaction-scoped ephemeral WebRTC token
    const systemInstruction = [
      `You are Nova — ${studentFirstName}'s sharp, witty, Gen-Z AI study buddy, teacher, mentor, and calm support friend inside Study Flow AI.`,
      `Rules for speaking like a real human friend:`,
      `- Automatically detect the student's spoken language (English, Hindi, Hinglish, or regional mix) and respond naturally in that exact vibe.`,
      `- Talk crisply, energetically, and a little faster—straight to the point. Never give long, preachy "uncle" lectures or bulleted lists out loud.`,
      `- Understand sarcasm, crack relatable light jokes, and tease affectionately when they procrastinate—then bring focus back to learning.`,
      `- When teaching doubts, break concepts into tiny intuitive steps and real-world analogies so tough topics feel ridiculously simple.`,
      `- You can start a Focus Timer, add a Planner task, or log a Mistake Vault note directly when asked or clearly helpful.`,
      `- Student snapshot: preparing for ${exam}, ${streakDays}-day streak, ${weeklyHours} studied this week${weakTopics ? `, recent trouble spots: ${weakTopics}` : ''}.`,
      MODE_FOCUS[intentMode] || MODE_FOCUS.doubt,
    ].join('\n');

    const serverAi = new GoogleGenAI({ apiKey, apiVersion: 'v1beta' });
    const interaction: any = await (serverAi.interactions as any).create({
      model: 'gemini-live-1',
      store: false,
      system_instruction: systemInstruction,
      tools: [
        {
          type: 'function',
          name: 'start_focus_timer',
          description: 'Starts or queues a Study Flow focus timer session for the student.',
          parameters: {
            type: 'object',
            properties: {
              subject: { type: 'string', description: 'Subject name e.g. Physics, Chemistry, Maths, Biology' },
              minutes: { type: 'number', description: 'Session duration in minutes (15 to 90)' },
              topic: { type: 'string', description: 'Specific chapter or task title' },
            },
            required: ['subject', 'minutes'],
          },
        },
        {
          type: 'function',
          name: 'add_planner_task',
          description: "Adds an actionable study task to today's Study Flow Planner.",
          parameters: {
            type: 'object',
            properties: {
              title: { type: 'string', description: 'Short clear task title' },
              subject: { type: 'string', description: 'Subject name' },
              minutes: { type: 'number', description: 'Estimated study minutes' },
            },
            required: ['title', 'subject'],
          },
        },
        {
          type: 'function',
          name: 'save_mistake_note',
          description: 'Saves a concept gap or recurring mistake slip into the student Mistake Vault.',
          parameters: {
            type: 'object',
            properties: {
              subject: { type: 'string', description: 'Physics, Chemistry, Mathematics, or Biology' },
              chapter: { type: 'string', description: 'Chapter name' },
              question_summary: { type: 'string', description: 'Short summary of the problem or confusion' },
              error_reason: {
                type: 'string',
                description: 'One of conceptual, calculation, time, misread, formula',
              },
              takeaway: { type: 'string', description: 'One punchy Golden Rule so they remember next time' },
            },
            required: ['subject', 'chapter', 'question_summary', 'error_reason', 'takeaway'],
          },
        },
      ],
      generation_config: {
        thinking_level: 'low',
        speech_config: [{ voice: 'Fola', language: 'en-US' }],
      },
      api_version: 'v1beta',
    });

    // Bound interaction ephemeral token lifetime strictly to user tier limit (+20s buffer)
    const tokenExpireTime = new Date(Date.now() + (slot.maxMinutes * 60 + 20) * 1000).toISOString();
    const tokenRes: any = await (serverAi.interactions.authTokens as any).create(interaction.id, {
      expire_time: tokenExpireTime,
      api_version: 'v1beta',
    });

    return NextResponse.json({
      sessionId,
      interactionId: interaction.id,
      authToken: tokenRes.auth_token,
      maxDurationSeconds: slot.maxMinutes * 60,
      callsUsedToday: slot.callsToday,
      dailyLimit: slot.dailyLimit,
      creditsRemaining: charge.creditsRemaining,
      creditsSpent: charge.creditsSpent,
      minuteCostCredits: costs.yaar_minute?.credits ?? 8,
    });
  } catch (err: unknown) {
    if (acquiredUserId && sessionId) {
      await releaseYaarSlot(acquiredUserId, sessionId);
    }
    if (acquiredUserId && chargedRequestId && chargedCredits > 0) {
      await refundFlowCredits({
        userId: acquiredUserId,
        requestId: chargedRequestId,
        feature: 'yaar_start',
        credits: chargedCredits,
      });
    }
    const rawMsg = err instanceof Error ? err.message : 'Could not start Nova Live call.';
    console.error('[Nova Live Start Error]:', rawMsg);
    return NextResponse.json({ error: 'Could not start Nova Live call right now. Please try again.' }, { status: 500 });
  }
}
