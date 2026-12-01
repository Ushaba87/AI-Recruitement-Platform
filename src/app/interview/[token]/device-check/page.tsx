'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { CameraPreview } from '@/components/interview/CameraPreview';
import { CheckCircle2, AlertCircle, Video, Mic, Wifi, Globe, ArrowRight, BrainCircuit } from 'lucide-react';

export default function DeviceCheckPage() {
  const router = useRouter();
  const params = useParams<{ token: string }>();
  const token = params.token;

  const [cameraStatus, setCameraStatus] = useState(false);
  const [micStatus, setMicStatus] = useState(false);
  const [browserSupported, setBrowserSupported] = useState(false);
  const [networkConnected, setNetworkConnected] = useState(true);

  const [starting, setStarting] = useState(false);

  useEffect(() => {
    setBrowserSupported(!!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined');
    setNetworkConnected(navigator.onLine);
    const markOnline = () => setNetworkConnected(true);
    const markOffline = () => setNetworkConnected(false);
    window.addEventListener('online', markOnline);
    window.addEventListener('offline', markOffline);
    return () => {
      window.removeEventListener('online', markOnline);
      window.removeEventListener('offline', markOffline);
    };
  }, []);

  const handleStartInterview = async () => {
    setStarting(true);
    try {
      await fetch(`/api/interview/${token}/start`, { method: 'POST' });
      router.push(`/interview/${token}/session`);
    } catch (e) {
      console.error(e);
      setStarting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center p-6 selection:bg-indigo-500 selection:text-white">
      <div className="w-full max-w-3xl space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center shadow-xl shadow-indigo-500/25 mx-auto">
            <BrainCircuit className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Interview Device & Permission Check</h1>
          <p className="text-xs text-slate-400">Verify camera, microphone, and browser environment before starting</p>
        </div>

        {/* Content Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Live Camera Preview */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Webcam Video Feed</h3>
            <CameraPreview onPermissionGranted={(status) => setCameraStatus(status)} onDeviceStatus={(status) => {
              setCameraStatus(status.camera);
              setMicStatus(status.microphone);
            }} />
          </div>

          {/* System Check Status Box */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between space-y-4 shadow-2xl">
            <h3 className="text-sm font-bold text-white border-b border-slate-800 pb-3">System Health Status</h3>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between p-3 bg-slate-950 rounded-xl border border-slate-800">
                <span className="flex items-center gap-2 text-slate-300">
                  <Video className="w-4 h-4 text-indigo-400" />
                  Camera:
                </span>
                <span className={`font-semibold flex items-center gap-1 ${cameraStatus ? 'text-emerald-400' : 'text-rose-300'}`}>
                  {cameraStatus ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />} {cameraStatus ? 'Working' : 'Unavailable'}
                </span>
              </div>

              <div className="flex items-center justify-between p-3 bg-slate-950 rounded-xl border border-slate-800">
                <span className="flex items-center gap-2 text-slate-300">
                  <Mic className="w-4 h-4 text-purple-400" />
                  Microphone:
                </span>
                <span className={`font-semibold flex items-center gap-1 ${micStatus ? 'text-emerald-400' : 'text-rose-300'}`}>
                  {micStatus ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />} {micStatus ? 'Working' : 'Unavailable'}
                </span>
              </div>

              <div className="flex items-center justify-between p-3 bg-slate-950 rounded-xl border border-slate-800">
                <span className="flex items-center gap-2 text-slate-300">
                  <Globe className="w-4 h-4 text-cyan-400" />
                  Browser:
                </span>
                <span className={`font-semibold flex items-center gap-1 ${browserSupported ? 'text-emerald-400' : 'text-rose-300'}`}>
                  {browserSupported ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />} {browserSupported ? 'Supported' : 'Unsupported'}
                </span>
              </div>

              <div className="flex items-center justify-between p-3 bg-slate-950 rounded-xl border border-slate-800">
                <span className="flex items-center gap-2 text-slate-300">
                  <Wifi className="w-4 h-4 text-emerald-400" />
                  Network:
                </span>
                <span className={`font-semibold flex items-center gap-1 ${networkConnected ? 'text-emerald-400' : 'text-rose-300'}`}>
                  {networkConnected ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />} {networkConnected ? 'Connected' : 'Offline'}
                </span>
              </div>
            </div>

            <button
              onClick={handleStartInterview}
              disabled={starting || !cameraStatus || !micStatus || !browserSupported || !networkConnected}
              className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-xs transition shadow-xl shadow-indigo-600/30 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span>{starting ? 'Initializing Session...' : 'Start AI Video Interview'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
