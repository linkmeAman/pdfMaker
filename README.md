# Document-to-PDF Conversion Application

A dynamic, full-stack document-to-PDF conversion web application. This service accepts single files (`.tex`, `.html`, `.txt`) or `.zip` archives containing a main file and external assets (like CSS, images, or bibliography files). It securely processes these files in the background and returns a high-quality PDF.

## Features

- **Modern Web UI**: A sleek, dark-themed frontend built with Tailwind CSS, featuring a drag-and-drop file upload zone.
- **Full-Screen Editor**: Once a document is uploaded, the code is loaded into a beautiful, full-width coding environment powered by the Monaco Editor (VS Code engine).
- **On-Demand Compilation**: Edit your code and click 'Compile & Download PDF' to execute the background compilation via WebSockets and directly download the resulting `.pdf` file.
- **Archive Support**: Upload a `.zip` file, and the backend will automatically extract and process it, while the frontend dynamically extracts and displays the main entry point's source code using JSZip.
- **Multi-Engine Backend**: 
  - **Tectonic**: Compiles LaTeX (`.tex`) files and fetches packages dynamically.
  - **Pandoc**: Converts plain text (`.txt`) to PDF via Tectonic.
  - **WeasyPrint**: Renders HTML (`.html`) files to PDF with full CSS and image support.
- **Smart Caching**: Uploaded files are SHA-256 hashed. If an identical file is uploaded, the cached PDF is served instantly from Redis.
- **Asynchronous Processing**: Background task orchestration via Celery ensures the web server never blocks, even under heavy loads.
- **Real-Time WebSockets**: Live standard output logs from the background compilers stream directly into the browser's terminal UI.
- **Zip Bomb Protection**: Prevents malicious `.zip` archives by enforcing a strict 50MB extraction limit and a maximum of 100 files.
- **Rate Limiting**: Protects against abuse by limiting users to 5 conversion requests per minute using SlowAPI.
- **Strict Validation**: Inspects actual file magic bytes via `python-magic` rather than relying on user-provided extensions.

## Tech Stack

- **Backend**: Python 3.11, FastAPI, Uvicorn
- **Workers**: Celery, Redis (Broker & Cache backend)
- **Security**: SlowAPI (rate limiting), Python-Magic (MIME validation)
- **Cloud**: AWS S3 (via `boto3` for storing PDFs & generating pre-signed URLs)
- **Frontend**: HTML5, Vanilla JavaScript, Tailwind CSS (via CDN), JSZip, Monaco Editor
- **Engines**: Tectonic, Pandoc, WeasyPrint
- **DevOps**: Docker, Docker Compose, GitHub Actions, Pytest

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/) and Docker Compose installed on your machine.
- AWS Credentials (optional, for S3 uploads).

## Getting Started

### 1. Run the Application via Docker Compose

We now use Docker Compose to orchestrate the FastAPI web server, Celery worker, and Redis message broker.

Navigate to the root directory and run:

```bash
docker-compose up --build
```

### 2. Access the Application

Open your web browser and navigate to:

```text
http://localhost:8000
```

## Local Development (Without Docker)

If you want to run the app natively on your machine:

### Prerequisites

- Python 3.10+
- Redis Server running on `localhost:6379`
- [Tectonic](https://tectonic-typesetting.github.io/en-US/) installed and available in your system `PATH`
- [Pandoc](https://pandoc.org/installing.html) installed and available in your system `PATH`
- For HTML→PDF: GTK3 runtime libraries are required by WeasyPrint ([Installation Guide](https://doc.courtbouillon.org/weasyprint/stable/first_steps.html#installation))

### Environment Variables

Create a `.env` file in the root directory (or export them in your terminal) to configure optional services:

```env
# Optional AWS S3 Integration
AWS_ACCESS_KEY_ID=your_access_key
AWS_SECRET_ACCESS_KEY=your_secret_key
AWS_REGION=us-east-1
S3_BUCKET_NAME=your-bucket-name

# Override Redis URL if needed (Defaults to redis://localhost:6379/0)
REDIS_URL=redis://localhost:6379/0
```

### Setup

```bash
# Create and activate virtual environment
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # macOS / Linux

# Install Python dependencies
pip install -r requirements.txt

# Run Redis (if not using a managed instance)
# e.g., redis-server

# Run the Celery Worker (in a separate terminal)
# Note: On Windows, Celery requires the --pool=solo flag to avoid PermissionError
celery -A app.worker.celery_app worker --loglevel=info --pool=solo

# Run the FastAPI development server
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

## API Documentation

- **POST** `/convert`
  - Accepts `multipart/form-data` with a single `file` field.
  - Now returns a `task_id` for asynchronous processing.
- **WebSocket** `/ws/logs/{task_id}`
  - Stream real-time standard output logs from the compilation engines.

FastAPI automatically generates interactive API documentation. While the app is running, visit:
- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`

## Project Structure

```text
pdfMaker/
├── .github/workflows/        # CI/CD pipelines
│   └── main.yml              # GitHub Actions (Linting, Tests, Docker)
├── app/                      # Main application package
│   ├── __init__.py
│   ├── main.py               # FastAPI app, slowapi config, CORS
│   ├── api/                  # API endpoints
│   │   ├── __init__.py
│   │   ├── routes.py         # POST /convert
│   │   └── websockets.py     # WS /ws/logs/{task_id}
│   ├── core/                 # Core configs
│   │   ├── __init__.py
│   │   ├── config.py         # Redis/AWS settings
│   │   └── security.py       # Rate limiting rules, validation logic
│   ├── services/             # Core business logic
│   │   ├── __init__.py
│   │   ├── aws_s3.py         # Boto3 S3 upload logic
│   │   └── converter.py      # Compilation functions
│   └── worker/               # Celery worker
│       ├── __init__.py
│       ├── celery_app.py     # Celery initialization
│       └── tasks.py          # Background compilation tasks
├── static/                   # Static frontend assets
│   └── index.html            # UI (Monaco Editor, WebSockets)
├── tests/                    # Pytest suite
│   ├── __init__.py
│   └── test_api.py           # Endpoint tests
├── docker-compose.yml        # Orchestration (Web + Worker + Redis)
├── Dockerfile                # Container image definition
├── requirements.txt          # Python package dependencies
├── .gitignore                # Git ignore rules
└── README.md                 # Project documentation
```
