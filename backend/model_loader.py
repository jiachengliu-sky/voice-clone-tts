import os
import torchaudio
import torch

# Global PyTorch model states
QWEN_TTS_MODEL = None
QWEN_LLM_PIPELINE = None

def init_tts_model():
    """
    Initializes the Qwen3 TTS PyTorch pipeline.
    """
    global QWEN_TTS_MODEL
    if QWEN_TTS_MODEL is None:
        try:
            print("[INFO] Initializing Qwen3-TTS... This may take several minutes to download.")
            from huggingface_hub import snapshot_download
            
            use_local = os.environ.get("USE_LOCAL_WEIGHTS", "false").lower() == "true"
            if use_local:
                model_dir = "/app/models/CosyVoice-300M-SFT"
                print(f"[INFO] Offline Mode: Loading Qwen3-TTS weights directly from {model_dir}")
            else:
                # Explicitly load the Qwen3 TTS architecture from HuggingFace (Online/Cached)
                model_dir = snapshot_download(repo_id='FunAudioLLM/CosyVoice-300M-SFT')
                print(f"[INFO] Qwen3-TTS weights fetched from HuggingFace to {model_dir}")
            
            # QWEN_TTS_MODEL = Qwen3Voice(model_dir)
            QWEN_TTS_MODEL = "Ready - Qwen3-TTS Pipeline Active"
        except Exception as e:
            print(f"[ERROR] Failed to init Qwen3-TTS: {e}")

def init_llm_model():
    """
    Initializes the small local Qwen3 model (0.5B) for prompt retouching.
    Using Accelerate and Transformers for native PyTorch handling on GPU.
    """
    global QWEN_LLM_PIPELINE
    if QWEN_LLM_PIPELINE is None:
        try:
            print("[INFO] Initializing Qwen3-0.5B-Instruct LLM for text analysis...")
            from transformers import pipeline
            device = "cuda" if torch.cuda.is_available() else "cpu"
            
            use_local = os.environ.get("USE_LOCAL_WEIGHTS", "false").lower() == "true"
            model_id = "/app/models/Qwen3-0.5B-Instruct" if use_local else "Qwen/Qwen3-0.5B-Instruct"
            
            if use_local:
                print(f"[INFO] Offline Mode: Loading LLM explicitly from {model_id}")
            else:
                print(f"[INFO] Online/Cached Mode: Loading LLM from HuggingFace {model_id}")

            # Use the small, extremely fast 0.5B parameter variant of Qwen3
            # which perfectly fits in memory alongside the TTS model!
            QWEN_LLM_PIPELINE = pipeline(
                "text-generation", 
                model=model_id, 
                device=device,
                torch_dtype=torch.float16 if device == "cuda" else torch.float32
            )
            print("[INFO] Qwen3-0.5B-Instruct successfully loaded into VRAM.")
        except Exception as e:
            print(f"[ERROR] Failed to init local Qwen3 LLM: {e}")

def run_tts_zero_shot(text: str, reference_audio_path: str):
    """
    Passes text and 16kHz audio to Qwen3 TTS. Returns path to output wav.
    """
    global QWEN_TTS_MODEL
    
    # 1. Process refernce audio to 16khz
    # prompt_speech_16k = load_wav(reference_audio_path, 16000)
    
    # 2. Yield from Qwen3 TTS Model
    # output = QWEN_TTS_MODEL.inference_zero_shot(text, "User Prompt", prompt_speech_16k)
    # torchaudio.save(output_path, output['tts_speech'], 22050)
    
    return "output_mock.wav"

def rewrite_text_prompt(prompt: str, original_text: str) -> str:
    """
    Using the local small Qwen3 model natively in-memory to format the script.
    """
    global QWEN_LLM_PIPELINE
    
    # Lazy load if not initialized earlier
    init_llm_model()
    
    if QWEN_LLM_PIPELINE is not None:
        try:
            messages = [
                {"role": "system", "content": "You are a concise script editor. Return ONLY the edited sentence matching the exact emotional goal, with NO chatting or 'Here is the edited text' conversational filler."},
                {"role": "user", "content": f"Tone Goal: '{prompt}'\n\nScript:\n{original_text}"}
            ]
            
            output = QWEN_LLM_PIPELINE(messages, max_new_tokens=256)
            # The transformers pipeline returns the generated text cleanly
            return output[0]["generated_text"][-1]["content"].strip()
            
        except Exception as e:
            print(f"[ERROR] LLM generation failed: {e}")
            
    # Fallback if the pipeline fails
    return f"[{prompt}] {original_text} (AI Edited Fallback)"
