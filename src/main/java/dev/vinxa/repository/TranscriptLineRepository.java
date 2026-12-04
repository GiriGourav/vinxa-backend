package dev.vinxa.repository;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import dev.vinxa.entity.TranscriptLine;

@Repository
public interface TranscriptLineRepository extends JpaRepository<TranscriptLine, UUID> {
    List<TranscriptLine> findByMeetingIdOrderByTimestampMs(UUID meetingId);
}
