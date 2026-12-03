@echo off
REM Starts the photo model on this laptop (see docs\LOCAL_MODEL.md)
cd /d "%~dp0backend"
if not exist .venv (
  python -m venv .venv
  call .venv\Scripts\activate
  pip install -r requirements.txt
  pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
  pip install open_clip_torch
) else (
  call .venv\Scripts\activate
)
python local_model_server.py %*
pause
