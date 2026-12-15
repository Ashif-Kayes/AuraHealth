'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  PhoneOff,
  MessageSquare,
  Send,
  FileText,
  User,
  AlertCircle,
  Wifi,
  MonitorUp,
  MonitorOff,
  SwitchCamera,
  RefreshCw,
  Volume2,
  Clock,
  Maximize2,
  Minimize2,
  Bluetooth,
  Headphones,
  Check,
  X,
  UserPlus,
  Search,
  Copy,
  Trash2,
  Stethoscope,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { AppointmentData, UserSession } from '@/lib/types';
import Peer, { DataConnection, MediaConnection } from 'peerjs';

export type ConsultParticipantRole = 'DOCTOR' | 'PATIENT' | 'RELATIVE' | 'SPECIALIST';

interface Props {
  appointment: AppointmentData;
  currentUser: UserSession;
  participantRole?: ConsultParticipantRole;
}

interface RemoteParticipantMeta {
  userId: string;
  peerId: string | null;
  name: string;
  roleLabel: string;
  roleTag: string;
  isSelf: boolean;
}

interface RemoteVideoTile {
  peerId: string;
  userId: string;
  name: string;
  roleLabel: string;
  roleTag: string;
  stream: MediaStream;
}

interface InvitedGuestInfo {
  docId: string;
  userId: string;
  roleTag: 'RELATIVE' | 'SPECIALIST';
  guestName: string;
  guestEmail: string;
  specialtyLabel: string;
  peerId: string | null;
}

interface InviteCandidate {
  userId: string;
  name: string;
  email: string;
  subtitle: string;
  roleTag: 'RELATIVE' | 'SPECIALIST';
}

interface ChatMessage {
  id: string;
  senderName: string;
  senderRole: string;
  text: string;
  time: string;
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function isChatMessage(value: unknown): value is ChatMessage {
  if (typeof value !== 'object' || value === null) return false;
  const message = value as Record<string, unknown>;
  return (
    typeof message.id === 'string' &&
    message.id.length <= 100 &&
    typeof message.senderName === 'string' &&
    message.senderName.length <= 100 &&
    (message.senderRole === 'PATIENT' || message.senderRole === 'DOCTOR') &&
    typeof message.text === 'string' &&
    message.text.trim().length > 0 &&
    message.text.length <= 2000 &&
    typeof message.time === 'string' &&
    message.time.length <= 32
  );
}

function buildIceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:openrelay.metered.ca:80' },
    {
      urls: 'turn:openrelay.metered.ca:80',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
    {
      urls: 'turn:openrelay.metered.ca:443',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
    {
      urls: 'turn:openrelay.metered.ca:443?transport=tcp',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
  ];

  const customTurnUrl = process.env.NEXT_PUBLIC_TURN_URL;
  if (customTurnUrl) {
    servers.unshift({
      urls: customTurnUrl,
      username: process.env.NEXT_PUBLIC_TURN_USER || undefined,
      credential: process.env.NEXT_PUBLIC_TURN_PASS || undefined,
    });
  }

  return servers;
}

/**
 * Ensures an outgoing WebRTC MediaStream always carries both an audio and video track
 * (using silent/blank placeholder tracks only when hardware is unavailable) so SDP
 * negotiation succeeds even if one device blocks camera or mic.
 */
function buildOutgoingWebRtcStream(
  realStream: MediaStream | null,
  dummyCleanupRef: { current: (() => void) | null }
): MediaStream {
  const outgoing = new MediaStream();
  realStream?.getTracks().forEach((t) => outgoing.addTrack(t));

  const cleanups: (() => void)[] = [];

  if (outgoing.getVideoTracks().length === 0 && typeof document !== 'undefined') {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 16;
      canvas.height = 16;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, 16, 16);
      }
      const stream = canvas.captureStream(1);
      const track = stream.getVideoTracks()[0];
      if (track) {
        outgoing.addTrack(track);
        cleanups.push(() => track.stop());
      }
    } catch {}
  }

  if (outgoing.getAudioTracks().length === 0 && typeof window !== 'undefined') {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const audioCtx = new AudioCtx();
        const dest = audioCtx.createMediaStreamDestination();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        gain.gain.value = 0;
        osc.connect(gain);
        gain.connect(dest);
        osc.start();
        const track = dest.stream.getAudioTracks()[0];
        if (track) {
          outgoing.addTrack(track);
          cleanups.push(() => {
            track.stop();
            osc.stop();
            void audioCtx.close().catch(() => {});
          });
        }
      }
    } catch {}
  }

  dummyCleanupRef.current = () => {
    cleanups.forEach((fn) => fn());
  };

  return outgoing;
}

function detachVideoStream(video: HTMLVideoElement | null) {
  if (!video) return;
  const stream = video.srcObject;
  if (stream instanceof MediaStream) {
    stream.getTracks().forEach((track) => track.stop());
  }
  video.srcObject = null;
}

function formatDuration(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function ExtraRemoteVideo({
  tile,
  sinkId,
}: {
  tile: RemoteVideoTile;
  sinkId: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const el = videoRef.current as
      | (HTMLVideoElement & { setSinkId?: (id: string) => Promise<void> })
      | null;
    if (!el) return;
    el.srcObject = tile.stream;
    el.muted = false;
    if (sinkId && sinkId !== 'default' && typeof el.setSinkId === 'function') {
      void el.setSinkId(sinkId).catch(() => {});
    }
    void el.play().catch(() => {
      el.muted = true;
      void el.play().catch(() => {});
      const unlock = () => {
        if (!videoRef.current) return;
        videoRef.current.muted = false;
        void videoRef.current.play().catch(() => {});
      };
      window.addEventListener('pointerdown', unlock, { once: true, passive: true });
      window.addEventListener('touchstart', unlock, { once: true, passive: true });
    });
  }, [tile.stream, sinkId]);

  return (
    <div className="relative w-full h-full min-h-[130px] bg-slate-900 rounded-2xl overflow-hidden border border-white/15">
      <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
      <div className="absolute bottom-2 left-2 right-2 flex items-end justify-between pointer-events-none">
        <div className="px-2 py-1 rounded-lg bg-black/75 backdrop-blur-md border border-white/10 text-left max-w-full">
          <div className="text-[11px] font-bold text-white leading-tight truncate">{tile.name}</div>
          <div className="text-[9px] font-semibold text-cyan-300 truncate">{tile.roleLabel}</div>
        </div>
      </div>
    </div>
  );
}

export default function VideoConsultation({ appointment, currentUser, participantRole }: Props) {
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [hasRealVideo, setHasRealVideo] = useState(false);
  const [hasRealAudio, setHasRealAudio] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [callEnded, setCallEnded] = useState(false);
  const [streamError, setStreamError] = useState<string>('');
  const [connectionStatus, setConnectionStatus] = useState('Requesting camera and microphone…');
  const [connected, setConnected] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const [sharingScreen, setSharingScreen] = useState(false);
  const [canShareScreen, setCanShareScreen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showFullscreenChat, setShowFullscreenChat] = useState(false);
  const [audioMenuOpen, setAudioMenuOpen] = useState(false);
  const [audioRoute, setAudioRoute] = useState<'speaker' | 'bluetooth'>('speaker');
  const [audioDevices, setAudioDevices] = useState<{
    outputs: MediaDeviceInfo[];
    inputs: MediaDeviceInfo[];
  }>({ outputs: [], inputs: [] });
  const [selectedOutputId, setSelectedOutputId] = useState<string>('default');
  const [selectedMicId, setSelectedMicId] = useState<string>('default');
  const [audioNotice, setAudioNotice] = useState<string>('');
  const [chatStatus, setChatStatus] = useState('Connecting chat…');
  const [reconnectTick, setReconnectTick] = useState(0);
  const [remoteTiles, setRemoteTiles] = useState<RemoteVideoTile[]>([]);
  const [invitedGuests, setInvitedGuests] = useState<InvitedGuestInfo[]>([]);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteSearch, setInviteSearch] = useState('');
  const [inviteCandidates, setInviteCandidates] = useState<InviteCandidate[]>([]);
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteBusyId, setInviteBusyId] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState('');
  const [inviteSuccess, setInviteSuccess] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  // Chat states
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'system-init',
      senderName: 'System',
      senderRole: 'BOT',
      text: 'Encrypted Telemedicine Session ready. Audio, video & live chat work across mobile & desktop.',
      time: 'Just now',
    },
  ]);
  const [inputText, setInputText] = useState('');

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const outgoingStreamRef = useRef<MediaStream | null>(null);
  const dummyCleanupRef = useRef<(() => void) | null>(null);
  const peerRef = useRef<Peer | null>(null);
  const callRef = useRef<MediaConnection | null>(null);
  const peerCallsRef = useRef<Map<string, MediaConnection>>(new Map());
  const peerChatsRef = useRef<Map<string, DataConnection>>(new Map());
  const dialedAtRef = useRef<Map<string, number>>(new Map());
  const remoteTileMapRef = useRef<Map<string, RemoteVideoTile>>(new Map());
  const participantsMetaRef = useRef<RemoteParticipantMeta[]>([]);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const chatConnectionRef = useRef<DataConnection | null>(null);
  const teardownRef = useRef<() => void>(() => {});
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const stageContainerRef = useRef<HTMLDivElement>(null);
  const latestOtherPeerIdRef = useRef<string | null>(null);
  const lastDialedPeerIdRef = useRef<string | null>(null);
  const isConnectedRef = useRef(false);
  const audioRouteRef = useRef<'speaker' | 'bluetooth'>('speaker');
  const selectedOutputIdRef = useRef<string>('default');
  const audioEnabledRef = useRef(true);
  const activeBtOutIdRef = useRef<string | null>(null);
  const activeBtMicIdRef = useRef<string | null>(null);
  const lastAudioSnapshotRef = useRef<string>('');
  const audioSwitchInFlightRef = useRef(false);
  const reconcileAudioDevicesRef = useRef<(triggeredByHardwareEvent?: boolean) => Promise<void>>(async () => {});
  const reportShareInputRef = useRef<HTMLInputElement>(null);
  const reportShareCleanupRef = useRef<(() => void) | null>(null);
  const switchAudioRouteRef = useRef<
    (
      target: 'speaker' | 'bluetooth',
      explicitOutputId?: string,
      explicitInputId?: string,
      silent?: boolean,
      forceReacquire?: boolean
    ) => Promise<void>
  >(async () => {});

  useEffect(() => {
    audioEnabledRef.current = audioEnabled;
  }, [audioEnabled]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (isFullscreen) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prev;
      };
    }
  }, [isFullscreen]);

  const isBluetoothOrHeadsetLabel = (label: string) =>
    Boolean(label) &&
    !/earpiece|speakerphone|virtual|obs|nvidia|steam|vb-cable|voicemeeter/i.test(label) &&
    /bluetooth|\bbt\b|\bbth\b|a2dp|hfp|\bsco\b|headset|headphone|earphone|earbud|airpod|buds|airdopes|neckband|\btws\b|wireless|hands-free|handsfree|wired|usb audio|jbl|sony|boat|beats|bose|soundcore|anker|oneplus|realme|redmi|qcy|edifier/i.test(
      label
    );

  const isBuiltInDeviceLabel = (label: string) => {
    const trimmed = label.trim();
    return (
      !trimmed ||
      /^default$/i.test(trimmed) ||
      /^communications$/i.test(trimmed) ||
      /earpiece|speakerphone|built-in|internal|phone mic|bottom mic|top mic|microphone array|realtek|amd|intel|high definition audio|\(speaker\)/i.test(
        trimmed
      )
    );
  };

  const pickBluetoothDevice = (list: MediaDeviceInfo[]) =>
    list.find(
      (d) =>
        d.deviceId !== 'default' &&
        d.deviceId !== 'communications' &&
        !/earpiece/i.test(d.label) &&
        /hands-free|handsfree|hfp|\bsco\b|headset/i.test(d.label)
    ) ||
    list.find((d) => d.deviceId !== 'default' && d.deviceId !== 'communications' && isBluetoothOrHeadsetLabel(d.label)) ||
    list.find((d) => isBluetoothOrHeadsetLabel(d.label)) ||
    list.find(
      (d) =>
        d.deviceId !== 'default' &&
        d.deviceId !== 'communications' &&
        Boolean(d.label) &&
        !isBuiltInDeviceLabel(d.label) &&
        !/virtual|obs|nvidia|steam|vb-cable|voicemeeter/i.test(d.label)
    );

  const pickSpeakerMic = (list: MediaDeviceInfo[]) =>
    list.find((d) => /speakerphone/i.test(d.label)) ||
    list.find(
      (d) =>
        d.deviceId !== 'default' &&
        d.deviceId !== 'communications' &&
        !/earpiece/i.test(d.label) &&
        !isBluetoothOrHeadsetLabel(d.label) &&
        !/virtual|obs|nvidia|steam|vb-cable|voicemeeter/i.test(d.label)
    ) ||
    list.find((d) => (d.deviceId === 'default' || !isBluetoothOrHeadsetLabel(d.label)) && !/earpiece/i.test(d.label)) ||
    list[0];

  const refreshMediaDevices = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
      return { outputs: [] as MediaDeviceInfo[], inputs: [] as MediaDeviceInfo[] };
    }
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const outputs = all.filter((d) => d.kind === 'audiooutput');
      const inputs = all.filter((d) => d.kind === 'audioinput');
      setAudioDevices({ outputs, inputs });
      return { outputs, inputs };
    } catch {
      return { outputs: [] as MediaDeviceInfo[], inputs: [] as MediaDeviceInfo[] };
    }
  }, []);

  useEffect(() => {
    void refreshMediaDevices().then(({ outputs, inputs }) => {
      lastAudioSnapshotRef.current = `${inputs.map((i) => `${i.deviceId}:${i.label}`).join('|')}__${outputs.map((o) => `${o.deviceId}:${o.label}`).join('|')}`;
    });
    if (typeof navigator === 'undefined' || !navigator.mediaDevices) return;
    let scoTimer: ReturnType<typeof setTimeout> | null = null;

    const reconcileAudioDevices = async (_triggeredByHardwareEvent = false) => {
      if (audioSwitchInFlightRef.current) return;
      const { outputs, inputs } = await refreshMediaDevices();
      if (!localStreamRef.current) return;

      const snapshot = `${inputs.map((i) => `${i.deviceId}:${i.label}`).join('|')}__${outputs.map((o) => `${o.deviceId}:${o.label}`).join('|')}`;
      const snapshotChanged = snapshot !== lastAudioSnapshotRef.current;
      lastAudioSnapshotRef.current = snapshot;

      const btOut = pickBluetoothDevice(outputs);
      const btIn = pickBluetoothDevice(inputs);
      const hasHeadset = Boolean(btOut || btIn);

      if (hasHeadset) {
        const outChanged = Boolean(btOut?.deviceId && btOut.deviceId !== activeBtOutIdRef.current);
        const micChanged = Boolean(btIn?.deviceId && btIn.deviceId !== activeBtMicIdRef.current);
        const currentAudio = localStreamRef.current?.getAudioTracks()[0];
        const trackUnhealthy = !currentAudio || currentAudio.readyState !== 'live';
        if (audioRouteRef.current !== 'bluetooth' || outChanged || micChanged || trackUnhealthy) {
          activeBtOutIdRef.current = btOut?.deviceId || activeBtOutIdRef.current;
          activeBtMicIdRef.current = btIn?.deviceId || activeBtMicIdRef.current;
          await switchAudioRouteRef.current(
            'bluetooth',
            btOut?.deviceId,
            btIn?.deviceId,
            audioRouteRef.current === 'bluetooth',
            audioRouteRef.current !== 'bluetooth' || micChanged || trackUnhealthy
          );
        }
      } else if (audioRouteRef.current === 'bluetooth') {
        activeBtOutIdRef.current = null;
        activeBtMicIdRef.current = null;
        await switchAudioRouteRef.current('speaker', undefined, undefined, false, true);
      }
    };
    reconcileAudioDevicesRef.current = reconcileAudioDevices;

    const onDeviceChange = () => {
      void reconcileAudioDevices(true);
      // Android Bluetooth switches in 2 stages: A2DP output first, then HFP/SCO mic ~1s later
      if (scoTimer) clearTimeout(scoTimer);
      scoTimer = setTimeout(() => {
        void reconcileAudioDevices(true);
      }, 1000);
    };
    const onTabFocus = () => {
      if (localStreamRef.current && document.visibilityState === 'visible') {
        void reconcileAudioDevices(false);
        setTimeout(() => void reconcileAudioDevices(false), 800);
      }
    };
    const pollTimer = setInterval(() => {
      if (localStreamRef.current && document.visibilityState === 'visible') {
        void reconcileAudioDevices(false);
      }
    }, 2500);
    navigator.mediaDevices.addEventListener?.('devicechange', onDeviceChange);
    window.addEventListener('focus', onTabFocus);
    document.addEventListener('visibilitychange', onTabFocus);
    return () => {
      clearInterval(pollTimer);
      if (scoTimer) clearTimeout(scoTimer);
      navigator.mediaDevices.removeEventListener?.('devicechange', onDeviceChange);
      window.removeEventListener('focus', onTabFocus);
      document.removeEventListener('visibilitychange', onTabFocus);
    };
  }, [refreshMediaDevices]);

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        // Keep user control clean if exited via Esc
        setIsFullscreen((prev) => (prev ? false : prev));
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAudioMenuOpen(false);
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    isConnectedRef.current = connected;
  }, [connected]);

  useEffect(() => {
    setCanShareScreen(
      typeof navigator !== 'undefined' &&
        typeof navigator.mediaDevices?.getDisplayMedia === 'function'
    );
  }, []);

  // Call duration timer
  useEffect(() => {
    if (!connected || callEnded) return;
    const interval = setInterval(() => {
      setCallSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [connected, callEnded]);

  // Auto-scroll chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const mergeRelayMessages = useCallback((incoming: ChatMessage[]) => {
    if (!Array.isArray(incoming) || incoming.length === 0) return;
    setMessages((prev) => {
      const seen = new Set(prev.map((m) => m.id));
      const additions = incoming.filter((m) => m && typeof m.id === 'string' && !seen.has(m.id));
      if (additions.length === 0) return prev;
      return [...prev, ...additions];
    });
  }, []);

  const syncOutgoingAudioSender = useCallback(async () => {
    const liveAudio = localStreamRef.current?.getAudioTracks().find((t) => t.readyState === 'live');
    if (!liveAudio) return;
    liveAudio.enabled = audioEnabledRef.current;

    const outgoing = outgoingStreamRef.current;
    if (outgoing) {
      outgoing.getAudioTracks().forEach((t) => {
        if (t !== liveAudio) outgoing.removeTrack(t);
      });
      if (!outgoing.getAudioTracks().includes(liveAudio)) {
        outgoing.addTrack(liveAudio);
      }
    }

    const activeCalls = new Set<MediaConnection>();
    if (callRef.current) activeCalls.add(callRef.current);
    peerCallsRef.current.forEach((c) => activeCalls.add(c));

    await Promise.all(
      Array.from(activeCalls).map(async (c) => {
        const pc = c.peerConnection;
        if (!pc) return;
        const audioSender =
          pc.getSenders().find((s) => s.track?.kind === 'audio') ||
          pc.getTransceivers?.().find((t) => t.receiver?.track?.kind === 'audio')?.sender ||
          pc.getSenders().find((s) => !s.track);
        if (audioSender && audioSender.track !== liveAudio) {
          await audioSender.replaceTrack(liveAudio).catch(() => {});
        }
      })
    );
  }, []);

  const syncOutgoingVideoTrack = useCallback(async (newVideoTrack: MediaStreamTrack) => {
    const activeCalls = new Set<MediaConnection>();
    if (callRef.current) activeCalls.add(callRef.current);
    peerCallsRef.current.forEach((c) => activeCalls.add(c));

    await Promise.all(
      Array.from(activeCalls).map(async (c) => {
        const sender = c.peerConnection?.getSenders().find((s) => s.track?.kind === 'video');
        if (sender && sender.track !== newVideoTrack) {
          await sender.replaceTrack(newVideoTrack).catch(() => {});
        }
      })
    );
  }, []);

  const playRemoteStream = useCallback(async (stream: MediaStream) => {
    remoteStreamRef.current = stream;
    const videoEl = remoteVideoRef.current as
      | (HTMLVideoElement & { setSinkId?: (sinkId: string) => Promise<void> })
      | null;
    if (!videoEl) return;
    videoEl.srcObject = stream;
    videoEl.muted = false;
    if (
      selectedOutputIdRef.current &&
      selectedOutputIdRef.current !== 'default' &&
      typeof videoEl.setSinkId === 'function'
    ) {
      try {
        await videoEl.setSinkId(selectedOutputIdRef.current);
      } catch {}
    }
    try {
      await videoEl.play();
    } catch {
      // Auto-start video immediately (muted fallback if strict browser blocks unmuted autoplay)
      // and unlock audio seamlessly on the next touch/click anywhere without showing any blocking tap overlay
      videoEl.muted = true;
      await videoEl.play().catch(() => {});
      const unlockAudio = () => {
        if (!remoteVideoRef.current) return;
        remoteVideoRef.current.muted = false;
        void remoteVideoRef.current.play().catch(() => {});
        window.removeEventListener('pointerdown', unlockAudio);
        window.removeEventListener('touchstart', unlockAudio);
        window.removeEventListener('keydown', unlockAudio);
      };
      window.addEventListener('pointerdown', unlockAudio, { once: true, passive: true });
      window.addEventListener('touchstart', unlockAudio, { once: true, passive: true });
      window.addEventListener('keydown', unlockAudio, { once: true, passive: true });
    }
    setTimeout(() => {
      void reconcileAudioDevicesRef.current(false);
    }, 350);
  }, []);

  useEffect(() => {
    let localStream: MediaStream | null = null;
    let peer: Peer | null = null;
    let signalTimer: ReturnType<typeof setInterval> | null = null;
    let callTimeout: ReturnType<typeof setTimeout> | null = null;
    let chatTimeout: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;

    const isDoctor = currentUser.role === 'DOCTOR';
    const sessionRoleCode =
      participantRole === 'SPECIALIST'
        ? 'spec'
        : participantRole === 'RELATIVE'
          ? 'rel'
          : isDoctor
            ? 'doc'
            : 'pat';
    const sessionPeerId = `aura-${appointment.id}-${sessionRoleCode}-${Math.random()
      .toString(36)
      .slice(2, 8)}`;

    let peerReadyAt = 0;

    const syncRemoteTilesState = () => {
      const tiles = Array.from(remoteTileMapRef.current.values());
      setRemoteTiles(tiles);
      const anyConnected = tiles.length > 0;
      setConnected(anyConnected);
      if (anyConnected) {
        setConnectionStatus('Connected');
        const primaryStream = tiles[0].stream;
        if (remoteStreamRef.current !== primaryStream) {
          void playRemoteStream(primaryStream);
        }
      } else {
        detachVideoStream(remoteVideoRef.current);
        remoteStreamRef.current = null;
      }
    };

    const closePeerCall = (peerId: string) => {
      const existing = peerCallsRef.current.get(peerId);
      if (existing) {
        try {
          existing.close();
        } catch {}
        peerCallsRef.current.delete(peerId);
      }
      if (callRef.current?.peer === peerId) {
        callRef.current = null;
      }
      if (remoteTileMapRef.current.delete(peerId)) {
        syncRemoteTilesState();
      }
      dialedAtRef.current.delete(peerId);
    };

    const closeCurrentCall = () => {
      if (callTimeout) {
        clearTimeout(callTimeout);
        callTimeout = null;
      }
      Array.from(peerCallsRef.current.keys()).forEach((pid) => closePeerCall(pid));
      if (callRef.current) {
        try {
          callRef.current.close();
        } catch {}
        callRef.current = null;
      }
      remoteTileMapRef.current.clear();
      setRemoteTiles([]);
    };

    const bindChatConnection = (connection: DataConnection) => {
      const remotePid = connection.peer;
      const existing = peerChatsRef.current.get(remotePid);
      if (existing && existing !== connection && existing.open) {
        connection.close();
        return;
      }
      peerChatsRef.current.set(remotePid, connection);
      if (!chatConnectionRef.current || !chatConnectionRef.current.open) {
        chatConnectionRef.current = connection;
      }
      connection.on('open', () => {
        if (chatTimeout) clearTimeout(chatTimeout);
        if (!disposed) setChatStatus('Chat connected');
      });
      connection.on('data', (payload) => {
        if (disposed || !isChatMessage(payload)) return;
        mergeRelayMessages([payload]);
      });
      connection.on('close', () => {
        if (chatTimeout) clearTimeout(chatTimeout);
        if (peerChatsRef.current.get(remotePid) === connection) peerChatsRef.current.delete(remotePid);
        if (chatConnectionRef.current === connection) {
          const fallbackConn = Array.from(peerChatsRef.current.values()).find((c) => c.open) || null;
          chatConnectionRef.current = fallbackConn;
        }
        if (!disposed) {
          const anyOpen = Array.from(peerChatsRef.current.values()).some((c) => c.open);
          setChatStatus(anyOpen ? 'Chat connected' : 'Live relay chat active');
        }
      });
      connection.on('error', () => {
        if (chatTimeout) clearTimeout(chatTimeout);
        if (peerChatsRef.current.get(remotePid) === connection) peerChatsRef.current.delete(remotePid);
        if (chatConnectionRef.current === connection) chatConnectionRef.current = null;
        if (!disposed) setChatStatus('Live relay chat active');
      });
    };

    const acceptCall = (call: MediaConnection, metaOverride?: RemoteParticipantMeta) => {
      const remotePid = call.peer;
      const existing = peerCallsRef.current.get(remotePid);
      if (existing && existing !== call) {
        if (existing.open && remoteTileMapRef.current.has(remotePid)) {
          call.close();
          return;
        }
        try {
          existing.close();
        } catch {}
      }
      peerCallsRef.current.set(remotePid, call);
      if (!callRef.current || !callRef.current.open) {
        callRef.current = call;
      }
      let callConnected = false;

      call.on('stream', (remoteStream) => {
        if (disposed) return;
        callConnected = true;
        if (callTimeout) {
          clearTimeout(callTimeout);
          callTimeout = null;
        }
        if (!callRef.current || !callRef.current.open) {
          callRef.current = call;
        }
        const meta =
          metaOverride ||
          participantsMetaRef.current.find((p) => p.peerId === remotePid);
        remoteTileMapRef.current.set(remotePid, {
          peerId: remotePid,
          userId: meta?.userId || remotePid,
          name: meta?.name || (isDoctor ? 'Patient' : 'Doctor'),
          roleLabel: meta?.roleLabel || (isDoctor ? 'Patient' : 'Consultant Doctor'),
          roleTag: meta?.roleTag || (isDoctor ? 'PATIENT' : 'DOCTOR'),
          stream: remoteStream,
        });
        syncRemoteTilesState();
        void syncOutgoingAudioSender();
      });

      call.on('close', () => {
        if (disposed || peerCallsRef.current.get(remotePid) !== call) return;
        peerCallsRef.current.delete(remotePid);
        if (callRef.current === call) {
          callRef.current = Array.from(peerCallsRef.current.values()).find((c) => c.open) || null;
        }
        dialedAtRef.current.delete(remotePid);
        remoteTileMapRef.current.delete(remotePid);
        syncRemoteTilesState();
        if (remoteTileMapRef.current.size === 0) {
          setConnectionStatus(
            callConnected
              ? 'Participant disconnected — waiting to reconnect…'
              : 'Retrying video connection…'
          );
        }
      });

      call.on('error', (error) => {
        if (disposed) return;
        if (peerCallsRef.current.get(remotePid) === call) {
          peerCallsRef.current.delete(remotePid);
        }
        if (callRef.current === call) {
          callRef.current = Array.from(peerCallsRef.current.values()).find((c) => c.open) || null;
        }
        dialedAtRef.current.delete(remotePid);
        remoteTileMapRef.current.delete(remotePid);
        syncRemoteTilesState();
        if (remoteTileMapRef.current.size === 0) {
          setConnectionStatus(`Reconnecting (${error.message})…`);
        }
      });
    };

    const dialOtherPeer = (targetPeerId: string, meta?: RemoteParticipantMeta) => {
      if (disposed || !peer || peer.destroyed || !peer.open) return;
      if (!targetPeerId || targetPeerId === sessionPeerId) return;

      // Connect P2P chat if not yet open for this peer
      const existingChat = peerChatsRef.current.get(targetPeerId);
      if (!existingChat || !existingChat.open) {
        try {
          const connection = peer.connect(targetPeerId, { reliable: true });
          bindChatConnection(connection);
          if (chatTimeout) clearTimeout(chatTimeout);
          chatTimeout = setTimeout(() => {
            if (!disposed && !connection.open) {
              if (peerChatsRef.current.get(targetPeerId) === connection) {
                peerChatsRef.current.delete(targetPeerId);
              }
              connection.close();
            }
          }, 7000);
        } catch {}
      }

      const lastAttempt = dialedAtRef.current.get(targetPeerId) || 0;
      const alreadyStreaming = remoteTileMapRef.current.has(targetPeerId);
      if (alreadyStreaming || (peerCallsRef.current.has(targetPeerId) && Date.now() - lastAttempt < 12000)) {
        return;
      }

      // Deterministic mesh initiator: lexicographically smaller userId initiates right away;
      // larger userId waits 3.5s before dialing as NAT fallback.
      const shouldInitiateNow = meta?.userId
        ? currentUser.id.localeCompare(meta.userId) <= 0
        : isDoctor;
      if (!shouldInitiateNow && Date.now() - peerReadyAt < 3500) {
        return;
      }

      const streamToSend =
        outgoingStreamRef.current ||
        buildOutgoingWebRtcStream(localStreamRef.current, dummyCleanupRef);
      outgoingStreamRef.current = streamToSend;

      try {
        dialedAtRef.current.set(targetPeerId, Date.now());
        if (remoteTileMapRef.current.size === 0) {
          setConnectionStatus(`Connecting to ${meta?.name || (isDoctor ? 'patient' : 'doctor')}…`);
        }
        const call = peer.call(targetPeerId, streamToSend);
        if (!call) return;
        acceptCall(call, meta);

        setTimeout(() => {
          if (
            !disposed &&
            peerCallsRef.current.get(targetPeerId) === call &&
            !remoteTileMapRef.current.has(targetPeerId)
          ) {
            closePeerCall(targetPeerId);
            if (remoteTileMapRef.current.size === 0) {
              setConnectionStatus('Retrying mobile/NAT connection…');
            }
          }
        }, 14000);
      } catch {}
    };

    const syncSignal = async (registerSelf = false) => {
      if (disposed) return;
      try {
        const res = await fetch(`/api/consult/${appointment.id}/signal`, {
          method: registerSelf ? 'POST' : 'GET',
          headers: registerSelf ? { 'Content-Type': 'application/json' } : undefined,
          body: registerSelf ? JSON.stringify({ peerId: sessionPeerId }) : undefined,
          cache: 'no-store',
        });
        if (!res.ok) return;
        const data = await res.json();
        if (disposed) return;

        if (Array.isArray(data.messages)) {
          mergeRelayMessages(data.messages);
          setChatStatus((prev) => (prev === 'Chat connected' ? prev : 'Live chat ready'));
        }

        if (Array.isArray(data.guests)) {
          setInvitedGuests(data.guests);
        }

        const participants: RemoteParticipantMeta[] = Array.isArray(data.participants)
          ? data.participants
          : [];
        participantsMetaRef.current = participants;

        const activeRemotePeers = new Set(
          participants.filter((p) => !p.isSelf && p.peerId).map((p) => p.peerId as string)
        );

        // Close any calls to stale peerIds no longer present in the room
        Array.from(peerCallsRef.current.keys()).forEach((pid) => {
          if (!activeRemotePeers.has(pid)) {
            closePeerCall(pid);
          }
        });

        // Update tile labels if names/roles changed and dial any active remote peers not yet connected
        let labelsChanged = false;
        participants.forEach((p) => {
          if (p.isSelf || !p.peerId) return;
          const existingTile = remoteTileMapRef.current.get(p.peerId);
          if (
            existingTile &&
            (existingTile.name !== p.name || existingTile.roleLabel !== p.roleLabel)
          ) {
            remoteTileMapRef.current.set(p.peerId, {
              ...existingTile,
              name: p.name,
              roleLabel: p.roleLabel,
              roleTag: p.roleTag,
            });
            labelsChanged = true;
          }
          if (peer?.open) {
            dialOtherPeer(p.peerId, p);
          }
        });
        if (labelsChanged) {
          setRemoteTiles(Array.from(remoteTileMapRef.current.values()));
        }

        // Legacy fallback when participants array is empty
        const otherPeerId: string | null = data.otherPeerId || null;
        if (participants.length === 0 && otherPeerId && peer?.open && !remoteTileMapRef.current.has(otherPeerId)) {
          dialOtherPeer(otherPeerId);
        }
      } catch {}
    };

    async function startMedia() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('HTTPS_REQUIRED');
        }
        try {
          localStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
            audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          });
        } catch (firstErr: unknown) {
          const name =
            typeof firstErr === 'object' && firstErr !== null && 'name' in firstErr
              ? String(firstErr.name)
              : '';
          if (name === 'OverconstrainedError') {
            localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
          } else if (name === 'NotFoundError' || name === 'NotReadableError') {
            // Try audio-only first, then video-only
            try {
              localStream = await navigator.mediaDevices.getUserMedia({ video: false, audio: true });
              if (!disposed) {
                setVideoEnabled(false);
                setStreamError(
                  name === 'NotReadableError'
                    ? 'আপনার ক্যামেরা অন্য একটি অ্যাপ ব্যবহার করছে। অডিও কলে যুক্ত আছেন।'
                    : 'ক্যামেরা পাওয়া যায়নি। অডিও কলে যুক্ত আছেন।'
                );
              }
            } catch {
              try {
                localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
                if (!disposed) {
                  setAudioEnabled(false);
                  setStreamError('মাইক্রোফোন পাওয়া যায়নি। শুধুমাত্র ভিডিওতে যুক্ত আছেন।');
                }
              } catch {
                throw firstErr;
              }
            }
          } else {
            throw firstErr;
          }
        }
      } catch (err: unknown) {
        const errorName = typeof err === 'object' && err !== null && 'name' in err ? String(err.name) : '';
        const msg = getErrorMessage(err, '');
        if (!disposed) {
          if (msg === 'HTTPS_REQUIRED') {
            setStreamError('মোবাইলে ক্যামেরা/মাইক ব্যবহারের জন্য অবশ্যই HTTPS লাইভ লিংক ব্যবহার করুন।');
          } else if (errorName === 'NotAllowedError' || errorName === 'PermissionDeniedError') {
            setStreamError('ক্যামেরা/মাইক্রোফোন পারমিশন ব্লক করা আছে। ব্রাউজার সেটিংস থেকে Allow দিন।');
          } else if (errorName === 'NotReadableError') {
            setStreamError('ক্যামেরা বা মাইক্রোফোন অন্য কোনো অ্যাপ ব্যবহার করছে। সেটি বন্ধ করে রিলোড দিন।');
          } else {
            setStreamError('ক্যামেরা/মাইক পাওয়া যায়নি — তবে আপনি অপর প্রান্তের ভিডিও দেখতে ও চ্যাট করতে পারবেন।');
          }
          setVideoEnabled(false);
          setAudioEnabled(false);
        }
      }

      if (disposed) {
        localStream?.getTracks().forEach((t) => t.stop());
        return;
      }

      localStreamRef.current = localStream;
      setHasRealVideo(Boolean(localStream?.getVideoTracks().length));
      setHasRealAudio(Boolean(localStream?.getAudioTracks().length));

      // Sync initial Bluetooth or Speakerphone BEFORE creating Peer & outgoing WebRTC stream
      // so the WebRTC sender never binds to a stopped initial audio track.
      const initialAudioTrack = localStream?.getAudioTracks()[0];
      if (initialAudioTrack) {
        initialAudioTrack.onended = () => {
          if (!disposed) {
            void switchAudioRouteRef.current('speaker', undefined, undefined, true, true);
          }
        };
      }
      const { outputs: initOutputs, inputs: initInputs } = await refreshMediaDevices();
      if (disposed) {
        localStream?.getTracks().forEach((t) => t.stop());
        return;
      }
      const initBtOut = pickBluetoothDevice(initOutputs);
      const initBtIn = pickBluetoothDevice(initInputs);
      if (initBtOut || initBtIn) {
        audioRouteRef.current = 'bluetooth';
        setAudioRoute('bluetooth');
        activeBtOutIdRef.current = initBtOut?.deviceId || null;
        activeBtMicIdRef.current = initBtIn?.deviceId || null;
        await switchAudioRouteRef.current('bluetooth', initBtOut?.deviceId, initBtIn?.deviceId, true, true);
      } else {
        const hasAndroidSpeakerphone = initInputs.some((d) => /speakerphone/i.test(d.label));
        if (hasAndroidSpeakerphone) {
          await switchAudioRouteRef.current('speaker', undefined, undefined, true, true);
        }
      }
      if (disposed) {
        localStreamRef.current?.getTracks().forEach((t) => t.stop());
        return;
      }
      localStream = localStreamRef.current;

      if (localVideoRef.current && localStream) {
        localVideoRef.current.srcObject = localStream;
        void localVideoRef.current.play().catch(() => {});
      }

      outgoingStreamRef.current = buildOutgoingWebRtcStream(localStream, dummyCleanupRef);

      try {
        peer = new Peer(sessionPeerId, {
          debug: 0,
          config: {
            iceServers: buildIceServers(),
            iceCandidatePoolSize: 4,
          },
        });
        peerRef.current = peer;

        peer.on('open', () => {
          if (disposed) return;
          peerReadyAt = Date.now();
          setConnectionStatus(
            isDoctor ? 'Waiting for patient to join…' : 'Waiting for doctor to join…'
          );
          void syncSignal(true);
          signalTimer = setInterval(() => {
            void syncSignal(false);
          }, 2500);
        });

        peer.on('connection', bindChatConnection);

        peer.on('disconnected', () => {
          if (disposed) return;
          if (!isConnectedRef.current) {
            setConnectionStatus('Reconnecting signaling server…');
          }
          if (peer && !peer.destroyed) {
            try {
              peer.reconnect();
            } catch {}
          }
        });

        peer.on('call', (incomingCall) => {
          if (disposed) {
            incomingCall.close();
            return;
          }
          const streamToAnswer =
            outgoingStreamRef.current ||
            buildOutgoingWebRtcStream(localStreamRef.current, dummyCleanupRef);
          outgoingStreamRef.current = streamToAnswer;
          incomingCall.answer(streamToAnswer);
          lastDialedPeerIdRef.current = incomingCall.peer;
          const callerMeta = participantsMetaRef.current.find((p) => p.peerId === incomingCall.peer);
          acceptCall(incomingCall, callerMeta);
        });

        peer.on('error', (error) => {
          if (disposed) return;
          if (error.type === 'peer-unavailable') {
            // Other peer went away — clear stale state and poll for their new peerId
            if (!isConnectedRef.current) {
              setConnectionStatus(
                isDoctor ? 'Waiting for patient to join…' : 'Waiting for doctor to join…'
              );
            }
            lastDialedPeerIdRef.current = null;
            return;
          }
          if (!isConnectedRef.current) {
            setConnectionStatus(`Reconnecting (${error.message})…`);
          }
        });
      } catch (error: unknown) {
        setConnectionStatus(
          `Could not start video connection: ${getErrorMessage(error, 'Unknown error')}`
        );
      }
    }

    void startMedia();

    const clearPresenceOnExit = () => {
      fetch(`/api/consult/${appointment.id}/signal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clearPeerId: true }),
        keepalive: true,
      }).catch(() => {});
    };

    window.addEventListener('beforeunload', clearPresenceOnExit);

    const teardown = () => {
      if (disposed) return;
      disposed = true;
      window.removeEventListener('beforeunload', clearPresenceOnExit);
      if (signalTimer) clearInterval(signalTimer);
      if (callTimeout) clearTimeout(callTimeout);
      if (chatTimeout) clearTimeout(chatTimeout);
      closeCurrentCall();
      peerChatsRef.current.forEach((c) => {
        try {
          c.close();
        } catch {}
      });
      peerChatsRef.current.clear();
      chatConnectionRef.current?.close();
      chatConnectionRef.current = null;
      peer?.destroy();
      peerRef.current = null;
      screenStreamRef.current?.getTracks().forEach((track) => {
        track.onended = null;
        track.stop();
      });
      screenStreamRef.current = null;
      reportShareCleanupRef.current?.();
      reportShareCleanupRef.current = null;
      dummyCleanupRef.current?.();
      dummyCleanupRef.current = null;
      localStream?.getTracks().forEach((track) => track.stop());
      localStream = null;
      localStreamRef.current = null;
      outgoingStreamRef.current = null;
      detachVideoStream(remoteVideoRef.current);
      remoteStreamRef.current = null;
      if (localVideoRef.current) localVideoRef.current.srcObject = null;
      clearPresenceOnExit();
    };
    teardownRef.current = teardown;

    return () => {
      teardown();
      teardownRef.current = () => {};
    };
  }, [appointment.id, currentUser.id, currentUser.role, participantRole, reconnectTick, mergeRelayMessages, playRemoteStream, syncOutgoingAudioSender]);

  const handleManualReconnect = () => {
    teardownRef.current();
    setConnected(false);
    setConnectionStatus('Reconnecting camera & video room…');
    latestOtherPeerIdRef.current = null;
    lastDialedPeerIdRef.current = null;
    setReconnectTick((t) => t + 1);
  };

  const flipCamera = async () => {
    if (sharingScreen) return;
    const nextFacing: 'user' | 'environment' = facingMode === 'user' ? 'environment' : 'user';
    const oldVideoTrack = localStreamRef.current?.getVideoTracks()[0];
    const oldDeviceId = oldVideoTrack?.getSettings?.().deviceId;

    let videoInputs: MediaDeviceInfo[] = [];
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      videoInputs = devices.filter((d) => d.kind === 'videoinput');
    } catch {}

    // Pick a different camera deviceId when available (needed on Android Chrome & multi-cam laptops)
    const matchRegex =
      nextFacing === 'environment'
        ? /back|rear|environment|camera 0|camera2 0/i
        : /front|user|selfie|camera 1|camera2 1/i;
    let targetDevice = videoInputs.find(
      (d) => d.deviceId !== oldDeviceId && matchRegex.test(d.label)
    );
    if (!targetDevice && videoInputs.length > 1) {
      const idx = videoInputs.findIndex((d) => d.deviceId === oldDeviceId);
      targetDevice = videoInputs[(idx + 1) % videoInputs.length];
    }

    // Release the active camera BEFORE requesting the opposite lens (mobile HAL requirement)
    if (oldVideoTrack) {
      localStreamRef.current?.removeTrack(oldVideoTrack);
      outgoingStreamRef.current?.removeTrack(oldVideoTrack);
      oldVideoTrack.stop();
    }

    const attempts: MediaTrackConstraints[] = [];
    if (targetDevice?.deviceId) {
      attempts.push({
        deviceId: { exact: targetDevice.deviceId },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      });
    }
    attempts.push({
      facingMode: { exact: nextFacing },
      width: { ideal: 1280 },
      height: { ideal: 720 },
    });
    attempts.push({ facingMode: nextFacing });

    let newStream: MediaStream | null = null;
    for (const constraint of attempts) {
      try {
        newStream = await navigator.mediaDevices.getUserMedia({
          video: constraint,
          audio: false,
        });
        if (newStream.getVideoTracks()[0]) break;
      } catch {}
    }

    if (!newStream || !newStream.getVideoTracks()[0]) {
      // Restore previous camera so user never ends up with a dead feed
      try {
        const restoreConstraint: MediaTrackConstraints | boolean = oldDeviceId
          ? { deviceId: { exact: oldDeviceId } }
          : true;
        newStream = await navigator.mediaDevices.getUserMedia({
          video: restoreConstraint,
          audio: false,
        });
      } catch {}

      const restoredTrack = newStream?.getVideoTracks()[0];
      if (restoredTrack) {
        if (!localStreamRef.current) localStreamRef.current = new MediaStream();
        if (!outgoingStreamRef.current) outgoingStreamRef.current = new MediaStream();
        localStreamRef.current.addTrack(restoredTrack);
        outgoingStreamRef.current.addTrack(restoredTrack);
        restoredTrack.enabled = videoEnabled;
        await syncOutgoingVideoTrack(restoredTrack);
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = localStreamRef.current;
          void localVideoRef.current.play().catch(() => {});
        }
      }

      setStreamError('এই ডিভাইসে দ্বিতীয় ক্যামেরা পাওয়া যায়নি বা ব্রাউজার অ্যাক্সেস দেয়নি।');
      setTimeout(() => setStreamError(''), 3500);
      return;
    }

    const newVideoTrack = newStream.getVideoTracks()[0];
    const existingAudio = localStreamRef.current?.getAudioTracks() || [];
    const refreshedLocal = new MediaStream([newVideoTrack, ...existingAudio]);
    localStreamRef.current = refreshedLocal;

    if (!outgoingStreamRef.current) outgoingStreamRef.current = new MediaStream();
    outgoingStreamRef.current.addTrack(newVideoTrack);
    newVideoTrack.enabled = videoEnabled;

    await syncOutgoingVideoTrack(newVideoTrack);

    if (localVideoRef.current) {
      localVideoRef.current.srcObject = refreshedLocal;
      void localVideoRef.current.play().catch(() => {});
    }
    setHasRealVideo(true);
    setFacingMode(nextFacing);
    void refreshMediaDevices();
  };

  const toggleFullscreen = async () => {
    const next = !isFullscreen;
    setIsFullscreen(next);
    setAudioMenuOpen(false);
    if (!next) setShowFullscreenChat(false);
    try {
      if (next && stageContainerRef.current?.requestFullscreen && !document.fullscreenElement) {
        await stageContainerRef.current.requestFullscreen();
      } else if (!next && document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // CSS fixed fullscreen handles iOS/mobile & restricted browsers smoothly
    }
  };

  const switchAudioRoute = useCallback(
    async (
      target: 'speaker' | 'bluetooth',
      explicitOutputId?: string,
      explicitInputId?: string,
      silent = false,
      forceReacquire = false
    ) => {
      if (audioSwitchInFlightRef.current) return;
      audioSwitchInFlightRef.current = true;
      try {
      audioRouteRef.current = target;
      setAudioRoute(target);
      setAudioMenuOpen(false);
      const { outputs: latestOutputs, inputs: latestInputs } = await refreshMediaDevices();

      // 1. Switch audio playback output (Speaker vs Bluetooth / Headphone) where setSinkId is supported
      const targetOutput = explicitOutputId
        ? latestOutputs.find((d) => d.deviceId === explicitOutputId)
        : target === 'bluetooth'
        ? pickBluetoothDevice(latestOutputs)
        : latestOutputs.find(
            (d) =>
              d.deviceId === 'default' ||
              (/speaker|built-in|realtek|default/i.test(d.label) && !isBluetoothOrHeadsetLabel(d.label))
          ) || latestOutputs[0];

      let sinkApplied = false;
      const videoEl = remoteVideoRef.current as
        | (HTMLVideoElement & { setSinkId?: (sinkId: string) => Promise<void> })
        | null;
      const resolvedSinkId =
        targetOutput?.deviceId || (target === 'speaker' ? 'default' : '');
      if (videoEl && typeof videoEl.setSinkId === 'function' && resolvedSinkId) {
        try {
          await videoEl.setSinkId(resolvedSinkId);
          selectedOutputIdRef.current = resolvedSinkId;
          setSelectedOutputId(resolvedSinkId);
          activeBtOutIdRef.current = target === 'bluetooth' ? resolvedSinkId : null;
          sinkApplied = true;
        } catch {}
      }

      // 2. Switch live WebRTC microphone track (Android Chrome routes SCO/Speakerphone via audioinput!)
      const targetMic = explicitInputId
        ? latestInputs.find((d) => d.deviceId === explicitInputId)
        : target === 'bluetooth'
        ? pickBluetoothDevice(latestInputs)
        : pickSpeakerMic(latestInputs);

      let micSwitched = false;
      if (targetMic?.deviceId || target === 'speaker' || forceReacquire) {
        const currentMic = localStreamRef.current?.getAudioTracks()[0];
        const currentMicId = currentMic?.getSettings?.().deviceId;
        const needsReacquire =
          forceReacquire ||
          !currentMic ||
          currentMic.readyState === 'ended' ||
          (targetMic?.deviceId && targetMic.deviceId !== currentMicId);

        if (needsReacquire) {
          try {
            // Release old audio track before requesting fresh one so Android OS re-triggers SCO/Speakerphone route
            const oldAudioTrack = localStreamRef.current?.getAudioTracks()[0];
            if (oldAudioTrack) {
              oldAudioTrack.onended = null;
              localStreamRef.current?.removeTrack(oldAudioTrack);
              outgoingStreamRef.current?.removeTrack(oldAudioTrack);
              oldAudioTrack.stop();
            }

            let newAudioStream: MediaStream;
            const useExactMic =
              targetMic?.deviceId && targetMic.deviceId !== 'default'
                ? { deviceId: { exact: targetMic.deviceId } }
                : {};
            try {
              newAudioStream = await navigator.mediaDevices.getUserMedia({
                audio: {
                  ...useExactMic,
                  echoCancellation: true,
                  noiseSuppression: true,
                  autoGainControl: true,
                },
                video: false,
              });
            } catch {
              newAudioStream = await navigator.mediaDevices.getUserMedia({
                audio: {
                  echoCancellation: true,
                  noiseSuppression: true,
                  autoGainControl: true,
                },
                video: false,
              });
            }
            const newAudioTrack = newAudioStream.getAudioTracks()[0];
            if (newAudioTrack) {
              newAudioTrack.onended = () => {
                activeBtMicIdRef.current = null;
                void switchAudioRouteRef.current('speaker', undefined, undefined, false, true);
              };
              if (!localStreamRef.current) localStreamRef.current = new MediaStream();
              localStreamRef.current.addTrack(newAudioTrack);
              await syncOutgoingAudioSender();
              setHasRealAudio(true);
              if (targetMic?.deviceId) {
                setSelectedMicId(targetMic.deviceId);
                activeBtMicIdRef.current = target === 'bluetooth' ? targetMic.deviceId : null;
              }
              micSwitched = true;

              // Safety net: if a Bluetooth headset mic connects muted/unusable on this OS (one-way A2DP only),
              // automatically fall back to the OS default mic while keeping Bluetooth headphone playback active.
              if (target === 'bluetooth' && targetMic?.deviceId) {
                setTimeout(() => {
                  const stillUsingThis = localStreamRef.current?.getAudioTracks()[0] === newAudioTrack;
                  if (stillUsingThis && (newAudioTrack.muted || newAudioTrack.readyState !== 'live')) {
                    void (async () => {
                      try {
                        const fallbackStream = await navigator.mediaDevices.getUserMedia({
                          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
                          video: false,
                        });
                        const fbTrack = fallbackStream.getAudioTracks()[0];
                        if (fbTrack && localStreamRef.current) {
                          newAudioTrack.onended = null;
                          localStreamRef.current.removeTrack(newAudioTrack);
                          newAudioTrack.stop();
                          localStreamRef.current.addTrack(fbTrack);
                          await syncOutgoingAudioSender();
                        }
                      } catch {}
                    })();
                  }
                }, 1600);
              }
            }
          } catch {}
        }
      }

      if (videoEl && remoteStreamRef.current) {
        void videoEl.play().catch(() => {});
      }

      if (silent) return;

      const label =
        target === 'bluetooth'
          ? targetMic?.label || targetOutput?.label || 'Bluetooth / Earphone'
          : 'Speaker (Normal)';

      if (target === 'bluetooth') {
        if (sinkApplied || micSwitched) {
          setAudioNotice(`🎧 হেডফোন/Bluetooth অডিও ও মাইক চালু হয়েছে: ${label}`);
        } else {
          setAudioNotice(
            '🎧 Bluetooth/Earphone কানেক্ট থাকলে ফোনের OS অটোমেটিক অডিও ও মাইক হেডফোনে নিয়ে নেবে।'
          );
        }
      } else {
        setAudioNotice(`🔊 স্পিকার মোড চালু হয়েছে (${label})`);
      }
      setTimeout(() => setAudioNotice(''), 3500);
      } finally {
        audioSwitchInFlightRef.current = false;
      }
    },
    [refreshMediaDevices, syncOutgoingAudioSender]
  );

  useEffect(() => {
    switchAudioRouteRef.current = switchAudioRoute;
  }, [switchAudioRoute]);

  const stopAllScreenSharing = async () => {
    const cameraTrack = localStreamRef.current?.getVideoTracks()[0];
    try {
      if (cameraTrack) await syncOutgoingVideoTrack(cameraTrack);
    } catch {
      setStreamError('Could not restore the camera stream.');
      setTimeout(() => setStreamError(''), 3500);
    }
    screenStreamRef.current?.getTracks().forEach((track) => {
      track.onended = null;
      track.stop();
    });
    screenStreamRef.current = null;
    reportShareCleanupRef.current?.();
    reportShareCleanupRef.current = null;
    if (localVideoRef.current) localVideoRef.current.srcObject = localStreamRef.current;
    setSharingScreen(false);
  };

  const handleMobileReportShare = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const call = callRef.current;
    if (!call) {
      setStreamError('অপর প্রান্তের সাথে কল কানেক্ট হওয়ার পর রিপোর্ট শেয়ার কাজ করবে।');
      setTimeout(() => setStreamError(''), 3500);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = async () => {
      try {
        reportShareCleanupRef.current?.();
        const canvas = document.createElement('canvas');
        canvas.width = 1280;
        canvas.height = 720;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          return;
        }

        const drawFrame = () => {
          ctx.fillStyle = '#020617';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          const scale = Math.min(canvas.width / img.width, canvas.height / img.height);
          const w = img.width * scale;
          const h = img.height * scale;
          const x = (canvas.width - w) / 2;
          const y = (canvas.height - h) / 2;
          ctx.drawImage(img, x, y, w, h);
        };
        drawFrame();
        const timer = setInterval(drawFrame, 500);
        const canvasStream = canvas.captureStream(10);
        const shareTrack = canvasStream.getVideoTracks()[0];
        if (!shareTrack) {
          clearInterval(timer);
          URL.revokeObjectURL(objectUrl);
          return;
        }
        await syncOutgoingVideoTrack(shareTrack);
        screenStreamRef.current = canvasStream;
        if (localVideoRef.current) localVideoRef.current.srcObject = canvasStream;
        setSharingScreen(true);
        setAudioNotice('📄 রিপোর্ট / ছবি লাইভ ভিডিওতে শেয়ার হচ্ছে (বন্ধ করতে বাটনে আবার চাপুন)');
        setTimeout(() => setAudioNotice(''), 3500);

        reportShareCleanupRef.current = () => {
          clearInterval(timer);
          shareTrack.stop();
          URL.revokeObjectURL(objectUrl);
        };
      } catch {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
    };
    img.src = objectUrl;
  };

  const toggleScreenShare = async () => {
    const call = callRef.current;
    if (!call) {
      setStreamError('অপর প্রান্তের সাথে কল কানেক্ট হওয়ার পর স্ক্রিন শেয়ার কাজ করবে।');
      setTimeout(() => setStreamError(''), 3500);
      return;
    }
    if (sharingScreen) {
      await stopAllScreenSharing();
      return;
    }
    if (!canShareScreen) {
      // Mobile browsers block OS getDisplayMedia — let users stream any report/photo cleanly onto the call
      reportShareInputRef.current?.click();
      return;
    }
    const sender = call.peerConnection?.getSenders().find((item) => item.track?.kind === 'video');
    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      if (callRef.current !== call) {
        screenStream.getTracks().forEach((track) => track.stop());
        return;
      }
      const screenTrack = screenStream.getVideoTracks()[0];
      if (!sender && peerCallsRef.current.size === 0) throw new Error('No outgoing video track is available to share.');
      await syncOutgoingVideoTrack(screenTrack);
      screenStreamRef.current = screenStream;
      if (localVideoRef.current) localVideoRef.current.srcObject = screenStream;
      setSharingScreen(true);
      screenTrack.onended = () => {
        void stopAllScreenSharing();
      };
    } catch (error: unknown) {
      const name =
        typeof error === 'object' && error !== null && 'name' in error ? String(error.name) : '';
      setStreamError(
        name === 'NotAllowedError'
          ? 'স্ক্রিন শেয়ার ক্যান্সেল বা অনুমতি দেওয়া হয়নি।'
          : getErrorMessage(error, 'Screen sharing could not be started.')
      );
      setTimeout(() => setStreamError(''), 4000);
    }
  };

  const toggleVideo = () => {
    if (localStreamRef.current && hasRealVideo) {
      const next = !videoEnabled;
      localStreamRef.current.getVideoTracks().forEach((track) => {
        track.enabled = next;
      });
      setVideoEnabled(next);
    }
  };

  const toggleAudio = () => {
    if (localStreamRef.current && hasRealAudio) {
      const next = !audioEnabled;
      localStreamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = next;
      });
      setAudioEnabled(next);
    }
  };

  const handleEndCall = () => {
    teardownRef.current();
    setCallEnded(true);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    const myDisplayName =
      effectiveRole === 'RELATIVE'
        ? `${currentUser.name} (Relative)`
        : effectiveRole === 'SPECIALIST'
          ? `Dr. ${currentUser.name.replace(/^Dr\.\s*/i, '')} (Specialist)`
          : currentUser.name;

    const newMsg: ChatMessage = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderName: myDisplayName,
      senderRole: currentUser.role,
      text: inputText.trim(),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, newMsg]);
    setInputText('');

    // Send over all open P2P DataChannels
    const sentPeers = new Set<DataConnection>();
    if (chatConnectionRef.current?.open) {
      sentPeers.add(chatConnectionRef.current);
      try {
        chatConnectionRef.current.send(newMsg);
      } catch {}
    }
    peerChatsRef.current.forEach((conn) => {
      if (conn.open && !sentPeers.has(conn)) {
        try {
          conn.send(newMsg);
        } catch {}
      }
    });

    // Also persist to DB relay so mobile reloads / cross-NAT chat never drops a message
    try {
      await fetch(`/api/consult/${appointment.id}/signal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: newMsg }),
      });
    } catch {}
  };

  const isDoctor = currentUser.role === 'DOCTOR';
  const effectiveRole: ConsultParticipantRole =
    participantRole || (isDoctor ? 'DOCTOR' : 'PATIENT');
  const canInviteOthers = effectiveRole === 'DOCTOR' || effectiveRole === 'PATIENT';
  const inviteMode = effectiveRole === 'DOCTOR' ? 'specialist' : 'relative';

  const loadInviteData = useCallback(
    async (queryText: string) => {
      if (!canInviteOthers) return;
      setInviteLoading(true);
      setInviteError('');
      try {
        const qs = new URLSearchParams({ mode: inviteMode });
        if (queryText.trim()) qs.set('search', queryText.trim());
        const res = await fetch(
          `/api/consult/${encodeURIComponent(appointment.id)}/invite?${qs.toString()}`,
          { cache: 'no-store' }
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not load candidates.');
        if (Array.isArray(data.guests)) setInvitedGuests(data.guests);
        if (Array.isArray(data.candidates)) setInviteCandidates(data.candidates);
      } catch (err) {
        setInviteError(err instanceof Error ? err.message : 'Unable to search.');
      } finally {
        setInviteLoading(false);
      }
    },
    [appointment.id, canInviteOthers, inviteMode]
  );

  const openInviteModal = () => {
    setInviteModalOpen(true);
    setInviteError('');
    setInviteSuccess('');
    setInviteSearch('');
    void loadInviteData('');
  };

  const handleSendInvite = async (payload: { targetUserId?: string; targetEmail?: string }) => {
    setInviteBusyId(payload.targetUserId || payload.targetEmail || 'email');
    setInviteError('');
    setInviteSuccess('');
    try {
      const res = await fetch(`/api/consult/${encodeURIComponent(appointment.id)}/invite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not send invite.');
      if (Array.isArray(data.guests)) setInvitedGuests(data.guests);
      setInviteSuccess(data.message || 'Invitation sent!');
      setInviteSearch('');
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : 'Failed to invite participant.');
    } finally {
      setInviteBusyId(null);
    }
  };

  const handleRemoveInvite = async (guestUserId: string) => {
    setInviteBusyId(guestUserId);
    setInviteError('');
    try {
      const res = await fetch(
        `/api/consult/${encodeURIComponent(appointment.id)}/invite?guestUserId=${encodeURIComponent(guestUserId)}`,
        { method: 'DELETE' }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not remove guest.');
      if (Array.isArray(data.guests)) setInvitedGuests(data.guests);
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : 'Could not remove guest.');
    } finally {
      setInviteBusyId(null);
    }
  };

  const handleCopyInviteLink = async () => {
    if (typeof window === 'undefined') return;
    const url = `${window.location.origin}/consult/${appointment.id}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {}
  };

  const otherPartyName = isDoctor
    ? appointment.familyMember
      ? `${appointment.familyMember.name} (${appointment.familyMember.relationship})`
      : appointment.patient?.name || 'Patient'
    : appointment.doctor?.user?.name || 'Consultant Doctor';

  if (callEnded) {
    return (
      <div className="glass-card rounded-2xl p-8 border border-white/10 text-center max-w-lg mx-auto my-12">
        <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto mb-4">
          <PhoneOff className="w-8 h-8" />
        </div>
        <h3 className="text-xl font-bold text-white mb-2">Teleconsultation Finished</h3>
        <p className="text-xs text-slate-400 mb-6">
          Thank you for using AuraHealth Telemedicine. Duration: {formatDuration(callSeconds)}.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          {isDoctor ? (
            <Link
              href={`/prescriptions/create?appointmentId=${appointment.id}&patientId=${appointment.patientId}`}
              prefetch={true}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-all active:scale-95 cursor-pointer shadow-lg shadow-emerald-500/20"
            >
              Issue E-Prescription Now
            </Link>
          ) : (
            <Link
              href="/prescriptions"
              prefetch={true}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs font-bold bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-all active:scale-95 cursor-pointer"
            >
              View Prescriptions in Vault
            </Link>
          )}

          <Link
            href="/dashboard"
            prefetch={true}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-medium text-slate-300 hover:bg-white/10 transition-all active:scale-95 cursor-pointer"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-[9999] bg-slate-950 flex flex-col overflow-hidden'
          : 'glass-card rounded-2xl p-3 sm:p-6 border border-white/10'
      }
    >
      {/* Consultation Bar (Hidden in Fullscreen for edge-to-edge video) */}
      {!isFullscreen && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 sm:pb-4 border-b border-white/10 mb-4">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`p-2 rounded-xl shrink-0 ${
              connected
                ? 'bg-emerald-500/20 text-emerald-400'
                : 'bg-cyan-500/20 text-cyan-400 animate-pulse'
            }`}
          >
            <Wifi className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-white truncate">
                Live Consultation with {otherPartyName}
              </h3>
              <span
                className={`px-2 py-0.5 text-[10px] font-bold rounded-full border ${
                  connected
                    ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                    : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30'
                }`}
              >
                {connectionStatus}
              </span>
              {connected && (
                <span className="px-2 py-0.5 text-[10px] font-mono font-bold rounded-full bg-white/10 text-slate-200 inline-flex items-center gap-1">
                  <Clock className="w-3 h-3 text-emerald-400" />
                  {formatDuration(callSeconds)}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400 truncate">
              Room ID: {appointment.meetingRoomId || appointment.id} • Slot: {appointment.timeSlot}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {canInviteOthers && (
            <button
              type="button"
              onClick={openInviteModal}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/35 transition-all active:scale-95 cursor-pointer"
              title={
                effectiveRole === 'DOCTOR'
                  ? 'Invite a Senior Specialist Doctor into this call'
                  : 'Invite a Relative / Family Account into this call'
              }
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{effectiveRole === 'DOCTOR' ? '+ Specialist' : '+ Relative'}</span>
              {invitedGuests.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-extrabold">
                  {invitedGuests.length}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={handleManualReconnect}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/5 hover:bg-white/15 text-slate-300 border border-white/10 transition-all active:scale-95 cursor-pointer"
            title="Reconnect video call"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reconnect</span>
          </button>

          <button
            type="button"
            onClick={() => chatContainerRef.current?.scrollIntoView({ behavior: 'smooth' })}
            className="lg:hidden flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 active:scale-95 cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Chat ({Math.max(0, messages.length - 1)})</span>
          </button>

          {effectiveRole === 'DOCTOR' && (
            <Link
              href={`/prescriptions/create?appointmentId=${appointment.id}&patientId=${appointment.patientId}`}
              prefetch={true}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 hover:bg-cyan-500/30 transition-all active:scale-95 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Open Prescription Builder</span>
            </Link>
          )}
        </div>
      </div>
      )}

      {!isFullscreen && streamError && (
        <div className="p-3 mb-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
          <span>{streamError}</span>
        </div>
      )}

      {!isFullscreen && audioNotice && (
        <div className="p-3 mb-4 rounded-xl bg-cyan-500/10 border border-cyan-500/25 text-xs text-cyan-200 flex items-center gap-2">
          <Headphones className="w-4 h-4 shrink-0 text-cyan-400" />
          <span>{audioNotice}</span>
        </div>
      )}

      {/* Main Video & Chat Grid */}
      <div className={isFullscreen ? 'flex-1 flex flex-col min-h-0 relative' : 'grid grid-cols-1 lg:grid-cols-12 gap-4'}>
        {/* Video Feeds Area (Normal & Unified Fullscreen Container) */}
        <div
          ref={stageContainerRef}
          className={
            isFullscreen
              ? 'keep-dark flex-1 w-full h-full bg-slate-950 flex flex-col justify-between overflow-hidden relative'
              : 'keep-dark lg:col-span-8 flex flex-col gap-3 sm:gap-4'
          }
        >
          <div
            className={
              isFullscreen
                ? 'relative flex-1 w-full h-full bg-slate-950 overflow-hidden flex items-center justify-center'
                : `relative ${remoteTiles.length >= 2 ? 'min-h-[420px] sm:aspect-video' : 'aspect-[3/4] sm:aspect-video min-h-[340px] max-h-[68vh] sm:max-h-none'} w-full rounded-2xl bg-slate-950 overflow-hidden border border-white/10 flex items-center justify-center`
            }
          >
            <div
              className={
                remoteTiles.length >= 2
                  ? `absolute inset-0 grid grid-cols-2 grid-rows-2 gap-1.5 sm:gap-2 p-2 bg-slate-950 ${
                      isFullscreen ? 'pt-14 pb-20 sm:pt-16 sm:pb-24' : ''
                    }`
                  : 'absolute inset-0'
              }
            >
              <div
                className={
                  remoteTiles.length >= 2
                    ? 'relative w-full h-full min-h-[130px] overflow-hidden rounded-2xl border border-white/15 bg-slate-900'
                    : 'relative w-full h-full overflow-hidden'
                }
              >
                <video
                  ref={remoteVideoRef}
                  autoPlay
                  playsInline
                  className="absolute inset-0 w-full h-full object-cover"
                />
                {remoteTiles[0] && (
                  <div className="absolute bottom-2 left-2 right-2 z-10 flex items-end justify-between pointer-events-none">
                    <div className="px-2 py-1 rounded-lg bg-black/75 backdrop-blur-md border border-white/10 text-left max-w-full">
                      <div className="text-[11px] font-bold text-white leading-tight truncate">{remoteTiles[0].name}</div>
                      <div className="text-[9px] font-semibold text-emerald-300 truncate">{remoteTiles[0].roleLabel}</div>
                    </div>
                  </div>
                )}
              </div>

              {remoteTiles.slice(1).map((tile) => (
                <ExtraRemoteVideo key={tile.peerId} tile={tile} sinkId={selectedOutputId} />
              ))}

              {/* Local Video: 4th Corner Grid Tile in Multi-Party (3-4+ people), Floating PiP in 1-to-1 */}
              <div
                className={
                  remoteTiles.length >= 2
                    ? `relative w-full h-full min-h-[130px] rounded-2xl overflow-hidden border-2 border-emerald-500/60 bg-slate-900 ${
                        remoteTiles.length === 2 ? 'col-span-2' : ''
                      }`
                    : `absolute ${
                        isFullscreen
                          ? 'bottom-24 right-3 sm:bottom-24 sm:right-6 w-28 sm:w-48'
                          : 'bottom-3 right-3 sm:bottom-4 sm:right-4 w-24 sm:w-44'
                      } aspect-[3/4] sm:aspect-video rounded-xl overflow-hidden border-2 border-emerald-500/60 bg-slate-900 shadow-2xl z-20`
                }
              >
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-cover ${
                    facingMode === 'user' && !sharingScreen ? 'scale-x-[-1]' : ''
                  }`}
                />
                {(!videoEnabled || !hasRealVideo) && (
                  <div className="absolute inset-0 bg-slate-900 flex flex-col items-center justify-center gap-1 text-[10px] text-slate-400 font-semibold">
                    <VideoOff className="w-4 h-4 text-slate-500" />
                    <span>Camera Off</span>
                  </div>
                )}
                {hasRealVideo && !sharingScreen && (
                  <button
                    type="button"
                    onClick={flipCamera}
                    className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/65 hover:bg-black/85 border border-white/15 text-white flex items-center justify-center transition-all active:scale-95 cursor-pointer"
                    title="Switch Front / Back Camera"
                  >
                    <SwitchCamera className="w-3.5 h-3.5" />
                  </button>
                )}
                <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-black/75 border border-white/10 text-[10px] font-bold text-white">
                  You ({effectiveRole === 'DOCTOR' ? 'Doctor' : effectiveRole === 'SPECIALIST' ? 'Specialist' : effectiveRole === 'RELATIVE' ? 'Relative' : 'Patient'})
                </div>
              </div>
            </div>

            {/* Top Floating Overlay inside Video Stage (Exit/Enter Fullscreen + Live Info) */}
            <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
              <button
                type="button"
                onClick={toggleFullscreen}
                className="pointer-events-auto w-9 h-9 rounded-full bg-black/55 hover:bg-black/75 border border-white/15 backdrop-blur-md text-white flex items-center justify-center transition-all active:scale-95 cursor-pointer shadow-lg"
                title={isFullscreen ? 'Exit Full Screen' : 'Full Screen'}
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>

              {isFullscreen && (
                <div className="px-3 py-1 rounded-full bg-black/50 border border-white/10 backdrop-blur-md text-center">
                  <div className="text-xs font-bold text-white leading-tight">{otherPartyName}</div>
                  <div className="text-[10px] font-mono text-emerald-300">
                    {connected ? formatDuration(callSeconds) : connectionStatus}
                  </div>
                </div>
              )}

              {isFullscreen ? (
                <button
                  type="button"
                  onClick={() => setShowFullscreenChat((v) => !v)}
                  className="pointer-events-auto relative w-9 h-9 rounded-full bg-black/55 hover:bg-black/75 border border-white/15 backdrop-blur-md text-white flex items-center justify-center transition-all active:scale-95 cursor-pointer shadow-lg"
                  title="Toggle Live Chat"
                >
                  <MessageSquare className="w-4 h-4" />
                  {messages.length > 1 && (
                    <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-emerald-500 text-slate-950 text-[9px] font-extrabold flex items-center justify-center">
                      {messages.length - 1}
                    </span>
                  )}
                </button>
              ) : (
                <div />
              )}
            </div>

            {isFullscreen && (audioNotice || streamError) && (
              <div className="absolute top-14 left-1/2 -translate-x-1/2 z-30 px-3 py-1.5 rounded-full bg-slate-900/90 border border-cyan-500/40 text-[11px] text-cyan-200 shadow-xl backdrop-blur-md max-w-[90vw] text-center">
                {audioNotice || streamError}
              </div>
            )}

            {!connected && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-tr from-slate-950 via-slate-900 to-slate-950 px-4 text-center">
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-gradient-to-tr from-emerald-500/20 to-cyan-500/20 border-2 border-emerald-400/40 flex items-center justify-center text-emerald-400 mb-3 animate-pulse">
                  <User className="w-10 h-10 sm:w-12 sm:h-12" />
                </div>
                <span className="text-sm font-bold text-white">{otherPartyName}</span>
                <span className="text-xs text-emerald-400 flex items-center gap-1.5 mt-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  {connectionStatus}
                </span>
                <p className="text-[11px] text-slate-400 mt-2 max-w-xs">
                  অপর প্রান্ত জয়েন করা মাত্রই স্বয়ংক্রিয়ভাবে ভিডিও যুক্ত হয়ে যাবে।
                </p>
              </div>
            )}

            {/* Fullscreen Slide-In Chat Drawer */}
            {isFullscreen && showFullscreenChat && (
              <div className="absolute top-14 right-3 bottom-24 w-[min(92vw,340px)] z-30 rounded-2xl bg-slate-950/90 backdrop-blur-xl border border-white/15 flex flex-col overflow-hidden shadow-2xl">
                <div className="p-3 border-b border-white/10 flex items-center justify-between text-xs font-bold text-white">
                  <span className="flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-emerald-400" />
                    Consultation Chat
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowFullscreenChat(false)}
                    className="p-1 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex-1 p-3 overflow-y-auto space-y-2.5">
                  {messages.map((m) => {
                    const isMe = m.senderName === currentUser.name && m.senderRole !== 'BOT';
                    return (
                      <div key={m.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                        <span className="text-[10px] text-slate-400 mb-0.5">
                          {m.senderName} • {m.time}
                        </span>
                        <div
                          className={`max-w-[85%] px-3 py-1.5 rounded-2xl text-xs ${
                            isMe
                              ? 'bg-emerald-500 text-slate-950 font-medium rounded-br-none'
                              : m.senderRole === 'BOT'
                              ? 'bg-white/5 text-slate-400 text-[11px]'
                              : 'bg-slate-800 text-white rounded-bl-none'
                          }`}
                        >
                          {m.text}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <form onSubmit={handleSendMessage} className="p-2 border-t border-white/10 flex gap-2">
                  <input
                    type="text"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    maxLength={2000}
                    placeholder={`Message ${isDoctor ? 'patient' : 'doctor'}...`}
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white text-xs focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    type="submit"
                    className="p-2 rounded-xl bg-emerald-500 text-slate-950 hover:bg-emerald-400 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* Call Controls Bar (Floating Capsule in Fullscreen, Card Bar in Normal View) */}
          <div
            className={
              isFullscreen
                ? 'absolute bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 sm:py-2 max-w-[96vw] rounded-full bg-slate-900/90 backdrop-blur-xl border border-white/15 shadow-2xl'
                : 'relative flex flex-wrap items-center justify-center gap-2 sm:gap-3 p-2.5 sm:p-3 rounded-2xl bg-slate-950/80 border border-white/10'
            }
          >
            {/* Speaker / Bluetooth Audio Route Popover Button */}
            <div className="relative">
              {audioMenuOpen && (
                <div className="absolute bottom-14 left-0 sm:left-1/2 sm:-translate-x-1/2 z-40 w-56 rounded-2xl bg-slate-900/95 backdrop-blur-xl border border-white/15 shadow-2xl p-1.5 space-y-1">
                  <button
                    type="button"
                    onClick={() => void switchAudioRoute('speaker')}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                      audioRoute === 'speaker'
                        ? 'bg-white/10 text-white'
                        : 'text-slate-300 hover:bg-white/5'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Volume2 className="w-4 h-4 text-slate-200" />
                      <span>Speaker</span>
                    </span>
                    {audioRoute === 'speaker' && <Check className="w-4 h-4 text-emerald-400" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => void switchAudioRoute('bluetooth')}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                      audioRoute === 'bluetooth'
                        ? 'bg-white/10 text-white'
                        : 'text-slate-300 hover:bg-white/5'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Bluetooth className="w-4 h-4 text-cyan-400 shrink-0" />
                      <span className="truncate">Bluetooth / Earphone</span>
                    </span>
                    {audioRoute === 'bluetooth' && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                  </button>

                  {audioDevices.inputs.filter((d) => isBluetoothOrHeadsetLabel(d.label)).length > 0 && (
                    <div className="pt-1 mt-1 border-t border-white/10">
                      <div className="px-3 py-1 text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                        Connected Headsets
                      </div>
                      {audioDevices.inputs
                        .filter((d) => isBluetoothOrHeadsetLabel(d.label))
                        .map((dev) => (
                          <button
                            key={dev.deviceId}
                            type="button"
                            onClick={() => {
                              const matchingOut = audioDevices.outputs.find((o) =>
                                o.label && dev.label && o.label.toLowerCase().includes(dev.label.toLowerCase().slice(0, 8))
                              );
                              void switchAudioRoute('bluetooth', matchingOut?.deviceId, dev.deviceId);
                            }}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-[11px] text-cyan-300 hover:bg-white/5 transition-colors cursor-pointer"
                          >
                            <span className="flex items-center gap-2 truncate">
                              <Headphones className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{dev.label}</span>
                            </span>
                            {(selectedMicId === dev.deviceId || selectedOutputId === dev.deviceId) && (
                              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            )}
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  void refreshMediaDevices();
                  setAudioMenuOpen((v) => !v);
                }}
                className={`p-3 ${isFullscreen ? 'rounded-full' : 'rounded-xl'} transition-all active:scale-95 cursor-pointer ${
                  audioRoute === 'bluetooth'
                    ? 'bg-white text-slate-950 shadow-md'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
                title="Switch Speaker / Bluetooth Headphone"
              >
                {audioRoute === 'bluetooth' ? (
                  <Bluetooth className="w-5 h-5" />
                ) : (
                  <Volume2 className="w-5 h-5" />
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={toggleVideo}
              disabled={!hasRealVideo}
              className={`p-3 ${isFullscreen ? 'rounded-full' : 'rounded-xl'} transition-all active:scale-95 cursor-pointer disabled:opacity-40 ${
                videoEnabled && hasRealVideo
                  ? 'bg-white/10 text-white hover:bg-white/20'
                  : 'bg-red-500/20 text-red-400 border border-red-500/40'
              }`}
              title={videoEnabled ? 'Turn Off Camera' : 'Turn On Camera'}
            >
              {videoEnabled && hasRealVideo ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={toggleAudio}
              disabled={!hasRealAudio}
              className={`p-3 ${isFullscreen ? 'rounded-full' : 'rounded-xl'} transition-all active:scale-95 cursor-pointer disabled:opacity-40 ${
                audioEnabled && hasRealAudio
                  ? 'bg-white/10 text-white hover:bg-white/20'
                  : 'bg-red-500/20 text-red-400 border border-red-500/40'
              }`}
              title={audioEnabled ? 'Mute Mic' : 'Unmute Mic'}
            >
              {audioEnabled && hasRealAudio ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={flipCamera}
              disabled={!hasRealVideo || sharingScreen}
              className={`p-3 ${isFullscreen ? 'rounded-full' : 'rounded-xl'} bg-white/10 text-white hover:bg-white/20 disabled:opacity-40 transition-all active:scale-95 cursor-pointer`}
              title="Switch Front / Back Camera"
            >
              <SwitchCamera className="w-5 h-5" />
            </button>

            <input
              ref={reportShareInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleMobileReportShare}
            />

            <button
              type="button"
              onClick={() => void toggleScreenShare()}
              disabled={!connected}
              className={`p-3 ${isFullscreen ? 'rounded-full' : 'rounded-xl'} transition-all active:scale-95 cursor-pointer disabled:opacity-40 ${
                sharingScreen
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
              title={
                sharingScreen
                  ? 'Stop sharing'
                  : canShareScreen
                  ? 'Share screen'
                  : 'Share Medical Report / Photo'
              }
            >
              {sharingScreen ? <MonitorOff className="w-5 h-5" /> : <MonitorUp className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              className={`p-3 ${isFullscreen ? 'rounded-full' : 'rounded-xl'} bg-white/10 text-white hover:bg-white/20 transition-all active:scale-95 cursor-pointer`}
              title={isFullscreen ? 'Exit Full Screen' : 'Full Screen Video'}
            >
              {isFullscreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
            </button>

            {canInviteOthers && (
              <button
                type="button"
                onClick={openInviteModal}
                className={`p-3 ${isFullscreen ? 'rounded-full' : 'rounded-xl'} bg-emerald-500/20 text-emerald-300 border border-emerald-500/35 hover:bg-emerald-500/30 transition-all active:scale-95 cursor-pointer`}
                title={effectiveRole === 'DOCTOR' ? 'Add Senior Specialist Doctor' : 'Add Relative'}
              >
                <UserPlus className="w-5 h-5" />
              </button>
            )}

            <button
              type="button"
              onClick={handleEndCall}
              className={`${
                isFullscreen ? 'p-3 rounded-full' : 'px-4 sm:px-6 py-3 rounded-xl'
              } bg-red-600 hover:bg-red-500 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-red-600/30 transition-all active:scale-95 cursor-pointer`}
              title="Leave Consultation"
            >
              <PhoneOff className={isFullscreen ? 'w-5 h-5' : 'w-4 h-4'} />
              {!isFullscreen && <span>Leave</span>}
            </button>
          </div>
        </div>

        {/* Live Consultation Chat Panel */}
        {!isFullscreen && (
        <div
          ref={chatContainerRef}
          className="lg:col-span-4 flex flex-col h-[340px] lg:h-[520px] rounded-2xl bg-slate-950/70 border border-white/10 overflow-hidden"
        >
          <div className="p-3 border-b border-white/10 flex items-center gap-2 text-xs font-bold text-slate-300">
            <MessageSquare className="w-4 h-4 text-emerald-400" />
            <span>Consultation Live Chat</span>
            <span className="ml-auto text-[10px] font-medium text-emerald-400">{chatStatus}</span>
          </div>

          {/* Messages Scroller */}
          <div className="flex-1 p-3 overflow-y-auto space-y-3">
            {messages.map((m) => {
              const myDisplayName =
                effectiveRole === 'RELATIVE'
                  ? `${currentUser.name} (Relative)`
                  : effectiveRole === 'SPECIALIST'
                    ? `Dr. ${currentUser.name.replace(/^Dr\.\s*/i, '')} (Specialist)`
                    : currentUser.name;
              const isMe = (m.senderName === myDisplayName || m.senderName === currentUser.name) && m.senderRole !== 'BOT';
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
            <div ref={messagesEndRef} />
          </div>

          {/* Chat Input */}
          <form onSubmit={handleSendMessage} className="p-2 border-t border-white/10 flex gap-2">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              maxLength={2000}
              placeholder={`Message ${isDoctor ? 'patient' : 'doctor'}...`}
              className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-white text-xs focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              className="p-2.5 rounded-xl bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-colors active:scale-95 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
        )}
      </div>

      {/* Invite Relative (Patient) or Senior Specialist (Doctor) Modal */}
      {inviteModalOpen && (
        <div
          onClick={() => setInviteModalOpen(false)}
          className="fixed inset-0 z-[10000] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[86dvh] flex flex-col rounded-3xl glass-card border border-white/20 bg-slate-900 shadow-2xl overflow-hidden"
          >
            <div className="shrink-0 flex items-center justify-between px-5 py-4 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400">
                  {effectiveRole === 'DOCTOR' ? <Stethoscope className="w-4 h-4" /> : <Users className="w-4 h-4" />}
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-white">
                    {effectiveRole === 'DOCTOR'
                      ? 'Add Senior Specialist Doctor'
                      : 'Invite Relative to Video Call'}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {effectiveRole === 'DOCTOR'
                      ? 'সিনিয়র স্পেশালিস্ট ডাক্তার সরাসরি এই লাইভ কলে যুক্ত হবেন'
                      : 'আপনার আত্মীয় নিজের মোবাইল/অ্যাকাউন্ট থেকে এই কলে জয়েন করতে পারবেন'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInviteModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
              {inviteError && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-300">
                  {inviteError}
                </div>
              )}
              {inviteSuccess && (
                <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-300">
                  {inviteSuccess}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void loadInviteData(inviteSearch);
                }}
                className="flex gap-2"
              >
                <div className="flex-1 relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={inviteSearch}
                    onChange={(e) => {
                      const val = e.target.value;
                      setInviteSearch(val);
                      if (effectiveRole === 'DOCTOR' || val.trim().length >= 2 || val.trim().length === 0) {
                        void loadInviteData(val);
                      }
                    }}
                    placeholder={
                      effectiveRole === 'DOCTOR'
                        ? 'Search specialist name, department (Cardiology...)'
                        : 'Relative name, email, or phone...'
                    }
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                {effectiveRole === 'PATIENT' && inviteSearch.includes('@') && (
                  <button
                    type="button"
                    disabled={inviteBusyId !== null}
                    onClick={() => void handleSendInvite({ targetEmail: inviteSearch.trim() })}
                    className="px-3 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold hover:bg-emerald-400 cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    Invite Email
                  </button>
                )}
              </form>

              <div className="space-y-2">
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  {effectiveRole === 'DOCTOR' ? 'Verified Specialists' : 'Matching Patient Accounts'}
                </div>
                {inviteLoading ? (
                  <p className="text-xs text-slate-400 py-2">Searching accounts…</p>
                ) : inviteCandidates.length === 0 ? (
                  <p className="text-xs text-slate-400 py-2">
                    {effectiveRole === 'PATIENT'
                      ? 'আত্মীয়ের অ্যাকাউন্ট খুঁজতে তার নাম, ইমেইল বা ফোন নম্বরের অন্তত ২ অক্ষর লিখুন।'
                      : 'No verified specialist matched your search.'}
                  </p>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {inviteCandidates.map((cand) => {
                      const alreadyInvited = invitedGuests.some((g) => g.userId === cand.userId);
                      return (
                        <div
                          key={cand.userId}
                          className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">
                              {cand.roleTag === 'SPECIALIST' ? `Dr. ${cand.name.replace(/^Dr\.\s*/i, '')}` : cand.name}
                            </p>
                            <p className="text-[11px] text-slate-400 truncate">{cand.subtitle}</p>
                          </div>
                          <button
                            type="button"
                            disabled={alreadyInvited || inviteBusyId === cand.userId}
                            onClick={() => void handleSendInvite({ targetUserId: cand.userId })}
                            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold shrink-0 cursor-pointer ${
                              alreadyInvited
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 cursor-default'
                                : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                            }`}
                          >
                            {alreadyInvited ? 'Invited' : inviteBusyId === cand.userId ? 'Adding...' : 'Add to Call'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {invitedGuests.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-white/10">
                  <div className="text-[11px] font-bold text-cyan-300 uppercase tracking-wider">
                    Invited in This Consultation ({invitedGuests.length})
                  </div>
                  <div className="space-y-1.5">
                    {invitedGuests.map((g) => {
                      const inCall = Boolean(g.peerId && remoteTiles.some((t) => t.userId === g.userId));
                      return (
                        <div
                          key={g.userId}
                          className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/25 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">
                              {g.roleTag === 'SPECIALIST' ? `Dr. ${g.guestName.replace(/^Dr\.\s*/i, '')}` : g.guestName}
                            </p>
                            <p className="text-[10px] text-cyan-200 truncate">
                              {g.specialtyLabel} · {inCall ? '🟢 Connected in Call' : '⏳ Waiting to join'}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={inviteBusyId === g.userId}
                            onClick={() => void handleRemoveInvite(g.userId)}
                            className="p-1.5 rounded-lg text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                            title="Remove invite"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="shrink-0 px-5 py-3.5 border-t border-white/10 bg-slate-950/70 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => void handleCopyInviteLink()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/15 text-cyan-300 border border-white/15 cursor-pointer"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedLink ? 'Call Link Copied!' : 'Copy Call Link'}</span>
              </button>
              <button
                type="button"
                onClick={() => setInviteModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
