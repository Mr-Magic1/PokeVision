import io
import json
import base64
import requests
import numpy as np
import tensorflow as tf
from PIL import Image
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, File, UploadFile, Form, HTTPException
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates

# ── Global state ────────────────────────────────────────────
MODEL        = None
CLASS_INDICES: dict = {}
CLASS_NAMES:  list  = []


# ── Lifespan (replaces deprecated @app.on_event("startup")) ─
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load the Keras model and class names once at startup."""
    global MODEL, CLASS_INDICES, CLASS_NAMES
    print("[PokéVision] Loading model and class indices...")
    try:
        # compile=False  → skip re-compiling (avoids optimizer config mismatches)
        # safe_mode=False → allow loading models saved with newer Keras fields
        #                   (e.g. quantization_config) that this Keras ignores
        MODEL = tf.keras.models.load_model(
            "pokemon_classifier_prod_fixed.keras",
            compile=False,
        )
        with open("class_indices.json", "r") as f:
            CLASS_INDICES = json.load(f)
        # Build an ordered list: index -> name
        CLASS_NAMES = [CLASS_INDICES[str(i)] for i in range(len(CLASS_INDICES))]
        print(f"[PokéVision] Model loaded OK — {len(CLASS_NAMES)} classes ready.")
    except Exception as e:
        print(f"[PokéVision] ERROR loading model: {e}")
    yield  # server runs here


# ── App ─────────────────────────────────────────────────────
app = FastAPI(
    title="PokéVision",
    description="AI-powered Pokémon Identifier",
    lifespan=lifespan,
)

app.mount("/static", StaticFiles(directory="static"), name="static")
templates = Jinja2Templates(directory="templates")


# ── Helpers ─────────────────────────────────────────────────

def process_image_for_prediction(img: Image.Image) -> np.ndarray:
    """Preprocess a PIL image for model prediction."""
    if img.mode != "RGB":
        img = img.convert("RGB")
    img = img.resize((224, 224))
    arr = np.array(img, dtype=np.float32)
    return np.expand_dims(arr, axis=0)


def image_to_base64(img: Image.Image) -> str:
    """Convert a PIL image to a base64-encoded JPEG data URI.
    
    JPEG only supports RGB. We must convert from P (palette), RGBA, LA, PA,
    CMYK, L, etc. before saving — otherwise PIL raises 'cannot write mode X as JPEG'.
    """
    buf = io.BytesIO()
    display = img.copy()
    display.thumbnail((400, 400), Image.LANCZOS)
    # Convert any non-RGB mode (P, RGBA, LA, PA, CMYK, L …) to RGB
    if display.mode != "RGB":
        display = display.convert("RGB")
    display.save(buf, format="JPEG", quality=85)
    encoded = base64.b64encode(buf.getvalue()).decode("utf-8")
    return f"data:image/jpeg;base64,{encoded}"


# ── Routes ───────────────────────────────────────────────────

@app.get("/", response_class=HTMLResponse)
async def home(request: Request):
    """Render the main prediction page."""
    return templates.TemplateResponse(request=request, name="index.html")


@app.get("/list", response_class=HTMLResponse)
async def pokemon_list(request: Request):
    """Render the supported Pokémon list page."""
    return templates.TemplateResponse(
        request=request,
        name="list.html",
        context={"pokemon_list": CLASS_NAMES},
    )


@app.post("/predict")
async def predict(
    upload_type: str   = Form(...),
    file:        UploadFile = File(None),
    url:         str   = Form(None),
):
    """
    Accept an image (file upload or URL) and return the predicted Pokémon,
    confidence score, and a base64-encoded preview of the image.
    """
    if MODEL is None:
        raise HTTPException(
            status_code=503,
            detail="Model is not loaded yet. Please try again in a moment.",
        )

    img: Image.Image | None = None

    try:
        if upload_type == "local":
            if file is None or file.filename == "":
                raise HTTPException(status_code=400, detail="No file was uploaded.")
            contents = await file.read()
            img = Image.open(io.BytesIO(contents))

        elif upload_type == "url":
            if not url or url.strip() == "":
                raise HTTPException(status_code=400, detail="No image URL was provided.")
            try:
                resp = requests.get(
                    url.strip(), timeout=10,
                    headers={"User-Agent": "PokéVision/1.0"},
                )
                resp.raise_for_status()
            except requests.exceptions.Timeout:
                raise HTTPException(status_code=400, detail="The image URL timed out.")
            except requests.exceptions.RequestException as req_err:
                raise HTTPException(
                    status_code=400,
                    detail=f"Could not fetch image URL: {req_err}",
                )
            img = Image.open(io.BytesIO(resp.content))

        else:
            raise HTTPException(status_code=400, detail="Invalid upload type.")

        # ── Run prediction ────────────────────────────────
        img_array   = process_image_for_prediction(img)
        predictions = MODEL.predict(img_array, verbose=0)

        predicted_index = int(np.argmax(predictions[0]))
        confidence      = float(predictions[0][predicted_index]) * 100.0
        pokemon_name    = CLASS_NAMES[predicted_index]

        # ── Build response ────────────────────────────────
        img_base64 = image_to_base64(img)

        return JSONResponse({
            "pokemon":      pokemon_name,
            "confidence":   round(confidence, 2),
            "image_base64": img_base64,
        })

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Prediction failed: {str(e)}")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=7860)
