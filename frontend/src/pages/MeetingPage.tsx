import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../api';
import type { Meeting } from '../types';
import './MeetingPage.css';

export const MeetingPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [consentMicrophone, setConsentMicrophone] = useState(false);
  const [consentDeepgram, setConsentDeepgram] = useState(false);
  const [consentOpenAI, setConsentOpenAI] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [recordingTime, setRecordingTime] = useState(0);
  const [liveTranscript, setLiveTranscript] = useState<any[]>([]);

  useEffect(() => {
    if (!id) return;
    loadMeeting();
  }, [id]);

  const loadMeeting = async () => {
    try {
      const data = await api.getMeeting(id!);
      setMeeting(data);
    } catch (err: any) {
      if (err?.response?.status === 404) {
        navigate('/meetings', { replace: true });
        return;
      }
      setError(err instanceof Error ? err.message : 'Failed to load meeting');
    } finally {
      setLoading(false);
    }
  };

  const handleStartRecording = async () => {
    if (!consentMicrophone || !consentDeepgram || !consentOpenAI) {
      setError('Please check all consent boxes before recording');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: false,
      });

      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({
        sampleRate: 16000,
      });
      const analyzer = audioContext.createAnalyser();
      const source = audioContext.createMediaStreamSource(stream);
      source.connect(analyzer);

      const levelInterval = setInterval(() => {
        const data = new Uint8Array(analyzer.frequencyBinCount);
        analyzer.getByteFrequencyData(data);
        const avg = data.reduce((a, b) => a + b, 0) / data.length;
        setMicLevel(Math.min(100, (avg / 255) * 100));
      }, 100);

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws/meetings/${id}`;
      const webSocket = new WebSocket(wsUrl);

      webSocket.onopen = () => {
        webSocket.send(JSON.stringify({ type: 'ready' }));
      };

      webSocket.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          if (message.type === 'transcriptUpdate') {
            setLiveTranscript((prev) => {
              const idx = prev.findIndex((l) => l.id === message.data.id);
              if (idx >= 0) {
                prev[idx] = message.data;
              } else {
                prev.push(message.data);
              }
              return [...prev];
            });
          }
        } catch (e) {
          console.error('WebSocket message error:', e);
        }
      };

      const processor = audioContext.createScriptProcessor(4096, 1, 1);
      processor.onaudioprocess = (event) => {
        if (webSocket.readyState !== WebSocket.OPEN) return;
        const input = event.inputBuffer.getChannelData(0);
        const pcm = new ArrayBuffer(input.length * 2);
        const view = new DataView(pcm);
        for (let i = 0; i < input.length; i++) {
          const sample = Math.max(-1, Math.min(1, input[i]));
          view.setInt16(i * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
        }
        webSocket.send(pcm);
      };
      source.connect(processor);
      processor.connect(audioContext.destination);
      setIsRecording(true);

      const timer = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);

      (window as any).__recordingCleanup = {
        stop: () => {
          clearInterval(levelInterval);
          clearInterval(timer);
          processor.disconnect();
          stream.getTracks().forEach((track) => track.stop());
          audioContext.close();
        },
        ws: webSocket,
      };
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start recording');
    }
  };

  const handleStopRecording = () => {
    if ((window as any).__recordingCleanup) {
      const cleanup = (window as any).__recordingCleanup;
      cleanup.stop();
      if (cleanup.ws) {
        cleanup.ws.send(JSON.stringify({ type: 'stop' }));
        cleanup.ws.close();
      }
    }

    setIsRecording(false);
    setRecordingTime(0);
    setMicLevel(0);
  };

  if (loading) {
    return <div className="meeting-page container">Loading meeting...</div>;
  }

  if (!meeting) {
    return <div className="meeting-page container">Meeting not found</div>;
  }

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="meeting-page">
      <div className="container">
        <div className="page-header">
          <h1>{meeting.title}</h1>
          <button className="btn btn-secondary" onClick={() => navigate('/meetings')}>
            Back
          </button>
        </div>

        {error && <div className="error-banner">{error}</div>}

        <div className="recording-panel">
          {!isRecording ? (
            <div className="consent-section">
              <h2>Before You Start</h2>
              <p>Please consent to the following before recording:</p>

              <div className="consent-group">
                <label>
                  <input
                    type="checkbox"
                    checked={consentMicrophone}
                    onChange={(e) => setConsentMicrophone(e.target.checked)}
                  />
                  I consent to microphone access
                </label>
                <p className="consent-help">We will capture audio from your microphone</p>
              </div>

              <div className="consent-group">
                <label>
                  <input
                    type="checkbox"
                    checked={consentDeepgram}
                    onChange={(e) => setConsentDeepgram(e.target.checked)}
                  />
                  I consent to Deepgram processing
                </label>
                <p className="consent-help">Deepgram converts your speech to text</p>
              </div>

              <div className="consent-group">
                <label>
                  <input
                    type="checkbox"
                    checked={consentOpenAI}
                    onChange={(e) => setConsentOpenAI(e.target.checked)}
                  />
                  I consent to OpenAI processing
                </label>
                <p className="consent-help">OpenAI creates summaries and action items</p>
              </div>

              <button
                className="btn btn-primary btn-lg"
                onClick={handleStartRecording}
                disabled={!consentMicrophone || !consentDeepgram || !consentOpenAI}
              >
                Start Recording
              </button>
            </div>
          ) : (
            <div className="recording-section">
              <div className="recording-header">
                <div className="recording-indicator">
                  <span className="pulse"></span>
                  RECORDING
                </div>
                <div className="timer">{formatTime(recordingTime)}</div>
              </div>

              <div className="level-meter">
                <div className="level-label">Microphone Level</div>
                <div className="level-bar">
                  <div
                    className="level-fill"
                    style={{ width: `${micLevel}%` }}
                  ></div>
                </div>
              </div>

              <div className="transcript-section">
                <h3>Live Transcript</h3>
                <div className="transcript-box">
                  {liveTranscript.length === 0 ? (
                    <p className="transcript-placeholder">Waiting for speech...</p>
                  ) : (
                    liveTranscript.map((line, idx) => (
                      <div key={idx} className="transcript-line">
                        <span className="speaker">{line.speaker || 'Speaker'}</span>
                        <span className="text">{line.text}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <button
                className="btn btn-danger btn-lg btn-stop"
                onClick={handleStopRecording}
              >
                Stop Recording
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
