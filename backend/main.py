import os
from fastapi import FastAPI, File, UploadFile, Form
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel
import shutil
import numpy as np
import soundfile as sf
from backend.model_loader import init_tts_model, run_tts_zero_shot, rewrite_text_prompt

app = FastAPI(title="Voice Cloning API")

# Pre-load bulky PyTorch parameters into GPU VRAM on startup
@app.on_event("startup")
async def startup_event():
    print("[INFO] Initializing PyTorch AI pipelines on startup...")
    init_tts_model()

# Setup CORS for local React dev
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class RetouchRequest(BaseModel):
    text: str
    prompt: str

@app.get("/api/health")
def health_check():
    return {"status": "ok"}

@app.post("/api/dictate")
async def dictate(audio: UploadFile = File(...)):
    """Receives voice dictate upload, passes to ASR model, returns text"""
    file_path = f"target_stt_{audio.filename}"
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(audio.file, buffer)
        
    mock_transcription = "This is a recorded voice transcribed into text using the Qwen model."
    return {"text": mock_transcription}

@app.post("/api/retouch")
async def retouch(request: RetouchRequest):
    """Receives drafted text + prompt, passes to local AI to improve/rewrite"""
    text = request.text
    prompt = request.prompt
    
    # Send directly to the Open-Source Qwen pipeline via model_loader
    result = rewrite_text_prompt(prompt, text)
    return {"text": result}

@app.post("/api/clone")
async def clone_voice(
    text: str = Form(...),
    reference_audio: UploadFile = File(None)
):
    """Voice Cloning Endpoint: Takes reference voice and target text"""
    ref_path = None
    if reference_audio:
        ref_path = f"ref_{reference_audio.filename}"
        with open(ref_path, "wb") as buffer:
            shutil.copyfileobj(reference_audio.file, buffer)
    
    # Trigger the CosyVoice 300M parameter model pipeline
    if ref_path:
        # In a fully deployed container this safely bounds to GPU
        output_file = run_tts_zero_shot(text, ref_path)
    else:
        # Fallback to mock beep safely if UI bypasses reference
        sample_rate = 24000
        t = np.linspace(0, 1, sample_rate, False)
        note = np.sin(2 * np.pi * 440 * t)
        output_file = "output_mock.wav"
        sf.write(output_file, note, sample_rate)

    return FileResponse(output_file, media_type="audio/wav")

# Serve the static built frontend assets at the root
app.mount("/", StaticFiles(directory="/app/frontend/dist", html=True), name="static")
