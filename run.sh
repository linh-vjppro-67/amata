#!/bin/sh
cd "$(dirname "$0")/backend" || exit 1
[ -d .venv ] || python3 -m venv .venv
.venv/bin/python -m pip install -q -r requirements.txt
echo "Mở trình duyệt: http://localhost:8000"
.venv/bin/python -m uvicorn main:app --port 8000
