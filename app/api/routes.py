import os
import shutil
import tempfile
import zipfile
from pathlib import Path
from fastapi import APIRouter, File, UploadFile, HTTPException, BackgroundTasks
from fastapi.responses import FileResponse
from app.services.converter import convert_html, convert_txt, convert_tex

router = APIRouter()

def cleanup_temp_dir(dir_path: str):
    """Utility to clean up the temporary directory."""
    if os.path.exists(dir_path):
        shutil.rmtree(dir_path, ignore_errors=True)

@router.post("/convert")
async def convert_document(background_tasks: BackgroundTasks, file: UploadFile = File(...)):
    # Create a secure temporary directory
    temp_dir = tempfile.mkdtemp()
    temp_dir_path = Path(temp_dir)
    
    # Schedule cleanup of the temporary directory after the response is sent
    background_tasks.add_task(cleanup_temp_dir, temp_dir)
    
    try:
        # Save the uploaded file to the temporary directory
        uploaded_file_path = temp_dir_path / file.filename
        with open(uploaded_file_path, "wb") as f:
            shutil.copyfileobj(file.file, f)
        
        entry_point = None
        extension = ""
        
        # Extract Zip file if uploaded
        if file.filename.endswith(".zip"):
            with zipfile.ZipFile(uploaded_file_path, 'r') as zip_ref:
                zip_ref.extractall(temp_dir_path)
            
            # Scan for entry points
            if (temp_dir_path / "index.html").exists():
                entry_point = temp_dir_path / "index.html"
                extension = ".html"
            elif (temp_dir_path / "main.tex").exists():
                entry_point = temp_dir_path / "main.tex"
                extension = ".tex"
            else:
                # Look for any .html or .tex file if the standard ones aren't found
                for f in temp_dir_path.iterdir():
                    if f.suffix in [".html", ".tex"]:
                        entry_point = f
                        extension = f.suffix
                        break
            
            if not entry_point:
                raise HTTPException(status_code=400, detail="Could not find index.html or main.tex in the provided zip file.")
        else:
            entry_point = uploaded_file_path
            extension = entry_point.suffix.lower()

        output_pdf_path = temp_dir_path / "output.pdf"

        # Routing & Processing based on file extension
        if extension == ".html":
            convert_html(entry_point, temp_dir_path, output_pdf_path)
        elif extension == ".txt":
            convert_txt(entry_point, temp_dir_path, output_pdf_path)
        elif extension == ".tex":
            convert_tex(entry_point, temp_dir_path, output_pdf_path)
        else:
            raise HTTPException(status_code=400, detail=f"Unsupported file extension: {extension}. Supported extensions are .zip, .html, .txt, .tex")

        if not output_pdf_path.exists():
            raise HTTPException(status_code=500, detail="Conversion completed but output.pdf was not generated.")
        
        return FileResponse(
            path=str(output_pdf_path),
            media_type="application/pdf",
            filename="output.pdf"
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"An internal error occurred: {str(e)}")
