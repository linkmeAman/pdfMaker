import os
import shutil
import zipfile
from pathlib import Path
from app.worker.celery_app import celery_app
from app.services.converter import convert_html, convert_txt, convert_tex
from app.services.aws_s3 import upload_file_to_s3

@celery_app.task(bind=True, name="compile_document")
def compile_document(self, task_id: str, original_filename: str, file_path: str):
    work_dir = Path(file_path).parent
    output_pdf_path = work_dir / "output.pdf"
    
    try:
        entry_point = None
        extension = ""
        
        # Extract Zip file if uploaded
        if original_filename.endswith(".zip"):
            with zipfile.ZipFile(file_path, 'r') as zip_ref:
                zip_ref.extractall(work_dir)
            
            # Scan for entry points
            if (work_dir / "index.html").exists():
                entry_point = work_dir / "index.html"
                extension = ".html"
            elif (work_dir / "main.tex").exists():
                entry_point = work_dir / "main.tex"
                extension = ".tex"
            else:
                for f in work_dir.iterdir():
                    if f.suffix in [".html", ".tex"]:
                        entry_point = f
                        extension = f.suffix
                        break
            
            if not entry_point:
                raise ValueError("Could not find index.html or main.tex in the provided zip file.")
        else:
            entry_point = Path(file_path)
            extension = entry_point.suffix.lower()

        # Routing & Processing based on file extension
        if extension == ".html":
            convert_html(entry_point, work_dir, output_pdf_path, task_id)
        elif extension == ".txt":
            convert_txt(entry_point, work_dir, output_pdf_path, task_id)
        elif extension == ".tex":
            convert_tex(entry_point, work_dir, output_pdf_path, task_id, synctex=True)
        else:
            raise ValueError(f"Unsupported file extension: {extension}")

        if not output_pdf_path.exists():
            raise RuntimeError("Conversion completed but output.pdf was not generated.")
            
        # Optional: Upload to S3 if configured
        s3_url = upload_file_to_s3(output_pdf_path, f"pdfs/{task_id}/output.pdf")
        
        result = {
            "task_id": task_id, 
            "status": "success", 
            "output": str(output_pdf_path)
        }
        
        if s3_url:
            result["s3_url"] = s3_url
            
        # Notify the WebSocket that compilation was successful
        from app.services.converter import redis_client
        import json
        redis_client.setex(f"status_{task_id}", 3600, "success")
        redis_client.publish(f"logs_{task_id}", json.dumps({"status": "success"}))
            
        return result
        
    except Exception as e:
        import traceback
        error_msg = f"Task failed: {str(e)}\n{traceback.format_exc()}"
        from app.services.converter import redis_client
        import json
        redis_client.setex(f"status_{task_id}", 3600, "error")
        redis_client.publish(f"logs_{task_id}", json.dumps({"log": error_msg}))
        redis_client.publish(f"logs_{task_id}", json.dumps({"status": "error"}))
        return {"task_id": task_id, "status": "error", "error": str(e)}
