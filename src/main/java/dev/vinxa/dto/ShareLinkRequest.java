package dev.vinxa.dto;

import java.util.UUID;

public class ShareLinkRequest {
    private String[] selectedFields = {"summary", "decisions", "actionItems"};
    private Integer expiryDays = 7;

    public ShareLinkRequest() {}

    public String[] getSelectedFields() {
        return selectedFields;
    }

    public void setSelectedFields(String[] selectedFields) {
        this.selectedFields = selectedFields;
    }

    public Integer getExpiryDays() {
        return expiryDays;
    }

    public void setExpiryDays(Integer expiryDays) {
        this.expiryDays = expiryDays;
    }
}
