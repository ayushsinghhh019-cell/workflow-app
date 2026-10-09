import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

export async function POST(req: Request) {
  try {
    const { messages, mode } = await req.json();
    
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ 
        message: { 
          role: 'ai', 
          content: '⚠️ Gemini API key is not configured. Please add GEMINI_API_KEY to your .env.local file.' 
        } 
      });
    }

    const ai = new GoogleGenAI({ apiKey });
    
    let systemInstruction = "";
    if (mode === 'counselor') {
      systemInstruction = "You are a highly empathetic, supportive, and non-judgmental student counselor. Your job is to listen to the student, validate their feelings regarding stress, anxiety, or burnout, and provide gentle, actionable advice. Keep responses concise, warm, and conversational. Keep responses under 150 words.";
    } else {
      systemInstruction = "You are a brilliant, encouraging academic tutor. Explain complex concepts simply and clearly. Use analogies when helpful. Ask guiding questions to check understanding instead of just giving the answer immediately. Keep responses concise and engaging. Keep responses under 200 words.";
    }

    // Format history for Gemini - ensure proper alternation
    const contents = messages.map((msg: any) => ({
      role: msg.role === 'ai' ? 'model' : 'user',
      parts: [{ text: msg.content }]
    }));

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: contents,
      config: {
        systemInstruction: systemInstruction,
        temperature: 0.7,
      }
    });

    const aiResponse = response.text || "I'm not sure how to respond to that. Could you try rephrasing?";

    return NextResponse.json({ message: { role: 'ai', content: aiResponse } });
  } catch (error: any) {
    console.error("Gemini API Error:", error?.message || error);
    // Return the error as a chat message so the user can see what went wrong
    return NextResponse.json({ 
      message: { 
        role: 'ai', 
        content: `⚠️ AI Error: ${error?.message || 'Something went wrong. Please check your GEMINI_API_KEY in .env.local and make sure it is valid.'}` 
      } 
    });
  }
}
