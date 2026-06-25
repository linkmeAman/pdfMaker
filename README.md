# Document-to-PDF Conversion Application

A dynamic, full-stack document-to-PDF conversion web application. This service accepts single files (`.tex`, `.html`, `.txt`) or `.zip` archives containing a main file and external assets (like CSS, images, or bibliography files). It securely processes these files in the background and returns a high-quality PDF.

## Features

- **Modern Web UI**: A sleek, dark-themed frontend built with Tailwind CSS, featuring a drag-and-drop file upload zone.
- **Split-Pane Viewer**: Once a document is uploaded, the UI splits into a source code viewer (left pane) and a live PDF preview (right pane).
- **Archive Support**: Upload a `.zip` file, and the backend will automatically extract and process it, while the frontend dynamically extracts and displays the main entry point's source code using JSZip.
- **Multi-Engine Backend**: 
  - **Tectonic**: Compiles LaTeX (`.tex`) files and fetches packages dynamically.
  - **Pandoc**: Converts plain text (`.txt`) to PDF via Tectonic.
  - **WeasyPrint**: Renders HTML (`.html`) files to PDF with full CSS and image support.
- **Secure Processing**: Every conversion runs inside an isolated temporary directory which is securely cleaned up immediately after the conversion completes.

## Tech Stack

- **Backend**: Python 3.11, FastAPI, Uvicorn
- **Frontend**: HTML5, Vanilla JavaScript, Tailwind CSS (via CDN), JSZip
- **Engines**: Tectonic, Pandoc, WeasyPrint
- **Deployment**: Docker

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/) installed on your machine.

## Getting Started

### 1. Build the Docker Image

Navigate to the root directory of the project and build the Docker container:

```bash
docker build -t pdfmaker-app .
```

### 2. Run the Container

Run the container, exposing the API on port 8000:

```bash
docker run -d -p 8000:8000 --name pdfmaker pdfmaker-app
```

### 3. Access the Application

Open your web browser and navigate to:

```text
http://localhost:8000
```

You will see the drag-and-drop UI. You can test it by dragging a `.html` or `.tex` file into the upload zone.

## Local Development (Without Docker)

If you want to run the app natively on your machine:

### Prerequisites

- Python 3.10+
- [Tectonic](https://tectonic-typesetting.github.io/en-US/) installed and available in your system `PATH`
- [Pandoc](https://pandoc.org/installing.html) installed and available in your system `PATH`
- For HTML→PDF: GTK3 runtime libraries are required by WeasyPrint ([Installation Guide](https://doc.courtbouillon.org/weasyprint/stable/first_steps.html#installation))

### Setup

```bash
# Create and activate virtual environment
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # macOS / Linux

# Install Python dependencies
pip install -r requirements.txt

# Run the development server
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

> **Note:** On Windows, `.tex` and `.txt` conversions work out of the box if Tectonic and Pandoc are installed. HTML→PDF requires additional GTK3 system libraries. The Docker workflow handles all of this automatically.

## API Documentation

If you want to integrate the backend into another service, the core endpoint is available here:

- **POST** `/convert`
  - Accepts `multipart/form-data` with a single `file` field.
  - Supported extensions: `.tex`, `.html`, `.txt`, `.zip`.
  - Returns: `application/pdf` Blob.

FastAPI automatically generates interactive API documentation. While the app is running, visit:
- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`

## Project Structure

```text
pdfMaker/
├── app/                      # Main application package
│   ├── __init__.py           # Package initializer
│   ├── main.py               # FastAPI app initialization and routing configuration
│   ├── api/                  # API endpoints
│   │   ├── __init__.py
│   │   └── routes.py         # POST /convert endpoint logic
│   └── services/             # Core business logic
│       ├── __init__.py
│       └── converter.py      # Tectonic, Pandoc, WeasyPrint conversion functions
├── static/                   # Static assets for the frontend
│   └── index.html            # The full-stack frontend UI (Tailwind CSS, JSZip)
├── Dockerfile                # Container image definition (all system deps included)
├── requirements.txt          # Python package dependencies
├── .gitignore                # Git ignore rules
└── README.md                 # Project documentation
```
