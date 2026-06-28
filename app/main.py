from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from app.api.routes import router as api_router
from app.api.websockets import router as ws_router
from app.core.security import limiter
from pathlib import Path

app = FastAPI(title="Document to PDF Conversion API")
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# Mount the static directory to serve built React assets
app.mount("/assets", StaticFiles(directory="frontend/dist/assets"), name="assets")

@app.get("/")
def read_root():
    # Serve index.html from the frontend/dist directory
    static_dir = Path("frontend/dist")
    index_path = static_dir / "index.html"
    return FileResponse(str(index_path), media_type="text/html")

app.include_router(api_router)
app.include_router(ws_router)
