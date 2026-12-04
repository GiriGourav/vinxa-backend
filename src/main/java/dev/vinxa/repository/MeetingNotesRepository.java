package dev.vinxa.repository;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import dev.vinxa.entity.MeetingNotes;

public interface MeetingNotesRepository extends JpaRepository<MeetingNotes, UUID> {
    Optional<MeetingNotes> findByMeetingId(UUID meetingId);
}
