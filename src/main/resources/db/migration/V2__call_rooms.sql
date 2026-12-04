CREATE TABLE IF NOT EXISTS call_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invite_token VARCHAR(255) NOT NULL,
  host_owner_id VARCHAR(255) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_call_rooms_invite_token ON call_rooms(invite_token);
