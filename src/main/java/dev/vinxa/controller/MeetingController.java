package dev.vinxa.controller;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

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
import dev.vinxa.repository.MeetingNotesRepository;
import dev.vinxa.repository.MeetingRepository;
import dev.vinxa.repository.ShareLinkRepository;

@RestController
@RequestMapping("/api/meetings")
public class MeetingController {

    private final MeetingRepository meetingRepository;
    private final MeetingNotesRepository notesRepository;
    private final ShareLinkRepository shareLinkRepository;

    public MeetingController(
            MeetingRepository meetingRepository,
            MeetingNotesRepository notesRepository,
            ShareLinkRepository shareLinkRepository) {
        this.meetingRepository = meetingRepository;
        this.notesRepository = notesRepository;
        this.shareLinkRepository = shareLinkRepository;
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

