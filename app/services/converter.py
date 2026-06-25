import subprocess
import shutil
from pathlib import Path
from fastapi import HTTPException

def convert_html(entry_point: Path, temp_dir_path: Path, output_pdf_path: Path):
    try:
        # Lazy import weasyprint to prevent global crash on Windows if GTK3 is missing
        import weasyprint
        # Use WeasyPrint for HTML -> PDF
        weasyprint.HTML(filename=str(entry_point), base_url=str(temp_dir_path)).write_pdf(str(output_pdf_path))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"WeasyPrint conversion failed: {str(e)}")

def convert_txt(entry_point: Path, temp_dir_path: Path, output_pdf_path: Path):
    try:
        # Use Pandoc for TXT -> PDF via Tectonic
        result = subprocess.run(
            ["pandoc", str(entry_point.name), "-o", "output.pdf", "--pdf-engine=tectonic"],
            cwd=str(temp_dir_path),
            capture_output=True,
            text=True
        )
        if result.returncode != 0:
            raise HTTPException(status_code=500, detail=f"Pandoc conversion failed: {result.stderr}")
    except subprocess.CalledProcessError as e:
        raise HTTPException(status_code=500, detail=f"Pandoc process error: {str(e)}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Unexpected error during Pandoc conversion: {str(e)}")

def convert_tex(entry_point: Path, temp_dir_path: Path, output_pdf_path: Path):
    try:
        # Use Tectonic for TEX -> PDF
        result = subprocess.run(
            ["tectonic", str(entry_point.name)],
            cwd=str(temp_dir_path),
            capture_output=True,
            text=True
        )
        if result.returncode != 0:
            raise HTTPException(status_code=500, detail=f"Tectonic conversion failed: {result.stderr}")
        
        # Tectonic typically outputs a file with the same name but .pdf extension
        tectonic_output_pdf = temp_dir_path / f"{entry_point.stem}.pdf"
        if tectonic_output_pdf.exists():
            shutil.move(str(tectonic_output_pdf), str(output_pdf_path))
        else:
            raise HTTPException(status_code=500, detail="Tectonic conversion succeeded but output PDF was not found.")

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Unexpected error during Tectonic conversion: {str(e)}")
