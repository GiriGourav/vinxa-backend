import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import './Call.css';

export const CallLobbyPage = () => {
  const { token } = useParams();
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [name, setName] = useState('');
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [camera, setCamera] = useState('');
  const [microphone, setMicrophone] = useState('');
  const [cameraOff, setCameraOff] = useState(false);
  const [micOff, setMicOff] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getCallRoom(token || '').catch(() => setError('This invite link is invalid or expired.'));
    navigator.mediaDevices?.enumerateDevices().then(setDevices);
  }, [token]);

  useEffect(() => {
    if (videoRef.current && stream) videoRef.current.srcObject = stream;
  }, [stream]);

  const preview = async () => {
    try {
      setError('');
      if (stream) stream.getTracks().forEach(track => track.stop());
      const next = await navigator.mediaDevices.getUserMedia({
        video: cameraOff ? false : { deviceId: camera ? { exact: camera } : undefined },
        audio: micOff ? false : { deviceId: microphone ? { exact: microphone } : undefined },
      });
      setStream(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not access camera or microphone');
    }
  };

  const join = () => {
    if (!name.trim()) {
      setError('Enter a display name.');
      return;
    }
    sessionStorage.setItem('vinxa-call-name', name.trim());
    sessionStorage.setItem('vinxa-call-camera-off', String(cameraOff));
    sessionStorage.setItem('vinxa-call-mic-off', String(micOff));
    if (stream) stream.getTracks().forEach(track => track.stop());
    navigate(`/call/${token}/room`);
  };

  return (
    <div className="call-lobby">
      <section className="call-preview panel">
        {cameraOff ? (
          <div className="camera-off-preview">Camera off</div>
        ) : (
          <video ref={videoRef} autoPlay muted playsInline />
        )}
      </section>
      <section className="call-controls panel">
        <h1>Join meeting</h1>
        {error && <div className="error-banner">{error}</div>}
        <label>Display name
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Your name" />
        </label>
        <label>Camera
          <select value={camera} onChange={e => setCamera(e.target.value)}>
            <option value="">Default camera</option>
            {devices.filter(d => d.kind === 'videoinput').map(d =>
              <option key={d.deviceId} value={d.deviceId}>{d.label || 'Camera'}</option>)}
          </select>
        </label>
        <label>Microphone
          <select value={microphone} onChange={e => setMicrophone(e.target.value)}>
            <option value="">Default microphone</option>
            {devices.filter(d => d.kind === 'audioinput').map(d =>
              <option key={d.deviceId} value={d.deviceId}>{d.label || 'Microphone'}</option>)}
          </select>
        </label>
        <div className="toggle-row">
          <label><input type="checkbox" checked={cameraOff} onChange={e => setCameraOff(e.target.checked)} /> Camera off</label>
          <label><input type="checkbox" checked={micOff} onChange={e => setMicOff(e.target.checked)} /> Microphone off</label>
        </div>
        <button className="btn btn-secondary" onClick={preview}>Preview devices</button>
        <button className="btn btn-primary" onClick={join}>Join call</button>
        <p className="privacy-note">Joining the call does not grant recording or transcription permission.</p>
      </section>
    </div>
  );
};
