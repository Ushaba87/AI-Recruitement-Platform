import { NextResponse } from 'next/server';
import { getRunnerLanguages } from '@/lib/code-runner/judge0';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const languages = await getRunnerLanguages();
    return NextResponse.json({ languages });
  } catch (error) {
    console.error('Could not load code runner languages:', error);
    return NextResponse.json({ error: 'The code runner is temporarily unavailable.' }, { status: 502 });
  }
}
