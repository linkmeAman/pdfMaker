import os
import mimetypes
import zipfile
from fastapi import HTTPException
from pathlib import Path
from slowapi import Limiter
from slowapi.util import get_remote_address

limiter = Limiter(key_func=get_remote_address)

# Max Zip uncompressed size: 50 MB
MAX_UNCOMPRESSED_SIZE = 50 * 1024 * 1024
# Max files inside Zip
MAX_ZIP_FILES = 100

ALLOWED_MIME_TYPES = {
    "text/html": ".html",
    "text/plain": ".txt",
    "application/x-tex": ".tex",
    "application/zip": ".zip",
}

def validate_mime_type(file_path: Path):
    """Validate MIME type using built-in mimetypes to avoid Windows libmagic DLL issues."""
    file_mime, _ = mimetypes.guess_type(str(file_path))
    
    # mimetypes might return None for unknown extensions
    if file_mime is None:
        # Fallback for tex files
        if file_path.suffix.lower() == ".tex":
            file_mime = "application/x-tex"
        else:
            file_mime = "application/octet-stream"
    
    if file_mime not in ALLOWED_MIME_TYPES:
        if file_path.suffix.lower() == ".tex":
            pass
        else:
            raise HTTPException(status_code=400, detail=f"Invalid file type detected: {file_mime}")

def validate_zip_bomb(file_path: Path):
    """Check zip files for decompression bombs."""
    if file_path.suffix.lower() != ".zip":
        return
        
    try:
        with zipfile.ZipFile(file_path, 'r') as zip_ref:
            total_size = 0
            file_count = 0
            
            for file_info in zip_ref.infolist():
                total_size += file_info.file_size
                file_count += 1
                
                if total_size > MAX_UNCOMPRESSED_SIZE:
                    raise HTTPException(status_code=400, detail="Zip file exceeds maximum uncompressed size (50MB).")
                if file_count > MAX_ZIP_FILES:
                    raise HTTPException(status_code=400, detail="Zip file contains too many files (max 100).")
    except zipfile.BadZipFile:
        raise HTTPException(status_code=400, detail="Invalid zip file.")
