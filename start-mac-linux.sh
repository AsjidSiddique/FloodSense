#!/usr/bin/env bash
# FloodSense one-click start (macOS / Linux)
cd "$(dirname "$0")"
[ -f backend/.env ] || cp backend/.env.example backend/.env
[ -f frontend/.env.local ] || cp frontend/.env.example frontend/.env.local
[ -d backend/.venv ] || python3 -m venv backend/.venv
source backend/.venv/bin/activate
pip install -r backend/requirements.txt
[ -d frontend/node_modules ] || (cd frontend && npm install)
(cd backend && python -m uvicorn app.main:app --reload --port 8000) &
(cd frontend && npm run dev) &
sleep 8; (xdg-open http://localhost:3000 || open http://localhost:3000) 2>/dev/null
wait
