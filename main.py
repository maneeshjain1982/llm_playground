"""
NEBULA — Gemini Workbench · backend
====================================
FastAPI server. Endpoints map 1:1 to the views in the frontend.

Run:  uvicorn main:app --reload --port 8000
Docs: http://localhost:8000/docs
"""
from __future__ import annotations

import time
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from gemini_service import GeminiService

# ============================================================
# APP
# ============================================================
app = FastAPI(
    title="Nebula Gemini Workbench",
    description="Playground · Validation · Apps · Evals — all backed by Gemini on Vertex AI.",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],          # tighten in production
    allow_methods=["*"],
    allow_headers=["*"],
    allow_credentials=True,
)

gemini = GeminiService()

# ============================================================
# REQUEST / RESPONSE SCHEMAS
# ============================================================
class GenerateRequest(BaseModel):
    system_prompt: str = ""
    user_prompt: str
    model: str = "gemini-2.5-pro"
    temperature: float = Field(0.7, ge=0.0, le=2.0)
    top_p: float = Field(0.95, ge=0.0, le=1.0)
    max_tokens: int = Field(2048, ge=1, le=8192)
    json_mode: bool = False


class ValidateTextRequest(BaseModel):
    production_prompt: str
    test_input: str
    expected_output: str = ""
    model: str = "gemini-2.5-pro"


class SummarizeRequest(BaseModel):
    text: str
    system_prompt: str = ""
    model: str = "gemini-2.5-flash"


class ImageGenRequest(BaseModel):
    prompt: str
    system_prompt: str = ""
    aspect_ratio: str = "16:9"
    style_strength: float = 0.7
    seed: int = 42


# ============================================================
# META
# ============================================================
@app.get("/api/health")
async def health():
    return {
        "status": "ok",
        "vertex_initialized": gemini.is_initialized(),
        "uptime_s": int(time.time() - START_TIME),
    }


@app.get("/api/models")
async def list_models():
    return {"models": gemini.list_models()}


# ============================================================
# PLAYGROUND
# ============================================================
@app.post("/api/playground/generate")
async def playground_generate(req: GenerateRequest):
    try:
        return await gemini.generate_text(
            system_prompt=req.system_prompt,
            user_prompt=req.user_prompt,
            model_name=req.model,
            temperature=req.temperature,
            top_p=req.top_p,
            max_tokens=req.max_tokens,
            json_mode=req.json_mode,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ============================================================
# VALIDATE
# ============================================================
@app.post("/api/validate/text")
async def validate_text(req: ValidateTextRequest):
    return await gemini.validate_prompt(
        production_prompt=req.production_prompt,
        test_input=req.test_input,
        input_type="text",
        expected_output=req.expected_output,
        model_name=req.model,
    )


@app.post("/api/validate/image")
async def validate_image(
    production_prompt: str = Form(...),
    expected_output: str = Form(""),
    model: str = Form("gemini-2.5-pro"),
    image: UploadFile = File(...),
):
    image_bytes = await image.read()
    return await gemini.validate_prompt(
        production_prompt=production_prompt,
        test_input="(image attached)",
        input_type="image",
        expected_output=expected_output,
        model_name=model,
        image_bytes=image_bytes,
        image_mime=image.content_type or "image/png",
    )


# ============================================================
# APPS
# ============================================================
@app.post("/api/apps/summarize")
async def app_summarize(req: SummarizeRequest):
    return await gemini.summarize(
        text=req.text,
        system_prompt=req.system_prompt,
        model_name=req.model,
    )


@app.post("/api/apps/vision")
async def app_vision(
    prompt: str = Form(...),
    system_prompt: str = Form(""),
    model: str = Form("gemini-2.5-pro"),
    image: UploadFile = File(...),
):
    image_bytes = await image.read()
    return await gemini.analyze_image(
        image_bytes=image_bytes,
        mime_type=image.content_type or "image/png",
        user_prompt=prompt,
        system_prompt=system_prompt,
        model_name=model,
    )


@app.post("/api/apps/imagegen")
async def app_imagegen(req: ImageGenRequest):
    return await gemini.generate_image(
        prompt=req.prompt,
        system_prompt=req.system_prompt,
        aspect_ratio=req.aspect_ratio,
        style_strength=req.style_strength,
        seed=req.seed,
    )


# ============================================================
# STATIC FRONTEND (optional — lets you run everything from this server)
# ============================================================
FRONTEND_DIR = Path(__file__).resolve().parent.parent / "frontend"
if FRONTEND_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(FRONTEND_DIR)), name="static")

    @app.get("/")
    async def root_index():
        return FileResponse(str(FRONTEND_DIR / "index.html"))

    @app.get("/{file_path:path}")
    async def serve_file(file_path: str):
        # serve any frontend asset; fall back to index.html for SPA-style routes
        candidate = FRONTEND_DIR / file_path
        if candidate.is_file():
            return FileResponse(str(candidate))
        return FileResponse(str(FRONTEND_DIR / "index.html"))


START_TIME = time.time()
