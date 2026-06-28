import subprocess
import shutil
import redis
import json
import sys
from pathlib import Path
from app.core.config import settings

redis_client = redis.from_url(settings.REDIS_URL)

# Resolve tectonic path: use PATH first, fall back to project root (Windows dev)
def _find_tectonic() -> str:
    found = shutil.which("tectonic")
    if found:
        return found
    # Fallback: same directory as this file's project root
    candidate = Path(__file__).resolve().parents[2] / "tectonic.exe"
    if candidate.exists():
        return str(candidate)
    raise FileNotFoundError(
        "tectonic executable not found on PATH or in the project root. "
        "Install it from https://tectonic-typesetting.github.io/"
    )

TECTONIC_BIN = _find_tectonic()

def run_and_stream(command: list[str], cwd: Path, task_id: str):
    """Run a subprocess and stream its output to Redis."""
    channel = f"logs_{task_id}"
    redis_client.publish(channel, json.dumps({"log": f"Starting command: {' '.join(command)}\n"}))
    
    process = subprocess.Popen(
        command,
        cwd=str(cwd),
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=1, # Line buffered
        universal_newlines=True
    )
    
    import re
    for line in iter(process.stdout.readline, ''):
        if line:
            # Detect line number in error messages, e.g., "... line 23"
            line_num = None
            match = re.search(r"line\s+(\d+)", line, re.IGNORECASE)
            if match:
                line_num = int(match.group(1))
            payload = {"log": line}
            if line_num is not None:
                payload["error_line"] = line_num
            redis_client.publish(channel, json.dumps(payload))
    
    process.stdout.close()
    return_code = process.wait()
    
    if return_code != 0:
        redis_client.publish(channel, json.dumps({"log": f"Command failed with exit code {return_code}\n"}))
        raise RuntimeError(f"Command failed with exit code {return_code}")
    else:
        redis_client.publish(channel, json.dumps({"log": "Command completed successfully.\n"}))

def convert_html(entry_point: Path, temp_dir_path: Path, output_pdf_path: Path, task_id: str):
    channel = f"logs_{task_id}"
    try:
        redis_client.publish(channel, json.dumps({"log": "Initializing WeasyPrint for HTML conversion...\n"}))
        import weasyprint
        weasyprint.HTML(filename=str(entry_point), base_url=str(temp_dir_path)).write_pdf(str(output_pdf_path))
        redis_client.publish(channel, json.dumps({"log": "WeasyPrint conversion completed successfully.\n"}))
    except Exception as e:
        redis_client.publish(channel, json.dumps({"log": f"WeasyPrint conversion failed: {str(e)}\n"}))
        raise RuntimeError(f"WeasyPrint conversion failed: {str(e)}")

def convert_txt(entry_point: Path, temp_dir_path: Path, output_pdf_path: Path, task_id: str):
    command = ["pandoc", str(entry_point.name), "-o", "output.pdf", f"--pdf-engine={TECTONIC_BIN}"]
    try:
        run_and_stream(command, temp_dir_path, task_id)
        pandoc_output_pdf = temp_dir_path / "output.pdf"
        if pandoc_output_pdf != output_pdf_path and pandoc_output_pdf.exists():
            shutil.move(str(pandoc_output_pdf), str(output_pdf_path))
    except Exception as e:
        raise RuntimeError(f"Unexpected error during Pandoc conversion: {str(e)}")

def convert_tex(entry_point: Path, temp_dir_path: Path, output_pdf_path: Path, task_id: str, synctex: bool = False):
    # Only add --synctex when explicitly requested (adds ~20% compile time)
    command = [TECTONIC_BIN]
    if synctex:
        command.append("--synctex")
    command.append(str(entry_point.name))
    channel = f"logs_{task_id}"
    try:
        run_and_stream(command, temp_dir_path, task_id)
        tectonic_output_pdf = temp_dir_path / f"{entry_point.stem}.pdf"
        if tectonic_output_pdf.exists():
            shutil.move(str(tectonic_output_pdf), str(output_pdf_path))
        else:
            raise RuntimeError("Tectonic conversion succeeded but output PDF was not found.")
        # Handle SyncTeX file if generated
        if synctex:
            synctex_src = temp_dir_path / f"{entry_point.stem}.synctex.gz"
            if synctex_src.exists():
                synctex_dst = output_pdf_path.parent / "output.synctex.gz"
                shutil.move(str(synctex_src), str(synctex_dst))
                redis_client.publish(channel, json.dumps({"info": "SyncTeX generated"}))
    except Exception as e:
        raise RuntimeError(f"Unexpected error during Tectonic conversion: {str(e)}")
