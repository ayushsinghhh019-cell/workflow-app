import { NextResponse } from 'next/server';
import { GoogleGenAI, Type } from '@google/genai';

export async function POST(req: Request) {
  try {
    const { goal } = await req.json();
    
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      // Fallback if no API key
      return NextResponse.json({ 
        schedule: [
          { time: '6:00 AM - 7:30 AM', subject: 'Core Focus', topic: goal || 'Deep Work', status: 'pending', color: 'bg-purple-500/20 text-purple-400 border-purple-500/30' },
          { time: '8:00 AM - 9:30 AM', subject: 'Mathematics', topic: 'Practice', status: 'pending', color: 'bg-blue-500/20 text-blue-400 border-blue-500/30' },
        ] 
      });
    }

    const ai = new GoogleGenAI({ apiKey });
    
    const prompt = `Create a realistic, optimized daily study schedule for a student whose primary goal today is: "${goal || 'General Studies'}". Return exactly 4-5 study slots.`;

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
            required: ["time", "subject", "topic", "status", "color"]
          }
        }
      }
    });

    let schedule = [];
    try {
      if (response.text) {
        schedule = JSON.parse(response.text);
      }
    } catch (e) {
      console.error("Failed to parse Gemini JSON:", e);
    }

    return NextResponse.json({ schedule });
  } catch (error) {
    console.error("Gemini Planner Error:", error);
    return NextResponse.json({ error: 'Failed to generate plan' }, { status: 500 });
  }
}
