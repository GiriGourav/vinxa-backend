# Vinxa Web - PowerShell Commands Reference

## Windows PowerShell - Copy & Paste Commands

### TERMINAL 1: Start Backend + Database

```powershell
cd C:\Users\GouravJaypee\Desktop\vinxa-backend
docker compose -f compose.yaml -f compose.local.yaml up --build -d
```

**Expected output:**
```
Image vinxa-backend-backend Built
Container vinxa-backend-postgres-1 Started
Container vinxa-backend-backend-1 Started
```

**Verify it's running:**
```powershell
Invoke-WebRequest http://127.0.0.1:8080/actuator/health -UseBasicParsing | ConvertFrom-Json
```

**Should return JSON with `"status":"UP"`**

---

### TERMINAL 2: Start Frontend (in a NEW PowerShell window)

```powershell
cd C:\Users\GouravJaypee\Desktop\vinxa-backend\frontend
npm run dev
```

**Expected output:**
```
  VITE v5.x.x  ready in xxx ms

  ➜  Local:   http://localhost:5173/
  ➜  press h + enter to show help
```

---

## Browser URLs to Open

| Component | URL | Purpose |
|-----------|-----|---------|
| Frontend | http://localhost:5173 | Main app |
| Backend Health | http://127.0.0.1:8080/actuator/health | Verify backend running |
| Backend API | http://127.0.0.1:8080 | API root (try GET) |

---

## Stop Services

### TERMINAL 1: Stop Backend + Database
```powershell
cd C:\Users\GouravJaypee\Desktop\vinxa-backend
docker compose -f compose.yaml -f compose.local.yaml down
```

### TERMINAL 2: Stop Frontend
```
Press: Ctrl + C
```

---

## Troubleshooting Commands

### Check if backend is running
```powershell
docker ps
# Look for "vinxa-backend-backend-1"
```

### View backend logs
```powershell
docker compose -f compose.yaml -f compose.local.yaml logs -f backend
```

### View all logs
```powershell
docker compose -f compose.yaml -f compose.local.yaml logs -f
```

### Access database directly
```powershell
docker compose -f compose.yaml -f compose.local.yaml exec postgres psql -U vinxa -d vinxa
```

Then in psql:
```sql
SELECT id, title, transcript_complete FROM meetings;
SELECT * FROM transcript_lines;
```

Type `\q` to exit psql.

### Force rebuild backend
```powershell
docker compose -f compose.yaml -f compose.local.yaml up --build -d backend
```

### Reset database (WARNING: Deletes all data)
```powershell
docker volume rm vinxa-backend_pgdata
docker compose -f compose.yaml -f compose.local.yaml up -d
```

### Check Node.js version
```powershell
node -v
npm -v
```

### Reinstall frontend dependencies
```powershell
cd C:\Users\GouravJaypee\Desktop\vinxa-backend\frontend
rm -r node_modules package-lock.json
npm install
npm run dev
```

---

## Development Workflow

### Edit Frontend Code
1. Edit files in `frontend/src/`
2. Save
3. Browser automatically reloads (HMR)
4. No server restart needed

### Edit Backend Code
1. Edit Java files in `src/main/java/`
2. Rebuild:
   ```powershell
   docker compose -f compose.yaml -f compose.local.yaml up --build -d
   ```
3. Wait for logs to show "Application startup complete"
4. Refresh browser

### Edit Database Schema
Currently using Hibernate `create-drop`:
1. Edit Java entity files
2. Rebuild backend (see above)
3. Database recreates on startup

For production migrations, use Flyway migration files in `src/main/resources/db/migration/`

---

## Quick Health Check (One Command)

```powershell
# Check both services
$backend = Invoke-WebRequest http://127.0.0.1:8080/actuator/health -UseBasicParsing -ErrorAction SilentlyContinue
$frontend = Invoke-WebRequest http://localhost:5173 -UseBasicParsing -ErrorAction SilentlyContinue

if ($backend) { "✅ Backend OK" } else { "❌ Backend DOWN" }
if ($frontend) { "✅ Frontend OK" } else { "❌ Frontend DOWN" }
```

---

## Common Ports

If ports are busy, use these alternatives:

```powershell
# Change backend port
# Edit .env and add: APP_PORT=8081

# Frontend will auto-increment if 5173 is busy
# Check terminal output for actual port

# PostgreSQL (internal to Docker)
# 5432 (not exposed to host, only via docker compose exec)
```

---

## Running Tests (When Available)

```powershell
# Backend tests
docker compose -f compose.yaml -f compose.local.yaml exec backend mvn test

# Frontend tests
cd frontend
npm test

# Frontend coverage
npm test -- --coverage
```

---

## Deployment Commands (For Later)

### Build production frontend
```powershell
cd frontend
npm run build
# Creates dist/ folder with optimized bundle
```

### Build production backend
```powershell
# Already handled by Docker build
# JAR is at target/backend.jar
```

---

**Last Updated**: Dec 4, 2026  
**Status**: ✅ Ready for Development
