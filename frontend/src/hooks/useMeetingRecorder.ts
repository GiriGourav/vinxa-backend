import { useEffect, useRef, useState } from 'react';

export interface TranscriptLine {
  id: string;
  speaker?: string;
  text: string;
  timestampMs: number;
  isFinal?: boolean;
}

export interface UseMeetingRecorderOptions {
  meetingId: string;
  onTranscriptUpdate?: (line: TranscriptLine) => void;
  onError?: (error: Error) => void;
}

export const useMeetingRecorder = (options: UseMeetingRecorderOptions) => {
  const { meetingId, onTranscriptUpdate, onError } = options;

  const [isRecording, setIsRecording] = useState(false);
  const [isMicrophoneReady, setIsMicrophoneReady] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [recordingTime, setRecordingTime] = useState(0);
  const [transcript, setTranscript] = useState<TranscriptLine[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);
  const updateLineRef = useRef<Map<string, TranscriptLine>>(new Map());

  // Get WebSocket URL from current page
  const getWebSocketUrl = () => {
    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
    return `${protocol}://${window.location.host}/ws/meetings/${meetingId}`;
  };

  // Connect to WebSocket
  const connectWebSocket = () => {
    return new Promise<void>((resolve, reject) => {
      try {
        const ws = new WebSocket(getWebSocketUrl());

        ws.onopen = () => {
          wsRef.current = ws;
          setIsMicrophoneReady(true);
          resolve();
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);

            if (data.type === 'ready') {
              // Backend is ready for more audio
            } else if (data.type === 'transcript_update') {
              const line: TranscriptLine = {
                id: data.lineId,
                speaker: data.speaker,
                text: data.text,
                timestampMs: data.timestampMs,
                isFinal: data.isFinal,
              };

              if (data.isFinal) {
                // This is a final line, save it
                setTranscript((prev) => {
                  const existing = prev.find((l) => l.id === line.id);
                  if (existing) {
                    return prev.map((l) =>
                      l.id === line.id ? { ...l, ...line, isFinal: true } : l
                    );
                  }
                  return [...prev, line];
                });
                updateLineRef.current.delete(line.id);
              } else {
                // This is an interim update
                updateLineRef.current.set(line.id, line);
              }

              onTranscriptUpdate?.(line);
            }
          } catch (e) {
            console.error('Failed to parse WebSocket message:', e);
          }
        };

        ws.onerror = (event) => {
          const error = new Error(`WebSocket error: ${event.type}`);
          reject(error);
          onError?.(error);
        };

        ws.onclose = () => {
          setIsMicrophoneReady(false);
          wsRef.current = null;
        };
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        reject(err);
        onError?.(err);
      }
    });
  };

  // Start recording
  const startRecording = async () => {
    try {
      // Connect WebSocket first
      await connectWebSocket();

      // Request microphone permission
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      // Setup audio context for microphone level monitoring
      const audioContext = new AudioContext();
      audioContextRef.current = audioContext;

      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      analyserRef.current = analyser;

      const source = audioContext.createMediaStreamSource(stream);
      source.connect(analyser);

      // Start recording with MediaRecorder
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: 'audio/webm',
      });
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(event.data);
        }
      };

      mediaRecorder.start(100); // Send audio chunks every 100ms

      // Monitor microphone level
      const updateMicLevel = () => {
        if (analyserRef.current) {
          const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
          analyserRef.current.getByteFrequencyData(dataArray);
          const average = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
          setMicLevel(Math.round(average));
        }
      };

      const micLevelInterval = setInterval(updateMicLevel, 100);

      setIsRecording(true);
      setRecordingTime(0);

      // Start timer
      timerRef.current = setInterval(() => {
        setRecordingTime((t) => t + 1);
      }, 1000);

      // Cleanup on unmount would happen in stopRecording
      return () => clearInterval(micLevelInterval);
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      onError?.(err);
      throw err;
    }
  };

  // Stop recording
  const stopRecording = async () => {
    if (!isRecording) return;

    // Stop timer
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }

    // Stop media recorder
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      await new Promise<void>((resolve) => {
        mediaRecorderRef.current!.onstop = () => resolve();
        mediaRecorderRef.current!.stop();
      });
    }

    // Stop audio stream
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }

    // Close audio context
    if (audioContextRef.current) {
      await audioContextRef.current.close();
      audioContextRef.current = null;
    }

    // Send stop message and close WebSocket
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'stop' }));
      wsRef.current.close();
    }

    setIsRecording(false);
    setMicLevel(0);
    setIsMicrophoneReady(false);
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (isRecording) {
        stopRecording();
      }
    };
  }, []);

  return {
    isRecording,
    isMicrophoneReady,
    micLevel,
    recordingTime,
    transcript,
    startRecording,
    stopRecording,
  };
};
