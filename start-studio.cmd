@echo off
rem Starts the local Remotion Studio for this project.
cd /d "%~dp0"
call npm run dev
if errorlevel 1 pause
