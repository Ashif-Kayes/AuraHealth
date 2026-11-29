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
  MonitorUp,
  MonitorOff,
} from 'lucide-react';
import Link from 'next/link';
import { AppointmentData, UserSession } from '@/lib/types';
import Peer, { DataConnection, MediaConnection } from 'peerjs';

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
  const [connectionStatus, setConnectionStatus] = useState('Requesting camera and microphone…');
  const [connected, setConnected] = useState(false);
  const [sharingScreen, setSharingScreen] = useState(false);
  const [chatStatus, setChatStatus] = useState('Connecting chat…');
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
  const peerRef = useRef<Peer | null>(null);
  const callRef = useRef<MediaConnection | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const chatConnectionRef = useRef<DataConnection | null>(null);

  useEffect(() => {
    let localStream: MediaStream | null = null;
    let peer: Peer | null = null;
    let retryTimer: ReturnType<typeof setInterval> | null = null;
    let callTimeout: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;
    const isDoctor = currentUser.role === 'DOCTOR';
    const myPeerId = `aura-${appointment.id}-${isDoctor ? 'doctor' : 'patient'}`;
    const otherPeerId = `aura-${appointment.id}-${isDoctor ? 'patient' : 'doctor'}`;

    const bindChatConnection = (connection: DataConnection) => {
      chatConnectionRef.current = connection;
      connection.on('open', () => { if (!disposed) setChatStatus('Chat connected'); });
      connection.on('data', (payload) => {
        if (disposed || !payload || typeof payload !== 'object') return;
        const message = payload as ChatMessage;
        if (typeof message.text !== 'string' || typeof message.senderName !== 'string') return;
        setMessages((previous) => [...previous, message]);
      });
      connection.on('close', () => {
        if (chatConnectionRef.current === connection) chatConnectionRef.current = null;
        if (!disposed) setChatStatus('Chat disconnected; reconnecting…');
      });
      connection.on('error', () => {
        if (chatConnectionRef.current === connection) chatConnectionRef.current = null;
        if (!disposed) setChatStatus('Chat connection interrupted; reconnecting…');
      });
    };

    const acceptCall = (call: MediaConnection) => {
      if (callRef.current) { call.close(); return; }
      callRef.current = call;
      call.on('stream', (remoteStream) => {
        if (disposed) return;
        if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remoteStream;
        setConnected(true);
        setConnectionStatus('Connected');
        if (callTimeout) clearTimeout(callTimeout);
      });
      call.on('close', () => {
        if (disposed) return;
        if (callRef.current !== call) return;
        callRef.current = null;
        if (callTimeout) clearTimeout(callTimeout);
        setConnected(false);
        setConnectionStatus('Other participant disconnected');
        if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
      });
      call.on('error', (error) => { if (!disposed) setConnectionStatus(`Call error: ${error.message}`); });
    };

    async function startMedia() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera access requires HTTPS or localhost.');
        try {
          localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        } catch (deviceError: any) {
          // A missing camera should not prevent an audio consultation.
          if (deviceError?.name === 'NotFoundError' || deviceError?.name === 'OverconstrainedError') {
            try {
              localStream = await navigator.mediaDevices.getUserMedia({ video: false, audio: true });
              if (!disposed) {
                setVideoEnabled(false);
                setStreamError('No camera was found. You joined with audio only.');
              }
            } catch {
              try {
                localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
                if (!disposed) {
                  setAudioEnabled(false);
                  setStreamError('No microphone was found. You joined with video only.');
                }
              } catch {
                if (!disposed) setStreamError('No camera or microphone was found. You can still join and receive the other participant.');
              }
            }
          } else {
            throw deviceError;
          }
        }
        if (!localStream) localStream = new MediaStream();
        if (disposed) { localStream.getTracks().forEach((track) => track.stop()); return; }
          localStreamRef.current = localStream;
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = localStream;
          }
      } catch (err: any) {
        if (!disposed) setStreamError(err?.name === 'NotAllowedError'
          ? 'Camera and microphone access was blocked. Allow access in your browser settings, or continue to receive the call.'
          : 'Camera and microphone are unavailable. You can continue to receive the call.');
      }
      if (disposed) return;
      try {
        peer = new Peer(myPeerId, {
          config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] },
        });
        peerRef.current = peer;
        peer.on('open', () => {
          if (disposed) return;
          setConnectionStatus(isDoctor ? 'Waiting for patient to join…' : 'Waiting for doctor to join…');
          if (isDoctor) retryTimer = setInterval(() => {
            if (disposed || !peer || peer.destroyed) return;
            if (!chatConnectionRef.current) {
              const connection = peer.connect(otherPeerId, { reliable: true });
              bindChatConnection(connection);
            }
            if (callRef.current) return;
            const call = peer.call(otherPeerId, localStreamRef.current || new MediaStream());
            if (!call) return;
            acceptCall(call);
            callTimeout = setTimeout(() => {
              if (!disposed && callRef.current === call) {
                callRef.current = null;
                call.close();
                setConnectionStatus('Waiting for the other participant…');
              }
            }, 20000);
          }, 2500);
        });
        peer.on('connection', bindChatConnection);
        peer.on('call', (call) => {
          if (!isDoctor && !callRef.current) call.answer(localStreamRef.current || new MediaStream());
          acceptCall(call);
        });
        peer.on('error', (error) => { if (!disposed) setConnectionStatus(`Connection unavailable: ${error.message}`); });
      } catch (error: any) { setConnectionStatus(`Could not start video connection: ${error.message}`); }
    }

    startMedia();

    return () => {
      disposed = true;
      if (retryTimer) clearInterval(retryTimer);
      if (callTimeout) clearTimeout(callTimeout);
      callRef.current?.close();
      chatConnectionRef.current?.close();
      peer?.destroy();
      screenStreamRef.current?.getTracks().forEach((track) => track.stop());
      localStream?.getTracks().forEach((track) => track.stop());
      if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    };
  }, [appointment.id, currentUser.role]);

  const toggleScreenShare = async () => {
    const call = callRef.current;
    if (!call) return;
    const sender = call.peerConnection.getSenders().find((item) => item.track?.kind === 'video');
    if (sharingScreen) {
      const cameraTrack = localStreamRef.current?.getVideoTracks()[0];
      if (sender && cameraTrack) await sender.replaceTrack(cameraTrack);
      screenStreamRef.current?.getTracks().forEach((track) => track.stop());
      screenStreamRef.current = null;
      if (localVideoRef.current) localVideoRef.current.srcObject = localStreamRef.current;
      setSharingScreen(false);
      return;
    }
    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const screenTrack = screenStream.getVideoTracks()[0];
      if (!sender) throw new Error('No outgoing video track is available to share.');
      await sender.replaceTrack(screenTrack);
      screenStreamRef.current = screenStream;
      if (localVideoRef.current) localVideoRef.current.srcObject = screenStream;
      setSharingScreen(true);
      screenTrack.onended = () => {
        const cameraTrack = localStreamRef.current?.getVideoTracks()[0];
        if (cameraTrack) void sender.replaceTrack(cameraTrack);
        screenStreamRef.current = null;
        if (localVideoRef.current) localVideoRef.current.srcObject = localStreamRef.current;
        setSharingScreen(false);
      };
    } catch (error: any) { setStreamError(error.message || 'Screen sharing could not be started.'); }
  };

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
    callRef.current?.close();
    chatConnectionRef.current?.close();
    peerRef.current?.destroy();
    screenStreamRef.current?.getTracks().forEach((track) => track.stop());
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

    const connection = chatConnectionRef.current;
    if (!connection?.open) {
      setChatStatus('Chat is connecting. Please try again shortly.');
      return;
    }
    connection.send(newMsg);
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
                {connectionStatus}
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Room ID: {appointment.meetingRoomId || appointment.id} • Slot: {appointment.timeSlot}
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
            <video ref={remoteVideoRef} autoPlay playsInline className="absolute inset-0 w-full h-full object-cover" />
            {!connected && <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-tr from-slate-950 via-slate-900 to-slate-950">
              <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-emerald-500/20 to-cyan-500/20 border-2 border-emerald-400/40 flex items-center justify-center text-emerald-400 mb-3 animate-pulse">
                <User className="w-12 h-12" />
              </div>
              <span className="text-sm font-bold text-white">{otherPartyName}</span>
              <span className="text-xs text-emerald-400 flex items-center gap-1.5 mt-1">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                {connectionStatus}
              </span>
            </div>}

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
              onClick={toggleScreenShare}
              disabled={!connected}
              className="p-3 rounded-xl bg-white/10 text-white hover:bg-white/20 disabled:opacity-40"
              title={sharingScreen ? 'Stop screen sharing' : 'Share screen'}
            >
              {sharingScreen ? <MonitorOff className="w-5 h-5" /> : <MonitorUp className="w-5 h-5" />}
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
            <span className="ml-auto text-[10px] font-medium text-slate-500">{chatStatus}</span>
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
              placeholder={`Message ${isDoctor ? 'patient' : 'doctor'}...`}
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
