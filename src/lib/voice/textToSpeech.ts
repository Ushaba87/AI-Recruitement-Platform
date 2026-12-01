/**
 * TextToSpeechService
 * Robust Web Speech Synthesis API service to speak AI interviewer questions aloud to candidates.
 * Handles Chrome/Edge autoplay policies, voice loading, and utterance lifecycle.
 */

export class TextToSpeechService {
  private synth: SpeechSynthesis | null = null;
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private voices: SpeechSynthesisVoice[] = [];
  private safetyTimer: any = null;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.synth = window.speechSynthesis;
      this.initVoices();
    }
  }

  private initVoices() {
    if (!this.synth) return;

    const load = () => {
      this.voices = this.synth?.getVoices() || [];
    };

    load();
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = load;
    }
  }

  speak(text: string, onEnd?: () => void) {
    if (typeof window === 'undefined' || !window.speechSynthesis) {
      if (onEnd) onEnd();
      return;
    }

    this.synth = window.speechSynthesis;
    // Calling cancel() on an idle Chromium speech queue can swallow the utterance
    // queued immediately after it. Only cancel when something is actually active.
    const interruptedActiveSpeech = Boolean(
      this.currentUtterance || this.synth.speaking || this.synth.pending
    );
    if (interruptedActiveSpeech) {
      this.stop();
    } else if (this.safetyTimer) {
      clearTimeout(this.safetyTimer);
      this.safetyTimer = null;
    }

    const cleanText = text.replace(/[*_#`]/g, '').trim();
    if (!cleanText) {
      if (onEnd) onEnd();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.lang = 'en-US';

    // Refresh voices if empty
    if (this.voices.length === 0) {
      this.voices = this.synth.getVoices();
    }

    // Select natural English voice if available
    const preferredVoice = this.voices.find(
      (v) =>
        v.lang.startsWith('en') &&
        (v.name.includes('Natural') ||
          v.name.includes('Google') ||
          v.name.includes('Samantha') ||
          v.name.includes('Jenny') ||
          v.name.includes('Guy'))
    ) || this.voices.find((v) => v.lang.startsWith('en'));

    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }

    let ended = false;
    const handleEnd = () => {
      if (ended) return;
      ended = true;
      // A cancelled older utterance can report its end asynchronously. It must
      // not clear the timer or ready-state callback for the newer question.
      if (this.currentUtterance !== utterance) return;
      if (this.safetyTimer) clearTimeout(this.safetyTimer);
      this.safetyTimer = null;
      this.currentUtterance = null;
      if (onEnd) onEnd();
    };

    utterance.onend = handleEnd;
    utterance.onerror = (e) => {
      console.warn('SpeechSynthesis error:', e);
      handleEnd();
    };

    // Keep reference in class so Chromium doesn't garbage collect utterance mid-speech
    this.currentUtterance = utterance;

    const enqueueUtterance = () => {
      // A stop or a newer question may have superseded this utterance while it
      // was waiting for an active utterance to be cancelled.
      if (this.currentUtterance !== utterance) return;

      try {
        if (this.synth?.paused) this.synth.resume();
        this.synth?.speak(utterance);

        // Safety timeout: ensure onEnd is called even if browser stalls utterance.onend
        const estimatedDuration = Math.max(3000, (cleanText.split(' ').length / 2.5) * 1000 + 2000);
        this.safetyTimer = setTimeout(() => {
          if (!ended) handleEnd();
        }, estimatedDuration);
      } catch (err) {
        console.warn('SpeechSynthesis speak failed:', err);
        handleEnd();
      }
    };

    // Give Chromium a short moment to clear the cancelled utterance before
    // queuing its replacement. When the queue was idle, speak synchronously so
    // a user's click can satisfy browser speech playback policies.
    if (interruptedActiveSpeech) setTimeout(enqueueUtterance, 100);
    else enqueueUtterance();
  }

  stop() {
    if (this.safetyTimer) {
      clearTimeout(this.safetyTimer);
      this.safetyTimer = null;
    }
    if (this.synth && (this.currentUtterance || this.synth.speaking || this.synth.pending)) {
      try {
        this.synth.cancel();
      } catch (e) {
        // ignore
      }
    }
    this.currentUtterance = null;
  }
}

export const textToSpeechService = new TextToSpeechService();
