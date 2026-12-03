# Run the photo model on your own laptop (for demos)

**Idea.** Everything (website, API, database, login) runs in the cloud: Vercel + Railway + Supabase. Only the heavy AI photo model runs on **your laptop**, because it is too big for the free cloud plan.

```
Browser (Vercel site) --1st--> http://localhost:8001  (your laptop, fast)
                      --2nd--> Railway API            (only if the cloud has the model)
                      --3rd--> friendly "offline" notice for other visitors
```

When your laptop is running the model, anyone who opens the site **on your laptop** gets fast photo checks. Visitors on other devices see the yellow notice (their browser cannot reach your laptop), and everything else still works.

## One-time setup (VS Code terminal, inside the project folder)

**Windows (PowerShell / VS Code terminal)**
```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
pip install open_clip_torch
```

**Mac / Linux**
```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
pip install open_clip_torch
```

Put your model at `backend/models/flood_model.pkl` (or pass its path, see below).

## Start it (every time you demo)

```powershell
cd backend
.venv\Scripts\activate          # Mac/Linux: source .venv/bin/activate
python local_model_server.py
```

Wait for `Model loaded. Ready for photos.` (10 to 30 seconds). Leave this terminal open.

Model in another folder? Open the terminal **in that folder** and run:
```powershell
python path\to\backend\local_model_server.py --model flood_model.pkl
# or a full path:  python local_model_server.py --model "D:\models\flood_model.pkl"
```

Shortcut from the project root: `run-local-model.bat` (Windows) or `./run-local-model.sh` (Mac/Linux).

## Use it
1. Open your Vercel site in **Chrome** (or Edge) on the same laptop, go to **Image check**.
2. Chrome asks once: *"Look for and connect to devices on your local network / this device"*. Click **Allow**. (It is the browser protecting you: a public website wants to talk to your laptop.)
3. The green box says **Fast mode: the AI model is running on the project laptop**. Add photos, press Analyse.
4. Test the server alone: open http://localhost:8001/health. It shows `"model_loaded": true`.

## If something does not work
| Problem | Fix |
|---|---|
| Yellow "offline" notice although the server runs | Refresh the page. Use Chrome/Edge (Safari blocks https sites calling localhost). Click **Allow** on the permission popup; if you clicked Block: lock icon in the address bar > Site settings > allow "Local network access". Brave: turn Shields off for the site. |
| `ModuleNotFoundError: open_clip` | `pip install open_clip_torch` |
| `Model file not found` | Pass `--model` with the right path. |
| Port 8001 is busy | `python local_model_server.py --port 8002` and set `NEXT_PUBLIC_LOCAL_MODEL_URL=http://localhost:8002` on Vercel (redeploy). |
| Slow first photo | Normal for the first one. Faster mode is on by default (`IMAGE_TTA=0`). Set `IMAGE_TTA=1` for the slower, slightly steadier mode. |
| Want other phones on your Wi-Fi to use it | `python local_model_server.py --host 0.0.0.0`, and set `NEXT_PUBLIC_LOCAL_MODEL_URL=http://YOUR-LAPTOP-IP:8001`. Only works for devices on the same Wi-Fi, and the site must be opened over http. |

## For the professor demo (checklist)
1. Laptop on, start `python local_model_server.py`, wait for "Ready".
2. Open the Vercel site in Chrome > **Image check** > green "Fast mode" box.
3. Drop 3 or 4 flood and non-flood photos. Results show "· laptop" under each photo.
4. Optionally stop the server and refresh: the page shows the friendly offline notice, which is what other users see.
