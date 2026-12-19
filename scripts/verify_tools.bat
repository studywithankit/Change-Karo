@echo off
REM Verify all processors that can run with the current dependencies.
setlocal
cd /d "%~dp0.."

set PYTHONPATH=%CD%\backend
if exist "backend\.venv\Scripts\python.exe" (
  set PYTHON=backend\.venv\Scripts\python.exe
) else (
  set PYTHON=python
)

%PYTHON% scripts\verify_processors.py
pause
