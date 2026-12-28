import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';
import { checkRateLimit, requireSupabaseUser } from '@/lib/api-security';
import { consumeFlowCredits, refundFlowCredits } from '@/lib/flow-credits-server';

export const maxDuration = 45; // Allow ample time for vision processing

const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BASE64_CHARS = 8_000_000; // ~6 MB decoded binary ceiling

export async function POST(req: Request) {
  let chargedUserId: string | null = null;
  let chargedRequestId = '';
  let chargedCredits = 0;

  try {
    const auth = await requireSupabaseUser(req);
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const rate = checkRateLimit(`scan:${auth.user.id}`, 8, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Scan rate limit reached. Wait ${rate.retryAfterSec}s before scanning again.` },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSec) } },
      );
    }

    const parsedBody = await req.json().catch(() => null);
    if (!parsedBody || typeof parsedBody !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }
    const { imageBase64, mimeType } = parsedBody as { imageBase64?: unknown; mimeType?: unknown };

    if (typeof imageBase64 !== 'string' || !imageBase64) {
      return NextResponse.json({ error: 'No image data provided' }, { status: 400 });
    }
    if (imageBase64.length > MAX_IMAGE_BASE64_CHARS) {
      return NextResponse.json({ error: 'Image is too large (max 6 MB).' }, { status: 413 });
    }

    // Clean base64 string if it contains data URI header
    const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '');
    const cleanMimeType = ALLOWED_IMAGE_MIME.has(String(mimeType)) ? String(mimeType) : 'image/jpeg';

    const requestId = req.headers.get('x-request-id')?.trim() || crypto.randomUUID();
    const charge = await consumeFlowCredits({
      userId: auth.user.id,
      requestId,
      feature: 'scan_mistake',
      modelUsed: 'gemini-3.8-flash',
    });
    if (!charge.ok) {
      return NextResponse.json(
        { error: charge.error, creditsRemaining: charge.creditsRemaining },
        { status: charge.status },
      );
    }
    chargedUserId = auth.user.id;
    chargedRequestId = requestId;
    chargedCredits = charge.creditsSpent;

    const startedAt = Date.now();

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      const refundedBalance = await refundFlowCredits({
        userId: auth.user.id,
        requestId,
        feature: 'scan_mistake',
        credits: chargedCredits,
      });
      // Fallback response for offline or missing key
      return NextResponse.json({
        creditsRemaining: refundedBalance ?? charge.creditsRemaining,
        creditsSpent: 0,
        data: {
          subject: 'Physics',
          chapter: 'Rotational Dynamics',
          question_text: 'A uniform solid sphere of mass M and radius R rolls without slipping down an inclined plane of angle θ. Find the linear acceleration of its center of mass.',
          correct_answer: 'a = (5/7) * g * sin(θ). For rolling without slipping: I = (2/5)MR², torque equation τ = Iα, and a = Rα.',
          error_reason: 'calculation',
          ai_takeaway: 'Golden Rule: When setting up rolling dynamics, always verify whether total kinetic energy is partitioned into translational (1/2 mv²) and rotational (1/2 Iω²).',
          solution_notes: 'Standard rotational motion equation: a = g*sin(θ) / (1 + I / (mR²)). For solid sphere, I/(mR²) = 2/5, so denominator = 7/5.'
        }
      });
    }

    const ai = new GoogleGenAI({ apiKey });

    const prompt = `You are a world-class academic tutor and test analysis expert for Indian competitive exams (JEE Main/Advanced, NEET, and CBSE Class 11-12).
Analyze the provided image containing a student's question, mock test mistake, or handwritten notes.

Extract the following details:
1. "subject": Exactly one of ["Physics", "Chemistry", "Mathematics", "Biology", "General Prep"].
2. "chapter": Specific chapter or concept title (e.g. "Rotational Motion", "Thermodynamics", "Chemical Bonding", "Integrals").
3. "question_text": Full text of the problem statement, including given values and options if visible.
4. "correct_answer": The correct step-by-step reasoning or final answer to solve the problem.
5. "error_reason": The most probable student mistake category. Must be EXACTLY ONE OF:
   - "conceptual" (did not understand the core theory or assumptions)
   - "calculation" (silly math error, sign mistake, calculation slip)
   - "time" (rushed through steps or complex brute force)
   - "misread" (missed constraints like 'NOT', wrong units)
   - "formula" (forgot or misapplied the formula)
6. "ai_takeaway": A punchy, memorable "Golden Rule" takeaway (under 35 words) so the student never repeats this mistake in future tests.
7. "solution_notes": Key formulas or short pointers for quick revision.

Return the result strictly as a valid JSON object matching the requested schema.`;

    // Attempt generation with primary vision model, fallback gracefully if model name differs
    const modelsToTry = ['gemini-3.8-flash', 'gemini-3.5-flash', 'gemini-2.5-flash'];
    let lastError: any = null;
    let extractedData = null;

    for (const modelName of modelsToTry) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: [
            {
              role: 'user',
              parts: [
                { text: prompt },
                {
                  inlineData: {
                    mimeType: cleanMimeType,
                    data: cleanBase64
                  }
                }
              ]
            }
          ],
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                subject: { 
                  type: Type.STRING, 
                  description: "Must be one of Physics, Chemistry, Mathematics, Biology, General Prep" 
                },
                chapter: { type: Type.STRING },
                question_text: { type: Type.STRING },
                correct_answer: { type: Type.STRING },
                error_reason: { 
                  type: Type.STRING, 
                  description: "Must be one of: conceptual, calculation, time, misread, formula" 
                },
                ai_takeaway: { type: Type.STRING },
                solution_notes: { type: Type.STRING }
              },
              required: ["subject", "chapter", "question_text", "correct_answer", "error_reason", "ai_takeaway", "solution_notes"]
            }
          }
        });

        if (response.text) {
          extractedData = JSON.parse(response.text);
          break; // Successfully extracted
        }
      } catch (err: any) {
        lastError = err;
        console.warn(`Vision model ${modelName} attempt error:`, err?.message || err);
      }
    }

    if (!extractedData) {
      throw lastError || new Error("Failed to parse image with Gemini Vision");
    }

    // Validate error_reason matches supported options
    const validReasons = ['conceptual', 'calculation', 'time', 'misread', 'formula'];
    if (!validReasons.includes(extractedData.error_reason)) {
      extractedData.error_reason = 'conceptual';
    }

    // Validate subject matches supported options
    const validSubjects = ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'General Prep'];
    if (!validSubjects.includes(extractedData.subject)) {
      extractedData.subject = 'Physics';
    }

    return NextResponse.json({
      data: extractedData,
      creditsRemaining: charge.creditsRemaining,
      creditsSpent: charge.creditsSpent,
      latencyMs: Date.now() - startedAt,
    });
  } catch (error: any) {
    console.error("Scan Mistake API Error:", error?.message || error);
    const refundedBalance =
      chargedUserId && chargedRequestId && chargedCredits > 0
        ? await refundFlowCredits({
            userId: chargedUserId,
            requestId: chargedRequestId,
            feature: 'scan_mistake',
            credits: chargedCredits,
          })
        : null;
    return NextResponse.json(
      { 
        error: 'Unable to analyze this image right now. Review or enter the problem details below.',
        ...(refundedBalance !== null ? { creditsRemaining: refundedBalance, creditsSpent: 0 } : {}),
        fallbackData: {
          subject: 'Physics',
          chapter: 'General Problem',
          question_text: 'Problem scanned from image. Review and verify the question details above.',
          correct_answer: 'Verify with your standard solution guide.',
          error_reason: 'conceptual',
          ai_takeaway: 'Golden Rule: Always identify the boundary conditions and fundamental conservation laws first.',
          solution_notes: 'Key concept review needed.'
        }
      }, 
      { status: 500 }
    );
  }
}
