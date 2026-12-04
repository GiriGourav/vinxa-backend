package dev.vinxa.controller;

import java.util.Map;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import dev.vinxa.entity.CallRoom;
import dev.vinxa.repository.CallRoomRepository;

@RestController
@RequestMapping("/api/calls")
public class CallRoomController {
    private final CallRoomRepository repository;

    public CallRoomController(CallRoomRepository repository) {
        this.repository = repository;
    }

    @PostMapping
    public ResponseEntity<?> create(
            @RequestHeader(name = "X-Owner-Id", required = false) String ownerId) {
        String owner = ownerId == null || ownerId.isBlank() ? "default-user" : ownerId;
        CallRoom room = repository.save(new CallRoom(owner, 60));
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "roomId", room.getId(),
                "inviteToken", room.getInviteToken(),
                "expiresAt", room.getExpiresAt().toString()));
    }

    @GetMapping("/{token}")
    public ResponseEntity<?> resolve(
            @PathVariable String token,
            @RequestHeader(name = "X-Owner-Id", required = false) String ownerId) {
        return repository.findByInviteToken(token)
                .filter(room -> !room.isExpired())
                .map(room -> ResponseEntity.ok(Map.of(
                        "roomId", room.getId(),
                        "inviteToken", room.getInviteToken(),
                        "expiresAt", room.getExpiresAt().toString())))
                .orElseGet(() -> ResponseEntity.status(HttpStatus.NOT_FOUND).build());
    }
}
