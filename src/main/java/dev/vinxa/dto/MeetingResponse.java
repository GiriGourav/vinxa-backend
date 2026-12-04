package dev.vinxa.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

import dev.vinxa.entity.Meeting;
import dev.vinxa.entity.TranscriptLine;
import org.hibernate.Hibernate;

public class MeetingResponse {
    private UUID id;
    private String title;
    private String ownerId;
    private Instant createdAt;
    private Instant updatedAt;
    private Boolean transcriptComplete;
    private List<TranscriptLineDTO> transcriptLines;

    public MeetingResponse() {
    }

    public MeetingResponse(Meeting meeting) {
        this.id = meeting.getId();
        this.title = meeting.getTitle();
        this.ownerId = meeting.getOwnerId();
        this.createdAt = meeting.getCreatedAt();
        this.updatedAt = meeting.getUpdatedAt();
        this.transcriptComplete = meeting.getTranscriptComplete();
        this.transcriptLines = Hibernate.isInitialized(meeting.getTranscriptLines())
                && meeting.getTranscriptLines() != null
                ? meeting.getTranscriptLines().stream()
                        .map(TranscriptLineDTO::new)
                        .collect(Collectors.toList())
                : List.of();
    }

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getOwnerId() {
        return ownerId;
    }

    public void setOwnerId(String ownerId) {
        this.ownerId = ownerId;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }

    public Boolean getTranscriptComplete() {
        return transcriptComplete;
    }

    public void setTranscriptComplete(Boolean transcriptComplete) {
        this.transcriptComplete = transcriptComplete;
    }

    public List<TranscriptLineDTO> getTranscriptLines() {
        return transcriptLines;
    }

    public void setTranscriptLines(List<TranscriptLineDTO> transcriptLines) {
        this.transcriptLines = transcriptLines;
    }

    public static class TranscriptLineDTO {
        private UUID id;
        private String speaker;
        private String text;
        private Long timestampMs;

        public TranscriptLineDTO() {
        }

        public TranscriptLineDTO(TranscriptLine line) {
            this.id = line.getId();
            this.speaker = line.getSpeaker();
            this.text = line.getText();
            this.timestampMs = line.getTimestampMs();
        }

        public UUID getId() {
            return id;
        }

        public void setId(UUID id) {
            this.id = id;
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

        public void setTimestampMs(Long timestampMs) {
            this.timestampMs = timestampMs;
        }
    }
}
