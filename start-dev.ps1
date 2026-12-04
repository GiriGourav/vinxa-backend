#!/usr/bin/env pwsh
<#
.SYNOPSIS
    Quick start script for Vinxa Web dev environment
.DESCRIPTION
    Starts backend (Docker) and frontend (Node.js) in separate terminals
.NOTES
    Requires: Docker Desktop, Node.js, npm
#>

$ErrorActionPreference = "Stop"

Write-Host "🎙️  Vinxa Web - Starting Dev Environment" -ForegroundColor Cyan
Write-Host ""

# Check prerequisites
Write-Host "📋 Checking prerequisites..." -ForegroundColor Yellow
$docker_check = docker --version 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Docker not found. Please install Docker Desktop." -ForegroundColor Red
    exit 1
}
Write-Host "✅ Docker: $docker_check" -ForegroundColor Green

$node_check = node -v
Write-Host "✅ Node.js: $node_check" -ForegroundColor Green

Write-Host ""
Write-Host "🚀 Starting services..." -ForegroundColor Cyan
Write-Host ""

# Start backend
Write-Host "📦 Starting backend (Docker)..." -ForegroundColor Yellow
$backend_dir = "$PSScriptRoot"
Set-Location $backend_dir
docker compose -f compose.yaml -f compose.local.yaml up --build -d
if ($LASTEXITCODE -eq 0) {
    Write-Host "✅ Backend started on http://127.0.0.1:8080" -ForegroundColor Green
} else {
    Write-Host "❌ Failed to start backend" -ForegroundColor Red
    exit 1
}

# Wait for backend to be ready
Write-Host "⏳ Waiting for backend to be ready..." -ForegroundColor Yellow
$retries = 0
while ($retries -lt 30) {
    $health = Invoke-WebRequest http://127.0.0.1:8080/actuator/health -UseBasicParsing -ErrorAction SilentlyContinue
    if ($health) {
        Write-Host "✅ Backend is ready!" -ForegroundColor Green
        break
    }
    Start-Sleep -Seconds 1
    $retries++
}

Write-Host ""

# Start frontend in new terminal
Write-Host "⚡ Starting frontend (Vite)..." -ForegroundColor Yellow
$frontend_dir = Join-Path $backend_dir "frontend"

# PowerShell script to run in new window
$frontend_script = {
    Set-Location $using:frontend_dir
    npm run dev
}

# Open new PowerShell window for frontend
$start_params = @{
    FilePath       = "powershell.exe"
    ArgumentList   = "-NoExit", "-Command", "cd '$frontend_dir'; npm run dev"
    PassThru       = $true
    WindowStyle    = "Normal"
}
$frontend_process = Start-Process @start_params

Write-Host "✅ Frontend window opened" -ForegroundColor Green
Write-Host ""

Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Cyan
Write-Host "🎉 Services Started!" -ForegroundColor Green
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Cyan
Write-Host ""
Write-Host "📍 Frontend:  http://localhost:5173" -ForegroundColor Cyan
Write-Host "📍 Backend:   http://127.0.0.1:8080" -ForegroundColor Cyan
Write-Host "📍 Health:    http://127.0.0.1:8080/actuator/health" -ForegroundColor Cyan
Write-Host ""
Write-Host "💡 To stop:" -ForegroundColor Yellow
Write-Host "   Backend:  docker compose -f compose.yaml -f compose.local.yaml down" -ForegroundColor Gray
Write-Host "   Frontend: Close the frontend terminal window" -ForegroundColor Gray
Write-Host ""

# Keep this window open
Write-Host "Press Ctrl+C to stop the backend" -ForegroundColor Yellow
while ($true) {
    Start-Sleep -Seconds 1
}
