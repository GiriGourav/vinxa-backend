package dev.vinxa.entity;

import java.time.Instant;
import java.util.UUID;

import org.hibernate.annotations.CreationTimestamp;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "call_rooms")
public class CallRoom {
    @Id
    @GeneratedValue
    private UUID id;

    @Column(nullable = false, unique = true)
    private String inviteToken;

    @Column(nullable = false)
    private String hostOwnerId;

    @Column(nullable = false)
    private Instant expiresAt;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    public CallRoom() {}

    public CallRoom(String hostOwnerId, int expiryMinutes) {
        this.inviteToken = UUID.randomUUID().toString();
        this.hostOwnerId = hostOwnerId;
        this.expiresAt = Instant.now().plusSeconds(expiryMinutes * 60L);
    }

    public UUID getId() { return id; }
    public String getInviteToken() { return inviteToken; }
    public String getHostOwnerId() { return hostOwnerId; }
    public Instant getExpiresAt() { return expiresAt; }
    public Instant getCreatedAt() { return createdAt; }
    public boolean isExpired() { return Instant.now().isAfter(expiresAt); }
}
