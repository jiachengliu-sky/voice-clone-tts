# Stage 1: Build Frontend
FROM node:20-alpine AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm install
COPY frontend/ ./
RUN npm run build

# Stage 2: Build Backend and Final Image
FROM pytorch/pytorch:2.2.1-cuda12.1-cudnn8-devel

# Set working directory
WORKDIR /app

# Install system dependencies required for compilation and audio processing
# Notice we omitted Node.js to keep the image leaner
RUN apt-get update && apt-get install -y \
    git \
    build-essential \
    ffmpeg \
    wget \
    curl \
    libsndfile1 \
    && rm -rf /var/lib/apt/lists/*

# Inject ultra-fast astral 'uv' binary into the image
COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /bin/

# Force application caches into the explicit models folder map
ENV HF_HOME=/app/models/.cache/huggingface
ENV MODELSCOPE_CACHE=/app/models/.cache/modelscope
ENV PATH="/app/.venv/bin:$PATH"

# Install specific Python requirements natively using 'uv' strictly with the lockfile
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-install-project --no-cache

# Copy backend code
COPY backend/ ./backend/
COPY start.sh ./

# Copy built frontend statically from Stage 1
COPY --from=frontend-builder /app/frontend/dist ./frontend/dist

# Make start script executable
RUN chmod +x start.sh

# Expose API port
EXPOSE 8000

# Start the application
CMD ["./start.sh"]
