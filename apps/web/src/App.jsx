import React, { useState, useEffect, useRef, useCallback } from 'react';
import io from 'socket.io-client';
import { ToneService } from './ToneController';
import { MobileCallUI } from './components/CallUI';
import { AdminDashboard } from './components/AdminDashboard';
import { CallHistory } from './components/CallHistory';
import { SettingsPanel } from './components/SettingsPanel';
import notificationService from './services/notifications';
import './index.css';

const API_URL = `http://${window.location.hostname}:5002`;

// ─── Signal Strength Helper ──────────────────────────────────────────────────
const computeSignalStrength = (packetLoss, jitter) => {
  if (packetLoss > 0.12 || jitter > 0.05) return 'Low';
  if (packetLoss > 0.05 || jitter > 0.02) return 'Medium';
  return 'High';
};

const SignalBars = ({ strength }) => {
  const colors = { High: 'var(--success)', Medium: '#f59e0b', Low: 'var(--danger)' };
  const c = colors[strength] || 'var(--panel-border)';
  const lit = strength === 'High' ? 3 : strength === 'Medium' ? 2 : 1;
  return (
    <div style={{ display: 'flex', gap: 3, alignItems: 'flex-end' }}>
      {[10, 16, 22].map((h, i) => (
        <div key={i} style={{ width: 6, height: h, background: i < lit ? c : 'rgba(255,255,255,0.15)', borderRadius: 2, transition: 'background 0.4s' }} />
      ))}
    </div>
  );
};

// ─── Status Labels ────────────────────────────────────────────────────────────
const STATUS_LABEL = {
  dialing: 'Dialing...',
  ringing: 'Ringing...',
  incoming: 'Incoming Call...',
  active: null,  // shows timer
  reconnecting: 'Reconnecting...',
  failed: 'Call Failed',
  idle: '',
};

const App = () => {
  const [view, setView] = useState('auth');
  const [token, setToken] = useState(localStorage.getItem('telly_token') || null);
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('telly_user') || 'null'));

  const [isLogin, setIsLogin] = useState(true);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [forgotUsername, setForgotUsername] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState('');
  const [showBuyModal, setShowBuyModal] = useState(false);
  const [buyPhone, setBuyPhone] = useState('');
  const [buyLoading, setBuyLoading] = useState(false);

  const [deferredPrompt, setDeferredPrompt] = useState(null);

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallClick = () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then(() => setDeferredPrompt(null));
  };

  const [searchQuery, setSearchQuery] = useState('');
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [searchResults, setSearchResults] = useState([]);
  const [savedContacts, setSavedContacts] = useState([]);

  // Expanded call status: dialing | ringing | incoming | active | reconnecting | failed | idle
  const [callStatus, setCallStatus] = useState('idle');
  const [callType, setCallType] = useState('audio');
  const [remotePeer, setRemotePeer] = useState(null);
  const [callSessionId, setCallSessionId] = useState(null);
  const [callDuration, setCallDuration] = useState(0);
  const [signalStrength, setSignalStrength] = useState('High');
  const [postCallData, setPostCallData] = useState(null);

  // Admin stats
  const [adminStats, setAdminStats] = useState(null);
  const [adminLoading, setAdminLoading] = useState(false);

  const socket = useRef(null);
  const peerConnection = useRef(null);
  const localStream = useRef(null);
  const remoteAudioRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const timerRef = useRef(null);
  const ringTimeoutRef = useRef(null);
  const statsIntervalRef = useRef(null);
  const previousBytesRef = useRef(0);
  const consecutiveFailsRef = useRef(0);
  const toneService = useRef(new ToneService());

  // ICE config with real STUN + placeholder TURN
  const configuration = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'turn:api.telly.com:3478', username: 'guest', credential: 'turn-password' }
    ]
  };

  // Opus codec enforcer
  const enforceOpusTuning = (sdp) => {
    const sdpLines = sdp.split('\r\n');
    let opusPayload = null;
    for (const line of sdpLines) {
      const m = line.match(/^a=rtpmap:(\d+)\s+opus\/48000/i);
      if (m) opusPayload = m[1];
    }
    if (!opusPayload) return sdp;
    let modified = false;
    const newLines = sdpLines.map(line => {
      if (line.startsWith(`a=fmtp:${opusPayload}`)) {
        modified = true;
        return `${line.replace(/maxaveragebitrate=\d+;?/i, '')};usedtx=1;useinbandfec=1;maxaveragebitrate=12000;stereo=0;cbr=0`;
      }
      return line;
    });
    if (!modified) newLines.push(`a=fmtp:${opusPayload} usedtx=1;useinbandfec=1;maxaveragebitrate=12000;stereo=0;cbr=0`);
    return newLines.join('\r\n');
  };

  const onlineUsersRef = useRef([]);
  const savedContactsRef = useRef([]);
  const sessionRef = useRef(null);
  const callStatusRef = useRef('idle');

  useEffect(() => { onlineUsersRef.current = onlineUsers; }, [onlineUsers]);
  useEffect(() => { savedContactsRef.current = savedContacts; }, [savedContacts]);
  useEffect(() => { sessionRef.current = callSessionId; }, [callSessionId]);
  useEffect(() => { callStatusRef.current = callStatus; }, [callStatus]);

  // Vibration on incoming
  useEffect(() => {
    let vibrateInterval;
    if (callStatus === 'incoming') {
      if (navigator.vibrate) {
        navigator.vibrate([1000, 500, 1000]);
        vibrateInterval = setInterval(() => navigator.vibrate([1000, 500, 1000]), 2500);
      }
    } else {
      if (navigator.vibrate) navigator.vibrate(0);
      clearInterval(vibrateInterval);
    }
    return () => { clearInterval(vibrateInterval); if (navigator.vibrate) navigator.vibrate(0); };
  }, [callStatus]);

  useEffect(() => {
    if (token && user) {
      if (user.isAdmin) {
        setView('admin');
        fetchAdminStats();
      } else {
        setView('dash');
      }
      fetchContacts();
      connectSocket();

      // Initialize notifications
      initializeNotifications();
    }
  }, [token, user]);

  const initializeNotifications = async () => {
    // Request notification permission
    const hasPermission = await notificationService.requestPermission();
    if (hasPermission) {
      console.log('Notification permission granted');
    } else {
      console.log('Notification permission denied');
    }

    // Set up notification handlers
    notificationService.onNotificationClick = (notification) => {
      const data = notification.data;
      if (data && data.type === 'incoming-call') {
        // Handle incoming call notification click
        setView('call');
      }
    };

    notificationService.onNotificationClose = (notification) => {
      console.log('Notification closed:', notification);
    };
  };

  const fetchContacts = async () => {
    try {
      const res = await fetch(`${API_URL}/api/users/contacts`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (data.contacts) setSavedContacts(data.contacts);
    } catch (_) { }
  };

  const addContact = async (contactTellyId) => {
    try {
      const res = await fetch(`${API_URL}/api/users/contacts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ contactTellyId })
      });
      const data = await res.json();
      if (data.success) { setSavedContacts(prev => [...prev.filter(c => c.id !== data.contact.id), data.contact]); setSearchResults([]); }
      else alert(data.error);
    } catch (_) { alert('Error adding contact'); }
  };

  const searchUsers = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_URL}/api/users/search?query=${searchQuery}`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setSearchResults(data.users || []);
    } catch (_) { }
  };

  const fetchAdminStats = async () => {
    setAdminLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/admin/stats`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setAdminStats(data);
    } catch (err) { setAdminStats(null); alert(err.message); }
    setAdminLoading(false);
  };

  const connectSocket = () => {
    if (socket.current) return;
    socket.current = io(API_URL);

    socket.current.on('connect', () => {
      socket.current.emit('join', { userId: user.id, username: user.username, tellyId: user.tellyId, room: 'main' });
    });

    socket.current.on('room-users', (users) => setOnlineUsers(users));
    socket.current.on('user-joined', (u) => setOnlineUsers(prev => [...prev.filter(o => o.socketId !== u.socketId), u]));
    socket.current.on('user-left', (u) => setOnlineUsers(prev => prev.filter(o => o.socketId !== u.socketId)));

    // Live presence status updates (busy / available)
    socket.current.on('user-status', ({ socketId, status }) => {
      setOnlineUsers(prev => prev.map(u => u.socketId === socketId ? { ...u, status } : u));
    });

    socket.current.on('call:assigned', ({ sessionId }) => setCallSessionId(sessionId));

    // FSM: Incoming call from server
    socket.current.on('call:incoming', ({ sessionId, callerSocketId, callerName, callerTellyId, type }) => {
      const isContact = savedContactsRef.current.some(c => c.tellyId === callerTellyId);
      setRemotePeer({ socketId: callerSocketId, username: isContact ? callerName : 'Unknown', tellyId: callerTellyId });
      setCallSessionId(sessionId);
      setCallType(type);
      setCallStatus('incoming');
      setView('call');
      toneService.current.playRinging();

      // Show push notification for incoming call
      notificationService.showIncomingCallNotification(callerName, callerTellyId);
    });

    // FSM: Target accepted — caller builds WebRTC pipeline
    socket.current.on('call:accepted', async ({ sessionId, receiverSocketId }) => {
      clearTimeout(ringTimeoutRef.current);
      toneService.current.stop();
      setCallStatus('active');
      try {
        // Enhanced audio constraints for echo cancellation and voice clarity
        localStream.current = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            channelCount: 1,
            sampleRate: 44100,
            googEchoCancellation: true,
            googAutoGainControl: true,
            googNoiseSuppression: true,
            googHighpassFilter: true,
            googTypingNoiseDetection: true,
            googAudioMirroring: false
          },
          video: callType === 'video'
        });
        createPeerConnection(receiverSocketId, sessionId);
        const offer = await peerConnection.current.createOffer({ offerToReceiveAudio: 1, offerToReceiveVideo: 1 });
        offer.sdp = enforceOpusTuning(offer.sdp);
        await peerConnection.current.setLocalDescription(offer);
        socket.current.emit('offer', { offer, to: receiverSocketId, type: callType, sessionId });
      } catch (_) {
        socket.current.emit('call:end', { sessionId });
        endCallLocal();
      }
    });

    socket.current.on('offer', async ({ offer, from, type, sessionId }) => {
      if (!peerConnection.current) {
        createPeerConnection(from, sessionId);
      }
      await peerConnection.current.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await peerConnection.current.createAnswer();
      answer.sdp = enforceOpusTuning(answer.sdp);
      await peerConnection.current.setLocalDescription(answer);
      socket.current.emit('answer', { answer, to: from, sessionId });
    });

    socket.current.on('answer', async ({ answer }) => {
      await peerConnection.current.setRemoteDescription(new RTCSessionDescription(answer));
    });

    socket.current.on('ice-candidate', async ({ candidate }) => {
      if (peerConnection.current) await peerConnection.current.addIceCandidate(new RTCIceCandidate(candidate));
    });

    socket.current.on('call:declined', () => {
      toneService.current.playBusyTone();
      endCallLocal();
    });

    socket.current.on('call:error', ({ error }) => {
      toneService.current.playBusyTone();
      setCallStatus('failed');
      setTimeout(() => endCallLocal(), 3000);
      alert(error);
    });

    socket.current.on('call:ended', () => {
      toneService.current.playBusyTone();
      endCallLocal();

      // Show call ended notification
      if (remotePeer) {
        const duration = `${Math.floor(callDuration / 60)}m ${callDuration % 60}s`;
        notificationService.showCallEndedNotification(remotePeer.username, duration);
      }
    });

    // Post-call summary from server
    socket.current.on('call:summary', (summary) => {
      const name = remotePeer?.username || 'Contact';
      setPostCallData({
        name,
        durationSeconds: summary.durationSeconds,
        mbUsed: summary.dataUsedMegabytes,
        routePath: summary.routePath || 'p2p'
      });
    });
  };

  const createPeerConnection = (targetSocketId, sessionId) => {
    // Close existing peer connection to prevent duplicates
    if (peerConnection.current) {
      peerConnection.current.close();
      peerConnection.current = null;
    }

    // Stop any existing local stream to prevent echo
    if (localStream.current) {
      localStream.current.getTracks().forEach(track => track.stop());
      localStream.current = null;
    }

    peerConnection.current = new RTCPeerConnection(configuration);

    peerConnection.current.onicecandidate = (event) => {
      if (event.candidate) {
        socket.current.emit('ice-candidate', { candidate: event.candidate, to: targetSocketId });
      }
    };

    peerConnection.current.oniceconnectionstatechange = () => {
      const state = peerConnection.current?.iceConnectionState;
      if (state === 'disconnected') setCallStatus('reconnecting');
      else if (state === 'connected' || state === 'completed') setCallStatus('active');
      else if (state === 'failed') setCallStatus('failed');
    };

    // Detect route via selected ICE candidate pair
    peerConnection.current.onconnectionstatechange = () => {
      const state = peerConnection.current?.connectionState;
      if (state === 'connected' || state === 'completed') {
        setCallStatus('active');
        // Sample the selected candidate pair to detect TURN usage
        peerConnection.current.getStats().then(stats => {
          stats.forEach(report => {
            if (report.type === 'candidate-pair' && report.state === 'succeeded') {
              const remote = [...stats.values()].find(r => r.id === report.remoteCandidateId);
              if (remote) {
                const path = remote.candidateType === 'relay' ? 'turn' : 'p2p';
                if (sessionId) socket.current.emit('call:telemetry', { sessionId, routePath: path });
              }
            }
          });
        }).catch(() => { });
      } else if (state === 'disconnected') setCallStatus('reconnecting');
      else if (state === 'failed') setCallStatus('failed');
    };

    // Handle remote track - ensure only one audio element plays
    peerConnection.current.ontrack = (event) => {
      // Only attach to audio element if it's an audio track
      if (event.track.kind === 'audio' && remoteAudioRef.current) {
        // Clear any existing srcObject to prevent duplicate playback
        if (remoteAudioRef.current.srcObject) {
          const oldStream = remoteAudioRef.current.srcObject;
          oldStream.getTracks().forEach(track => track.stop());
        }
        remoteAudioRef.current.srcObject = event.streams[0];
        remoteAudioRef.current.play().catch(e => console.log('Auto-play prevented:', e));
      }
      // For video calls, attach to video element
      if (event.track.kind === 'video' && remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = event.streams[0];
      }
    };

    // Add local tracks to peer connection
    if (localStream.current) {
      localStream.current.getTracks().forEach(track => {
        const sender = peerConnection.current.addTrack(track, localStream.current);
        // Optimize audio sender parameters for low bandwidth
        if (track.kind === 'audio' && sender) {
          const params = sender.getParameters();
          if (!params.encodings) params.encodings = [{}];
          // Set max bitrate to 32kbps for audio-only calls (WhatsApp-like quality)
          params.encodings[0].maxBitrate = 32000;
          sender.setParameters(params).catch(e => console.log('Failed to set audio parameters:', e));
        }
      });
    }
  };

  const startCall = (peerSocketId, contactName, type = 'audio') => {
    if (!peerSocketId) return alert('This contact is currently offline.');
    setRemotePeer({ socketId: peerSocketId, username: contactName });
    setCallType(type);
    setCallStatus('dialing');
    setView('call');
    toneService.current.playRingback();

    socket.current.emit('call:request', { receiverSocketId: peerSocketId, type });

    // Transition dialing → ringing after server acknowledges (call:assigned)
    // Ring timeout after 15s
    ringTimeoutRef.current = setTimeout(() => {
      if (callStatusRef.current !== 'active') {
        socket.current.emit('call:decline', { sessionId: sessionRef.current });
        toneService.current.playBusyTone();
        alert('No response. Call timed out.');
        endCallLocal();
      }
    }, 15000);
  };

  // When server assigns session, transition dialing -> ringing
  useEffect(() => {
    if (callSessionId && callStatus === 'dialing') setCallStatus('ringing');
  }, [callSessionId]);

  const answerCall = async () => {
    try {
      toneService.current.stop();
      // Enhanced audio constraints for echo cancellation and voice clarity
      localStream.current = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
          sampleRate: 44100,
          googEchoCancellation: true,
          googAutoGainControl: true,
          googNoiseSuppression: true,
          googHighpassFilter: true,
          googTypingNoiseDetection: true,
          googAudioMirroring: false
        },
        video: callType === 'video'
      });
      // Add local tracks to the existing peer connection (answer side)
      if (peerConnection.current && localStream.current) {
        localStream.current.getTracks().forEach(track => {
          const sender = peerConnection.current.addTrack(track, localStream.current);
          // Optimize audio sender parameters for low bandwidth
          if (track.kind === 'audio' && sender) {
            const params = sender.getParameters();
            if (!params.encodings) params.encodings = [{}];
            // Set max bitrate to 32kbps for audio-only calls
            params.encodings[0].maxBitrate = 32000;
            sender.setParameters(params).catch(e => console.log('Failed to set audio parameters:', e));
          }
        });
      }
      socket.current.emit('call:accept', { sessionId: callSessionId });
      setCallStatus('active');
    } catch (_) {
      alert('Microphone permission denied.');
      declineCall();
    }
  };

  const declineCall = () => {
    if (callSessionId && (callStatus === 'incoming' || callStatus === 'dialing' || callStatus === 'ringing')) {
      socket.current.emit('call:decline', { sessionId: callSessionId });
    }
    endCallLocal();
  };

  const endCallLocal = useCallback(() => {
    toneService.current.stop();
    clearTimeout(ringTimeoutRef.current);
    clearInterval(statsIntervalRef.current);
    if (peerConnection.current) peerConnection.current.close();
    if (localStream.current) localStream.current.getTracks().forEach(t => t.stop());

    if (socket.current && (callStatusRef.current === 'active' || callStatusRef.current === 'reconnecting')) {
      socket.current.emit('call:end', { sessionId: sessionRef.current });
    }

    peerConnection.current = null;
    localStream.current = null;
    setCallStatus('idle');
    setRemotePeer(null);
    setCallSessionId(null);
    setCallDuration(0);
    setSignalStrength('High');
    previousBytesRef.current = 0;
    consecutiveFailsRef.current = 0;

    // Show post-call summary (postCallData set via call:summary socket event)
    setView('postcall');
  }, []);

  const triggerIceRestart = async () => {
    if (!peerConnection.current || !remotePeer) return;
    try {
      const offer = await peerConnection.current.createOffer({ iceRestart: true });
      offer.sdp = enforceOpusTuning(offer.sdp);
      await peerConnection.current.setLocalDescription(offer);
      socket.current.emit('offer', { offer, to: remotePeer.socketId, type: callType, sessionId: sessionRef.current });
    } catch (_) { }
  };

  // Media Validation Engine + live signal strength + jitter telemetry
  useEffect(() => {
    if (callStatus === 'active') {
      timerRef.current = setInterval(() => setCallDuration(p => p + 1), 1000);

      statsIntervalRef.current = setInterval(async () => {
        if (!peerConnection.current) return;
        try {
          const stats = await peerConnection.current.getStats(null);
          let currentBytes = 0, packetLossRatio = 0, jitter = 0;
          stats.forEach(report => {
            if (report.type === 'inbound-rtp' && report.kind === 'audio') {
              currentBytes = report.bytesReceived || 0;
              const lost = report.packetsLost || 0;
              const received = report.packetsReceived || 0;
              if (received + lost > 0) packetLossRatio = lost / (received + lost);
              jitter = report.jitter || 0;
            }
          });

          // Update live signal bars
          setSignalStrength(computeSignalStrength(packetLossRatio, jitter));

          // Offline / Poor Network - Dynamic Bitrate Downgrade
          // If we detect packet loss > 5% or high jitter > 300ms, aggressively throttle down the OPUS bitrate from 12kbps to 8kbps
          const aggressiveDowngrade = packetLossRatio > 0.05 || jitter > 0.3;
          const targetBitrate = aggressiveDowngrade ? 8000 : 12000;

          const senders = peerConnection.current.getSenders();
          for (const sender of senders) {
            if (sender.track && sender.track.kind === 'audio') {
              const params = sender.getParameters();
              if (!params.encodings) params.encodings = [{}];
              if (params.encodings[0].maxBitrate !== targetBitrate) {
                params.encodings[0].maxBitrate = targetBitrate;
                try {
                  await sender.setParameters(params);
                } catch (e) { /* ignore safe fallback error */ }
              }
            }
          }

          // Send jitter telemetry to server
          if (sessionRef.current) {
            socket.current.emit('call:telemetry', { sessionId: sessionRef.current, jitter });
          }

          // ICE restart trigger on silent / high-loss
          const isSilent = (currentBytes === previousBytesRef.current);
          previousBytesRef.current = currentBytes;
          if (isSilent || packetLossRatio > 0.08) {
            consecutiveFailsRef.current += 1;
            if (consecutiveFailsRef.current >= 3) {
              consecutiveFailsRef.current = 0;
              triggerIceRestart();
            }
          } else {
            consecutiveFailsRef.current = 0;
          }
        } catch (_) { }
      }, 2000);
    } else {
      clearInterval(timerRef.current);
      clearInterval(statsIntervalRef.current);
      consecutiveFailsRef.current = 0;
    }
    return () => { clearInterval(timerRef.current); clearInterval(statsIntervalRef.current); };
  }, [callStatus]);

  const handleAuth = async (e) => {
    e.preventDefault();
    setAuthError('');
    try {
      const res = await fetch(`${API_URL}${isLogin ? '/api/auth/login' : '/api/auth/register'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, email: isLogin ? undefined : email })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      localStorage.setItem('telly_token', data.token);
      localStorage.setItem('telly_user', JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
    } catch (err) { setAuthError(err.message); }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');
    try {
      const res = await fetch(`${API_URL}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: forgotUsername })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      // For demo purposes, show the reset token
      setAuthSuccess(
        `Password reset token generated! Your reset token is: ${data.resetToken}\n\n` +
        `Copy this token and use it to reset your password.`
      );
      setResetToken(data.resetToken);
      setShowForgotPassword(false);
      setShowResetPassword(true);
    } catch (err) { setAuthError(err.message); }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setAuthError('');
    try {
      const res = await fetch(`${API_URL}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: resetToken, newPassword })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setAuthSuccess('Password reset successful! You can now log in with your new password.');
      setShowResetPassword(false);
      setIsLogin(true);
      setResetToken('');
      setNewPassword('');
    } catch (err) { setAuthError(err.message); }
  };

  const handleBuyMinutes = async (amount) => {
    if (!buyPhone) return alert('Please enter your M-Pesa phone number');
    setBuyLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/payments/stk-push`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ targetPhoneNumber: buyPhone, amount: amount.toString(), userId: user.id })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      alert(data.message);
      if (process.env.NODE_ENV === 'development') {
        // In mock mode, we can just say it's done or wait for the simulated 5s
        setTimeout(() => {
          setShowBuyModal(false);
          setBuyLoading(false);
          alert('Minutes updated successfully!');
        }, 6000);
      } else {
        setShowBuyModal(false);
        setBuyLoading(false);
      }
    } catch (err) {
      alert(err.message);
      setBuyLoading(false);
    }
  };

  const logout = () => {
    if (socket.current) socket.current.disconnect();
    socket.current = null;
    localStorage.clear(); setToken(null); setUser(null); setView('auth');
  };

  // ─── Auth View ───────────────────────────────────────────────────────────────
  if (view === 'auth') {
    // Forgot Password View
    if (showForgotPassword) {
      return (
        <div className="telly-app">
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '40px 20px' }}>
            <div style={{ textAlign: 'center', marginBottom: 40 }}>
              <h1 className="logo" style={{ fontSize: 40 }}>TELLY</h1>
              <p style={{ color: 'var(--text-muted)' }}>Password Reset</p>
            </div>
            <div className="glass-panel">
              <h2 style={{ marginTop: 0 }}>Forgot Password</h2>
              <p style={{ color: 'var(--text-muted)', fontSize: 14, marginBottom: 20 }}>
                Enter your username to receive a password reset token.
              </p>
              {authError && <div style={{ background: 'rgba(239,68,68,0.2)', color: 'var(--danger)', padding: 10, borderRadius: 8, marginBottom: 16 }}>{authError}</div>}
              {authSuccess && (
                <div style={{ background: 'rgba(16,185,129,0.2)', color: '#4ade80', padding: 10, borderRadius: 8, marginBottom: 16, whiteSpace: 'pre-wrap', fontSize: 13 }}>
                  {authSuccess}
                </div>
              )}
              <form onSubmit={handleForgotPassword}>
                <div className="input-group">
                  <label>Username or Email</label>
                  <input
                    required
                    value={forgotUsername}
                    onChange={e => setForgotUsername(e.target.value)}
                    placeholder="Enter your username"
                  />
                </div>
                <button type="submit" className="btn btn-primary">Send Reset Token</button>
              </form>
              <div style={{ textAlign: 'center', marginTop: 16 }}>
                <button className="btn btn-ghost" onClick={() => { setShowForgotPassword(false); setAuthError(''); setAuthSuccess(''); }}>
                  ← Back to Login
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    // Reset Password View
    if (showResetPassword) {
      return (
        <div className="telly-app">
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '40px 20px' }}>
            <div style={{ textAlign: 'center', marginBottom: 40 }}>
              <h1 className="logo" style={{ fontSize: 40 }}>TELLY</h1>
              <p style={{ color: 'var(--text-muted)' }}>Set New Password</p>
            </div>
            <div className="glass-panel">
              <h2 style={{ marginTop: 0 }}>Reset Password</h2>
              {authError && <div style={{ background: 'rgba(239,68,68,0.2)', color: 'var(--danger)', padding: 10, borderRadius: 8, marginBottom: 16 }}>{authError}</div>}
              <form onSubmit={handleResetPassword}>
                <div className="input-group">
                  <label>Reset Token</label>
                  <input
                    required
                    value={resetToken}
                    onChange={e => setResetToken(e.target.value)}
                    placeholder="Paste your reset token here"
                  />
                </div>
                <div className="input-group">
                  <label>New Password</label>
                  <input
                    required
                    type="password"
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    placeholder="Enter new password (min 6 characters)"
                    minLength={6}
                  />
                </div>
                <button type="submit" className="btn btn-primary">Reset Password</button>
              </form>
              <div style={{ textAlign: 'center', marginTop: 16 }}>
                <button className="btn btn-ghost" onClick={() => { setShowResetPassword(false); setShowForgotPassword(true); setAuthError(''); }}>
                  ← Back to Forgot Password
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    // Normal Login/Register View
    return (
      <div className="telly-app">
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '40px 20px' }}>
          <div style={{ textAlign: 'center', marginBottom: 40 }}>
            <h1 className="logo" style={{ fontSize: 40 }}>TELLY</h1>
            <p style={{ color: 'var(--text-muted)' }}>Private VoIP Calling.</p>
          </div>
          <div className="glass-panel">
            <h2 style={{ marginTop: 0 }}>{isLogin ? 'Welcome Back' : 'Create Account'}</h2>
            {authError && <div style={{ background: 'rgba(239,68,68,0.2)', color: 'var(--danger)', padding: 10, borderRadius: 8, marginBottom: 16 }}>{authError}</div>}
            <form onSubmit={handleAuth}>
              <div className="input-group"><label>Username</label><input required value={username} onChange={e => setUsername(e.target.value)} /></div>
              {!isLogin && (
                <div className="input-group">
                  <label>Email (optional but recommended for account recovery)</label>
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="your@email.com"
                  />
                </div>
              )}
              <div className="input-group"><label>Password</label><input required type="password" value={password} onChange={e => setPassword(e.target.value)} /></div>
              <button type="submit" className="btn btn-primary">{isLogin ? 'Log In' : 'Sign Up'}</button>
            </form>
            {isLogin && (
              <div style={{ textAlign: 'center', marginTop: 12 }}>
                <button
                  className="btn btn-ghost"
                  onClick={() => { setShowForgotPassword(true); setAuthError(''); }}
                  style={{ fontSize: 13 }}
                >
                  Forgot Password?
                </button>
              </div>
            )}
            <div style={{ textAlign: 'center', marginTop: 16 }}>
              <button className="btn btn-ghost" onClick={() => setIsLogin(!isLogin)}>{isLogin ? 'Need an account? Sign Up' : 'Have an account? Log In'}</button>
            </div>

            {deferredPrompt && (
              <div style={{ textAlign: 'center', marginTop: 30 }}>
                <button className="btn btn-primary" onClick={handleInstallClick} style={{ background: 'var(--success)' }}>
                  ⬇️ Install Telly App natively
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ─── Admin Dashboard View ────────────────────────────────────────────────────
  if (view === 'admin') {
    return <AdminDashboard token={token} onClose={() => setView('dash')} />;
  }

  // ─── Call History View ───────────────────────────────────────────────────────
  if (view === 'callhistory') {
    return <CallHistory token={token} onClose={() => setView('dash')} />;
  }

  // ─── Settings View ───────────────────────────────────────────────────────────
  if (view === 'settings') {
    return <SettingsPanel token={token} user={user} onClose={() => setView('dash')} />;
  }

  // ─── Dashboard View ──────────────────────────────────────────────────────────
  if (view === 'dash') {
    return (
      <div className="telly-app">
        <header className="header">
          <div className="logo">TELLY</div>
          <div style={{ display: 'flex', gap: 8 }}>
            {user?.isAdmin && (
              <button style={{ background: 'transparent', border: '1px solid var(--panel-border)', color: 'white', borderRadius: 8, padding: '6px 12px' }} onClick={() => { setView('admin'); fetchAdminStats(); }}>📊</button>
            )}
            <button style={{ background: 'transparent', border: '1px solid var(--panel-border)', color: 'white', borderRadius: 8, padding: '6px 12px' }} onClick={logout}>Logout</button>
            <button style={{ background: 'transparent', border: '1px solid var(--panel-border)', color: 'white', borderRadius: 8, padding: '6px 12px', marginLeft: '8px' }} onClick={() => setShowBuyModal(true)}>Buy Telly Minutes</button>
          </div>
        </header>
        {showBuyModal && (
          <div style={{
            position: 'fixed',
            top: 0, left: 0, right: 0, bottom: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000
          }}>
            <div style={{
              background: 'white',
              padding: 20,
              borderRadius: 8,
              width: '90%',
              maxWidth: 400,
              boxShadow: '0 2px 10px rgba(0,0,0,0.2)'
            }}>
              <h3 style={{ marginTop: 0 }}>Buy Telly Minutes</h3>
              <p>Select a tier and enter your M-Pesa number to top up.</p>
              <div style={{ marginBottom: 15 }}>
                <label style={{ display: 'block', marginBottom: 5, fontSize: 14 }}>M-Pesa Phone Number</label>
                <input
                  type="text"
                  placeholder="e.g. 254712345678"
                  value={buyPhone}
                  onChange={e => setBuyPhone(e.target.value)}
                  style={{ width: '100%', background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.2)', color: '#333', padding: 10, borderRadius: 8 }}
                />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <button className="btn btn-primary" style={{ background: '#3b82f6' }} onClick={() => handleBuyMinutes(10)} disabled={buyLoading}>Quick Minutes (30 mins) - KES 10</button>
                <button className="btn btn-primary" style={{ background: '#3b82f6' }} onClick={() => handleBuyMinutes(30)} disabled={buyLoading}>Minutes Plus (120 mins) - KES 30</button>
                <button className="btn btn-primary" style={{ background: '#3b82f6' }} onClick={() => handleBuyMinutes(50)} disabled={buyLoading}>Daily Unlimited (24h) - KES 50</button>
                <button className="btn btn-primary" style={{ background: '#3b82f6' }} onClick={() => handleBuyMinutes(180)} disabled={buyLoading}>Weekly Unlimited (7d) - KES 180</button>
                <button className="btn btn-primary" style={{ background: '#3b82f6' }} onClick={() => handleBuyMinutes(900)} disabled={buyLoading}>Monthly Unlimited (30d) - KES 900</button>
                <button className="btn btn-primary" style={{ background: '#3b82f6' }} onClick={() => handleBuyMinutes(120)} disabled={buyLoading}>Weekend Boost (500 mins) - KES 120</button>
              </div>
              <div style={{ marginTop: 10, textAlign: 'right' }}>
                <button style={{ padding: 8, background: 'transparent', border: 'none', color: '#3b82f6', cursor: 'pointer' }} onClick={() => setShowBuyModal(false)}>Close</button>
              </div>
            </div>
          </div>
        )}
        <div className="main-content">
          <div className="glass-panel" style={{ textAlign: 'center' }}>
            <div style={{ width: 60, height: 60, borderRadius: 30, background: 'var(--primary)', margin: '0 auto 10px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, fontWeight: 'bold' }}>{user?.username?.[0]?.toUpperCase()}</div>
            <h2 style={{ margin: '0 0 5px' }}>{user?.username}</h2>
            <div style={{ display: 'inline-block', background: 'rgba(255,255,255,0.1)', padding: '4px 12px', borderRadius: 20, fontSize: 13, color: 'var(--accent)', cursor: 'pointer' }} onClick={() => navigator.clipboard.writeText(user?.tellyId)}>ID: {user?.tellyId} 📋</div>
          </div>

          <div className="glass-panel" style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
            <button
              className="btn btn-primary"
              style={{ flex: 1 }}
              onClick={() => setView('callhistory')}
            >
              📞 Call History
            </button>
            <button
              className="btn btn-primary"
              style={{ flex: 1 }}
              onClick={() => setView('settings')}
            >
              ⚙️ Settings
            </button>
            {deferredPrompt && (
              <button
                className="btn btn-primary"
                style={{ flex: 1, background: 'var(--success)' }}
                onClick={handleInstallClick}
              >
                ⬇️ Install App
              </button>
            )}
          </div>

          <form onSubmit={searchUsers} style={{ display: 'flex', gap: 10 }}>
            <div className="input-group" style={{ flex: 1, marginBottom: 0 }}><input placeholder="Search Telly ID..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} /></div>
            <button type="submit" className="btn btn-primary" style={{ width: 'auto' }}>Search</button>
          </form>

          {searchResults.length > 0 && (
            <div className="glass-panel">
              <h3 style={{ marginTop: 0, fontSize: 14, color: 'var(--text-muted)' }}>SEARCH RESULTS</h3>
              {searchResults.map(resUser => (
                <div key={resUser.id} className="user-item">
                  <span style={{ fontWeight: 'bold' }}>{resUser.username} <span style={{ fontWeight: 'normal', color: 'var(--text-muted)', fontSize: 12 }}>({resUser.tellyId})</span></span>
                  {resUser.id !== user.id && !savedContacts.some(c => c.id === resUser.id) && (
                    <button className="btn btn-ghost" style={{ width: 'auto', padding: '6px 12px', borderRadius: 20 }} onClick={() => addContact(resUser.tellyId)}>+ Add</button>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="glass-panel">
            <h3 style={{ marginTop: 0, fontSize: 14, color: 'var(--text-muted)' }}>SAVED CONTACTS</h3>
            {savedContacts.length === 0 && <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>You have no saved contacts yet.</p>}
            {savedContacts.map(contact => {
              const onlineEntry = onlineUsers.find(u => u.userId === contact.id);
              const remoteSocket = onlineEntry?.socketId;
              const isBusy = onlineEntry?.status === 'busy';
              return (
                <div key={contact.id} className="user-item">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ width: 10, height: 10, borderRadius: 5, background: isBusy ? '#f59e0b' : remoteSocket ? 'var(--success)' : 'var(--text-muted)' }} />
                    <span style={{ fontWeight: 'bold' }}>{contact.username} <span style={{ fontWeight: 'normal', color: 'var(--text-muted)', fontSize: 12 }}>({contact.tellyId})</span></span>
                    {isBusy && <span style={{ fontSize: 10, background: 'rgba(245,158,11,0.2)', color: '#f59e0b', borderRadius: 8, padding: '2px 6px' }}>BUSY</span>}
                  </div>
                  <button
                    className="btn btn-primary"
                    style={{ width: 'auto', padding: '6px 12px', borderRadius: 20, opacity: remoteSocket && !isBusy ? 1 : 0.4 }}
                    onClick={() => startCall(remoteSocket, contact.username, 'audio')}
                    disabled={!remoteSocket || isBusy}
                  >📞</button>
                </div>
              );
            })}
          </div>
        </div>
      </div >
    );
  }

  // ─── Call Overlay ────────────────────────────────────────────────────────────
  if (view === 'call') {
    return (
      <>
        <audio ref={remoteAudioRef} autoPlay playsInline style={{ display: 'none' }} />
        {callType === 'video' && (
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 0, background: '#000' }}>
            <video ref={remoteVideoRef} autoPlay playsInline style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          </div>
        )}
        <MobileCallUI
          callStatus={callStatus}
          remotePeer={remotePeer}
          callDuration={callDuration}
          answerCall={answerCall}
          declineCall={declineCall}
          endCallLocal={endCallLocal}
          localStream={localStream}
        />
      </>
    );
  }

  // ─── Post-Call Summary ────────────────────────────────────────────────────────
  if (view === 'postcall') {
    const routeLabel = { p2p: 'Direct P2P', turn: 'TURN Relay', sfu: 'SFU', undefined: '—' };
    const routeColor = { p2p: 'var(--success)', turn: '#f59e0b', sfu: 'var(--primary)' };

    // Core Advantage: Displaying Data Savings calculated against standard 1.2MB/min VoIP apps
    const standardVoipMB = postCallData ? (postCallData.durationSeconds / 60) * 1.2 : 0;
    const savedMB = postCallData ? Math.max(0, standardVoipMB - postCallData.mbUsed) : 0;
    const savedPercent = standardVoipMB > 0 ? Math.round((savedMB / standardVoipMB) * 100) : 0;

    return (
      <div className="telly-app" style={{ justifyContent: 'center', alignItems: 'center' }}>
        <div className="glass-panel" style={{ textAlign: 'center', maxWidth: 320, padding: 30 }}>
          <div style={{ width: 60, height: 60, borderRadius: 30, background: 'rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 30, margin: '0 auto 20px' }}>✓</div>
          {postCallData ? (
            <>
              <h2 style={{ marginTop: 0 }}>Call Ended</h2>
              <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>Your call with <strong>{postCallData.name}</strong> securely terminated.</p>

              <div style={{ background: 'rgba(0,0,0,0.3)', borderRadius: 12, padding: 16, marginBottom: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Duration</span>
                  <span style={{ fontWeight: 'bold' }}>{Math.floor(postCallData.durationSeconds / 60)}m {postCallData.durationSeconds % 60}s</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Data Used</span>
                  <span style={{ fontWeight: 'bold' }}>{postCallData.mbUsed} MB</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>Route Path</span>
                  <span style={{ fontWeight: 'bold', color: routeColor[postCallData.routePath] || 'white', background: 'rgba(255,255,255,0.08)', padding: '2px 10px', borderRadius: 10, fontSize: 13 }}>
                    {routeLabel[postCallData.routePath] || postCallData.routePath}
                  </span>
                </div>
              </div>

              {savedPercent > 0 && postCallData.durationSeconds > 10 && (
                <div style={{ marginBottom: 20, background: 'rgba(16, 185, 129, 0.15)', padding: '12px', borderRadius: 8, border: '1px solid rgba(16, 185, 129, 0.4)' }}>
                  <div style={{ color: '#4ade80', fontSize: 14, fontWeight: 'bold', marginBottom: 4 }}>🎉 Brilliant!</div>
                  <div style={{ color: '#a7f3d0', fontSize: 13, lineHeight: 1.4 }}>
                    You saved <strong>{savedPercent}% more data</strong> than standard VoIP apps on this call.
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              <h2 style={{ marginTop: 0 }}>Call Ended</h2>
              <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>Call complete.</p>
            </>
          )}
          <button className="btn btn-primary" onClick={() => { setPostCallData(null); setView('dash'); }}>Close</button>
        </div>
      </div>
    );
  }

  return null;
};

export default App;
