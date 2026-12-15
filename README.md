# ScanLytix – See Beyond Scans
React (Vite) frontend · Flask API · PostgreSQL (Supabase) · deployed on Vercel.

**Features:** (1) register/login with patient / doctor / radiologist roles, JPG upload with validation and scan history;
(2) analysis workflow: Pillow preprocessing, predictions with confidence, highlighted regions; (3) results dashboard,
structured reports, download, doctor/radiologist review status.

> **Medical note:** no trained model is bundled, so `run_model()` in `api/index.py` is a clearly-labelled SIMULATION.
> Replace its body with your real CNN inference and the rest of the app works unchanged.

## Run locally
```bash
pip install -r requirements.txt          # backend
flask --app api/index run --port 5000    # uses local SQLite (scanlytix.db) when DATABASE_URL is unset
cd frontend && npm install && npm run dev   # http://localhost:5173
```

## Deploy (Vercel + Supabase)
1. Supabase: create a project, open **SQL Editor**, run `sql/schema.sql`.
2. Supabase: **Connect → Transaction pooler** URI (port 6543). Replace the password.
3. Push this folder to a GitHub repo (do not commit `.env`).
4. Vercel: **New Project** → import the repo → Framework Preset **Other** (root = repo root).
5. Add environment variables: `DATABASE_URL` and `SECRET_KEY` (see `.env.example`). Deploy.

Scan images are stored in the database (BYTEA), so no extra storage setup is needed. Uploads are limited to 4 MB (Vercel's request limit).
