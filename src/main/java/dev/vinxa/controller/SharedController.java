package dev.vinxa.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import dev.vinxa.entity.ShareLink;
import dev.vinxa.repository.ShareLinkRepository;

@RestController
@RequestMapping("/api/shared")
public class SharedController {

    private final ShareLinkRepository shareLinkRepository;

    public SharedController(ShareLinkRepository shareLinkRepository) {
        this.shareLinkRepository = shareLinkRepository;
    }

    @GetMapping("/{token}")
    public ResponseEntity<?> getSharedNotes(@PathVariable String token) {
        ShareLink link = shareLinkRepository.findByToken(token).orElse(null);

        if (link == null || !link.isValid()) {
            return ResponseEntity.notFound().build();
        }

        // TODO: Return shared notes based on selected fields
        // For now, return a placeholder response
        return ResponseEntity.ok(new Object() {
            public String message = "Shared notes endpoint";
        });
    }
}
