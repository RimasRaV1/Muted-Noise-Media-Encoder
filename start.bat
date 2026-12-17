@echo off
setlocal
cd /d "%~dp0"
title Muted Noise Media Encoder
echo ====================================================
echo   Muted Noise Media Encoder - Local Launcher
echo ====================================================
if not exist "node_modules\.bin\tsx.cmd" (
  echo Installing dependencies...
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo Retrying with --legacy-peer-deps...
    call npm install --legacy-peer-deps --no-audit --no-fund
  )
  if errorlevel 1 (
    echo.
    echo [ERROR] Dependency installation failed. Please ensure Node.js 20+ is installed.
    pause
    exit /b 1
  )
)
echo Starting local server on http://localhost:3000 ...
echo Waiting for backend before opening browser...
start "" /b powershell.exe -NoProfile -WindowStyle Hidden -Command "for ($i = 0; $i -lt 120; $i++) { try { $r = Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:3000/api/health' -TimeoutSec 1; if ($r.StatusCode -eq 200) { Start-Process 'http://localhost:3000'; break } } catch {}; Start-Sleep -Milliseconds 500 }"
call npm run dev
if errorlevel 1 pause
endlocal
