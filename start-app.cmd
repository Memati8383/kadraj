@echo off
cd /d "%~dp0"
title Kadraj

rem Once `npm run app:build` has produced the release executable, open it directly.
if exist "src-tauri\target\release\kadraj.exe" (
  start "" "src-tauri\target\release\kadraj.exe"
  exit /b 0
)

rem Otherwise fall back to the dev app (Vite + Tauri).
npm run app
if errorlevel 1 pause
