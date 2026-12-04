package dev.vinxa.dto;

import java.util.List;
import java.util.UUID;
import com.fasterxml.jackson.databind.JsonNode;

public class MeetingNotesResponse {
    private UUID id;
    private UUID meetingId;
    private String summary;
    private String decisions;
    private List<ActionItemDTO> actionItems;
    private String generatedAt;
    private String updatedAt;

    public static class ActionItemDTO {
        public UUID id;
        public String task;
        public String owner;
        public String dueDate;
        public UUID sourceId;

        public ActionItemDTO() {}
        public ActionItemDTO(String task, String owner, String dueDate) {
            this.id = UUID.randomUUID();
            this.task = task;
            this.owner = owner;
            this.dueDate = dueDate;
        }
    }

    // Getters and Setters
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public UUID getMeetingId() { return meetingId; }
    public void setMeetingId(UUID meetingId) { this.meetingId = meetingId; }

    public String getSummary() { return summary; }
    public void setSummary(String summary) { this.summary = summary; }

    public String getDecisions() { return decisions; }
    public void setDecisions(String decisions) { this.decisions = decisions; }

    public List<ActionItemDTO> getActionItems() { return actionItems; }
    public void setActionItems(List<ActionItemDTO> actionItems) { this.actionItems = actionItems; }

    public String getGeneratedAt() { return generatedAt; }
    public void setGeneratedAt(String generatedAt) { this.generatedAt = generatedAt; }

    public String getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(String updatedAt) { this.updatedAt = updatedAt; }
}
