#!/usr/bin/env bash
# Starts the photo model on this laptop (see docs/LOCAL_MODEL.md)
cd "$(dirname "$0")/backend" || exit 1
if [ ! -d .venv ]; then
  python3 -m venv .venv && source .venv/bin/activate
  pip install -r requirements.txt
  pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
  pip install open_clip_torch
else
  source .venv/bin/activate
fi
python local_model_server.py "$@"
