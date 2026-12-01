'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CameraOff, Eye, ShieldCheck, Users, UserRoundCheck, WifiOff, X } from 'lucide-react';

type ProctoringEventType =
  | 'FACE_NOT_DETECTED'
  | 'MULTIPLE_FACES'
  | 'LOOKING_AWAY'
  | 'TAB_SWITCH'
  | 'CAMERA_INTERRUPTED'
  | 'MIC_DISCONNECTED'
  | 'NETWORK_DISCONNECTED';

type Landmark = { x: number; y: number; z?: number };

interface ProctoringMonitorProps {
  stream: MediaStream | null;
  endpoint: string;
  monitorMicrophone?: boolean;
}

function estimateGazeAtScreen(landmarks: Landmark[]): boolean | null {
  if (landmarks.length < 478) return null;

  const eyeRatios = [
    { firstCorner: 33, secondCorner: 133, iris: [468, 469, 470, 471, 472] },
    { firstCorner: 263, secondCorner: 362, iris: [473, 474, 475, 476, 477] },
  ].map(({ firstCorner, secondCorner, iris }) => {
    const firstX = landmarks[firstCorner]?.x;
    const secondX = landmarks[secondCorner]?.x;
    const irisPoints = iris.map((index) => landmarks[index]?.x).filter((x): x is number => Number.isFinite(x));
    const eyeWidth = Math.abs(secondX - firstX);
    if (!Number.isFinite(firstX) || !Number.isFinite(secondX) || eyeWidth < 0.005 || irisPoints.length === 0) return null;
    const irisCenter = irisPoints.reduce((sum, x) => sum + x, 0) / irisPoints.length;
    return (irisCenter - Math.min(firstX, secondX)) / eyeWidth;
  }).filter((ratio): ratio is number => ratio !== null);

  if (eyeRatios.length < 2) return null;
  // This is an approximate screen-direction signal, not reliable eye tracking.
  return eyeRatios.every((ratio) => ratio >= 0.2 && ratio <= 0.8);
}

export const ProctoringMonitor: React.FC<ProctoringMonitorProps> = ({ stream, endpoint, monitorMicrophone = true }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const eventCooldowns = useRef<Partial<Record<ProctoringEventType, number>>>({});
  const pendingTabWarning = useRef(false);
  const [engineStatus, setEngineStatus] = useState<'WAITING' | 'ACTIVE' | 'UNAVAILABLE'>('WAITING');
  const [faceCount, setFaceCount] = useState<number | null>(null);
  const [gazeStatus, setGazeStatus] = useState<'UNKNOWN' | 'ON_SCREEN' | 'LOOKING_AWAY'>('UNKNOWN');
  const [warningCount, setWarningCount] = useState(0);
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [networkOnline, setNetworkOnline] = useState(true);
  const [latestWarning, setLatestWarning] = useState<string | null>(null);
  const [tabSwitchWarning, setTabSwitchWarning] = useState<string | null>(null);
  const [engineMessage, setEngineMessage] = useState('Waiting for camera permission.');

  const reportEvent = useCallback(async (eventType: ProctoringEventType, message: string) => {
    const now = Date.now();
    const cooldown = eventType === 'TAB_SWITCH' ? 2500 : eventType === 'LOOKING_AWAY' ? 60000 : 30000;
    if (now - (eventCooldowns.current[eventType] || 0) < cooldown) return;
    eventCooldowns.current[eventType] = now;

    setWarningCount((count) => count + 1);
    if (eventType === 'TAB_SWITCH') setTabSwitchCount((count) => count + 1);
    setLatestWarning(message);
    if (eventType === 'TAB_SWITCH') setTabSwitchWarning(message);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventType }),
        keepalive: true,
        credentials: 'same-origin',
        cache: 'no-store',
      });
      if (!response.ok) {
        console.warn('Could not save proctoring event:', eventType);
        if (eventType === 'TAB_SWITCH') setTabSwitchWarning('A tab change was detected, but could not be saved. Please return to the interview and check your connection.');
      }
    } catch (error) {
      console.warn('Could not save proctoring event:', error);
      if (eventType === 'TAB_SWITCH') setTabSwitchWarning('A tab change was detected, but could not be saved. Please return to the interview and check your connection.');
    }
  }, [endpoint]);

  useEffect(() => {
    let cancelled = false;
    const videoElement = videoRef.current;
    let detector: { detectForVideo: (video: HTMLVideoElement, timestamp: number) => { faceLandmarks?: Landmark[][] }; close: () => void } | null = null;
    let detectionInterval: number | undefined;
    let lastVideoTime = -1;
    let noFaceSamples = 0;
    let multipleFaceSamples = 0;
    let gazeAwaySamples = 0;

    const refreshSavedEvents = async () => {
      try {
        const response = await fetch(endpoint, { cache: 'no-store' });
        if (!response.ok) return;
        const data = await response.json();
        if (cancelled) return;
        setWarningCount(data.eventCount || 0);
        setTabSwitchCount((data.events || []).filter((event: { event_type: string }) => event.event_type === 'TAB_SWITCH').length);
      } catch (error) {
        console.warn('Could not load proctoring events:', error);
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        pendingTabWarning.current = true;
        setTabSwitchWarning('A tab change was detected. Please stay on the interview page.');
        void reportEvent('TAB_SWITCH', 'The interview tab became hidden.');
      } else if (pendingTabWarning.current) {
        pendingTabWarning.current = false;
        setTabSwitchWarning('A tab change was detected. Please stay on the interview page.');
        window.setTimeout(() => void refreshSavedEvents(), 350);
      }
    };
    const handleWindowBlur = () => {
      pendingTabWarning.current = true;
      setTabSwitchWarning('The interview window lost focus. Return to this page and stay here to continue.');
      void reportEvent('TAB_SWITCH', 'The interview window lost focus.');
    };
    const handleWindowFocus = () => {
      if (pendingTabWarning.current) {
        pendingTabWarning.current = false;
        setTabSwitchWarning('A tab or window change was detected. Please stay on the interview page.');
        window.setTimeout(() => void refreshSavedEvents(), 350);
      }
    };
    const handleOnline = () => setNetworkOnline(true);
    const handleOffline = () => {
      setNetworkOnline(false);
      void reportEvent('NETWORK_DISCONNECTED', 'The network connection was interrupted. Reconnect before continuing.');
    };

    setNetworkOnline(navigator.onLine);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('focus', handleWindowFocus);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    void refreshSavedEvents();

    if (!stream) {
      setEngineStatus('WAITING');
      setEngineMessage('Waiting for camera permission.');
      return () => {
        cancelled = true;
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        window.removeEventListener('blur', handleWindowBlur);
        window.removeEventListener('focus', handleWindowFocus);
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      };
    }

    const videoTrack = stream.getVideoTracks()[0];
    const audioTrack = stream.getAudioTracks()[0];
    const handleVideoEnded = () => void reportEvent('CAMERA_INTERRUPTED', 'The camera was disconnected during the interview.');
    const handleAudioEnded = () => void reportEvent('MIC_DISCONNECTED', 'The microphone was disconnected during the interview.');
    videoTrack?.addEventListener('ended', handleVideoEnded);
    if (monitorMicrophone) audioTrack?.addEventListener('ended', handleAudioEnded);

    const initializeDetector = async () => {
      const video = videoElement;
      if (!video || !videoTrack) {
        setEngineStatus('UNAVAILABLE');
        setEngineMessage('Camera video is not available. Check device permissions.');
        return;
      }
      if (monitorMicrophone && !audioTrack) {
        void reportEvent('MIC_DISCONNECTED', 'No microphone track is available. Check microphone permissions before continuing.');
      }

      video.srcObject = stream;
      try {
        await video.play();
        const { FaceLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');
        const visionFiles = await FilesetResolver.forVisionTasks('/models/mediapipe/wasm', false);
        const faceLandmarker = await FaceLandmarker.createFromOptions(visionFiles, {
          baseOptions: { modelAssetPath: '/models/face_landmarker.task' },
          runningMode: 'VIDEO',
          numFaces: 3,
          minFaceDetectionConfidence: 0.55,
          minFacePresenceConfidence: 0.55,
          minTrackingConfidence: 0.55,
        });
        if (cancelled) {
          faceLandmarker.close();
          return;
        }

        detector = faceLandmarker;
        setEngineStatus('ACTIVE');
        setEngineMessage('Camera checks are running locally on this device.');

        detectionInterval = window.setInterval(() => {
          if (!video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || video.currentTime === lastVideoTime || !detector) return;
          lastVideoTime = video.currentTime;

          try {
            const result = detector.detectForVideo(video, performance.now());
            const faces = result.faceLandmarks || [];
            setFaceCount(faces.length);

            if (faces.length === 0) {
              noFaceSamples += 1;
              multipleFaceSamples = 0;
              gazeAwaySamples = 0;
              setGazeStatus('UNKNOWN');
              if (noFaceSamples === 4) void reportEvent('FACE_NOT_DETECTED', 'No face was detected for several seconds. Sit in view of the camera.');
              return;
            }

            noFaceSamples = 0;
            if (faces.length > 1) {
              multipleFaceSamples += 1;
              gazeAwaySamples = 0;
              setGazeStatus('UNKNOWN');
              if (multipleFaceSamples === 3) void reportEvent('MULTIPLE_FACES', 'More than one face was detected. Please make sure you are the only person in the camera frame.');
              return;
            }

            multipleFaceSamples = 0;
            const lookingAtScreen = estimateGazeAtScreen(faces[0]);
            if (lookingAtScreen === null) {
              gazeAwaySamples = 0;
              setGazeStatus('UNKNOWN');
            } else if (lookingAtScreen) {
              gazeAwaySamples = 0;
              setGazeStatus('ON_SCREEN');
            } else {
              gazeAwaySamples += 1;
              setGazeStatus('LOOKING_AWAY');
              if (gazeAwaySamples === 8) void reportEvent('LOOKING_AWAY', 'The gaze estimate suggests you have looked away from the screen for several seconds.');
            }
          } catch (error) {
            console.warn('Local face detection frame could not be processed:', error);
          }
        }, 600);
      } catch (error) {
        console.warn('Local face detection is unavailable:', error);
        if (!cancelled) {
          setEngineStatus('UNAVAILABLE');
          setEngineMessage('Local face detection could not start. Keep your face visible and continue; the camera feed is not sent for face analysis.');
        }
      }
    };

    void initializeDetector();

    return () => {
      cancelled = true;
      if (detectionInterval !== undefined) window.clearInterval(detectionInterval);
      detector?.close();
      videoTrack?.removeEventListener('ended', handleVideoEnded);
      if (monitorMicrophone) audioTrack?.removeEventListener('ended', handleAudioEnded);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('focus', handleWindowFocus);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (videoElement) videoElement.srcObject = null;
    };
  }, [stream, endpoint, monitorMicrophone, reportEvent]);

  const cameraSignal = engineStatus === 'ACTIVE'
    ? faceCount === null ? 'Checking camera' : faceCount === 0 ? 'No face detected' : faceCount === 1 ? 'One face detected' : `${faceCount} faces detected`
    : engineStatus === 'UNAVAILABLE' ? 'Camera check unavailable' : 'Waiting for camera';

  return (
    <>
    {tabSwitchWarning && (
      <div className="fixed left-1/2 top-20 z-50 flex w-[min(92vw,42rem)] -translate-x-1/2 items-start gap-3 rounded-xl border border-amber-700 bg-amber-950 px-4 py-3 text-sm text-amber-100 shadow-2xl" role="alert" aria-live="assertive">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
        <p className="flex-1">{tabSwitchWarning}</p>
        <button type="button" onClick={() => setTabSwitchWarning(null)} className="rounded p-1 text-amber-200 hover:bg-amber-900" aria-label="Dismiss tab change warning">
          <X className="h-4 w-4" />
        </button>
      </div>
    )}
    <section className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 shadow-lg" aria-live="polite">
      <video ref={videoRef} autoPlay playsInline muted className="hidden" aria-hidden="true" />
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <h4 className="text-xs font-bold text-white tracking-wide">Camera & Browser Proctoring</h4>
        </div>
        <span className={`text-[10px] ${engineStatus === 'ACTIVE' ? 'text-emerald-400' : 'text-amber-300'}`}>
          {engineStatus === 'ACTIVE' ? 'On-device check active' : engineStatus === 'UNAVAILABLE' ? 'Camera check unavailable' : 'Waiting for camera'}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800">
          <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-1"><Users className="w-3.5 h-3.5 text-indigo-400" /><span>People in frame</span></div>
          <p className={`text-xs font-semibold ${faceCount !== null && faceCount > 1 ? 'text-rose-300' : 'text-slate-200'}`}>{cameraSignal}</p>
        </div>
        <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800">
          <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-1"><Eye className="w-3.5 h-3.5 text-indigo-400" /><span>Screen gaze estimate</span></div>
          <p className={`text-xs font-semibold ${gazeStatus === 'LOOKING_AWAY' ? 'text-amber-300' : 'text-slate-200'}`}>
            {gazeStatus === 'ON_SCREEN' ? 'Near screen' : gazeStatus === 'LOOKING_AWAY' ? 'Looking away' : 'Not available'}
          </p>
        </div>
        <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800">
          <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-1"><AlertTriangle className="w-3.5 h-3.5 text-amber-400" /><span>Recorded alerts</span></div>
          <p className="text-xs font-semibold text-amber-300">{warningCount} total • {tabSwitchCount} tab changes</p>
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-slate-800 bg-slate-950/70 p-2.5 text-[11px] text-slate-400">
        {engineStatus === 'ACTIVE' ? <UserRoundCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /> : <CameraOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />}
        <span>{engineMessage}{!networkOnline && <span className="ml-1 inline-flex items-center gap-1 text-amber-300"><WifiOff className="h-3 w-3" /> Offline</span>}</span>
      </div>

      {latestWarning && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-800/70 bg-amber-950/40 p-3 text-xs text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <p>{latestWarning}</p>
        </div>
      )}

      <p className="text-[10px] leading-relaxed text-slate-500">
        Face count and approximate gaze are checked in this browser; only event type and time are saved. This check cannot verify identity and can be mistaken. Recruiters should review alerts as context, not use them as automatic hiring decisions.
      </p>
    </section>
    </>
  );
};
