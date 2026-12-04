# Vinxa Web - First Milestone Implementation Guide

## Deepgram Live Transcription

The backend uses `com.deepgram:deepgram-java-sdk:0.11.5`.

- Set `DEEPGRAM_API_KEY` in `.env`.
- Set `OPENAI_API_KEY` in `.env`.
- Docker Compose passes both keys to the Spring Boot container.
- The browser sends WebM Opus audio chunks through `/ws/meetings/{meetingId}`.
- Spring forwards media to Deepgram Nova-3.
- Interim results are enabled.
- Speaker diarization and punctuation are enabled.
- Final transcript segments are stored in `transcript_lines`.
- The WebSocket sends:
  - `{"type":"ready"}` when the browser may start sending audio.
  - `{"type":"transcriptUpdate","data":{"id":"...","speaker":"...","text":"...","timestamp":...,"isFinal":true}}`
- `{"type":"stop"}` closes the transcription stream.

Never place provider keys in React, browser URLs, Git, or logs.

## Overview
You now have a working foundation for Vinxa Web:
- **React + Vite + TypeScript frontend** running on http://localhost:5173
- **Spring Boot backend** running on http://127.0.0.1:8080
- **PostgreSQL database** with schema for meetings and transcripts
- **WebSocket support** for real-time transcript updates

---

## Quick Start Commands

### Start Everything

#### Backend (Docker) + Local PostgreSQL
```powershell
cd C:\Users\GouravJaypee\Desktop\vinxa-backend
docker compose -f compose.yaml -f compose.local.yaml up --build -d
```

The backend will be available at **http://127.0.0.1:8080**

#### Frontend (Node.js local)
```powershell
cd C:\Users\GouravJaypee\Desktop\vinxa-backend\frontend
npm run dev
```

The frontend will be available at **http://localhost:5173**

### Stop Everything
```powershell
# Backend
cd C:\Users\GouravJaypee\Desktop\vinxa-backend
docker compose -f compose.yaml -f compose.local.yaml down

# Frontend - Use Ctrl+C in the terminal where npm run dev is running
```

---

## Browser URLs for Testing

### Chrome / Edge
- **Frontend**: http://localhost:5173
- **Backend Health**: http://127.0.0.1:8080/actuator/health
- **Create Meeting**: POST to http://localhost:5173/api/meetings (proxied through Vite)

### Test Checklist
- [ ] Load http://localhost:5173 and see the homepage
- [ ] Click "Start New Meeting" and enter a title like "Team Standup"
- [ ] Review the consent checkboxes (Microphone, Deepgram, OpenAI)
- [ ] (TODO) Check all three checkboxes and click "Start Recording"
- [ ] (TODO) Say "Gourav will send the checklist on Friday"
- [ ] (TODO) Click "Stop Recording"
- [ ] (TODO) Verify the transcript appears on screen
- [ ] (TODO) Refresh the page and verify transcript persists

---

## Architecture

### Frontend (React + Vite)
- **Location**: `frontend/`
- **Dev server**: Runs on port 5173
- **Proxy**: `/api/` and `/ws/` requests forward to backend on 127.0.0.1:8080
- **Hot reload**: Enabled - changes appear instantly
- **Components**:
  - `HomePage`: Create meetings, list recent ones
  - `MeetingPage`: Record, display live transcript, show recording controls
  - `useMeetingRecorder` hook: Handles microphone, MediaRecorder, WebSocket connection

### Backend (Spring Boot)
- **Location**: Root directory
- **Port**: 8080 (configurable via `APP_PORT` env var)
- **Database**: PostgreSQL via `host.docker.internal` (Windows) or Docker service (Linux container mode)
- **Endpoints**:
  - `POST /api/meetings` - Create a new meeting
  - `GET /api/meetings/{id}` - Fetch meeting details and transcript
  - `WebSocket /ws/meetings/{id}` - Stream audio, receive transcript updates
- **Components**:
  - `Meeting`, `TranscriptLine` entities
  - `MeetingController` for HTTP endpoints
  - `MeetingWebSocketHandler` for WebSocket audio streaming
  - Database migrations via Flyway (optional - currently using Hibernate create-drop)

### Database (PostgreSQL)
- **Tables**:
  - `meetings` - Meeting metadata (id, title, owner_id, created_at, transcript_complete)
  - `transcript_lines` - Live transcript segments (id, meeting_id, speaker, text, timestamp_ms)
  - `meeting_notes` - Summaries and decisions (optional for later milestones)
  - `share_links` - Public sharing tokens (optional for later milestones)
- **Volume**: `pgdata` persists data between container restarts
- **Credentials**: Set in `.env` file (default: vinxa/root123)

---

## Environment Setup

### .env File (Backend)
```
DB_URL=jdbc:postgresql://host.docker.internal:5432/vinxa
DB_USER=vinxa
DB_PASSWORD=root123
# Optional: APP_PORT=8080
```

### .env.example
Provided at the root - documents expected env vars for reference

### Frontend Environment
No .env needed for first milestone. API keys (Deepgram, OpenAI) stay in backend only.

---

## First Milestone: Record and Save One Sentence

### What's Implemented

✅ **Backend Ready**
- PostgreSQL schema with meetings and transcript tables
- `/api/meetings` POST endpoint - creates new meeting
- `/api/meetings/{id}` GET endpoint - retrieves meeting with transcript
- `/ws/meetings/{id}` WebSocket - placeholder for audio streaming (ready to integrate Deepgram)
- Ownership check via `X-Owner-Id` header

✅ **Frontend Ready**
- HomePage for creating meetings
- MeetingPage with recording UI
- Recording consent checkboxes (3 required: Microphone, Deepgram, OpenAI)
- Recording indicator with timer
- Microphone level meter
- Live transcript display
- useMeetingRecorder hook with:
  - Browser audio capture via `getUserMedia`
  - MediaRecorder for audio streaming
  - WebSocket connection management
  - Auto-scroll transcript to bottom
  - Error handling and cleanup

### What's NOT Yet Implemented (Next: Deepgram Integration)

❌ **Audio Processing Pipeline**
- Deepgram Nova-3 integration to transcribe audio
- OpenAI processing for summaries
- Speaker identification
- Interim vs final transcript line handling
- Real-time transcript update messages from backend

❌ **Recording Features**
- Actual audio streaming to Deepgram (framework is there, service call needed)
- Transcript line persistence (framework is there, needs Deepgram webhook handling)
- Speaker labels
- Timestamp accuracy (ms resolution ready, needs Deepgram timing)

---

## Code Walkthrough

### How Recording Works (Current)

1. User fills title, checks all 3 consent boxes, clicks "Start Recording"
2. Frontend calls `useMeetingRecorder.startRecording()`:
   - Connects WebSocket to `ws://localhost:5173/ws/meetings/{meetingId}` (proxied to backend)
   - Requests microphone via `getUserMedia({ audio: true })`
   - Creates `AnalyserNode` for microphone level monitoring
   - Starts `MediaRecorder` to capture audio as WebM blobs
   - Sends audio chunks via WebSocket every 100ms
3. Backend receives audio chunks (placeholder - no processing yet)
4. User clicks "Stop Recording":
   - MediaRecorder stops
   - Sends `{type: 'stop'}` message via WebSocket
   - Closes WebSocket
   - Clears tracks
5. Frontend reloads to show recording complete

### Next: Wire Deepgram

The WebSocket handler in backend needs to:
1. Receive audio chunks from frontend
2. Stream them to Deepgram Nova-3 API in real-time
3. Parse Deepgram interim and final transcript messages
4. Save final lines to database (TranscriptLine entity)
5. Send transcript updates back to client via WebSocket

---

## Troubleshooting

### Backend won't start
```powershell
# Check logs
docker compose -f compose.yaml -f compose.local.yaml logs backend

# Common issues:
# - Database connection: Ensure DB_PASSWORD is set without quotes in .env
# - Port 8080 in use: Set APP_PORT=8081 in .env
# - Maven build failure: Check Java 27 compatibility
```

### Frontend won't load
```powershell
# Check Vite output
# If port 5173 is busy, Vite will use 5174 (check terminal)
# If proxy fails: Ensure backend is running on 8080
# If WebSocket fails: Check browser DevTools > Network > WS
```

### WebSocket connection refused
```
Check:
1. Backend is running: curl http://127.0.0.1:8080/actuator/health
2. Meeting was created (has valid UUID)
3. Vite proxy is configured correctly in vite.config.ts
4. No CORS/origin blocks in backend WebSocketConfig
```

### Database lost data
```
Using compose.local.yaml with volume pgdata:
- Data persists between `docker compose down` and back up
- To reset: docker volume rm vinxa-backend_pgdata
```

---

## Next Steps

1. **Integrate Deepgram** (Critical for MVP)
   - Add Deepgram Java SDK dependency
   - Implement audio streaming to Deepgram in WebSocket handler
   - Parse transcript messages and save to database
   - Update milestone test: "Say a sentence and hear it transcribed live"

2. **Handle Edge Cases**
   - Browser permission denied
   - Network disconnection
   - WebSocket reconnection
   - Audio format validation

3. **Polish Recording UI**
   - Better error messages
   - Microphone selector (if multiple devices)
   - Volume normalization

4. **Then: Second Milestone** - Tab capture
   - Screen capture API
   - Tab audio mixing
   - Display level meters for both sources

---

## Important Notes

- **Credentials**: DEEPGRAM_API_KEY and OPENAI_API_KEY stay in backend only - never expose to React
- **Audio Data**: Raw audio is discarded after processing (privacy by design)
- **Database**: Using Hibernate `create-drop` for now - replace with proper Flyway migrations before production
- **Git**: No secrets committed. .env is in .gitignore (safe)
- **Demo Ready**: UI is clean enough to explain during a live demo. Focus on the transcript accuracy.

---

## PowerShell Cheat Sheet

```powershell
# Check backend is running
Invoke-WebRequest http://127.0.0.1:8080/actuator/health -UseBasicParsing | ConvertFrom-Json

# Check frontend is running
Invoke-WebRequest http://localhost:5173 -UseBasicParsing | Select-Object StatusCode

# View backend logs
docker compose -f compose.yaml -f compose.local.yaml logs -f backend

# Rebuild after code changes
docker compose -f compose.yaml -f compose.local.yaml up --build -d

# Access PostgreSQL
docker compose -f compose.yaml -f compose.local.yaml exec postgres psql -U vinxa -d vinxa
```

---

**Status**: ✅ Ready for Deepgram integration testing
**Est. Time to MVP**: +2-3 hours for Deepgram wiring + testing
