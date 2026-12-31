@echo off
cd /d "%~dp0backend"
if not exist .venv python -m venv .venv
.venv\Scripts\python -m pip install -q -r requirements.txt
echo Mo trinh duyet: http://localhost:8000
.venv\Scripts\python -m uvicorn main:app --port 8000
pause
