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

export default function VideoConsultation({ appointment, currentUser }: Props) {
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [hasRealVideo, setHasRealVideo] = useState(false);
  const [hasRealAudio, setHasRealAudio] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [callEnded, setCallEnded] = useState(false);
  const [streamError, setStreamError] = useState<string>('');
  const [connectionStatus, setConnectionStatus] = useState('Requesting camera and microphone…');
  const [connected, setConnected] = useState(false);
  const [needsUserPlay, setNeedsUserPlay] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const [sharingScreen, setSharingScreen] = useState(false);
  const [canShareScreen, setCanShareScreen] = useState(false);
  const [chatStatus, setChatStatus] = useState('Connecting chat…');
  const [reconnectTick, setReconnectTick] = useState(0);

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
  const screenStreamRef = useRef<MediaStream | null>(null);
  const chatConnectionRef = useRef<DataConnection | null>(null);
  const teardownRef = useRef<() => void>(() => {});
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const latestOtherPeerIdRef = useRef<string | null>(null);
  const lastDialedPeerIdRef = useRef<string | null>(null);
  const isConnectedRef = useRef(false);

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

  const playRemoteStream = useCallback(async (stream: MediaStream) => {
    remoteStreamRef.current = stream;
    const videoEl = remoteVideoRef.current;
    if (!videoEl) return;
    videoEl.srcObject = stream;
    videoEl.muted = false;
    try {
      await videoEl.play();
      setNeedsUserPlay(false);
    } catch {
      // Mobile Safari / Chrome autoplay policy may require explicit tap for unmuted video
      setNeedsUserPlay(true);
    }
  }, []);

  useEffect(() => {
    let localStream: MediaStream | null = null;
    let peer: Peer | null = null;
    let signalTimer: ReturnType<typeof setInterval> | null = null;
    let callTimeout: ReturnType<typeof setTimeout> | null = null;
    let chatTimeout: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;

    const isDoctor = currentUser.role === 'DOCTOR';
    const sessionPeerId = `aura-${appointment.id}-${isDoctor ? 'doc' : 'pat'}-${Math.random()
      .toString(36)
      .slice(2, 8)}`;

    let peerReadyAt = 0;
    let callAttemptedAt = 0;

    const closeCurrentCall = () => {
      if (callTimeout) {
        clearTimeout(callTimeout);
        callTimeout = null;
      }
      if (callRef.current) {
        try {
          callRef.current.close();
        } catch {}
        callRef.current = null;
      }
    };

    const bindChatConnection = (connection: DataConnection) => {
      if (chatConnectionRef.current && chatConnectionRef.current !== connection && chatConnectionRef.current.open) {
        connection.close();
        return;
      }
      chatConnectionRef.current = connection;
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
        if (chatConnectionRef.current === connection) chatConnectionRef.current = null;
        if (!disposed) setChatStatus('Live relay chat active');
      });
      connection.on('error', () => {
        if (chatTimeout) clearTimeout(chatTimeout);
        if (chatConnectionRef.current === connection) chatConnectionRef.current = null;
        if (!disposed) setChatStatus('Live relay chat active');
      });
    };

    const acceptCall = (call: MediaConnection) => {
      if (callRef.current && callRef.current !== call) {
        // Replace dead/non-open call with the newest incoming/outgoing call
        if (callRef.current.open && isConnectedRef.current) {
          call.close();
          return;
        }
        closeCurrentCall();
      }
      callRef.current = call;
      let callConnected = false;

      call.on('stream', (remoteStream) => {
        if (disposed) return;
        callConnected = true;
        setConnected(true);
        setConnectionStatus('Connected');
        if (callTimeout) {
          clearTimeout(callTimeout);
          callTimeout = null;
        }
        void playRemoteStream(remoteStream);
      });

      call.on('close', () => {
        if (disposed || callRef.current !== call) return;
        callRef.current = null;
        if (callTimeout) {
          clearTimeout(callTimeout);
          callTimeout = null;
        }
        setConnected(false);
        setNeedsUserPlay(false);
        setConnectionStatus(
          callConnected
            ? 'Participant disconnected — waiting to reconnect…'
            : 'Retrying video connection…'
        );
        detachVideoStream(remoteVideoRef.current);
        remoteStreamRef.current = null;
        lastDialedPeerIdRef.current = null;
      });

      call.on('error', (error) => {
        if (disposed) return;
        if (callRef.current === call) callRef.current = null;
        if (callTimeout) {
          clearTimeout(callTimeout);
          callTimeout = null;
        }
        setConnected(false);
        setConnectionStatus(`Reconnecting (${error.message})…`);
        lastDialedPeerIdRef.current = null;
      });
    };

    const dialOtherPeer = (targetPeerId: string) => {
      if (disposed || !peer || peer.destroyed || !peer.open) return;
      if (!targetPeerId || targetPeerId === sessionPeerId) return;

      // Connect P2P chat if not yet open
      if (!chatConnectionRef.current || !chatConnectionRef.current.open) {
        try {
          const connection = peer.connect(targetPeerId, { reliable: true });
          bindChatConnection(connection);
          if (chatTimeout) clearTimeout(chatTimeout);
          chatTimeout = setTimeout(() => {
            if (!disposed && chatConnectionRef.current === connection && !connection.open) {
              chatConnectionRef.current = null;
              connection.close();
              setChatStatus('Live relay chat active');
            }
          }, 7000);
        } catch {}
      }

      // Skip if already connected to this exact peer
      if (callRef.current && lastDialedPeerIdRef.current === targetPeerId && (isConnectedRef.current || Date.now() - callAttemptedAt < 12000)) {
        return;
      }

      // Deterministic symmetry: Doctor dials right away; Patient dials if waiting > 5s without incoming call
      if (!isDoctor && Date.now() - peerReadyAt < 5000) {
        return;
      }

      const streamToSend =
        outgoingStreamRef.current ||
        buildOutgoingWebRtcStream(localStreamRef.current, dummyCleanupRef);
      outgoingStreamRef.current = streamToSend;

      try {
        lastDialedPeerIdRef.current = targetPeerId;
        callAttemptedAt = Date.now();
        setConnectionStatus(`Connecting to ${isDoctor ? 'patient' : 'doctor'}…`);
        const call = peer.call(targetPeerId, streamToSend);
        if (!call) return;
        acceptCall(call);

        if (callTimeout) clearTimeout(callTimeout);
        callTimeout = setTimeout(() => {
          if (!disposed && callRef.current === call && !isConnectedRef.current) {
            closeCurrentCall();
            lastDialedPeerIdRef.current = null;
            setConnectionStatus('Retrying mobile/NAT connection…');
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

        const otherPeerId: string | null = data.otherPeerId || null;
        if (otherPeerId && otherPeerId !== latestOtherPeerIdRef.current) {
          latestOtherPeerIdRef.current = otherPeerId;
          // If the other device refreshed and registered a brand-new peerId, reset stale call
          if (callRef.current && callRef.current.peer !== otherPeerId) {
            closeCurrentCall();
            setConnected(false);
            lastDialedPeerIdRef.current = null;
          }
        }

        if (otherPeerId && peer?.open && !isConnectedRef.current) {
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
          acceptCall(incomingCall);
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
      chatConnectionRef.current?.close();
      chatConnectionRef.current = null;
      peer?.destroy();
      peerRef.current = null;
      screenStreamRef.current?.getTracks().forEach((track) => {
        track.onended = null;
        track.stop();
      });
      screenStreamRef.current = null;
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
  }, [appointment.id, currentUser.role, reconnectTick, mergeRelayMessages, playRemoteStream]);

  const handleManualPlay = async () => {
    const videoEl = remoteVideoRef.current;
    if (!videoEl || !remoteStreamRef.current) return;
    videoEl.srcObject = remoteStreamRef.current;
    videoEl.muted = false;
    try {
      await videoEl.play();
      setNeedsUserPlay(false);
    } catch {}
  };

  const handleManualReconnect = () => {
    teardownRef.current();
    setConnected(false);
    setNeedsUserPlay(false);
    setConnectionStatus('Reconnecting camera & video room…');
    latestOtherPeerIdRef.current = null;
    lastDialedPeerIdRef.current = null;
    setReconnectTick((t) => t + 1);
  };

  const flipCamera = async () => {
    if (sharingScreen) return;
    const nextFacing: 'user' | 'environment' = facingMode === 'user' ? 'environment' : 'user';
    try {
      const newStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { exact: nextFacing } },
        audio: false,
      });
      const newVideoTrack = newStream.getVideoTracks()[0];
      if (!newVideoTrack) return;

      const oldVideoTrack = localStreamRef.current?.getVideoTracks()[0];
      if (oldVideoTrack) {
        localStreamRef.current?.removeTrack(oldVideoTrack);
        outgoingStreamRef.current?.removeTrack(oldVideoTrack);
        oldVideoTrack.stop();
      }

      localStreamRef.current?.addTrack(newVideoTrack);
      outgoingStreamRef.current?.addTrack(newVideoTrack);
      newVideoTrack.enabled = videoEnabled;

      const sender = callRef.current?.peerConnection
        ?.getSenders()
        .find((s) => s.track?.kind === 'video');
      if (sender) {
        await sender.replaceTrack(newVideoTrack);
      }

      if (localVideoRef.current && localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
      setFacingMode(nextFacing);
    } catch {
      // Fallback if device only has a single camera
      setStreamError('এই ডিভাইসে দ্বিতীয় ক্যামেরা পাওয়া যায়নি।');
      setTimeout(() => setStreamError(''), 3000);
    }
  };

  const toggleScreenShare = async () => {
    const call = callRef.current;
    if (!call) return;
    const sender = call.peerConnection?.getSenders().find((item) => item.track?.kind === 'video');
    if (sharingScreen) {
      const cameraTrack = localStreamRef.current?.getVideoTracks()[0];
      try {
        if (sender && cameraTrack) await sender.replaceTrack(cameraTrack);
      } catch {
        setStreamError('Could not restore the camera stream.');
      }
      screenStreamRef.current?.getTracks().forEach((track) => track.stop());
      screenStreamRef.current = null;
      if (localVideoRef.current) localVideoRef.current.srcObject = localStreamRef.current;
      setSharingScreen(false);
      return;
    }
    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      if (callRef.current !== call) {
        screenStream.getTracks().forEach((track) => track.stop());
        return;
      }
      const screenTrack = screenStream.getVideoTracks()[0];
      if (!sender) throw new Error('No outgoing video track is available to share.');
      await sender.replaceTrack(screenTrack);
      screenStreamRef.current = screenStream;
      if (localVideoRef.current) localVideoRef.current.srcObject = screenStream;
      setSharingScreen(true);
      screenTrack.onended = () => {
        const cameraTrack = localStreamRef.current?.getVideoTracks()[0];
        if (cameraTrack) {
          void sender
            .replaceTrack(cameraTrack)
            .catch(() => setStreamError('Could not restore the camera stream.'));
        }
        screenStreamRef.current = null;
        if (localVideoRef.current) localVideoRef.current.srcObject = localStreamRef.current;
        setSharingScreen(false);
      };
    } catch (error: unknown) {
      setStreamError(getErrorMessage(error, 'Screen sharing could not be started.'));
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

    const newMsg: ChatMessage = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderName: currentUser.name,
      senderRole: currentUser.role,
      text: inputText.trim(),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, newMsg]);
    setInputText('');

    // Send over P2P DataChannel if open
    const connection = chatConnectionRef.current;
    if (connection?.open) {
      try {
        connection.send(newMsg);
      } catch {}
    }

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
    <div className="glass-card rounded-2xl p-3 sm:p-6 border border-white/10">
      {/* Consultation Bar */}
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

          {isDoctor && (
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

      {streamError && (
        <div className="p-3 mb-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
          <span>{streamError}</span>
        </div>
      )}

      {/* Main Video & Chat Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Video Feeds Area */}
        <div className="lg:col-span-8 flex flex-col gap-3 sm:gap-4">
          <div className="relative aspect-[3/4] sm:aspect-video min-h-[340px] max-h-[68vh] sm:max-h-none w-full rounded-2xl bg-slate-950 overflow-hidden border border-white/10 flex items-center justify-center">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="absolute inset-0 w-full h-full object-cover"
            />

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

            {/* Mobile Autoplay Unblock Overlay */}
            {connected && needsUserPlay && (
              <button
                type="button"
                onClick={handleManualPlay}
                className="absolute inset-0 z-20 bg-slate-950/75 backdrop-blur-sm flex flex-col items-center justify-center gap-3 text-white cursor-pointer"
              >
                <div className="w-16 h-16 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center shadow-xl shadow-emerald-500/40 animate-bounce">
                  <Volume2 className="w-8 h-8" />
                </div>
                <span className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-xs sm:text-sm">
                  ভিডিও ও অডিও চালু করতে ট্যাপ করুন
                </span>
              </button>
            )}

            {/* Local Video Picture-in-Picture */}
            <div className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4 w-24 sm:w-44 aspect-[3/4] sm:aspect-video rounded-xl overflow-hidden border-2 border-emerald-500/60 bg-slate-900 shadow-2xl z-10">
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
              <span className="absolute bottom-1 left-1.5 text-[9px] font-bold text-white bg-black/65 px-1.5 py-0.5 rounded">
                You
              </span>
            </div>
          </div>

          {/* Call Controls Bar */}
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 p-2.5 sm:p-3 rounded-2xl bg-slate-950/80 border border-white/10">
            <button
              type="button"
              onClick={toggleAudio}
              disabled={!hasRealAudio}
              className={`p-3 rounded-xl transition-all active:scale-95 cursor-pointer disabled:opacity-40 ${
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
              onClick={toggleVideo}
              disabled={!hasRealVideo}
              className={`p-3 rounded-xl transition-all active:scale-95 cursor-pointer disabled:opacity-40 ${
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
              onClick={flipCamera}
              disabled={!hasRealVideo || sharingScreen}
              className="p-3 rounded-xl bg-white/10 text-white hover:bg-white/20 disabled:opacity-40 transition-all active:scale-95 cursor-pointer"
              title="Switch Front / Back Camera"
            >
              <SwitchCamera className="w-5 h-5" />
            </button>

            {canShareScreen && (
              <button
                type="button"
                onClick={toggleScreenShare}
                disabled={!connected}
                className={`p-3 rounded-xl transition-all active:scale-95 cursor-pointer disabled:opacity-40 ${
                  sharingScreen
                    ? 'bg-cyan-500 text-slate-950'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
                title={sharingScreen ? 'Stop screen sharing' : 'Share screen'}
              >
                {sharingScreen ? <MonitorOff className="w-5 h-5" /> : <MonitorUp className="w-5 h-5" />}
              </button>
            )}

            <button
              type="button"
              onClick={handleEndCall}
              className="px-4 sm:px-6 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-red-600/30 transition-all active:scale-95 cursor-pointer"
            >
              <PhoneOff className="w-4 h-4" />
              <span>Leave</span>
            </button>
          </div>
        </div>

        {/* Live Consultation Chat Panel */}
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
              const isMe = m.senderName === currentUser.name && m.senderRole !== 'BOT';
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
      </div>
    </div>
  );
}
