from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from app.api.routes import router as api_router
from pathlib import Path

app = FastAPI(title="Document to PDF Conversion API")

# Mount the static directory to serve any static assets if needed in the future
# app.mount("/static", StaticFiles(directory="static"), name="static")

@app.get("/")
def read_root():
    # Serve index.html from the static directory
    static_dir = Path("static")
    index_path = static_dir / "index.html"
    return FileResponse(str(index_path), media_type="text/html")

app.include_router(api_router)
