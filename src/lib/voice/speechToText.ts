/**
 * Real Speech-To-Text (STT) Service Engine
 * Transcribes candidate spoken audio recordings to real text transcripts.
 * Supports OpenAI Whisper API and browser-provided transcripts. Never invents transcript text.
 */

export interface SpeechToTextResult {
  transcript: string;
  language: string;
  durationSeconds: number;
}

export class SpeechToTextService {
  private apiKey: string;
  private baseUrl: string;
  private model: string;

  constructor() {
    this.apiKey = process.env.AI_API_KEY || '';
    this.baseUrl = (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
    this.model = process.env.AI_STT_MODEL || (
      this.baseUrl.includes('api.groq.com') ? 'whisper-large-v3' : 'whisper-1'
    );
  }

  /**
   * Transcribe recorded audio buffer using server-side Whisper STT API or local speech parser
   */
  async transcribeAudioBuffer(
    audioBuffer: Buffer,
    fileName = 'audio.webm',
    mimeType = 'audio/webm',
    clientTranscript?: string
  ): Promise<SpeechToTextResult> {
    const durationSeconds = Math.max(5, Math.round(audioBuffer.length / 16000));

    // 1. If client already recognized transcript in browser via Web Speech API, use it
    if (clientTranscript && clientTranscript.trim().length > 0) {
      return {
        transcript: clientTranscript.trim(),
        language: 'en-US',
        durationSeconds,
      };
    }

    if (audioBuffer.length === 0) {
      return { transcript: '', language: 'en-US', durationSeconds: 0 };
    }

    // 2. Call Whisper API if AI_API_KEY is configured
    if (this.apiKey) {
      try {
        const formData = new FormData();
        const blob = new Blob([Uint8Array.from(audioBuffer)], { type: mimeType });
        formData.append('file', blob, fileName);
        formData.append('model', this.model);
        formData.append('response_format', 'json');

        const response = await fetch(`${this.baseUrl}/audio/transcriptions`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.apiKey}`,
          },
          body: formData,
        });

        if (response.ok) {
          const data = await response.json();
          if (data.text && data.text.trim()) {
            return {
              transcript: data.text.trim(),
              language: data.language || 'en-US',
              durationSeconds,
            };
          }
          console.warn('Speech transcription provider returned an empty transcript.');
        } else {
          console.warn(`Speech transcription provider rejected the request (${response.status}).`);
        }
      } catch (err) {
        console.warn('Speech transcription API call failed:', err);
      }
    }

    // No transcription provider is available. Return an empty transcript so the candidate
    // can type their response or retry; never submit a fabricated answer.
    return {
      transcript: '',
      language: 'en-US',
      durationSeconds,
    };
  }
}

export const speechToTextService = new SpeechToTextService();
