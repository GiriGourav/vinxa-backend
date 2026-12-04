package dev.vinxa.websocket;

import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.BinaryMessage;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.BinaryWebSocketHandler;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import dev.vinxa.entity.Meeting;
import dev.vinxa.entity.TranscriptLine;
import dev.vinxa.repository.MeetingRepository;
import dev.vinxa.repository.TranscriptLineRepository;

@Component
public class MeetingWebSocketHandler extends BinaryWebSocketHandler {
    private static final Logger logger = LoggerFactory.getLogger(MeetingWebSocketHandler.class);
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final MeetingRepository meetingRepository;
    private final TranscriptLineRepository transcriptLineRepository;
    private final HttpClient httpClient = HttpClient.newHttpClient();
    private final ConcurrentHashMap<String, SessionMetadata> sessions = new ConcurrentHashMap<>();

    public MeetingWebSocketHandler(MeetingRepository meetingRepository,
            TranscriptLineRepository transcriptLineRepository) {
        this.meetingRepository = meetingRepository;
        this.transcriptLineRepository = transcriptLineRepository;
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) {
        try {
            JsonNode payload = objectMapper.readTree(message.getPayload());
            String type = payload.path("type").asText();
            if ("ready".equals(type)) {
                String path = session.getUri().getPath();
                UUID meetingId = UUID.fromString(path.substring(path.lastIndexOf('/') + 1));
                sessions.put(session.getId(), new SessionMetadata(meetingId));
                session.sendMessage(new TextMessage("{\"type\":\"ready\"}"));
            } else if ("stop".equals(type)) {
                SessionMetadata metadata = sessions.get(session.getId());
                if (metadata == null || metadata.stopping) return;
                metadata.stopping = true;
                transcribeChunk(session, true);
                metadata.finishIfReady(session);
            }
        } catch (Exception e) {
            logger.warn("Invalid transcription WebSocket message", e);
        }
    }

    @Override
    protected void handleBinaryMessage(WebSocketSession session, BinaryMessage message) {
        SessionMetadata metadata = sessions.get(session.getId());
        if (metadata == null) return;
        ByteBuffer payload = message.getPayload();
        byte[] pcm = new byte[payload.remaining()];
        payload.get(pcm);
        metadata.buffer.write(pcm, 0, pcm.length);
        if (metadata.buffer.size() >= 32000 * 2 * 4) {
            transcribeChunk(session, false);
        }
    }

    private void transcribeChunk(WebSocketSession session, boolean finalChunk) {
        SessionMetadata metadata = sessions.get(session.getId());
        if (metadata == null || metadata.buffer.size() == 0) return;
        byte[] pcm = metadata.buffer.toByteArray();
        metadata.buffer.reset();
        metadata.pendingChunks.incrementAndGet();
        transcribeAsync(session, pcm, finalChunk);
    }

    private void transcribeAsync(WebSocketSession session, byte[] pcm, boolean finalChunk) {
        String apiKey = System.getenv("OPENAI_API_KEY");
        if (apiKey == null || apiKey.isBlank()) {
            sendError(session, "OpenAI transcription is unavailable");
            return;
        }
        new Thread(() -> {
            try {
                byte[] wav = pcmToWav(pcm);
                String boundary = "vinxa-" + UUID.randomUUID();
                ByteArrayOutputStream body = new ByteArrayOutputStream();
                appendMultipart(body, boundary, "model", "whisper-1");
                appendMultipart(body, boundary, "response_format", "verbose_json");
                body.write(("--" + boundary + "\r\n").getBytes(StandardCharsets.UTF_8));
                body.write("Content-Disposition: form-data; name=\"file\"; filename=\"audio.wav\"\r\n".getBytes());
                body.write("Content-Type: audio/wav\r\n\r\n".getBytes());
                body.write(wav);
                body.write(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));

                HttpRequest request = HttpRequest.newBuilder(URI.create("https://api.openai.com/v1/audio/transcriptions"))
                        .header("Authorization", "Bearer " + apiKey)
                        .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                        .POST(HttpRequest.BodyPublishers.ofByteArray(body.toByteArray()))
                        .build();
                HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
                if (response.statusCode() != 200) {
                    SessionMetadata metadata = sessions.get(session.getId());
                    if (metadata != null) {
                        metadata.pendingChunks.decrementAndGet();
                        metadata.finishIfReady(session);
                    }
                    sendError(session, "Whisper transcription failed");
                    return;
                }
                JsonNode payload = objectMapper.readTree(response.body());
                SessionMetadata metadata = sessions.get(session.getId());
                if (metadata == null) return;
                JsonNode segments = payload.path("segments");
                if (segments.isArray() && !segments.isEmpty()) {
                    for (JsonNode segment : segments) {
                        String text = segment.path("text").asText().trim();
                        if (text.isEmpty()) continue;
                        publishFinalSegment(session, metadata, text,
                                (long) ((metadata.elapsedMs + segment.path("start").asDouble(0) * 1000)));
                    }
                } else {
                    String text = payload.path("text").asText().trim();
                    if (!text.isEmpty()) {
                        publishFinalSegment(session, metadata, text, metadata.elapsedMs);
                    }
                }
                metadata.elapsedMs += (long) (pcm.length / 32.0);
                metadata.pendingChunks.decrementAndGet();
                metadata.finishIfReady(session);
            } catch (Exception e) {
                logger.warn("Whisper transcription error", e);
                SessionMetadata metadata = sessions.get(session.getId());
                if (metadata != null) {
                    metadata.pendingChunks.decrementAndGet();
                    metadata.finishIfReady(session);
                }
                sendError(session, "Whisper transcription failed");
            }
        }, "vinxa-whisper").start();
    }

    private void publishFinalSegment(WebSocketSession session, SessionMetadata metadata,
            String text, long timestampMs) throws Exception {
        UUID lineId = UUID.randomUUID();
        Meeting meeting = meetingRepository.findById(metadata.meetingId).orElse(null);
        if (meeting != null) {
            TranscriptLine line = new TranscriptLine(meeting, "Speaker 1", text, timestampMs);
            line.setId(lineId);
            transcriptLineRepository.save(line);
        }
        TranscriptUpdateMessage update = new TranscriptUpdateMessage(
                "transcriptUpdate", lineId, "Speaker 1", text, timestampMs, true);
        session.sendMessage(new TextMessage(objectMapper.writeValueAsString(
                java.util.Map.of("type", "transcriptUpdate", "data", update))));
    }

    private static void appendMultipart(ByteArrayOutputStream body, String boundary,
            String name, String value) throws Exception {
        body.write(("--" + boundary + "\r\n").getBytes(StandardCharsets.UTF_8));
        body.write(("Content-Disposition: form-data; name=\"" + name + "\"\r\n\r\n").getBytes());
        body.write(value.getBytes(StandardCharsets.UTF_8));
        body.write("\r\n".getBytes(StandardCharsets.UTF_8));
    }

    private static byte[] pcmToWav(byte[] pcm) {
        int channels = 1;
        int sampleRate = 16000;
        int bitsPerSample = 16;
        int byteRate = sampleRate * channels * bitsPerSample / 8;
        int blockAlign = channels * bitsPerSample / 8;
        byte[] wav = new byte[44 + pcm.length];
        ByteBuffer bb = ByteBuffer.wrap(wav).order(ByteOrder.LITTLE_ENDIAN);
        bb.put("RIFF".getBytes(StandardCharsets.US_ASCII));
        bb.putInt(36 + pcm.length);
        bb.put("WAVEfmt ".getBytes(StandardCharsets.US_ASCII));
        bb.putInt(16);
        bb.putShort((short) 1);
        bb.putShort((short) channels);
        bb.putInt(sampleRate);
        bb.putInt(byteRate);
        bb.putShort((short) blockAlign);
        bb.putShort((short) bitsPerSample);
        bb.put("data".getBytes(StandardCharsets.US_ASCII));
        bb.putInt(pcm.length);
        bb.position(44);
        bb.put(pcm);
        return wav;
    }

    private void sendError(WebSocketSession session, String message) {
        try {
            session.sendMessage(new TextMessage(objectMapper.writeValueAsString(
                    java.util.Map.of("type", "error", "message", message))));
        } catch (Exception ignored) {}
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus closeStatus) {
        SessionMetadata metadata = sessions.get(session.getId());
        if (metadata != null) {
            if (!metadata.stopping) {
                metadata.stopping = true;
                transcribeChunk(session, true);
            }
            meetingRepository.findById(metadata.meetingId).ifPresent(meeting -> {
                meeting.setTranscriptComplete(true);
                meetingRepository.save(meeting);
            });
        }
    }

    private static class SessionMetadata {
        final UUID meetingId;
        final ByteArrayOutputStream buffer = new ByteArrayOutputStream();
        final AtomicInteger pendingChunks = new AtomicInteger();
        boolean stopping;
        boolean completeSent;
        long elapsedMs;
        SessionMetadata(UUID meetingId) { this.meetingId = meetingId; }
        synchronized void finishIfReady(WebSocketSession session) {
            if (!stopping || pendingChunks.get() != 0 || completeSent) return;
            completeSent = true;
            try {
                session.sendMessage(new TextMessage("{\"type\":\"transcriptComplete\"}"));
            } catch (Exception ignored) {}
        }
    }

    public static class TranscriptUpdateMessage {
        private String type;
        private UUID id;
        private String speaker;
        private String text;
        private Long timestamp;
        private Boolean isFinal;

        public TranscriptUpdateMessage(String type, UUID id, String speaker, String text,
                Long timestamp, Boolean isFinal) {
            this.type = type; this.id = id; this.speaker = speaker;
            this.text = text; this.timestamp = timestamp; this.isFinal = isFinal;
        }
        public String getType() { return type; }
        public UUID getId() { return id; }
        public String getSpeaker() { return speaker; }
        public String getText() { return text; }
        public Long getTimestamp() { return timestamp; }
        public Boolean getIsFinal() { return isFinal; }
    }
}
