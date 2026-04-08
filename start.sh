#!/bin/bash

echo "Starting Unified Backend (FastAPI) & Frontend (StaticAssets) securely..."
cd /app

# Run Uvicorn in the foreground so the Docker container continues running
exec uvicorn backend.main:app --host 0.0.0.0 --port 8000
