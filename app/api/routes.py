import os
import shutil
import tempfile
import hashlib
import uuid
from pathlib import Path
from fastapi import APIRouter, File, UploadFile, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse
from app.worker.tasks import compile_document
from app.services.converter import redis_client
from app.core.security import limiter, validate_mime_type, validate_zip_bomb

router = APIRouter()

UPLOAD_DIR = Path(tempfile.gettempdir()) / "pdfmaker_uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

def get_file_hash(file_path: Path) -> str:
    """Calculate SHA-256 hash of a file."""
    sha256_hash = hashlib.sha256()
    with open(file_path, "rb") as f:
        for byte_block in iter(lambda: f.read(4096), b""):
            sha256_hash.update(byte_block)
    return sha256_hash.hexdigest()

@router.post("/convert")
@limiter.limit("5/minute")
async def convert_document(request: Request, file: UploadFile = File(...)):
    # Create a unique task ID
    task_id = str(uuid.uuid4())
    
    # Create a directory for this task
    task_dir = UPLOAD_DIR / task_id
    task_dir.mkdir(parents=True, exist_ok=True)
    
    try:
        # Save the uploaded file
        uploaded_file_path = task_dir / file.filename
        with open(uploaded_file_path, "wb") as f:
            shutil.copyfileobj(file.file, f)
            
        # Run security validations
        validate_mime_type(uploaded_file_path)
        validate_zip_bomb(uploaded_file_path)
        
        # Calculate file hash for caching
        file_hash = get_file_hash(uploaded_file_path)
        cached_task_id = redis_client.get(f"cache_{file_hash}")
        
        if cached_task_id:
            cached_task_id = cached_task_id.decode("utf-8")
            cached_pdf_path = UPLOAD_DIR / cached_task_id / "output.pdf"
            if cached_pdf_path.exists():
                return JSONResponse(content={
                    "task_id": cached_task_id, 
                    "status": "cached", 
                    "message": "File found in cache."
                })
        
        # Cache the task ID for this hash
        redis_client.set(f"cache_{file_hash}", task_id, ex=86400) # Cache for 1 day
        
        # Enqueue the Celery task
        compile_document.apply_async(
            args=[task_id, file.filename, str(uploaded_file_path)],
            task_id=task_id
        )
        
        return JSONResponse(content={
            "task_id": task_id,
            "status": "processing",
            "message": "Document conversion started."
        })
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"An internal error occurred: {str(e)}")

@router.get("/download/{task_id}")
async def download_pdf(task_id: str):
    output_pdf_path = UPLOAD_DIR / task_id / "output.pdf"
    
    if not output_pdf_path.exists():
        raise HTTPException(status_code=404, detail="PDF not found or still processing.")
        
    return FileResponse(
        path=str(output_pdf_path),
        media_type="application/pdf",
        filename=f"document_{task_id}.pdf"
    )

@router.get("/synctex/{task_id}")
async def get_synctex(task_id: str):
    synctex_path = UPLOAD_DIR / task_id / "output.synctex.gz"
    if not synctex_path.exists():
        raise HTTPException(status_code=404, detail="SyncTeX file not found.")
    return FileResponse(
        path=str(synctex_path),
        media_type="application/gzip",
        filename=f"output_{task_id}.synctex.gz"
    )

@router.get("/synctex-query/{task_id}")
async def synctex_query(task_id: str, page: int = 1, x: float = 0, y: float = 0):
    """Query SyncTeX to map PDF coordinates to source line.
    Uses the `synctex` command-line tool.
    """
    import subprocess
    synctex_path = UPLOAD_DIR / task_id / "output.synctex.gz"
    if not synctex_path.exists():
        raise HTTPException(status_code=404, detail="SyncTeX file not found.")
    # Build the synctex view command
    cmd = ["synctex", "view", "-i", f"{page}:{x}:{y}", "-o", str(synctex_path)]
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        raise HTTPException(status_code=500, detail="SyncTeX query failed.")
    line = None
    for line_part in result.stdout.splitlines():
        if line_part.startswith("Line:"):
            try:
                line = int(line_part.split(":")[1].strip())
            except ValueError:
                continue
            break
    if line is None:
        raise HTTPException(status_code=404, detail="Line not found in SyncTeX output.")
    return JSONResponse(content={"line": line})
