# Vinxa Web - Testing Guide

## 🚀 Services Status

✅ **Backend (Spring Boot)**: http://127.0.0.1:8080 (port 8080)
✅ **Frontend (React)**: http://localhost:5173 (port 5173)
✅ **Database (PostgreSQL)**: Running in Docker

---

## 🧪 Quick Testing Flow

### 1. **Open Homepage**
```
http://localhost:5173
```
Expected:
- Hero section with "Welcome to Vinxa" title
- Features grid showing Record, Transcribe, Summarize, Share
- Buttons: "Start Recording" and "View All Meetings"

### 2. **Click "Start Recording"**
Expected:
- Redirects to `/meetings/new`
- Shows meeting creation form with title input
- "Create & Start Recording" button

### 3. **Create a Meeting**
- Enter title: "Test Meeting"
- Click "Create & Start Recording"
Expected:
- New meeting is created in database
- Redirects to `/meetings/123abc` (recording page)
- Displays meeting title

### 4. **Recording Page - Consent Check** ⭐ KEY TEST
Expected:
- **All 3 consent checkboxes are UNCHECKED by default** ✓
  - [ ] I consent to microphone access
  - [ ] I consent to Deepgram processing
  - [ ] I consent to OpenAI processing
- "Start Recording" button is DISABLED (grayed out)
- Hover over button shows requirement

### 5. **Enable Consents**
- Click microphone consent checkbox → becomes checked
- Click Deepgram consent checkbox → becomes checked
- Click OpenAI consent checkbox → becomes checked
Expected:
- After all 3 are checked, "Start Recording" button ENABLES
- Button is now clickable

### 6. **Start Recording**
- Click "Start Recording"
Expected:
- Browser asks for microphone permission
- Click "Allow"
- Recording interface appears with:
  - Recording indicator with animated red pulse
  - Timer displaying 00:00
  - "Microphone Level" bar (empty, waiting for audio)
  - "Live Transcript" section showing "Waiting for speech..."
  - Red "Stop Recording" button at bottom

### 7. **Test Audio Level Meter**
- Speak near microphone
Expected:
- Level bar fills with green-to-red gradient
- Shows real-time microphone input
- Level goes back down when you stop speaking

### 8. **Test Timer**
- Observe while speaking
Expected:
- Timer increments: 00:01, 00:02, 00:03...
- Continues counting as long as recording

### 9. **Stop Recording**
- Click "Stop Recording" button
Expected:
- Recording stops
- Microphone track released
- UI returns to consent/start state
- Timer resets to 00:00

---

## 📋 Detailed Test Cases

### Test 1: Consent Requirement
**Expected Result**: PASS
- [ ] All checkboxes start unchecked
- [ ] Start button disabled when any unchecked
- [ ] Start button enabled only when ALL checked
- [ ] After enabling, can toggle and button responds

### Test 2: Audio Capture
**Expected Result**: PASS (audio captured, NOT transcribed yet)
- [ ] Microphone permission dialog appears
- [ ] Can accept or deny permission
- [ ] If denied, error message shown
- [ ] If accepted, level meter shows input

### Test 3: Recording Lifecycle
**Expected Result**: PASS
- [ ] Recording starts when consent complete
- [ ] Timer increments correctly
- [ ] Stop button is always visible
- [ ] Stop button stops recording cleanly
- [ ] Can start new recording after stop

### Test 4: Responsive Design
**Expected Result**: PASS
- [ ] Desktop layout (1200px+): Side-by-side panels
- [ ] Tablet layout (781-1199px): Stacked panels
- [ ] Mobile layout (≤780px): Full-width, stacked
- [ ] Stop button remains visible when scrolling

### Test 5: Navigation
**Expected Result**: PASS
- [ ] Logo links to homepage
- [ ] "Meetings" link navigates to /meetings
- [ ] "Settings" link navigates to /settings/security
- [ ] Active nav link shows in teal
- [ ] All pages load without errors

---

## 🌐 Browser Testing Checklist

### Chrome
- [ ] Homepage loads
- [ ] Create meeting works
- [ ] Recording page renders
- [ ] Consent checkboxes interactive
- [ ] Microphone permission request appears
- [ ] Audio level meter responds to speech
- [ ] Stop button works
- [ ] No console errors

### Edge
- [ ] Homepage loads
- [ ] Create meeting works
- [ ] Recording page renders
- [ ] All above Chrome tests

### Firefox (Optional)
- [ ] All functionality works
- [ ] Microphone permission dialog style might differ

---

## 🔧 Troubleshooting

### "Cannot reach backend"
```
Error: http proxy error: /api/meetings
```
**Solution**: 
- Verify backend running: `docker ps | grep backend`
- Check 8080 listening: `netstat -ano | Select-String "8080"`
- Restart: `docker compose -f compose.yaml -f compose.local.yaml restart backend`

### "Microphone not working"
**Check**:
- Browser permission settings for localhost
- System microphone access enabled
- No other app using microphone
- Try a different browser

### "WebSocket connection fails"
**Check**:
- Backend is running
- Proxy config in `vite.config.ts` includes ws:true
- Port 8080 accessible from localhost

### Frontend won't start
```
Error: Found another Vite dev process
```
**Solution**:
```powershell
npx vite --bypass-lock
# or kill PID 18076
taskkill /PID 18076 /F
npm run dev
```

---

## ✅ Sign-Off Checklist

Before declaring MVP complete, verify:

- [ ] Homepage displays correctly
- [ ] Can create meetings
- [ ] Recording page shows with UNCHECKED consents
- [ ] All 3 consents must be checked to enable recording
- [ ] Microphone permission dialog appears
- [ ] Recording starts and timer ticks
- [ ] Level meter responds to audio input
- [ ] Stop button stops recording
- [ ] No console errors in browser DevTools
- [ ] No Java errors in backend logs
- [ ] No database errors

---

## 📊 Expected Behavior When RUNNING

### Homepage
```
http://localhost:5173
├── Hero Section
│   ├── Title: "Welcome to Vinxa"
│   ├── Subtitle: "Your AI-powered meeting notetaker"
│   └── Button: "Start Recording" (green/teal)
├── Features Section
│   ├── 🎙️ Record
│   ├── ✨ Transcribe
│   ├── 📋 Summarize
│   └── 🔗 Share
└── CTA Section
    ├── Button: "View All Meetings"
    └── Button: "Sign In"
```

### Recording Page (Initial State)
```
http://localhost:5173/meetings/{id}
├── Title: "[Meeting Title]"
├── Back Button
├── Consent Section
│   ├── ☐ I consent to microphone access
│   ├── ☐ I consent to Deepgram processing
│   ├── ☐ I consent to OpenAI processing
│   └── Button: "Start Recording" (DISABLED)
└── Help Text: "All consents required"
```

### Recording Page (During Recording)
```
http://localhost:5173/meetings/{id}
├── Recording Header
│   ├── 🔴 RECORDING (animated pulse)
│   └── Timer: 00:42
├── Microphone Level [████████░░]
├── Live Transcript
│   └── "Waiting for speech..."
└── Button: "Stop Recording" (RED, sticky)
```

---

## 🎯 Next Phase After MVP

Once recording UI is verified working:
1. Integrate Deepgram SDK
2. Test real-time transcription ("say Gourav will send checklist Friday")
3. Verify words appear live
4. Verify words persist after refresh
5. Build tab capture
6. Build notes generation
7. Build sharing
8. Build auth

---

**Last Updated**: 2026-12-04
**Tested On**: Windows, Chrome/Edge, Node.js v24, Docker Desktop
**Status**: ✅ Ready for Deepgram integration
