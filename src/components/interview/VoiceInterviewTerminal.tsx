'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { InterviewTimer } from './InterviewTimer';
import { CameraPreview } from './CameraPreview';
import { ProctoringMonitor } from './ProctoringMonitor';
import { Badge } from '../common/Badge';
import { textToSpeechService } from '@/lib/voice/textToSpeech';
import {
  Bot,
  Mic,
  BrainCircuit,
  CheckCircle2,
  Volume2,
  VolumeX,
  Square,
  RefreshCw,
  AlertCircle,
  Send,
  Edit3,
} from 'lucide-react';

function getSupportedVideoMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const types = [
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9,opus',
    'video/webm',
    'video/mp4',
  ];
  for (const type of types) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return '';
}

function getSupportedAudioMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const types = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4',
  ];
  return types.find((type) => MediaRecorder.isTypeSupported(type)) || '';
}

function stopRecorder(recorder: MediaRecorder | null, chunks: Blob[], fallbackMime: string): Promise<Blob | undefined> {
  if (!recorder || recorder.state === 'inactive') {
    return Promise.resolve(chunks.length ? new Blob(chunks, { type: fallbackMime }) : undefined);
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      const mime = recorder.mimeType || fallbackMime;
      resolve(chunks.length ? new Blob(chunks, { type: mime }) : undefined);
    };
    const timeout = setTimeout(finish, 1500);
    recorder.addEventListener('stop', finish, { once: true });
    try {
      recorder.stop();
    } catch {
      finish();
    }
  });
}

interface VoiceInterviewTerminalProps {
  jobTitle: string;
  candidateName: string;
  currentQuestionIndex: number;
  totalQuestions: number;
  currentQuestion: {
    id: string;
    question_text: string;
    category?: string;
    difficulty?: string;
    target_skill?: string;
    evaluation_criteria?: string | null;
  };
  difficulty: string;
  onAnswerSubmit: (transcript: string, audioBlob?: Blob, videoBlob?: Blob) => Promise<void>;
  submitting: boolean;
  isCompleted: boolean;
  proctoringEndpoint: string;
  interviewId?: string;
  speechToTextToken?: string;
}

export const VoiceInterviewTerminal: React.FC<VoiceInterviewTerminalProps> = ({
  jobTitle,
  candidateName,
  currentQuestionIndex,
  totalQuestions,
  currentQuestion,
  difficulty,
  onAnswerSubmit,
  submitting,
  isCompleted,
  proctoringEndpoint,
  interviewId,
  speechToTextToken,
}) => {
  const [speechStatus, setSpeechStatus] = useState<
    'AI_SPEAKING' | 'READY' | 'RECORDING' | 'TRANSCRIBING' | 'SUBMITTING'
  >('AI_SPEAKING');
  const [transcriptText, setTranscriptText] = useState('');
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [mediaStream, setMediaStream] = useState<MediaStream | null>(null);
  const [isSpeakingAloud, setIsSpeakingAloud] = useState(false);
  const transcriptRef = useRef('');
  const recognitionBaseRef = useRef('');
  const pendingAudioRef = useRef<Blob | null>(null);
  const pendingVideoRef = useRef<Blob | null>(null);
  const isRecordingRef = useRef(false);
  const speechRestartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const videoRecorderRef = useRef<MediaRecorder | null>(null);
  const audioRecorderRef = useRef<MediaRecorder | null>(null);
  const videoChunksRef = useRef<Blob[]>([]);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<any>(null);
  const speechRecognitionRef = useRef<any>(null);
  const currentQuestionId = currentQuestion?.id;
  const currentQuestionText = currentQuestion?.question_text;

  // Speak question aloud using TextToSpeech whenever a new question arrives
  const playQuestionAudio = useCallback(() => {
    if (!currentQuestionText) return;
    setIsSpeakingAloud(true);
    setSpeechStatus('AI_SPEAKING');

    textToSpeechService.speak(currentQuestionText, () => {
      setIsSpeakingAloud(false);
      setSpeechStatus((prev) => (prev === 'AI_SPEAKING' ? 'READY' : prev));
    });
  }, [currentQuestionText]);

  const stopQuestionAudio = () => {
    textToSpeechService.stop();
    setIsSpeakingAloud(false);
    setSpeechStatus('READY');
  };

  useEffect(() => {
    if (currentQuestionText) {
      transcriptRef.current = '';
      recognitionBaseRef.current = '';
      setTranscriptText('');
      setErrorMsg(null);
      setRecordingSeconds(0);

      // Speak question with user gesture tolerance
      playQuestionAudio();
    }

    return () => {
      textToSpeechService.stop();
      if (timerRef.current) clearInterval(timerRef.current);
      if (speechRecognitionRef.current) {
        isRecordingRef.current = false;
        if (speechRestartTimerRef.current) clearTimeout(speechRestartTimerRef.current);
        try {
          speechRecognitionRef.current.stop();
        } catch (e) {}
      }
    };
  }, [currentQuestionId, currentQuestionText, playQuestionAudio]);

  // Clean up MediaStream tracks when component unmounts
  useEffect(() => {
    return () => {
      if (mediaStream) {
        mediaStream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [mediaStream]);

  const startRecording = async () => {
    // Stop bot speaking if still active
    stopQuestionAudio();

    setErrorMsg(null);
    videoChunksRef.current = [];
    audioChunksRef.current = [];
    transcriptRef.current = '';
    recognitionBaseRef.current = '';
    pendingAudioRef.current = null;
    pendingVideoRef.current = null;
    isRecordingRef.current = false;
    if (speechRestartTimerRef.current) clearTimeout(speechRestartTimerRef.current);
    setTranscriptText('');
    setRecordingSeconds(0);

    try {
      let stream = mediaStream;
      const hasLiveMicrophone = stream?.getAudioTracks().some((track) => track.readyState === 'live');
      if (!stream?.active || !hasLiveMicrophone) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { width: 640, height: 480 },
            audio: { echoCancellation: true, noiseSuppression: true },
          });
        } catch {
          // A camera failure must not prevent an audio interview from recording.
          stream = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true },
          });
        }
        setMediaStream(stream);
      }

      const audioTracks = stream?.getAudioTracks().filter((track) => track.readyState === 'live') || [];
      if (!audioTracks.length) {
        throw new Error('No microphone input is available. Check your browser microphone permission and try again.');
      }

      if (typeof MediaRecorder === 'undefined') {
        throw new Error('This browser cannot save interview audio. Please use a current version of Chrome or Edge.');
      }

      const audioTrackStream = new MediaStream(audioTracks);
      const audioMime = getSupportedAudioMimeType();
      const audioRecorder = new MediaRecorder(audioTrackStream, audioMime ? { mimeType: audioMime } : undefined);
      audioRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) audioChunksRef.current.push(event.data);
      };
      audioRecorder.start(500);
      audioRecorderRef.current = audioRecorder;

      const videoTracks = stream?.getVideoTracks().filter((track) => track.readyState === 'live') || [];
      if (videoTracks.length) {
        try {
          const videoTrackStream = new MediaStream([...videoTracks, ...audioTracks]);
          const videoMime = getSupportedVideoMimeType();
          const videoRecorder = new MediaRecorder(videoTrackStream, videoMime ? { mimeType: videoMime } : undefined);
          videoRecorder.ondataavailable = (event) => {
            if (event.data && event.data.size > 0) videoChunksRef.current.push(event.data);
          };
          videoRecorder.start(500);
          videoRecorderRef.current = videoRecorder;
        } catch (videoError) {
          console.warn('Camera recording is unavailable; microphone recording will continue:', videoError);
        }
      }

      // Start browser speech recognition only after microphone access is granted.
      if (typeof window !== 'undefined') {
        const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        if (SpeechRecognition) {
          try {
            const recognition = new SpeechRecognition();
            recognition.continuous = true;
            recognition.interimResults = true;
            recognition.lang = 'en-US';
            recognition.onresult = (event: any) => {
              let currentTranscript = '';
              for (let i = 0; i < event.results.length; i++) {
                currentTranscript += `${event.results[i][0].transcript} `;
              }
              if (currentTranscript.trim()) {
                transcriptRef.current = [recognitionBaseRef.current, currentTranscript.trim()]
                  .filter(Boolean)
                  .join(' ')
                  .trim();
                setTranscriptText(transcriptRef.current);
              }
            };
            recognition.onerror = (event: any) => {
              console.warn('Speech recognition status:', event.error);
              if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
                setErrorMsg('Live transcription is blocked by the browser. Your microphone audio is still recording; you can type your answer or allow speech recognition.');
              }
              if (['not-allowed', 'service-not-allowed', 'audio-capture', 'network'].includes(event.error)) {
                isRecordingRef.current = false;
              }
            };
            recognition.onend = () => {
              if (transcriptRef.current.trim()) {
                recognitionBaseRef.current = transcriptRef.current.trim();
              }
              if (!isRecordingRef.current) return;
              if (speechRestartTimerRef.current) clearTimeout(speechRestartTimerRef.current);
              speechRestartTimerRef.current = setTimeout(() => {
                if (!isRecordingRef.current || speechRecognitionRef.current !== recognition) return;
                try {
                  recognition.start();
                } catch {
                  // The browser may still be transitioning between recognition sessions.
                }
              }, 250);
            };
            recognition.start();
            speechRecognitionRef.current = recognition;
          } catch (recErr) {
            console.warn('Browser speech recognition is unavailable; audio will use server transcription:', recErr);
          }
        }
      }

      setSpeechStatus('RECORDING');
      isRecordingRef.current = true;
      timerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err: any) {
      console.warn('Media recording warning:', err);
      if (audioRecorderRef.current?.state === 'recording') {
        try { audioRecorderRef.current.stop(); } catch {}
      }
      if (videoRecorderRef.current?.state === 'recording') {
        try { videoRecorderRef.current.stop(); } catch {}
      }
      audioRecorderRef.current = null;
      videoRecorderRef.current = null;
      const permissionDenied = err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError';
      const noDevice = err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError';
      setErrorMsg(err instanceof Error && err.message
        ? err.message
        : permissionDenied
          ? 'Microphone permission is blocked. Allow microphone access in your browser settings, then try again.'
          : noDevice
            ? 'No microphone was found. Connect a microphone and try again.'
            : 'Could not start microphone recording. Check microphone permissions and try again.');
      setSpeechStatus('READY');
    }
  };

  const stopRecordingAndSubmit = async () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setSpeechStatus('TRANSCRIBING');
    isRecordingRef.current = false;

    try {
      // SpeechRecognition emits its final result asynchronously after stop(). Wait briefly
      // before reading the transcript so the last words are not replaced with a placeholder.
      const recognition = speechRecognitionRef.current;
      if (recognition) {
        await new Promise<void>((resolve) => {
          let settled = false;
          const finish = () => {
            if (settled) return;
            settled = true;
            clearTimeout(timeout);
            resolve();
          };
          const timeout = setTimeout(finish, 1500);
          recognition.addEventListener?.('end', finish, { once: true });
          try {
            recognition.stop();
          } catch {
            finish();
          }
        });
        speechRecognitionRef.current = null;
      }

      const [vBlob, aBlob] = await Promise.all([
        stopRecorder(videoRecorderRef.current, videoChunksRef.current, getSupportedVideoMimeType() || 'video/webm'),
        stopRecorder(audioRecorderRef.current, audioChunksRef.current, 'audio/webm'),
      ]);
      videoRecorderRef.current = null;
      audioRecorderRef.current = null;

      let finalTranscript = transcriptRef.current.trim();

      // If browser speech recognition did not capture words or was empty, call backend STT
      if (!finalTranscript && aBlob?.size) {
        const formData = new FormData();
        const audioExtension = aBlob.type.toLowerCase().includes('ogg')
          ? 'ogg'
          : aBlob.type.toLowerCase().includes('mp4')
            ? 'mp4'
            : 'webm';
        formData.append('file', aBlob, `recording.${audioExtension}`);
        formData.append('clientTranscript', finalTranscript);

        try {
          const sttUrl = interviewId ? `/api/ai/stt?interviewId=${encodeURIComponent(interviewId)}` : '/api/ai/stt';
          const sttRes = await fetch(sttUrl, {
            method: 'POST',
            headers: speechToTextToken ? { 'x-interview-token': speechToTextToken } : undefined,
            body: formData,
          });
          if (sttRes.ok) {
            const sttData = await sttRes.json();
            if (typeof sttData.transcript === 'string' && sttData.transcript.trim()) {
              finalTranscript = sttData.transcript.trim();
            }
          }
        } catch (sttError) {
          console.warn('Speech transcription could not be completed:', sttError);
        }
      }

      if (!finalTranscript) {
        pendingAudioRef.current = aBlob || null;
        pendingVideoRef.current = vBlob || null;
        setErrorMsg(aBlob?.size
          ? 'Your recording is ready, but speech recognition could not transcribe it. Type the answer you gave above and submit it; the audio and video recording will be attached for recruiter review.'
          : 'No audio was recorded. Check microphone permission, then try again or type your answer above.');
        setSpeechStatus('READY');
        return;
      }

      transcriptRef.current = finalTranscript;
      setTranscriptText(finalTranscript);
      pendingAudioRef.current = aBlob || null;
      pendingVideoRef.current = vBlob || null;
      setSpeechStatus('SUBMITTING');

      // Submit answer and trigger AI evaluation & progression to Question N+1
      await onAnswerSubmit(finalTranscript, aBlob, vBlob);
      pendingAudioRef.current = null;
      pendingVideoRef.current = null;
    } catch (err: any) {
      console.error('Answer submission error:', err);
      setErrorMsg(err instanceof Error ? err.message : 'Submission failed. Your answer is still shown below; please try again.');
      setSpeechStatus('READY');
    }
  };

  const submitTypedAnswer = async () => {
    const answer = transcriptRef.current.trim();
    if (!answer || submitting) return;
    setErrorMsg(null);
    setSpeechStatus('SUBMITTING');
    try {
      await onAnswerSubmit(answer, pendingAudioRef.current || undefined, pendingVideoRef.current || undefined);
      pendingAudioRef.current = null;
      pendingVideoRef.current = null;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Submission failed. Your answer is still shown below; please try again.');
      setSpeechStatus('READY');
    }
  };

  if (isCompleted) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-slate-100">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center space-y-4 shadow-2xl">
          <div className="w-16 h-16 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/10">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-extrabold text-white">Interview Completed & Submitted</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Thank you, {candidateName}! Your spoken responses, audio recordings, and real-time
            transcripts have been evaluated and submitted to the hiring team.
          </p>
          <Badge variant="success">Status: Evaluation Complete</Badge>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-indigo-500 selection:text-white">
      {/* Top Header Bar */}
      <header className="h-16 border-b border-slate-800 bg-slate-950/90 backdrop-blur px-6 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center shadow-lg">
            <BrainCircuit className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="font-bold text-white tracking-tight text-sm">{jobTitle}</span>
            <span className="block text-[10px] text-indigo-400 font-medium">
              Live Voice AI Interview Terminal
            </span>
          </div>
        </div>

        <InterviewTimer
          currentQuestionIndex={currentQuestionIndex}
          totalQuestions={totalQuestions}
        />

        <div className="flex items-center gap-2">
          <Badge
            variant={
              difficulty === 'HARD' || difficulty === 'EXPERT' ? 'warning' : 'primary'
            }
          >
            Difficulty: {difficulty}
          </Badge>
        </div>
      </header>

      {/* Main Grid Layout */}
      <main className="flex-1 p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 max-w-7xl mx-auto w-full">
        {/* Left 5 Cols: AI Interviewer & Question Card */}
        <div className="lg:col-span-5 space-y-4 flex flex-col">
          {/* Bot Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 text-center space-y-3 shadow-xl relative overflow-hidden">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 border-2 border-purple-400/30 flex items-center justify-center mx-auto shadow-xl text-white">
              <Bot
                className={`w-8 h-8 ${isSpeakingAloud ? 'animate-bounce text-amber-300' : ''}`}
              />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white flex items-center justify-center gap-2">
                Berri Bot AI Interviewer
                {isSpeakingAloud ? (
                  <span className="flex items-center gap-1 text-[10px] text-purple-300 font-semibold bg-purple-500/20 px-2 py-0.5 rounded-full border border-purple-500/30 animate-pulse">
                    <Volume2 className="w-3 h-3 text-purple-400" /> Speaking...
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-[10px] text-emerald-400 font-semibold bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                    Listening
                  </span>
                )}
              </h3>
              <p className="text-[11px] text-slate-400 mt-1">
                Voice evaluation enabled • Adaptive technical assessment
              </p>
            </div>

            {/* Read Aloud Control Button */}
            <div className="pt-1 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={isSpeakingAloud ? stopQuestionAudio : playQuestionAudio}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition border ${
                  isSpeakingAloud
                    ? 'bg-rose-950/40 text-rose-300 border-rose-800 hover:bg-rose-900/40'
                    : 'bg-purple-950/40 text-purple-300 border-purple-800 hover:bg-purple-900/40'
                }`}
                title="Listen to question spoken aloud"
              >
                {isSpeakingAloud ? (
                  <>
                    <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                    <span>Stop Voice</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-purple-400 animate-pulse" />
                    <span>🔊 Speak Question Aloud</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* AI Question Box */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex-1 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider">
                  Question #{currentQuestionIndex} of {totalQuestions}
                </span>
                <Badge variant="primary">{currentQuestion?.category || 'Technical'}</Badge>
              </div>

              <p className="text-base sm:text-lg font-semibold text-white leading-relaxed">
                {currentQuestion?.question_text}
              </p>
            </div>

            {currentQuestion?.target_skill && (
              <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
                <span>Evaluated Skill:</span>
                <span className="font-semibold text-indigo-300">
                  {currentQuestion.target_skill}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Right 7 Cols: Candidate WebCam & Voice Microphone Controls */}
        <div className="lg:col-span-7 space-y-4 flex flex-col">
          <CameraPreview onStreamReady={setMediaStream} />
          <ProctoringMonitor stream={mediaStream} endpoint={proctoringEndpoint} />

          {errorMsg && (
            <div className="p-3 bg-rose-950/40 border border-rose-800/50 text-rose-300 text-xs rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Status & Recording Controls */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4 flex-1 flex flex-col justify-between">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
              <div className="flex items-center gap-2">
                <span
                  className={`w-3 h-3 rounded-full ${
                    speechStatus === 'RECORDING'
                      ? 'bg-rose-500 animate-ping'
                      : speechStatus === 'TRANSCRIBING'
                      ? 'bg-amber-500 animate-pulse'
                      : speechStatus === 'AI_SPEAKING'
                      ? 'bg-purple-500 animate-pulse'
                      : 'bg-emerald-500'
                  }`}
                ></span>
                <span className="text-xs font-bold text-white">
                  {speechStatus === 'AI_SPEAKING' && 'AI Interviewer Speaking Question...'}
                  {speechStatus === 'READY' && 'Microphone Ready — Click Start Speaking to Answer'}
                  {speechStatus === 'RECORDING' &&
                    `Recording Candidate Microphone... (${recordingSeconds}s)`}
                  {speechStatus === 'TRANSCRIBING' && 'Transcribing Spoken Words...'}
                  {speechStatus === 'SUBMITTING' &&
                    'Evaluating Answer & Generating Next Question...'}
                </span>
              </div>

              {speechStatus === 'RECORDING' && (
                <span className="text-xs font-mono font-bold text-rose-400 flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>
                  {recordingSeconds}s
                </span>
              )}
            </div>

            {/* Real-time Spoken Transcript & Editable Text Answer Area */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Edit3 className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Real-Time Voice Answer Transcript</span>
                </label>
                <span className="text-[10px] text-slate-500">
                  Transcribed live as you speak (editable)
                </span>
              </div>

              <textarea
                rows={3}
                value={transcriptText}
                onChange={(e) => {
                  transcriptRef.current = e.target.value;
                  setTranscriptText(e.target.value);
                }}
                placeholder="Click 'Start Speaking Answer' and talk into your microphone. Your spoken words will appear here in real time..."
                className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl p-3 text-xs text-slate-200 placeholder-slate-600 focus:outline-none transition leading-relaxed font-mono resize-none"
              />
            </div>

            {/* Action Buttons */}
            <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
              {speechStatus === 'READY' && (
                <>
                  <button
                    type="button"
                    onClick={startRecording}
                    className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2"
                  >
                    <Mic className="w-4 h-4" />
                    <span>Start Speaking Answer</span>
                  </button>
                  {transcriptText.trim() && (
                    <button
                      type="button"
                      onClick={submitTypedAnswer}
                      disabled={submitting}
                      className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      <Send className="w-4 h-4" />
                      <span>Submit Answer Shown Above</span>
                    </button>
                  )}
                </>
              )}

              {speechStatus === 'RECORDING' && (
                <button
                  type="button"
                  onClick={stopRecordingAndSubmit}
                  className="w-full py-3.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition shadow-lg shadow-rose-600/30 flex items-center justify-center gap-2 animate-pulse"
                >
                  <Square className="w-4 h-4" />
                  <span>Finish Answer & Submit Recording ({recordingSeconds}s)</span>
                </button>
              )}

              {speechStatus === 'AI_SPEAKING' && (
                <button
                  type="button"
                  onClick={() => {
                    stopQuestionAudio();
                    startRecording();
                  }}
                  className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition shadow-lg flex items-center justify-center gap-2"
                >
                  <Mic className="w-4 h-4" />
                  <span>Skip Audio & Answer Now</span>
                </button>
              )}

              {(speechStatus === 'TRANSCRIBING' ||
                speechStatus === 'SUBMITTING' ||
                submitting) && (
                <div className="w-full py-3.5 bg-slate-800 text-slate-300 rounded-xl text-xs font-bold text-center flex items-center justify-center gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin text-indigo-400" />
                  <span>Evaluating Answer & Moving to Next Question...</span>
                </div>
              )}
            </div>
          </div>

        </div>
      </main>
    </div>
  );
};
