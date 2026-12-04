package dev.vinxa.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import dev.vinxa.entity.Meeting;

@Repository
public interface MeetingRepository extends JpaRepository<Meeting, UUID> {
    Optional<Meeting> findByIdAndOwnerId(UUID id, String ownerId);
    List<Meeting> findByOwnerId(String ownerId);
    List<Meeting> findByOwnerIdAndTitleContainingIgnoreCase(String ownerId, String title);
}
