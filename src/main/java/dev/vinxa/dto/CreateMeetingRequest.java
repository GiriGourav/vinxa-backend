package dev.vinxa.dto;

public class CreateMeetingRequest {
    private String title;

    public CreateMeetingRequest() {
    }

    public CreateMeetingRequest(String title) {
        this.title = title;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }
}
