# Nebula · Gemini Workbench

A self-contained workbench for **building, validating, and evaluating** Gemini-powered applications on Vertex AI.

```
nebula/
├── frontend/                  Static frontend — pure HTML / CSS / JS
│   ├── index.html             Single-page app, hash-routed
│   ├── styles.css             All design tokens + components
│   └── app.js                 Router · forms · API client
│
└── backend/                   FastAPI + Vertex AI
    ├── main.py                Endpoints (one per view)
    ├── gemini_service.py      ← add your Vertex AI code here
    └── requirements.txt
```

## What's inside

| View                | What it does |
|---------------------|--------------|
| **Dashboard**       | Overview metrics, recent runs, latency pulse, quick start |
| **Playground**      | Raw prompt sandbox — system + user prompt, full sampling controls, tool toggles |
| **Validate prompt** | Paste your **production prompt**, feed it text or an image, run structural + semantic + policy checks |
| **Summarize**       | Pre-built summarizer app with editable default system prompt |
| **Image recognition** | Multimodal app — image + instruction → structured analysis |
| **Image generation** | Imagen wrapper with aspect / seed / style controls (4-variant grid) |
| **Evaluations**     | Side-by-side suite comparison across two models / prompt versions |

## Quick start

```bash
# 1. Install dependencies
cd backend
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt

# 2. Run the server
uvicorn main:app --reload --port 8000

# 3. Open the app
# Option A — backend serves the frontend:
#   http://localhost:8000/
# Option B — open frontend/index.html directly in your browser
#   (the JS will hit http://localhost:8000 by default)
```

Out of the box, every endpoint returns **stub responses** so the UI is fully interactive without GCP credentials. You'll see a small `stub` tag next to results so you can tell at a glance.

## Wiring up real Vertex AI

Open `backend/gemini_service.py`. Everything you need is in one file.

### Step 1 · install the SDK
```bash
pip install google-cloud-aiplatform
```

### Step 2 · authenticate
```bash
gcloud auth application-default login
# OR
export GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account-key.json
```

### Step 3 · configure
At the top of `gemini_service.py`:

```python
USE_VERTEX = True                                    # ← flip this
PROJECT_ID = os.getenv("GCP_PROJECT_ID", "your-project-id")
LOCATION   = os.getenv("GCP_LOCATION", "us-central1")
```

### Step 4 · uncomment the marked blocks
Every method has a block like this — uncomment it:

```python
# ┌──────────────── REAL VERTEX AI BLOCK ────────────────┐
# model = GenerativeModel(model_name=model_name, ...)
# response = await model.generate_content_async(...)
# return {...}
# └──────────────────────────────────────────────────────┘
```

Also uncomment the import block near the top:

```python
# import vertexai
# from vertexai.generative_models import GenerativeModel, Part, GenerationConfig, ...
# from vertexai.preview.vision_models import ImageGenerationModel
```

And uncomment the init in `GeminiService.__init__`:

```python
# vertexai.init(project=PROJECT_ID, location=LOCATION)
# self._initialized = True
```

Restart the server — the sidebar status dot will switch from **stub mode** to **live · vertex**.

## API reference

The frontend talks to these endpoints. Auto-generated OpenAPI docs at <http://localhost:8000/docs>.

| Method | Path                          | Body                                              |
|--------|-------------------------------|---------------------------------------------------|
| GET    | `/api/health`                 | —                                                 |
| GET    | `/api/models`                 | —                                                 |
| POST   | `/api/playground/generate`    | `{ system_prompt, user_prompt, model, temperature, top_p, max_tokens, json_mode }` |
| POST   | `/api/validate/text`          | `{ production_prompt, test_input, expected_output, model }` |
| POST   | `/api/validate/image`         | multipart: `production_prompt`, `expected_output`, `model`, `image` |
| POST   | `/api/apps/summarize`         | `{ text, system_prompt, model }`                  |
| POST   | `/api/apps/vision`            | multipart: `prompt`, `system_prompt`, `model`, `image` |
| POST   | `/api/apps/imagegen`          | `{ prompt, system_prompt, aspect_ratio, style_strength, seed }` |

## Adding a new app

1. Add an endpoint in `backend/main.py`.
2. Add a method in `backend/gemini_service.py` with the same stub / real-block pattern.
3. Add a `<section class="view" data-view="myapp">` to `frontend/index.html`.
4. Add a `<a class="nav-item" href="#myapp" data-nav="myapp">` in the sidebar.
5. Wire up the run handler in `frontend/app.js`.

## Production notes

- Tighten `allow_origins` in `main.py` from `["*"]` to your domain(s).
- Add an auth layer (FastAPI `Depends` + API key / OAuth).
- Move secrets to a secrets manager — don't commit `GOOGLE_APPLICATION_CREDENTIALS`.
- Add request logging + tracing (OpenTelemetry plugs cleanly into FastAPI).
- Rate-limit the public endpoints (e.g. `slowapi`).

## Aesthetic notes

The frontend is intentionally pure HTML / CSS / JS — no build step, no framework. Type stack:

- **Fraunces** (variable serif) — display
- **Hanken Grotesk** — body
- **IBM Plex Mono** — data, code, captions

Colour palette is warm cream paper + deep ink + a single terracotta accent. All tokens are CSS custom properties at the top of `styles.css` — change `--accent` and the whole app retunes.
