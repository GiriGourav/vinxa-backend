package dev.vinxa.controller;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.LinkedHashMap;
import java.util.UUID;
import java.util.stream.Collectors;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.transaction.annotation.Transactional;

import dev.vinxa.dto.CreateMeetingRequest;
import dev.vinxa.dto.MeetingNotesResponse;
import dev.vinxa.dto.MeetingResponse;
import dev.vinxa.dto.ShareLinkRequest;
import dev.vinxa.dto.ShareLinkResponse;
import dev.vinxa.entity.Meeting;
import dev.vinxa.entity.MeetingNotes;
import dev.vinxa.entity.ShareLink;
import dev.vinxa.entity.TranscriptLine;
import dev.vinxa.repository.MeetingNotesRepository;
import dev.vinxa.repository.MeetingRepository;
import dev.vinxa.repository.ShareLinkRepository;
import dev.vinxa.repository.TranscriptLineRepository;

@RestController
@RequestMapping("/api/meetings")
public class MeetingController {

    private final MeetingRepository meetingRepository;
    private final MeetingNotesRepository notesRepository;
    private final ShareLinkRepository shareLinkRepository;
    private final TranscriptLineRepository transcriptLineRepository;

    public MeetingController(
            MeetingRepository meetingRepository,
            MeetingNotesRepository notesRepository,
            ShareLinkRepository shareLinkRepository,
            TranscriptLineRepository transcriptLineRepository) {
        this.meetingRepository = meetingRepository;
        this.notesRepository = notesRepository;
        this.shareLinkRepository = shareLinkRepository;
        this.transcriptLineRepository = transcriptLineRepository;
    }

    @PostMapping
    public ResponseEntity<MeetingResponse> createMeeting(
            @RequestHeader(name = "X-Owner-Id", required = false) String ownerId,
            @RequestBody CreateMeetingRequest request) {

        if (ownerId == null || ownerId.isBlank()) {
            ownerId = "default-user";
        }

        Meeting meeting = new Meeting(request.getTitle(), ownerId);
        Meeting saved = meetingRepository.save(meeting);

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new MeetingResponse(saved));
    }

    @GetMapping
    @Transactional(readOnly = true)
    public ResponseEntity<List<MeetingResponse>> listMeetings(
            @RequestHeader(name = "X-Owner-Id", required = false) String ownerId,
            @RequestParam(required = false) String q) {

        if (ownerId == null || ownerId.isBlank()) {
            ownerId = "default-user";
        }

        List<Meeting> meetings;
        if (q != null && !q.isBlank()) {
            // Simple search by title (case-insensitive)
            meetings = meetingRepository.findByOwnerIdAndTitleContainingIgnoreCase(ownerId, q);
        } else {
            meetings = meetingRepository.findByOwnerId(ownerId);
        }

        List<MeetingResponse> responses = meetings.stream()
                .map(MeetingResponse::new)
                .collect(Collectors.toList());

        return ResponseEntity.ok(responses);
    }

    @GetMapping("/{id}")
    @Transactional(readOnly = true)
    public ResponseEntity<MeetingResponse> getMeeting(
            @PathVariable UUID id,
            @RequestHeader(name = "X-Owner-Id", required = false) String ownerId) {

        if (ownerId == null || ownerId.isBlank()) {
            ownerId = "default-user";
        }

        Meeting meeting = meetingRepository.findByIdAndOwnerId(id, ownerId)
                .orElse(null);

        if (meeting == null) {
            return ResponseEntity.notFound().build();
        }

        return ResponseEntity.ok(new MeetingResponse(meeting));
    }

    @PostMapping("/{id}/transcript")
    public ResponseEntity<?> saveTranscript(
            @PathVariable UUID id,
            @RequestHeader(name = "X-Owner-Id", required = false) String ownerId,
            @RequestBody java.util.Map<String, Object> body) {
        ownerId = ownerId == null || ownerId.isBlank() ? "default-user" : ownerId;
        Meeting meeting = meetingRepository.findByIdAndOwnerId(id, ownerId).orElse(null);
        if (meeting == null) return ResponseEntity.notFound().build();

        String text = String.valueOf(body.getOrDefault("text", "")).trim();
        if (text.isEmpty()) return ResponseEntity.badRequest().build();
        String speaker = String.valueOf(body.getOrDefault("speaker", "Speaker 1"));
        long timestamp = body.get("timestamp") instanceof Number number
                ? number.longValue() : 0L;
        UUID lineId = body.get("id") instanceof String lineIdText
                && !lineIdText.isBlank()
                ? UUID.fromString(lineIdText)
                : UUID.randomUUID();

        TranscriptLine line = transcriptLineRepository.findById(lineId).orElse(null);
        if (line != null) {
            if (!line.getMeeting().getId().equals(id)) {
                return ResponseEntity.status(HttpStatus.CONFLICT).build();
            }
            line.setSpeaker(speaker);
            line.setText(text);
            line.setTimestampMs(timestamp);
        } else {
            line = new TranscriptLine(meeting, speaker, text, timestamp);
            line.setId(lineId);
        }
        TranscriptLine saved = transcriptLineRepository.save(line);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "id", saved.getId(),
                "speaker", saved.getSpeaker(),
                "text", saved.getText(),
                "timestampMs", saved.getTimestampMs()));
    }

    @GetMapping("/{id}/transcript")
    @Transactional(readOnly = true)
    public ResponseEntity<List<Map<String, Object>>> getTranscript(
            @PathVariable UUID id,
            @RequestHeader(name = "X-Owner-Id", required = false) String ownerId) {
        ownerId = ownerId == null || ownerId.isBlank() ? "default-user" : ownerId;
        if (meetingRepository.findByIdAndOwnerId(id, ownerId).isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        List<Map<String, Object>> lines = new java.util.ArrayList<>();
        for (TranscriptLine line : transcriptLineRepository
                .findByMeetingIdOrderByTimestampMs(id)) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", line.getId());
            item.put("speaker", line.getSpeaker() == null ? "Speaker 1" : line.getSpeaker());
            item.put("text", line.getText());
            item.put("timestampMs", line.getTimestampMs());
            item.put("isFinal", true);
            lines.add(item);
        }
        return ResponseEntity.ok(lines);
    }

    @PostMapping("/{id}/notes/generate")
    public ResponseEntity<?> generateNotes(
            @PathVariable UUID id,
            @RequestHeader(name = "X-Owner-Id", required = false) String ownerId) {
        ownerId = ownerId == null || ownerId.isBlank() ? "default-user" : ownerId;
        Meeting meeting = meetingRepository.findByIdAndOwnerId(id, ownerId).orElse(null);
        if (meeting == null) return ResponseEntity.notFound().build();

        String apiKey = System.getenv("OPENAI_API_KEY");
        if (apiKey == null || apiKey.isBlank()) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of("message", "OpenAI API key is not configured"));
        }

        String transcript = transcriptLineRepository.findByMeetingIdOrderByTimestampMs(id)
                .stream()
                .map(line -> (line.getSpeaker() == null ? "Speaker" : line.getSpeaker()) + ": " + line.getText())
                .collect(Collectors.joining("\n"));
        if (transcript.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "No transcript is available"));
        }

        String prompt = "Create meeting notes from this transcript. Return only JSON with "
                + "summary, decisions, and actionItems (task, owner, dueDate). "
                + "Use Unassigned for missing owners and null for unstated deadlines. "
                + "For deadline corrections, return one revised task.\n\n" + transcript;

        try {
            String escapedPrompt = prompt.replace("\\", "\\\\").replace("\"", "\\\"");
            String requestBody = "{\"model\":\"gpt-4o-mini\",\"messages\":[{\"role\":\"system\",\"content\":\"You extract precise meeting notes.\"},{\"role\":\"user\",\"content\":\""
                    + escapedPrompt.replace("\n", "\\n") + "\"}],\"response_format\":{\"type\":\"json_object\"}}";
            HttpRequest request = HttpRequest.newBuilder(URI.create("https://api.openai.com/v1/chat/completions"))
                    .header("Authorization", "Bearer " + apiKey)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(requestBody, StandardCharsets.UTF_8))
                    .build();
            HttpResponse<String> response = HttpClient.newHttpClient()
                    .send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 400) {
                return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                        .body(Map.of("message", "OpenAI could not generate notes"));
            }

            com.fasterxml.jackson.databind.ObjectMapper mapper =
                    new com.fasterxml.jackson.databind.ObjectMapper();
            com.fasterxml.jackson.databind.JsonNode root = mapper.readTree(response.body());
            String content = root.path("choices").path(0).path("message").path("content").asText("{}");
            com.fasterxml.jackson.databind.JsonNode notesJson = mapper.readTree(content);

            MeetingNotes notes = notesRepository.findByMeetingId(id).orElse(new MeetingNotes(meeting));
            notes.setSummary(notesJson.path("summary").asText(null));
            notes.setDecisions(notesJson.path("decisions").asText(null));
            notes.setActionItems(notesJson.path("actionItems").isMissingNode()
                    ? null : notesJson.path("actionItems"));
            MeetingNotes saved = notesRepository.save(notes);

            return ResponseEntity.ok(Map.of(
                    "id", saved.getId(),
                    "meetingId", id,
                    "summary", saved.getSummary() == null ? "" : saved.getSummary(),
                    "decisions", saved.getDecisions() == null ? "" : saved.getDecisions(),
                    "actionItems", saved.getActionItems() == null
                            ? java.util.List.of() : saved.getActionItems()));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                    .body(Map.of("message", "OpenAI request failed"));
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteMeeting(
            @PathVariable UUID id,
            @RequestHeader(name = "X-Owner-Id", required = false) String ownerId) {

        if (ownerId == null || ownerId.isBlank()) {
            ownerId = "default-user";
        }

        Meeting meeting = meetingRepository.findByIdAndOwnerId(id, ownerId)
                .orElse(null);

        if (meeting == null) {
            return ResponseEntity.notFound().build();
        }

        meetingRepository.delete(meeting);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/share")
    public ResponseEntity<ShareLinkResponse> createShareLink(
            @PathVariable UUID id,
            @RequestHeader(name = "X-Owner-Id", required = false) String ownerId,
            @RequestBody ShareLinkRequest request) {

        if (ownerId == null || ownerId.isBlank()) {
            ownerId = "default-user";
        }

        Meeting meeting = meetingRepository.findByIdAndOwnerId(id, ownerId)
                .orElse(null);

        if (meeting == null) {
            return ResponseEntity.notFound().build();
        }

        // Generate a secure random token
        String token = UUID.randomUUID().toString() + "-" + System.currentTimeMillis();
        
        Instant expiresAt = Instant.now().plusSeconds(
            (request.getExpiryDays() != null ? request.getExpiryDays() : 7) * 24 * 3600L
        );

        ShareLink link = new ShareLink(id, token, expiresAt);
        ShareLink saved = shareLinkRepository.save(link);

        ShareLinkResponse response = new ShareLinkResponse();
        response.setId(saved.getId());
        response.setMeetingId(saved.getMeetingId());
        response.setToken(saved.getToken());
        response.setCreatedAt(saved.getCreatedAt().toString());
        response.setExpiresAt(saved.getExpiresAt().toString());
        response.setRevoked(saved.getRevoked());

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/{id}/share")
    public ResponseEntity<List<ShareLinkResponse>> getShareLinks(
            @PathVariable UUID id,
            @RequestHeader(name = "X-Owner-Id", required = false) String ownerId) {

        if (ownerId == null || ownerId.isBlank()) {
            ownerId = "default-user";
        }

        Meeting meeting = meetingRepository.findByIdAndOwnerId(id, ownerId)
                .orElse(null);

        if (meeting == null) {
            return ResponseEntity.notFound().build();
        }

        List<ShareLink> links = shareLinkRepository.findByMeetingId(id);
        List<ShareLinkResponse> responses = links.stream().map(link -> {
            ShareLinkResponse response = new ShareLinkResponse();
            response.setId(link.getId());
            response.setMeetingId(link.getMeetingId());
            response.setToken(link.getToken());
            response.setCreatedAt(link.getCreatedAt().toString());
            response.setExpiresAt(link.getExpiresAt().toString());
            response.setRevoked(link.getRevoked());
            return response;
        }).collect(Collectors.toList());

        return ResponseEntity.ok(responses);
    }

    @DeleteMapping("/{id}/share/{linkId}")
    public ResponseEntity<Void> revokeShareLink(
            @PathVariable UUID id,
            @PathVariable UUID linkId,
            @RequestHeader(name = "X-Owner-Id", required = false) String ownerId) {

        if (ownerId == null || ownerId.isBlank()) {
            ownerId = "default-user";
        }

        Meeting meeting = meetingRepository.findByIdAndOwnerId(id, ownerId)
                .orElse(null);

        if (meeting == null) {
            return ResponseEntity.notFound().build();
        }

        ShareLink link = shareLinkRepository.findById(linkId).orElse(null);
        if (link == null || !link.getMeetingId().equals(id)) {
            return ResponseEntity.notFound().build();
        }

        link.setRevoked(true);
        shareLinkRepository.save(link);
        return ResponseEntity.noContent().build();
    }
}

