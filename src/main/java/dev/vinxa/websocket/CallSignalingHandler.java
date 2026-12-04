package dev.vinxa.websocket;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

@Component
public class CallSignalingHandler extends TextWebSocketHandler {
    private static final Logger logger = LoggerFactory.getLogger(CallSignalingHandler.class);
    private final ObjectMapper mapper = new ObjectMapper();
    private final ConcurrentHashMap<String, ConcurrentHashMap<String, Participant>> rooms =
            new ConcurrentHashMap<>();

    @Override
    public void afterConnectionEstablished(WebSocketSession session) throws Exception {
        session.sendMessage(new TextMessage("{\"type\":\"connected\"}"));
    }

    @Override
    protected void handleTextMessage(WebSocketSession session, TextMessage message) throws Exception {
        JsonNode payload = mapper.readTree(message.getPayload());
        String type = payload.path("type").asText();

        if ("join".equals(type)) {
            String roomId = payload.path("roomId").asText();
            String participantId = payload.path("participantId").asText();
            String displayName = payload.path("displayName").asText("Guest");

            var participants = rooms.computeIfAbsent(roomId,
                    ignored -> new ConcurrentHashMap<>());
            if (!participants.containsKey(participantId) && participants.size() >= 2) {
                session.sendMessage(new TextMessage(
                        "{\"type\":\"room-full\",\"message\":\"This room already has two participants\"}"));
                return;
            }
            boolean host = participants.isEmpty();
            participants.put(participantId, new Participant(participantId, displayName, session, host));
            broadcast(roomId, Map.of(
                    "type", "participants",
                    "participants", participants.values().stream()
                            .map(p -> Map.of("participantId", p.id,
                                    "displayName", p.displayName, "host", p.host))
                            .toList()));
            return;
        }

        if ("leave".equals(type) || "end".equals(type)) {
            leaveRoom(session);
            return;
        }

        String roomId = payload.path("roomId").asText();
        String target = payload.path("target").asText();
        var participants = rooms.get(roomId);
        if (participants == null) return;
        Participant destination = target.isBlank() ? null : participants.get(target);
        if (destination != null) {
            destination.session.sendMessage(new TextMessage(mapper.writeValueAsString(payload)));
        } else {
            broadcast(roomId, payload);
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        leaveRoom(session);
    }

    private void leaveRoom(WebSocketSession session) {
        rooms.forEach((roomId, participants) -> {
            participants.entrySet().removeIf(entry ->
                    entry.getValue().session.getId().equals(session.getId()));
            if (participants.isEmpty()) {
                rooms.remove(roomId);
            } else {
                broadcast(roomId, Map.of("type", "participant-left"));
            }
        });
    }

    private void broadcast(String roomId, Object payload) {
        var participants = rooms.get(roomId);
        if (participants == null) return;
        try {
            String json = payload instanceof String s ? s : mapper.writeValueAsString(payload);
            for (Participant participant : participants.values()) {
                if (participant.session.isOpen()) {
                    participant.session.sendMessage(new TextMessage(json));
                }
            }
        } catch (Exception e) {
            logger.warn("Could not broadcast call signal", e);
        }
    }

    private record Participant(String id, String displayName, WebSocketSession session, boolean host) {}
}
