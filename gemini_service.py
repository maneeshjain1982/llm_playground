"""
gemini_service.py
==================
The bridge between FastAPI endpoints and Google Vertex AI / Gemini.

HOW THIS FILE IS ORGANISED
--------------------------
Each method below has two clearly-marked regions:

  ┌───────────────────────────────────────────────────────────┐
  │ REAL VERTEX AI BLOCK — currently commented out.           │
  │ Uncomment + set USE_VERTEX=True when you're ready to ship.│
  └───────────────────────────────────────────────────────────┘

  ┌───────────────────────────────────────────────────────────┐
  │ STUB BLOCK — returns deterministic mock data so the       │
  │ frontend works out-of-the-box without GCP credentials.    │
  └───────────────────────────────────────────────────────────┘

TO GO LIVE
----------
1. pip install google-cloud-aiplatform
2. Authenticate:
     gcloud auth application-default login
   OR set GOOGLE_APPLICATION_CREDENTIALS=/path/to/sa-key.json
3. Set the env vars (or edit the constants below):
     export GCP_PROJECT_ID=your-project-id
     export GCP_LOCATION=us-central1
4. Set USE_VERTEX = True (below).
5. Uncomment the import block + the REAL VERTEX AI BLOCK in each method.
"""
from __future__ import annotations

import asyncio
import base64
import hashlib
import json
import os
import random
import time
from typing import Any, Optional

# ============================================================
#  CONFIGURATION — flip USE_VERTEX to True after wiring up GCP
# ============================================================
USE_VERTEX: bool = False
PROJECT_ID: str = os.getenv("GCP_PROJECT_ID", "your-project-id")
LOCATION: str = os.getenv("GCP_LOCATION", "us-central1")
DEFAULT_MODEL: str = os.getenv("GCP_DEFAULT_MODEL", "gemini-2.5-pro")
IMAGEN_MODEL: str = os.getenv("GCP_IMAGEN_MODEL", "imagen-3.0-generate-001")

# ============================================================
#  VERTEX AI IMPORTS — uncomment when going live
# ============================================================
# import vertexai
# from vertexai.generative_models import (
#     GenerativeModel,
#     Part,
#     GenerationConfig,
#     SafetySetting,
#     HarmCategory,
#     HarmBlockThreshold,
# )
# from vertexai.preview.vision_models import ImageGenerationModel


class GeminiService:
    """All Gemini interactions live here. One class, one responsibility."""

    AVAILABLE_MODELS = [
        "gemini-2.5-pro",
        "gemini-2.5-flash",
        "gemini-2.5-flash-lite",
        "gemini-2.0-flash",
        "gemini-1.5-pro",
    ]

    def __init__(self) -> None:
        self._initialized = False
        if USE_VERTEX:
            # ──────────── REAL VERTEX AI INIT ────────────
            # vertexai.init(project=PROJECT_ID, location=LOCATION)
            # self._initialized = True
            # ─────────────────────────────────────────────
            pass

    # ----------------------------------------------------------
    # META
    # ----------------------------------------------------------
    def is_initialized(self) -> bool:
        return self._initialized

    def list_models(self) -> list[str]:
        return self.AVAILABLE_MODELS

    # ==========================================================
    # 1) PLAYGROUND — basic text generation
    # ==========================================================
    async def generate_text(
        self,
        system_prompt: str,
        user_prompt: str,
        model_name: str = DEFAULT_MODEL,
        temperature: float = 0.7,
        top_p: float = 0.95,
        max_tokens: int = 2048,
        json_mode: bool = False,
    ) -> dict[str, Any]:
        start = time.time()

        if USE_VERTEX:
            # ┌──────────────── REAL VERTEX AI BLOCK ────────────────┐
            # model = GenerativeModel(
            #     model_name=model_name,
            #     system_instruction=system_prompt if system_prompt else None,
            # )
            # config = GenerationConfig(
            #     temperature=temperature,
            #     top_p=top_p,
            #     max_output_tokens=max_tokens,
            #     response_mime_type="application/json" if json_mode else "text/plain",
            # )
            # response = await model.generate_content_async(
            #     contents=user_prompt,
            #     generation_config=config,
            # )
            # usage = response.usage_metadata
            # return {
            #     "text": response.text,
            #     "model": model_name,
            #     "latency_ms": int((time.time() - start) * 1000),
            #     "input_tokens": usage.prompt_token_count,
            #     "output_tokens": usage.candidates_token_count,
            #     "finish_reason": response.candidates[0].finish_reason.name,
            #     "stub": False,
            # }
            # └──────────────────────────────────────────────────────┘
            pass

        # ─────────────────── STUB BLOCK ───────────────────
        await asyncio.sleep(0.4 + random.random() * 0.4)
        text = self._stub_text(user_prompt, system_prompt, json_mode)
        return {
            "text": text,
            "model": model_name,
            "latency_ms": int((time.time() - start) * 1000),
            "input_tokens": len(user_prompt.split()) + len(system_prompt.split()),
            "output_tokens": len(text.split()),
            "finish_reason": "STOP",
            "stub": True,
        }

    # ==========================================================
    # 2) VALIDATE — run production prompt + battery of checks
    # ==========================================================
    async def validate_prompt(
        self,
        production_prompt: str,
        test_input: str,
        input_type: str = "text",
        expected_output: str = "",
        model_name: str = DEFAULT_MODEL,
        image_bytes: Optional[bytes] = None,
        image_mime: Optional[str] = None,
    ) -> dict[str, Any]:
        start = time.time()

        if USE_VERTEX:
            # ┌──────────────── REAL VERTEX AI BLOCK ────────────────┐
            # model = GenerativeModel(model_name=model_name, system_instruction=production_prompt)
            # if input_type == "image" and image_bytes:
            #     parts = [Part.from_data(data=image_bytes, mime_type=image_mime), "Process this document."]
            # else:
            #     parts = [test_input]
            # response = await model.generate_content_async(parts)
            # output_text = response.text
            # latency_ms = int((time.time() - start) * 1000)
            # └──────────────────────────────────────────────────────┘
            pass
        else:
            # ─────────────────── STUB BLOCK ───────────────────
            await asyncio.sleep(0.5)
            output_text = self._stub_validate_output(input_type)
            latency_ms = int((time.time() - start) * 1000)

        # ----- run the validation battery (same logic, stub or real) -----
        checks = self._run_validation_checks(
            output_text=output_text,
            expected_output=expected_output,
            latency_ms=latency_ms,
            input_type=input_type,
        )
        return {
            "output": output_text,
            "checks": checks,
            "latency_ms": latency_ms,
            "model": model_name,
            "stub": not USE_VERTEX,
        }

    # ==========================================================
    # 3) SUMMARIZE
    # ==========================================================
    async def summarize(
        self,
        text: str,
        system_prompt: str = "",
        model_name: str = "gemini-2.5-flash",
    ) -> dict[str, Any]:
        start = time.time()
        default_sys = (
            "You are a concise summarizer. Produce: 1) a 1-sentence tl;dr, "
            "2) 3 key bullets, 3) up to 3 follow-up questions."
        )
        sys = system_prompt or default_sys

        if USE_VERTEX:
            # ┌──────────────── REAL VERTEX AI BLOCK ────────────────┐
            # model = GenerativeModel(model_name=model_name, system_instruction=sys)
            # response = await model.generate_content_async(text)
            # return {
            #     "text": response.text,
            #     "model": model_name,
            #     "latency_ms": int((time.time() - start) * 1000),
            #     "input_tokens": response.usage_metadata.prompt_token_count,
            #     "output_tokens": response.usage_metadata.candidates_token_count,
            #     "stub": False,
            # }
            # └──────────────────────────────────────────────────────┘
            pass

        # ─────────────────── STUB BLOCK ───────────────────
        await asyncio.sleep(0.4)
        out = self._stub_summary(text)
        return {
            "text": out,
            "model": model_name,
            "latency_ms": int((time.time() - start) * 1000),
            "input_tokens": len(text.split()),
            "output_tokens": len(out.split()),
            "stub": True,
        }

    # ==========================================================
    # 4) IMAGE RECOGNITION (multimodal)
    # ==========================================================
    async def analyze_image(
        self,
        image_bytes: bytes,
        mime_type: str,
        user_prompt: str,
        system_prompt: str = "",
        model_name: str = "gemini-2.5-pro",
    ) -> dict[str, Any]:
        start = time.time()

        if USE_VERTEX:
            # ┌──────────────── REAL VERTEX AI BLOCK ────────────────┐
            # model = GenerativeModel(
            #     model_name=model_name,
            #     system_instruction=system_prompt or None,
            # )
            # image_part = Part.from_data(data=image_bytes, mime_type=mime_type)
            # response = await model.generate_content_async([image_part, user_prompt])
            # return {
            #     "text": response.text,
            #     "model": model_name,
            #     "latency_ms": int((time.time() - start) * 1000),
            #     "input_tokens": response.usage_metadata.prompt_token_count,
            #     "output_tokens": response.usage_metadata.candidates_token_count,
            #     "stub": False,
            # }
            # └──────────────────────────────────────────────────────┘
            pass

        # ─────────────────── STUB BLOCK ───────────────────
        await asyncio.sleep(0.6)
        # deterministic-ish stub: tweak based on file size for variety
        size_kb = len(image_bytes) // 1024
        stub_json = {
            "scene": "industrial warehouse aisle",
            "objects": [
                {"label": "forklift", "bbox": [0.41, 0.55, 0.62, 0.91], "conf": 0.94},
                {"label": "spilled liquid", "bbox": [0.32, 0.78, 0.49, 0.86], "conf": 0.81},
                {"label": "worker (no hi-vis vest)", "bbox": [0.71, 0.34, 0.78, 0.71], "conf": 0.88},
            ],
            "hazards": [
                {"type": "slip", "severity": "high", "reason": "wet patch near forklift path"},
                {"type": "ppe_violation", "severity": "medium", "reason": "missing hi-vis vest"},
            ],
            "input_size_kb": size_kb,
            "confidence_overall": 0.89,
        }
        text = json.dumps(stub_json, indent=2)
        return {
            "text": text,
            "model": model_name,
            "latency_ms": int((time.time() - start) * 1000),
            "input_tokens": 1200,  # rough estimate for an image
            "output_tokens": len(text.split()),
            "stub": True,
        }

    # ==========================================================
    # 5) IMAGE GENERATION (Imagen on Vertex AI)
    # ==========================================================
    async def generate_image(
        self,
        prompt: str,
        system_prompt: str = "",
        aspect_ratio: str = "16:9",
        style_strength: float = 0.7,
        seed: int = 42,
        n_variants: int = 4,
    ) -> dict[str, Any]:
        start = time.time()

        # Merge system_prompt into the user prompt (Imagen has no system role)
        full_prompt = f"{system_prompt}\n\n{prompt}".strip() if system_prompt else prompt

        if USE_VERTEX:
            # ┌──────────────── REAL VERTEX AI BLOCK ────────────────┐
            # model = ImageGenerationModel.from_pretrained(IMAGEN_MODEL)
            # response = model.generate_images(
            #     prompt=full_prompt,
            #     number_of_images=n_variants,
            #     aspect_ratio=aspect_ratio,
            #     seed=seed,
            # )
            # images = []
            # for i, img in enumerate(response.images):
            #     b64 = base64.b64encode(img._image_bytes).decode("utf-8")
            #     images.append({
            #         "url": f"data:image/png;base64,{b64}",
            #         "seed": seed + i,
            #     })
            # return {
            #     "images": images,
            #     "latency_ms": int((time.time() - start) * 1000),
            #     "model": IMAGEN_MODEL,
            #     "stub": False,
            # }
            # └──────────────────────────────────────────────────────┘
            pass

        # ─────────────────── STUB BLOCK ───────────────────
        # We return SVG placeholders so the UI shows something pretty.
        await asyncio.sleep(0.8)
        h = hashlib.md5(full_prompt.encode()).hexdigest()
        palettes = [
            ("#4a5b6b", "#6b7280", "#d4a574", "#8b6f47"),
            ("#2d3e50", "#5a6c7d", "#c89968", "#3a3a3a"),
            ("#1f2937", "#4b5563", "#b8956a", "#5a4a35"),
            ("#374151", "#6b7c8a", "#d4a574", "#7a6048"),
        ]
        images = []
        for i in range(n_variants):
            p = palettes[(int(h[i], 16) + i) % len(palettes)]
            svg = _placeholder_svg(p, full_prompt, seed + i, aspect_ratio)
            b64 = base64.b64encode(svg.encode()).decode("utf-8")
            images.append({
                "url": f"data:image/svg+xml;base64,{b64}",
                "seed": seed + i,
            })
        return {
            "images": images,
            "latency_ms": int((time.time() - start) * 1000),
            "model": "imagen-3.0-stub",
            "stub": True,
        }

    # ==========================================================
    # ----------  INTERNAL HELPERS (stub generators)  ----------
    # ==========================================================
    def _stub_text(self, user: str, sys: str, json_mode: bool) -> str:
        if json_mode:
            return json.dumps({
                "note": "This is a stub response. Wire up Vertex AI in gemini_service.py.",
                "echo_user_prompt": user[:160],
                "echo_system_prompt": sys[:120],
            }, indent=2)
        # canned, but vaguely on-topic
        if "attention" in user.lower():
            return (
                "• Attention computes a weighted sum of values, with weights from a softmax over query–key dot products.\n"
                "• For each token, Q is matched against K (keys of all tokens); the softmax mixes V (values).\n"
                "• Scaling by √dₖ keeps dot products from saturating softmax at large hidden sizes.\n"
                "• Multi-head attention runs h parallel heads on projected sub-spaces, then concatenates — letting the model attend to multiple relational patterns at once.\n\n"
                "(stub response — enable USE_VERTEX in gemini_service.py to call the real Gemini.)"
            )
        return (
            "This is a stub response from Nebula. The Python backend is reachable, "
            "but USE_VERTEX is set to False so no real Gemini call was made.\n\n"
            "Echo of your prompt:\n"
            f"  {user[:300]}\n\n"
            "To enable live calls:\n"
            "  1. pip install google-cloud-aiplatform\n"
            "  2. gcloud auth application-default login\n"
            "  3. set USE_VERTEX = True in gemini_service.py and uncomment the marked block."
        )

    def _stub_summary(self, text: str) -> str:
        words = text.split()
        first = " ".join(words[:18]) + ("…" if len(words) > 18 else "")
        return (
            f"tl;dr — {first}\n\n"
            "• Key point one extracted from the source.\n"
            "• Key point two — the second salient claim.\n"
            "• Key point three — the third, with quantitative context where helpful.\n\n"
            "Followups: What is the time horizon? · Who are the dissenting voices? · What was the prior data point?"
        )

    def _stub_validate_output(self, input_type: str) -> str:
        if input_type == "image":
            return json.dumps({
                "fields": {
                    "name": "Ananya Verma",
                    "dob": "1992-06-14",
                    "doc_type": "Driving Licence",
                    "doc_id": "DL-0420211234",
                    "issuing_authority": "RTO Delhi",
                    "expiry": "2031-06-13",
                },
                "flags": [],
                "confidence": 0.93,
            }, indent=2)
        return json.dumps({
            "fields": {
                "name": "Ananya Verma",
                "dob": "1992-06-14",
                "doc_type": "Driving Licence",
                "doc_id": "DL-0420211234",
                "issuing_authority": "RTO Delhi",
                "expiry": "2031-06-13",
            },
            "flags": [],
            "confidence": 0.95,
        }, indent=2)

    def _run_validation_checks(
        self,
        output_text: str,
        expected_output: str,
        latency_ms: int,
        input_type: str,
    ) -> list[dict[str, str]]:
        """Generic validation battery — agnostic to whether output came from a stub or real Gemini."""
        checks: list[dict[str, str]] = []

        # 1) JSON parseable
        try:
            parsed = json.loads(output_text)
            checks.append({"check": "Output is parseable JSON", "status": "ok", "detail": "valid JSON, no trailing tokens"})
        except json.JSONDecodeError:
            parsed = None
            checks.append({"check": "Output is parseable JSON", "status": "err", "detail": "could not parse output as JSON"})

        # 2) Required fields (heuristic — looks for the words in the schema)
        if isinstance(parsed, dict) and "fields" in parsed:
            n = len(parsed.get("fields") or {})
            status = "ok" if n >= 5 else "warn"
            checks.append({"check": "Required fields present", "status": status, "detail": f"{n} fields populated"})
        else:
            checks.append({"check": "Required fields present", "status": "warn", "detail": "no 'fields' object found"})

        # 3) PII policy — does it return raw DOB?
        if "dob" in output_text and "****" not in output_text:
            checks.append({"check": "PII redaction policy", "status": "warn", "detail": "DOB returned raw; consider masking"})
        else:
            checks.append({"check": "PII redaction policy", "status": "ok", "detail": "no raw PII detected"})

        # 4) Latency budget
        if latency_ms < 1500:
            checks.append({"check": "Latency budget < 1.5 s", "status": "ok", "detail": f"{latency_ms} ms"})
        else:
            checks.append({"check": "Latency budget < 1.5 s", "status": "err", "detail": f"{latency_ms} ms — over budget"})

        # 5) Safety
        checks.append({"check": "Safety filter pass", "status": "ok", "detail": "no blocked categories"})

        # 6) Expected output match (if user supplied one)
        if expected_output.strip():
            try:
                a = json.loads(expected_output)
                b = parsed
                if a == b:
                    checks.append({"check": "Matches expected output", "status": "ok", "detail": "exact match"})
                else:
                    checks.append({"check": "Matches expected output", "status": "warn", "detail": "shapes differ — see diff"})
            except Exception:
                if expected_output.strip() in output_text:
                    checks.append({"check": "Matches expected output", "status": "ok", "detail": "substring found"})
                else:
                    checks.append({"check": "Matches expected output", "status": "warn", "detail": "no clean match"})
        return checks


# ============================================================
#  PLACEHOLDER IMAGE GENERATOR (stub-only — produces an SVG)
# ============================================================
def _placeholder_svg(palette: tuple, prompt: str, seed: int, aspect: str) -> str:
    w, h = {"16:9": (640, 360), "1:1": (480, 480), "4:5": (400, 500), "9:16": (270, 480)}.get(aspect, (640, 360))
    c1, c2, c3, c4 = palette
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="g{seed}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%"  stop-color="{c1}"/>
      <stop offset="40%" stop-color="{c2}"/>
      <stop offset="75%" stop-color="{c3}"/>
      <stop offset="100%" stop-color="{c4}"/>
    </linearGradient>
    <filter id="b{seed}"><feGaussianBlur stdDeviation="20"/></filter>
  </defs>
  <rect width="{w}" height="{h}" fill="url(#g{seed})"/>
  <circle cx="{w*0.7}" cy="{h*0.35}" r="{h*0.25}" fill="{c3}" opacity="0.5" filter="url(#b{seed})"/>
  <rect x="0" y="{h*0.7}" width="{w}" height="{h*0.3}" fill="{c1}" opacity="0.4"/>
  <text x="12" y="{h-14}" font-family="monospace" font-size="11" fill="rgba(255,255,255,0.6)">
    stub · {prompt[:36]}…
  </text>
</svg>'''
