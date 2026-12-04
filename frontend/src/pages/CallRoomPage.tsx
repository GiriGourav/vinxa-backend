import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import './Call.css';

type Peer = RTCPeerConnection;

export const CallRoomPage = () => {
  const { token } = useParams();
  const navigate = useNavigate();
  const localVideo = useRef<HTMLVideoElement>(null);
  const remoteVideo = useRef<HTMLVideoElement>(null);
  const socketRef = useRef<WebSocket | null>(null);
  const peerRef = useRef<Peer | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const participantId = useRef(crypto.randomUUID());
  const initiatedOffer = useRef(false);
  const [status, setStatus] = useState('Connecting');
  const [participants, setParticipants] = useState<{participantId:string; displayName:string; host:boolean}[]>([]);
  const [muted, setMuted] = useState(sessionStorage.getItem('vinxa-call-mic-off') === 'true');
  const [cameraOff, setCameraOff] = useState(sessionStorage.getItem('vinxa-call-camera-off') === 'true');
  const [chat, setChat] = useState<{name:string;text:string}[]>([]);
  const [chatText, setChatText] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const [roomFull, setRoomFull] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let disposed = false;
    (async () => {
      try {
        const apiHost = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const ws = new WebSocket(`${apiHost}//${window.location.host}/ws/calls/${token}`);
        socketRef.current = ws;

        let stream: MediaStream | null = null;
        if (navigator.mediaDevices?.getUserMedia) {
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              video: sessionStorage.getItem('vinxa-call-camera-off') !== 'true',
              audio: sessionStorage.getItem('vinxa-call-mic-off') !== 'true',
            });
            streamRef.current = stream;
            if (localVideo.current) localVideo.current.srcObject = stream;
          } catch (mediaError) {
            if (!disposed) {
              setError(mediaError instanceof Error
                ? `Media unavailable: ${mediaError.message}`
                : 'Media unavailable');
            }
          }
        } else {
          setError('Camera and microphone are unavailable in this browser.');
        }

        const iceServers: RTCIceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }];
        const peer = new RTCPeerConnection({ iceServers });
        peerRef.current = peer;
        stream?.getTracks().forEach(track => peer.addTrack(track, stream));
        peer.ontrack = event => {
          if (remoteVideo.current) remoteVideo.current.srcObject = event.streams[0];
        };
        peer.onicecandidate = event => {
          if (event.candidate && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({
              type: 'signal', roomId: token, target: null,
              kind: 'ice', candidate: event.candidate,
            }));
          }
        };
        peer.onconnectionstatechange = () => setStatus(peer.connectionState);

        ws.onmessage = async event => {
          const payload = JSON.parse(event.data);
          if (payload.type === 'room-full') {
            setRoomFull(true);
            setError(payload.message);
          } else if (payload.type === 'participants') {
            setParticipants(payload.participants);
            const self = payload.participants.find(
              (participant: {participantId:string}) => participant.participantId === participantId.current
            );
            if (payload.participants.length === 2 && self && !self.host && !initiatedOffer.current) {
              initiatedOffer.current = true;
              const offer = await peer.createOffer();
              await peer.setLocalDescription(offer);
              ws.send(JSON.stringify({ type: 'signal', roomId: token, kind: 'offer', offer }));
            }
          } else if (payload.type === 'participant-left') {
            setStatus('Participant disconnected');
            setParticipants(prev => prev.filter(p => p.participantId !== participantId.current));
          } else if (payload.type === 'chat') {
            setChat(prev => [...prev, { name: payload.name, text: payload.text }]);
          } else if (payload.kind === 'offer') {
            await peer.setRemoteDescription(payload.offer);
            const answer = await peer.createAnswer();
            await peer.setLocalDescription(answer);
            ws.send(JSON.stringify({ type: 'signal', roomId: token, kind: 'answer', answer }));
          } else if (payload.kind === 'answer') {
            await peer.setRemoteDescription(payload.answer);
          } else if (payload.kind === 'ice') {
            await peer.addIceCandidate(payload.candidate);
          }
        };

        ws.onopen = async () => {
          ws.send(JSON.stringify({
            type: 'join', roomId: token,
            participantId: participantId.current,
            displayName: sessionStorage.getItem('vinxa-call-name') || 'Guest',
          }));
          setStatus('Waiting for participant');
          if (participants.length > 0) {
            const offer = await peer.createOffer();
            await peer.setLocalDescription(offer);
            ws.send(JSON.stringify({ type: 'signal', roomId: token, kind: 'offer', offer }));
          }
        };
      } catch (e) {
        if (!disposed) setError(e instanceof Error ? e.message : 'Could not join call');
      }
    })();
    return () => {
      disposed = true;
      socketRef.current?.send(JSON.stringify({ type: 'leave', roomId: token }));
      socketRef.current?.close();
      peerRef.current?.close();
      streamRef.current?.getTracks().forEach(track => track.stop());
    };
  }, [token]);

  const toggleTrack = (kind: 'audio' | 'video') => {
    const stream = streamRef.current;
    if (!stream) return;
    if (kind === 'audio') {
      const next = !muted;
      stream.getAudioTracks().forEach(track => track.enabled = !next);
      setMuted(next);
    } else {
      const next = !cameraOff;
      stream.getVideoTracks().forEach(track => track.enabled = !next);
      setCameraOff(next);
    }
  };

  const sendChat = () => {
    if (!chatText.trim()) return;
    const ws = socketRef.current;
    ws?.send(JSON.stringify({
      type: 'chat', roomId: token,
      name: sessionStorage.getItem('vinxa-call-name') || 'Guest',
      text: chatText.trim(),
    }));
    setChatText('');
  };

  const leave = () => {
    socketRef.current?.send(JSON.stringify({ type: 'leave', roomId: token }));
    navigate('/meetings');
  };

  const localName = sessionStorage.getItem('vinxa-call-name') || 'Guest';
  const remoteName = participants.find(p => p.participantId !== participantId.current)?.displayName || 'Waiting';

  return (
    <div className="call-room">
      {error && <div className="error-banner call-error">{error}</div>}
      {roomFull ? (
        <div className="room-full panel"><h1>Room full</h1><button className="btn btn-primary" onClick={() => navigate('/meetings')}>Return</button></div>
      ) : (
        <>
          <header className="call-status">
            <span>{status}</span>
            <span>{Math.max(1, participants.length)}/2 participants</span>
          </header>
          <main className="call-grid">
            <div className="video-tile local"><video ref={localVideo} autoPlay muted playsInline /><span>{localName}</span></div>
            <div className="video-tile remote"><video ref={remoteVideo} autoPlay playsInline /><span>{remoteName}</span></div>
          </main>
          {chatOpen && (
            <aside className="call-chat panel">
              <h2>Chat</h2>
              <div className="chat-list">{chat.map((item, i) => <p key={i}><strong>{item.name}</strong> {item.text}</p>)}</div>
              <input value={chatText} onChange={e => setChatText(e.target.value)} onKeyDown={e => e.key === 'Enter' && sendChat()} />
              <button className="btn btn-primary btn-sm" onClick={sendChat}>Send</button>
            </aside>
          )}
          <footer className="call-toolbar" aria-label="Call controls">
            <button className="btn btn-secondary" onClick={() => toggleTrack('audio')}>{muted ? 'Unmute' : 'Mute'}</button>
            <button className="btn btn-secondary" onClick={() => toggleTrack('video')}>{cameraOff ? 'Start camera' : 'Stop camera'}</button>
            <button className="btn btn-secondary" onClick={() => setChatOpen(v => !v)}>Chat</button>
            <button className="btn btn-secondary" disabled>Share screen</button>
            <button className="btn btn-secondary" disabled>Record</button>
            <button className="btn btn-secondary" disabled>Transcribe</button>
            <button className="btn btn-danger" onClick={leave}>Leave</button>
          </footer>
        </>
      )}
    </div>
  );
};
