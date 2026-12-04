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
  const [isRecording, setIsRecording] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [recordingTime, setRecordingTime] = useState(0);
  const [liveTranscript, setLiveTranscript] = useState<any[]>([]);
  const [speakerLabel, setSpeakerLabel] = useState('Speaker 1');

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
    if (!consentMicrophone || !consentDeepgram) {
      setError('Please check microphone and browser speech consent');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: false,
      });

      const SpeechRecognitionConstructor =
        (window as any).SpeechRecognition ||
        (window as any).webkitSpeechRecognition;
      if (!SpeechRecognitionConstructor) {
        stream.getTracks().forEach(track => track.stop());
        setError('Browser speech-to-text is not supported here. Use Chrome or Edge.');
        return;
      }

      const recognition = new SpeechRecognitionConstructor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';
      recognition.onresult = (event: any) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result[0]?.transcript?.trim();
          if (!text) continue;
          if (result.isFinal) {
            const lineId = crypto.randomUUID();
            const timestamp = recordingTime * 1000;
            const finalLine = {
              id: lineId,
              speaker: speakerLabel,
              text,
              timestamp,
              isFinal: true,
            };
            setLiveTranscript(prev => [...prev, finalLine]);
            api.saveTranscriptLine(id!, {
              id: lineId,
              speaker: speakerLabel,
              text,
              timestamp,
              isFinal: true,
            } as any).catch((saveError) => {
              setError(saveError instanceof Error
                ? `Transcript not saved: ${saveError.message}`
                : 'Transcript not saved');
            });
          } else {
            interim += `${text} `;
          }
        }
        if (interim) {
          setLiveTranscript(prev => {
            const existing = prev.filter(line => line.isFinal);
            return [...existing, {
              id: 'browser-interim',
              speaker: 'Live',
              text: interim.trim(),
              timestamp: recordingTime * 1000,
              isFinal: false,
            }];
          });
        }
      };
      recognition.onerror = (event: any) => {
        setError(event.error === 'not-allowed'
          ? 'Speech recognition permission was denied.'
          : `Speech recognition unavailable: ${event.error}`);
      };
      recognition.start();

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

      setIsRecording(true);

      const timer = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);

      (window as any).__recordingCleanup = {
        stop: () => {
          clearInterval(levelInterval);
          clearInterval(timer);
          recognition.stop();
          stream.getTracks().forEach((track) => track.stop());
          audioContext.close();
        },
      };
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start recording');
    }
  };

  const handleStopRecording = () => {
    if ((window as any).__recordingCleanup) {
      const cleanup = (window as any).__recordingCleanup;
      cleanup.stop();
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
                  I consent to browser speech recognition
                </label>
                <p className="consent-help">Chrome or Edge converts speech locally in the browser</p>
              </div>

              <button
                className="btn btn-primary btn-lg"
                onClick={handleStartRecording}
                disabled={!consentMicrophone || !consentDeepgram}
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

              <label className="speaker-label-control">
                Speaking now
                <select value={speakerLabel} onChange={(event) => setSpeakerLabel(event.target.value)}>
                  <option value="Speaker 1">Speaker 1</option>
                  <option value="Speaker 2">Speaker 2</option>
                  <option value="Gourav">Gourav</option>
                </select>
              </label>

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
              <button
                className="btn btn-secondary"
                onClick={() => navigate(`/meetings/${id}/review`)}
                type="button"
              >
                Review transcript
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
