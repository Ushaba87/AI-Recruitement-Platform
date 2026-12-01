'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, Video, ShieldCheck, AlertCircle } from 'lucide-react';

interface CameraPreviewProps {
  requireMicrophone?: boolean;
  onPermissionGranted?: (status: boolean) => void;
  onDeviceStatus?: (status: { camera: boolean; microphone: boolean }) => void;
  onStreamReady?: (stream: MediaStream) => void;
}

export const CameraPreview: React.FC<CameraPreviewProps> = ({ requireMicrophone = true, onPermissionGranted, onDeviceStatus, onStreamReady }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [streamActive, setStreamActive] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let activeStream: MediaStream | null = null;

    async function initCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480 },
          audio: requireMicrophone,
        });
        activeStream = stream;
        const cameraReady = stream.getVideoTracks().some((track) => track.readyState === 'live');
        const microphoneReady = stream.getAudioTracks().some((track) => track.readyState === 'live');
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setStreamActive(cameraReady);
        const devicesReady = cameraReady && (!requireMicrophone || microphoneReady);
        setPermissionDenied(!devicesReady);
        setErrorMsg(!devicesReady ? requireMicrophone
          ? 'Both camera and microphone are needed for this video interview.'
          : 'Camera permission is needed for this coding assessment.' : null);
        onPermissionGranted?.(cameraReady);
        onDeviceStatus?.({ camera: cameraReady, microphone: microphoneReady });
        if (onStreamReady) onStreamReady(stream);
      } catch (err: any) {
        console.warn('Camera/Microphone access denied:', err);
        if (requireMicrophone) {
          try {
            const audioOnlyStream = await navigator.mediaDevices.getUserMedia({
              audio: { echoCancellation: true, noiseSuppression: true },
            });
            activeStream = audioOnlyStream;
            setStreamActive(false);
            setPermissionDenied(true);
            setErrorMsg('Camera is unavailable. Voice answers can still be recorded, but camera proctoring is inactive.');
            onPermissionGranted?.(false);
            onDeviceStatus?.({ camera: false, microphone: audioOnlyStream.getAudioTracks().some((track) => track.readyState === 'live') });
            onStreamReady?.(audioOnlyStream);
            return;
          } catch (audioError) {
            console.warn('Microphone-only access is unavailable:', audioError);
            err = audioError;
          }
        }
        setStreamActive(false);
        setPermissionDenied(true);
        setErrorMsg(requireMicrophone
          ? 'Camera and microphone permission is required for this interview.'
          : 'Camera permission is required for coding round proctoring.');
        onPermissionGranted?.(false);
        onDeviceStatus?.({ camera: false, microphone: false });
      }
    }

    initCamera();

    return () => {
      if (activeStream) {
        activeStream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [requireMicrophone, onDeviceStatus, onPermissionGranted, onStreamReady]);

  return (
    <div className="relative bg-slate-950 border border-slate-800 rounded-xl overflow-hidden aspect-video flex items-center justify-center shadow-lg">
      {streamActive ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="w-full h-full object-cover transform -scale-x-100"
        />
      ) : (
        <div className="p-6 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-rose-950/40 border border-rose-800 flex items-center justify-center mx-auto text-rose-400">
            {permissionDenied ? <AlertCircle className="w-6 h-6" /> : <CameraOff className="w-6 h-6" />}
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-200">
              {permissionDenied ? 'Device Access Error' : 'Initializing Media Devices...'}
            </p>
            <p className="text-[11px] text-rose-300 mt-1 max-w-xs mx-auto font-medium">
              {errorMsg || 'Please allow browser camera and microphone permissions to proceed.'}
            </p>
          </div>
        </div>
      )}

      {/* Live Badge */}
      {streamActive && (
        <div className="absolute top-3 left-3 bg-slate-900/80 backdrop-blur border border-slate-800 px-2.5 py-1 rounded-full flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          <span className="text-[10px] font-semibold text-slate-200">REC • CAMERA ACTIVE</span>
        </div>
      )}
    </div>
  );
};
