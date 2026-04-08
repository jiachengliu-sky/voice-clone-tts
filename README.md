# 🎙️ Voice Clone TTS Portal

An optimized, GPU-accelerated local web application for entirely private Voice Cloning and AI-assisted Prompt Retouching. This tool utilizes advanced, open-source AI pipelines—specifically Qwen3 text instructions and CosyVoice-300M parameter zero-shot text-to-speech models—bound seamlessly into a modern React interface.

## ✨ Features
- **Zero-Shot Voice Cloning**: Input a 10-second reference audio `.wav` file and text to instantly clone any voice.
- **AI Text Retouching**: Built-in integration with `Qwen3-0.5B-Instruct` to help reword text scripts locally for varied emotional tones.
- **Privacy First (Local/Offline Mode)**: Processes audio inference directly onto your local GPU. Supports entirely offline model loading mechanisms.
- **Easy Internet Sharing**: Pre-configured Cloudflare Tunnels profile allows you to generate a secure `.trycloudflare.com` URL within seconds to access the portal from your smartphone.
- **Production Ready Docker Build**: Utilizes multi-stage Docker builds to securely compile the Vite frontend statically and bundle it into a unified FastAPI backend running natively on Port `8000`.
- **Lightning Fast Deployments**: Python dependency resolution is managed globally by Astral's `uv` via `pyproject.toml`, achieving 10-100x faster build times inside Docker over legacy `pip`.

---

## 🚀 Quick Start / Deployment
The entire project runs inside a singular massive Docker image.

### 1. Prerequisites
- **Git**
- **Docker** and **Docker Compose**
- **NVIDIA GPU** with Docker capabilities (or WSL2 CUDA passthrough on Windows)

### 2. Build and Run
Clone the repository, then use docker-compose to build the multi-stage PyTorch image and serve the FastAPI application:
```bash
docker-compose up --build -d
```
Head to **http://localhost:8000** in your web browser. 

---

## 🌐 Secure Internet Sharing
Want to use your host machine as an inference server but access the portal from your laptop at a coffee shop? Use the built-in Cloudflared tunnel:
```bash
docker-compose --profile tunnel up
```
Look for the `https://...trycloudflare.com` URL in the terminal logs and securely connect!

---

## 🗄️ Offline Model Loading
By default, the Python environment leverages the HuggingFace API caching system to auto-download and store the ~6GB of AI models locally. If you're running in an air-gapped system, you can use strictly offline local tensors:
1. Make a `models` directory at the root: `mkdir models`
2. Download and place your models into `models/Qwen3-0.5B-Instruct` and `models/CosyVoice-300M-SFT`.
3. Open `docker-compose.yml` and toggle `- USE_LOCAL_WEIGHTS=true`. 

---

## 🛠️ Developer Mode
Because this Docker deployment statically serves the compiled Vite `/dist` footprint for production-sizing efficiency, standard React dev hot-reloading is disabled inside the container. 
If modifying the frontend, simply run it locally natively:
```bash
cd frontend/
npm install
npm run dev
```
*(The frontend automatically CORS proxies back to `http://localhost:8000`)*
