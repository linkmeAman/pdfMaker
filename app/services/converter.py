import subprocess
import shutil
import redis
import json
from pathlib import Path
from app.core.config import settings

redis_client = redis.from_url(settings.REDIS_URL)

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
    
    for line in iter(process.stdout.readline, ''):
        if line:
            redis_client.publish(channel, json.dumps({"log": line}))
            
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
    command = ["pandoc", str(entry_point.name), "-o", "output.pdf", "--pdf-engine=tectonic"]
    try:
        run_and_stream(command, temp_dir_path, task_id)
        # Pandoc outputs to output.pdf inside the cwd as per the command
        pandoc_output_pdf = temp_dir_path / "output.pdf"
        if pandoc_output_pdf != output_pdf_path and pandoc_output_pdf.exists():
            shutil.move(str(pandoc_output_pdf), str(output_pdf_path))
    except Exception as e:
        raise RuntimeError(f"Unexpected error during Pandoc conversion: {str(e)}")

def convert_tex(entry_point: Path, temp_dir_path: Path, output_pdf_path: Path, task_id: str):
    command = ["tectonic", str(entry_point.name)]
    try:
        run_and_stream(command, temp_dir_path, task_id)
        tectonic_output_pdf = temp_dir_path / f"{entry_point.stem}.pdf"
        if tectonic_output_pdf.exists():
            shutil.move(str(tectonic_output_pdf), str(output_pdf_path))
        else:
            raise RuntimeError("Tectonic conversion succeeded but output PDF was not found.")
    except Exception as e:
        raise RuntimeError(f"Unexpected error during Tectonic conversion: {str(e)}")
