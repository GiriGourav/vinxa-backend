package dev.vinxa.websocket;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.WebSocket;
import java.nio.ByteBuffer;
import java.util.UUID;
import java.util.concurrent.CompletionStage;
import java.util.concurrent.ConcurrentHashMap;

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
    private final ConcurrentHashMap<String, WebSocket> speechmaticsSessions = new ConcurrentHashMap<>();

    public MeetingWebSocketHandler(MeetingRepository meetingRepository,
            TranscriptLineRepository transcriptLineRepository) {
        this.meetingRepository = meetingRepository;
        this.transcriptLineRepository = transcriptLineRepository;
    }

    @Override
    protected void handleBinaryMessage(WebSocketSession session, BinaryMessage message) {
        SessionMetadata metadata = sessions.get(session.getId());
        WebSocket speechmatics = speechmaticsSessions.get(session.getId());
        if (metadata == null || speechmatics == null) {
            return;
        }
        ByteBuffer payload = message.getPayload();
        byte[] audio = new byte[payload.remaining()];
        payload.get(audio);
        speechmatics.sendBinary(ByteBuffer.wrap(audio), true);
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) {
        try {
            JsonNode payload = objectMapper.readTree(message.getPayload());
            String type = payload.path("type").asText();
            if ("ready".equals(type)) {
                String path = session.getUri().getPath();
                UUID meetingId = UUID.fromString(path.substring(path.lastIndexOf('/') + 1));
                sessions.put(session.getId(), new SessionMetadata(meetingId, "default-user"));
                startSpeechmatics(session, meetingId);
            } else if ("stop".equals(type)) {
                WebSocket speechmatics = speechmaticsSessions.get(session.getId());
                if (speechmatics != null) {
                    speechmatics.sendText("{\"message\":\"EndOfStream\",\"last_seq_no\":0}", true);
                }
            }
        } catch (Exception e) {
            logger.warn("Invalid meeting WebSocket message", e);
        }
    }

    private void startSpeechmatics(WebSocketSession browserSession, UUID meetingId) {
        String apiKey = System.getenv("SPEECHMATICS_API_KEY");
        if (apiKey == null || apiKey.isBlank()) {
            sendBrowserError(browserSession, "Speechmatics API key is not configured");
            return;
        }

        try {
            HttpRequest tokenRequest = HttpRequest.newBuilder(
                    URI.create("https://mp.speechmatics.com/v1/api_keys?type=rt&region=eu"))
                    .header("Authorization", "Bearer " + apiKey)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString("{\"ttl\":3600}"))
                    .build();
            HttpResponse<String> tokenResponse = httpClient.send(tokenRequest,
                    HttpResponse.BodyHandlers.ofString());
            if (tokenResponse.statusCode() != 200) {
                sendBrowserError(browserSession, "Speechmatics authentication failed");
                return;
            }
            String jwt = objectMapper.readTree(tokenResponse.body()).path("key_value").asText();
            if (jwt.isBlank()) {
                sendBrowserError(browserSession, "Speechmatics authentication failed");
                return;
            }

            WebSocket speechmatics = httpClient.newWebSocketBuilder()
                    .buildAsync(URI.create("wss://eu2.rt.speechmatics.com/v2?jwt=" + jwt),
                            new WebSocket.Listener() {
                        private final StringBuilder textBuffer = new StringBuilder();

                        @Override
                        public void onOpen(WebSocket webSocket) {
                            webSocket.request(1);
                            try {
                                String start = """
                                    {"message":"StartRecognition","audio_format":{"type":"raw","encoding":"pcm_s16le","sample_rate":16000},"transcription_config":{"language":"en","model":"enhanced","max_delay":0.7,"enable_partials":true,"diarization":"speaker"}}
                                    """;
                                webSocket.sendText(start, true);
                                browserSession.sendMessage(new TextMessage("{\"type\":\"ready\"}"));
                            } catch (Exception e) {
                                logger.warn("Could not start Speechmatics recognition", e);
                            }
                        }

                        @Override
                        public CompletionStage<?> onText(WebSocket webSocket, CharSequence data,
                                boolean last) {
                            textBuffer.append(data);
                            if (last) {
                                handleSpeechmaticsMessage(browserSession, meetingId, textBuffer.toString());
                                textBuffer.setLength(0);
                            }
                            webSocket.request(1);
                            return null;
                        }

                        @Override
                        public void onError(WebSocket webSocket, Throwable error) {
                            logger.warn("Speechmatics WebSocket error", error);
                            sendBrowserError(browserSession, "Speechmatics transcription unavailable");
                        }

                        @Override
                        public CompletionStage<?> onClose(WebSocket webSocket, int statusCode,
                                String reason) {
                            speechmaticsSessions.remove(browserSession.getId());
                            return null;
                        }
                    }).get();

            speechmaticsSessions.put(browserSession.getId(), speechmatics);
        } catch (Exception e) {
            logger.warn("Could not connect to Speechmatics", e);
            sendBrowserError(browserSession, "Speechmatics transcription unavailable");
        }
    }

    private void handleSpeechmaticsMessage(WebSocketSession browserSession, UUID meetingId,
            String json) {
        try {
            JsonNode payload = objectMapper.readTree(json);
            String message = payload.path("message").asText();
            if (!"AddTranscript".equals(message) && !"AddPartialTranscript".equals(message)) {
                return;
            }

            StringBuilder transcript = new StringBuilder();
            String speaker = "Speaker";
            for (JsonNode result : payload.path("results")) {
                JsonNode alternatives = result.path("alternatives");
                if (alternatives.isArray() && !alternatives.isEmpty()) {
                    JsonNode alternative = alternatives.get(0);
                    String content = alternative.path("content").asText();
                    if (!content.isBlank()) {
                        transcript.append(content).append(" ");
                    }
                    String resultSpeaker = alternative.path("speaker").asText();
                    if (!resultSpeaker.isBlank() && !"UU".equals(resultSpeaker)) {
                        speaker = resultSpeaker;
                    }
                }
            }

            String text = transcript.toString().trim();
            if (text.isBlank()) {
                return;
            }
            boolean isFinal = "AddTranscript".equals(message);
            UUID lineId = isFinal ? UUID.randomUUID()
                    : sessions.get(browserSession.getId()).provisionalLineId;
            double timestamp = payload.path("start_time").asDouble(0);
            if (isFinal) {
                Meeting meeting = meetingRepository.findById(meetingId).orElse(null);
                if (meeting != null) {
                    TranscriptLine line = new TranscriptLine(meeting, speaker, text,
                            (long) (timestamp * 1000));
                    line.setId(lineId);
                    transcriptLineRepository.save(line);
                }
                sessions.get(browserSession.getId()).provisionalLineId = UUID.randomUUID();
            }
            TranscriptUpdateMessage update = new TranscriptUpdateMessage(
                    "transcriptUpdate", lineId, speaker, text,
                    (long) (timestamp * 1000), isFinal);
            String response = objectMapper.writeValueAsString(
                    java.util.Map.of("type", "transcriptUpdate", "data", update));
            browserSession.sendMessage(new TextMessage(response));
        } catch (Exception e) {
            logger.warn("Could not process Speechmatics transcript", e);
        }
    }

    private void sendBrowserError(WebSocketSession session, String text) {
        try {
            session.sendMessage(new TextMessage(objectMapper.writeValueAsString(
                    java.util.Map.of("type", "error", "message", text))));
        } catch (Exception ignored) {
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus closeStatus) {
        WebSocket speechmatics = speechmaticsSessions.remove(session.getId());
        if (speechmatics != null) {
            speechmatics.sendText("{\"message\":\"EndOfStream\",\"last_seq_no\":0}", true);
        }
        SessionMetadata metadata = sessions.remove(session.getId());
        if (metadata != null) {
            meetingRepository.findById(metadata.meetingId).ifPresent(meeting -> {
                meeting.setTranscriptComplete(true);
                meetingRepository.save(meeting);
            });
        }
    }

    private static class SessionMetadata {
        final UUID meetingId;
        final String ownerId;
        UUID provisionalLineId = UUID.randomUUID();

        SessionMetadata(UUID meetingId, String ownerId) {
            this.meetingId = meetingId;
            this.ownerId = ownerId;
        }
    }

    public static class TranscriptUpdateMessage {
        private final String type;
        private final UUID id;
        private final String speaker;
        private final String text;
        private final Long timestamp;
        private final Boolean isFinal;

        public TranscriptUpdateMessage(String type, UUID id, String speaker, String text,
                Long timestamp, Boolean isFinal) {
            this.type = type;
            this.id = id;
            this.speaker = speaker;
            this.text = text;
            this.timestamp = timestamp;
            this.isFinal = isFinal;
        }

        public String getType() { return type; }
        public UUID getId() { return id; }
        public String getSpeaker() { return speaker; }
        public String getText() { return text; }
        public Long getTimestamp() { return timestamp; }
        public Boolean getIsFinal() { return isFinal; }
    }
}
