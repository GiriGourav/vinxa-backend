package dev.vinxa.websocket;

import java.nio.ByteBuffer;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.BinaryMessage;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.BinaryWebSocketHandler;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.deepgram.DeepgramClient;
import com.deepgram.resources.listen.v1.types.ListenV1CloseStream;
import com.deepgram.resources.listen.v1.types.ListenV1CloseStreamType;
import com.deepgram.resources.listen.v1.websocket.V1ConnectOptions;
import com.deepgram.resources.listen.v1.websocket.V1WebSocketClient;
import com.deepgram.types.ListenV1Diarize;
import com.deepgram.types.ListenV1Encoding;
import com.deepgram.types.ListenV1InterimResults;
import com.deepgram.types.ListenV1Language;
import com.deepgram.types.ListenV1Model;
import com.deepgram.types.ListenV1Punctuate;
import com.deepgram.types.ListenV1SampleRate;
import okio.ByteString;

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

    // Session metadata: maps sessionId -> {meetingId, ownerId}
    private final ConcurrentHashMap<String, SessionMetadata> sessionMetadata = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, V1WebSocketClient> deepgramSessions = new ConcurrentHashMap<>();
    private final DeepgramClient deepgramClient;

    public MeetingWebSocketHandler(MeetingRepository meetingRepository,
            TranscriptLineRepository transcriptLineRepository) {
        this.meetingRepository = meetingRepository;
        this.transcriptLineRepository = transcriptLineRepository;
        this.deepgramClient = DeepgramClient.builder().build();
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) throws Exception {
        logger.info("WebSocket connected: {}", session.getId());
        // Session metadata will be set by the client on first message
    }

    @Override
    protected void handleBinaryMessage(WebSocketSession session, BinaryMessage message) throws Exception {
        SessionMetadata metadata = sessionMetadata.get(session.getId());
        if (metadata == null) {
            session.close(CloseStatus.SERVER_ERROR);
            return;
        }

        logger.debug("Received {} bytes from {}", message.getPayload().remaining(), session.getId());
        ByteBuffer payload = message.getPayload();
        byte[] audioData = new byte[payload.remaining()];
        payload.get(audioData);
        V1WebSocketClient deepgram = deepgramSessions.get(session.getId());
        if (deepgram != null) {
            deepgram.sendMedia(ByteString.of(audioData));
        }
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) {
        String type;
        try {
            var payload = objectMapper.readTree(message.getPayload());
            type = payload.path("type").asText();
        } catch (Exception e) {
            logger.warn("Invalid WebSocket text message", e);
            return;
        }

        if ("ready".equals(type)) {
            String path = session.getUri() != null ? session.getUri().getPath() : "";
            String[] parts = path.split("/");
            UUID meetingId = UUID.fromString(parts[parts.length - 1]);
            String ownerId = "default-user";
            initializeSession(session, meetingId, ownerId);
            startDeepgramSession(session, meetingId);
            try {
                session.sendMessage(new TextMessage("{\"type\":\"ready\"}"));
            } catch (Exception ignored) {
            }
            return;
        }

        if ("stop".equals(type)) {
            V1WebSocketClient deepgram = deepgramSessions.get(session.getId());
            if (deepgram != null) {
                deepgram.sendCloseStream(ListenV1CloseStream.builder()
                        .type(ListenV1CloseStreamType.CLOSE_STREAM)
                        .build());
            }
        }
    }

    private void startDeepgramSession(WebSocketSession session, UUID meetingId) {
        V1WebSocketClient deepgram = deepgramClient.listen().v1().v1WebSocket();
        SessionMetadata metadata = sessionMetadata.get(session.getId());
        if (metadata == null) {
            return;
        }

        deepgram.onResults(results -> {
            var channel = results.getChannel();
            if (channel.getAlternatives().isEmpty()) {
                return;
            }
            var alternative = channel.getAlternatives().get(0);
            String text = alternative.getTranscript();
            if (text == null || text.isBlank()) {
                return;
            }

            String speaker = "Speaker";
            if (!alternative.getWords().isEmpty()) {
                var firstWord = alternative.getWords().get(0);
                if (firstWord.getSpeaker().isPresent()) {
                    speaker = "Speaker " + (firstWord.getSpeaker().get() + 1);
                }
            }

            UUID lineId = metadata.provisionalLineId;
            boolean isFinal = results.getIsFinal().orElse(false)
                    || results.getSpeechFinal().orElse(false);

            if (isFinal) {
                lineId = UUID.randomUUID();
                Meeting meeting = meetingRepository.findById(meetingId).orElse(null);
                if (meeting == null) {
                    return;
                }
                TranscriptLine saved = new TranscriptLine(
                        meeting,
                        speaker,
                        text,
                        (long) (results.getStart() * 1000));
                saved.setId(lineId);
                transcriptLineRepository.save(saved);
                metadata.provisionalLineId = UUID.randomUUID();
            }

            try {
                var update = new TranscriptUpdateMessage(
                        "transcriptUpdate", lineId, speaker, text,
                        (long) (results.getStart() * 1000), isFinal);
                String json = objectMapper.writeValueAsString(
                        java.util.Map.of("type", "transcriptUpdate", "data", update));
                session.sendMessage(new TextMessage(json));
            } catch (Exception e) {
                logger.warn("Could not send transcript update", e);
            }
        });

        deepgram.onError(error -> logger.warn("Deepgram session error: {}", error.getMessage()));
        deepgram.onErrorMessage(error -> logger.warn(
                "Deepgram API error {}: {}", error.getVariant(), error.getDescription()));

        try {
            deepgram.connect(V1ConnectOptions.builder()
                    .model(ListenV1Model.NOVA3)
                    .encoding(ListenV1Encoding.OGG_OPUS)
                    .sampleRate(ListenV1SampleRate.of(48000))
                    .language(ListenV1Language.of("en"))
                    .interimResults(ListenV1InterimResults.TRUE)
                    .diarize(ListenV1Diarize.TRUE)
                    .punctuate(ListenV1Punctuate.TRUE)
                    .build())
                    .get(10, TimeUnit.SECONDS);
            deepgramSessions.put(session.getId(), deepgram);
        } catch (Exception e) {
            logger.error("Could not connect to Deepgram", e);
            try {
                session.sendMessage(new TextMessage(
                        "{\"type\":\"error\",\"message\":\"Transcription service unavailable\"}"));
            } catch (Exception ignored) {
            }
            deepgram.close();
        }
    }

    @Override
    public void handleTransportError(WebSocketSession session, Throwable exception) throws Exception {
        logger.error("WebSocket transport error for session {}: ", session.getId(), exception);
        sessionMetadata.remove(session.getId());
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus closeStatus) throws Exception {
        logger.info("WebSocket closed: {} with status {}", session.getId(), closeStatus);
        V1WebSocketClient deepgram = deepgramSessions.remove(session.getId());
        if (deepgram != null) {
            deepgram.close();
        }
        SessionMetadata metadata = sessionMetadata.remove(session.getId());
        if (metadata != null) {
            Meeting meeting = meetingRepository.findById(metadata.meetingId).orElse(null);
            if (meeting != null) {
                meeting.setTranscriptComplete(true);
                meetingRepository.save(meeting);
            }
        }
    }

    // Helper method to initialize a session
    public void initializeSession(WebSocketSession session, UUID meetingId, String ownerId) {
        sessionMetadata.put(session.getId(), new SessionMetadata(meetingId, ownerId));
    }

    // Helper method to add a transcript line
    public void addTranscriptLine(UUID meetingId, String speaker, String text, Long timestampMs) {
        Meeting meeting = meetingRepository.findById(meetingId).orElse(null);
        if (meeting != null) {
            TranscriptLine line = new TranscriptLine(meeting, speaker, text, timestampMs);
            transcriptLineRepository.save(line);
        }
    }

    // Helper method to send transcript update to a session
    public void sendTranscriptUpdate(WebSocketSession session, TranscriptUpdateMessage update)
            throws Exception {
        String json = objectMapper.writeValueAsString(update);
        session.sendMessage(new TextMessage(json));
    }

    // Inner class for session metadata
    private static class SessionMetadata {
        UUID meetingId;
        String ownerId;
        UUID provisionalLineId = UUID.randomUUID();

        SessionMetadata(UUID meetingId, String ownerId) {
            this.meetingId = meetingId;
            this.ownerId = ownerId;
        }
    }

    // DTO for transcript updates
    public static class TranscriptUpdateMessage {
        private String type;
        private UUID lineId;
        private String speaker;
        private String text;
        private Long timestampMs;
        private Boolean isFinal;

        public TranscriptUpdateMessage() {
        }

        public TranscriptUpdateMessage(String type, UUID lineId, String speaker, String text,
                Long timestampMs, Boolean isFinal) {
            this.type = type;
            this.lineId = lineId;
            this.speaker = speaker;
            this.text = text;
            this.timestampMs = timestampMs;
            this.isFinal = isFinal;
        }

        public String getType() {
            return type;
        }

        public void setType(String type) {
            this.type = type;
        }

        public UUID getLineId() {
            return lineId;
        }

        public UUID getId() {
            return lineId;
        }

        public void setLineId(UUID lineId) {
            this.lineId = lineId;
        }

        public String getSpeaker() {
            return speaker;
        }

        public void setSpeaker(String speaker) {
            this.speaker = speaker;
        }

        public String getText() {
            return text;
        }

        public void setText(String text) {
            this.text = text;
        }

        public Long getTimestampMs() {
            return timestampMs;
        }

        public Long getTimestamp() {
            return timestampMs;
        }

        public void setTimestampMs(Long timestampMs) {
            this.timestampMs = timestampMs;
        }

        public Boolean getIsFinal() {
            return isFinal;
        }

        public void setIsFinal(Boolean isFinal) {
            this.isFinal = isFinal;
        }
    }
}
