import { NextResponse } from 'next/server';
import { getVapidConfig } from '@/lib/webpush-server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const { publicKey, configured } = getVapidConfig();
  return NextResponse.json({
    configured,
    publicKey: configured ? publicKey : null,
  });
}
