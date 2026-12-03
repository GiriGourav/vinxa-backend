# Vinxa backend starter
Use Docker Desktop in Linux container mode. Open PowerShell in this folder. The first build needs internet access.

## Existing PostgreSQL
Copy .env.example to .env. Set DB_URL, DB_USER and DB_PASSWORD for an existing database reachable from Docker. Use host.docker.internal for a database on Windows or your provider’s JDBC URL and TLS settings for a hosted database.
Run `docker compose up --build -d`. Stop with `docker compose down`.

## Optional local PostgreSQL
In a fresh folder run
```powershell
if (!(Test-Path .env)) { "DB_PASSWORD=$([guid]::NewGuid().ToString('N'))" | Set-Content .env -Encoding ascii }
docker compose -f compose.yaml -f compose.local.yaml up --build -d
```
Keep .env for subsequent starts. Credentials initialize only when the volume is empty. Stop using `docker compose -f compose.yaml -f compose.local.yaml down`. The volume preserves your data.

## Verify and develop
Visit http://localhost:8080/actuator/health and check for UP. Inspect startup with `docker compose logs -f backend`. Set APP_PORT=8081 in .env if 8080 is busy. Add Java classes under src/main/java/dev/vinxa and repeat your build command after editing. Apply schema changes manually. Meeting features require implementation.
