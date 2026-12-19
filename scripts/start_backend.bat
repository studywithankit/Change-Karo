@echo off
REM Start ChangeKaro backend from a normal Windows development environment.
setlocal
cd /d "%~dp0.."

if not exist ".env" copy ".env.example" ".env" >nul

cd backend

if not exist ".venv\Scripts\python.exe" (
  echo Creating virtual environment...
  python -m venv .venv
)

call .venv\Scripts\activate.bat

echo Installing / updating Python dependencies...
python -m pip install --upgrade pip >nul
python -m pip install -r requirements.txt

echo.
echo Starting API at http://localhost:8000
echo Check http://localhost:8000/api/diagnostics for registered tools.
echo.
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
