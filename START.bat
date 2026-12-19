@echo off
REM One-click launcher for ChangeKaro (bypasses local PowerShell script policy).
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start_all.ps1"
echo.
echo Open http://localhost:3000 in your browser.
pause
