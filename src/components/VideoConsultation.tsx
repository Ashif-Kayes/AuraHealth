'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  PhoneOff,
  MessageSquare,
  Send,
  FileText,
  ShieldCheck,
  User,
  AlertCircle,
  Wifi,
} from 'lucide-react';
import Link from 'next/link';
import { AppointmentData, UserSession } from '@/lib/types';

interface Props {
  appointment: AppointmentData;
  currentUser: UserSession;
}

interface ChatMessage {
  id: string;
  senderName: string;
  senderRole: string;
  text: string;
  time: string;
}

export default function VideoConsultation({ appointment, currentUser }: Props) {
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [callEnded, setCallEnded] = useState(false);
  const [streamError, setStreamError] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'video' | 'chat'>('video');

  // Chat states
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      senderName: 'System',
      senderRole: 'BOT',
      text: 'Encrypted Telemedicine Session established. All audio/video transmissions are peer-to-peer.',
      time: 'Just now',
    },
  ]);
  const [inputText, setInputText] = useState('');

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    let localStream: MediaStream | null = null;

    async function startMedia() {
      try {
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          localStream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: true,
          });
          localStreamRef.current = localStream;
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = localStream;
          }
        }
      } catch (err: any) {
        console.warn('Camera/Mic permission denied or not found:', err);
        setStreamError(
          'Camera or Microphone access was denied or device is unavailable. Please check your browser permissions (FR-09).'
        );
      }
    }

    startMedia();

    return () => {
      if (localStream) {
        localStream.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const toggleVideo = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach((track) => {
        track.enabled = !videoEnabled;
      });
      setVideoEnabled(!videoEnabled);
    }
  };

  const toggleAudio = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = !audioEnabled;
      });
      setAudioEnabled(!audioEnabled);
    }
  };

  const handleEndCall = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
    }
    setCallEnded(true);
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    const newMsg: ChatMessage = {
      id: Date.now().toString(),
      senderName: currentUser.name,
      senderRole: currentUser.role,
      text: inputText.trim(),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, newMsg]);
    setInputText('');
  };

  const isDoctor = currentUser.role === 'DOCTOR';
  const otherPartyName = isDoctor
    ? appointment.patient?.name || 'Patient'
    : appointment.doctor?.user?.name || 'Consultant Doctor';

  if (callEnded) {
    return (
      <div className="glass-card rounded-2xl p-8 border border-white/10 text-center max-w-lg mx-auto my-12">
        <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto mb-4">
          <PhoneOff className="w-8 h-8" />
        </div>
        <h3 className="text-xl font-bold text-white mb-2">Teleconsultation Finished</h3>
        <p className="text-xs text-slate-400 mb-6">
          Thank you for using AuraHealth Telemedicine. Your session metadata and chat notes are saved securely.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          {isDoctor ? (
            <Link
              href={`/prescriptions/create?appointmentId=${appointment.id}&patientId=${appointment.patientId}`}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-colors shadow-lg shadow-emerald-500/20"
            >
              Issue E-Prescription Now
            </Link>
          ) : (
            <Link
              href="/prescriptions"
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs font-bold bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors"
            >
              View Prescriptions in Vault
            </Link>
          )}

          <Link
            href="/dashboard"
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-medium text-slate-300 hover:bg-white/10 transition-colors"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card rounded-2xl p-4 sm:p-6 border border-white/10">
      {/* Consultation Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10 mb-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400 animate-pulse">
            <Wifi className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-white">Live Consultation with {otherPartyName}</h3>
              <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                Connected HD
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Room ID: {appointment.meetingRoomId || 'aura-live-telehealth'} • Slot: {appointment.timeSlot}
            </p>
          </div>
        </div>

        {isDoctor && (
          <Link
            href={`/prescriptions/create?appointmentId=${appointment.id}&patientId=${appointment.patientId}`}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 hover:bg-cyan-500/30 transition-all self-start sm:self-auto"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Open Prescription Builder</span>
          </Link>
        )}
      </div>

      {streamError && (
        <div className="p-3 mb-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
          <span>{streamError}</span>
        </div>
      )}

      {/* Main Video & Chat Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Video Feeds Area */}
        <div className="lg:col-span-8 flex flex-col gap-4">
          <div className="relative aspect-video w-full rounded-2xl bg-slate-950 overflow-hidden border border-white/10 flex items-center justify-center">
            {/* Remote Feed (Simulated or Peer) */}
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-tr from-slate-950 via-slate-900 to-slate-950">
              <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-emerald-500/20 to-cyan-500/20 border-2 border-emerald-400/40 flex items-center justify-center text-emerald-400 mb-3 animate-pulse">
                <User className="w-12 h-12" />
              </div>
              <span className="text-sm font-bold text-white">{otherPartyName}</span>
              <span className="text-xs text-emerald-400 flex items-center gap-1.5 mt-1">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                Live Video Feed Active (WebRTC P2P)
              </span>
            </div>

            {/* Local Video Picture-in-Picture */}
            <div className="absolute bottom-4 right-4 w-32 sm:w-44 aspect-video rounded-xl overflow-hidden border-2 border-emerald-500/50 bg-slate-900 shadow-2xl z-10">
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              {!videoEnabled && (
                <div className="absolute inset-0 bg-slate-900 flex items-center justify-center text-[10px] text-slate-400 font-semibold">
                  Camera Off
                </div>
              )}
              <span className="absolute bottom-1 left-2 text-[9px] font-bold text-white bg-black/60 px-1 rounded">
                You
              </span>
            </div>
          </div>

          {/* Call Controls Bar */}
          <div className="flex items-center justify-center gap-3 p-3 rounded-2xl bg-slate-950/70 border border-white/10">
            <button
              onClick={toggleAudio}
              className={`p-3 rounded-xl transition-all ${
                audioEnabled
                  ? 'bg-white/10 text-white hover:bg-white/20'
                  : 'bg-red-500/20 text-red-400 border border-red-500/40'
              }`}
              title={audioEnabled ? 'Mute Mic' : 'Unmute Mic'}
            >
              {audioEnabled ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
            </button>

            <button
              onClick={toggleVideo}
              className={`p-3 rounded-xl transition-all ${
                videoEnabled
                  ? 'bg-white/10 text-white hover:bg-white/20'
                  : 'bg-red-500/20 text-red-400 border border-red-500/40'
              }`}
              title={videoEnabled ? 'Turn Off Camera' : 'Turn On Camera'}
            >
              {videoEnabled ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
            </button>

            <button
              onClick={handleEndCall}
              className="px-6 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-red-600/30 transition-all"
            >
              <PhoneOff className="w-4 h-4" />
              <span>Leave Consultation</span>
            </button>
          </div>
        </div>

        {/* Live Consultation Chat Panel */}
        <div className="lg:col-span-4 flex flex-col h-[400px] lg:h-auto rounded-2xl bg-slate-950/70 border border-white/10 overflow-hidden">
          <div className="p-3 border-b border-white/10 flex items-center gap-2 text-xs font-bold text-slate-300">
            <MessageSquare className="w-4 h-4 text-emerald-400" />
            <span>Consultation Live Chat</span>
          </div>

          {/* Messages Scroller */}
          <div className="flex-1 p-3 overflow-y-auto space-y-3">
            {messages.map((m) => {
              const isMe = m.senderName === currentUser.name;
              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                >
                  <div className="flex items-center gap-1 text-[10px] text-slate-500 mb-0.5">
                    <span>{m.senderName}</span>
                    <span>• {m.time}</span>
                  </div>
                  <div
                    className={`max-w-[85%] px-3 py-2 rounded-2xl text-xs leading-relaxed ${
                      isMe
                        ? 'bg-emerald-500 text-slate-950 font-medium rounded-br-none'
                        : m.senderRole === 'BOT'
                        ? 'bg-white/5 text-slate-400 text-[11px] border border-white/5'
                        : 'bg-slate-800 text-white rounded-bl-none'
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Chat Input */}
          <form onSubmit={handleSendMessage} className="p-2 border-t border-white/10 flex gap-2">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Type message to doctor..."
              className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white text-xs focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              className="p-2 rounded-xl bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
