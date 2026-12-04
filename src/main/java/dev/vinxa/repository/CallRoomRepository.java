package dev.vinxa.repository;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

import dev.vinxa.entity.CallRoom;

public interface CallRoomRepository extends JpaRepository<CallRoom, UUID> {
    Optional<CallRoom> findByInviteToken(String inviteToken);
}
