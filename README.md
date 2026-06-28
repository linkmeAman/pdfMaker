# LaTeX Studio Pro

A professional, full-stack document-to-PDF conversion web application with an IDE-like editing experience. Upload a single file (`.tex`, `.html`, `.txt`) or a `.zip` archive containing a full project (multiple files, bibliography, images, etc.) and get a high-quality PDF — compiled in the cloud, previewed instantly in your browser.

## Features

### 🖥️ IDE-Quality Editor Experience
- **Dashboard Entry**: Start from a blank project, a pre-configured template (Resume, Article, Academic), or jump right back into recent projects saved in your browser.
- **Editable Document Title**: Click the document name in the top bar to rename it. Changes are reflected when downloading the PDF.
- **Split-Pane Layout**: Monaco Editor on the left, live PDF preview on the right — separated by a draggable, resizable gutter.
- **Monaco Editor**: The same engine that powers VS Code. Includes syntax highlighting for LaTeX, HTML, CSS, Markdown, Python, YAML, and more.
- **LaTeX Auto-Complete**: Typing a `\begin{tag}` automatically inserts the corresponding `\end{tag}` to save time.
- **Minimap Navigation**: An always-visible zoomed-out code overview on the right edge of the editor for fast navigation of long documents.
- **VS Code-style Status Bar**: Displays current **Line & Column**, **Language Mode** (e.g. `LaTeX`, `HTML`), and **Encoding** (`UTF-8`) at the bottom of the editor pane.
- **File Explorer Sidebar**: A collapsible, resizable file tree panel. Features **Context Menus** (right-click to rename/delete using custom native React modals) and **Asset Drop** (drag and drop images directly into the sidebar to upload them).
- **Dedicated Project URLs**: Every project generated or loaded is assigned a unique ID in the URL (`/editor/[id]`), allowing you to refresh the page without losing your session.

### ⚡ Compile & Preview
- **On-Demand Compilation**: Click **Compile** (or press `Ctrl+S`) to trigger the backend compilation. The PDF preview pane refreshes automatically when done.
- **Live Status Indicator**: A real-time visual indicator next to the Compile button — spinning loader ⏳ while compiling, green check ✓ on success, red cross ✗ on failure.
- **Error Highlighting**: Compiler errors from Tectonic are parsed in real-time, placing red squiggly lines directly under the exact line in your editor!
- **PDF Loading Overlay**: A translucent overlay with a spinner appears over the PDF pane during compilation, giving immediate visual feedback.
- **Two-Way SyncTeX**: Double-click anywhere on the PDF preview to jump to the corresponding line in the source editor. Powered by a custom in-browser WASM-free SyncTeX parser.

### 📥 Download
- **Separate Download Button**: The **Download PDF** button lives in the PDF preview pane toolbar. It only appears after a successful compile. Also accessible via `Ctrl+P`.
- **Named Downloads**: The output PDF is named after the editable document title (e.g., `Aman_Resume.pdf`).

### 📁 Archive & Multi-File Support
- **ZIP Upload**: Upload a `.zip` project and the frontend automatically extracts all text-based files, populates the File Explorer sidebar, and identifies the main entry point (e.g. `main.tex`).
- **Multi-File Re-Compilation**: When compiling a ZIP project, the app re-zips all open files (including any edits) before sending to the backend, ensuring the full project is compiled correctly.

### 🔒 Security & Performance
- **Smart Caching**: Files are SHA-256 hashed. Identical uploads serve the cached PDF instantly from Redis.
- **Asynchronous Processing**: Celery background workers ensure the web server never blocks under heavy load.
- **Real-Time WebSocket Logs**: Live compiler output streams directly to the in-app terminal log panel.
- **Zip Bomb Protection**: Enforces a 50 MB extraction limit and a maximum of 100 files per archive.
- **Rate Limiting**: 5 conversion requests per minute per user via SlowAPI.
- **Strict MIME Validation**: File magic bytes are inspected via `python-magic` — file extensions alone are not trusted.

### 🔧 Backend Compilation Engines
- **Tectonic**: Compiles LaTeX (`.tex`) files and fetches missing packages automatically.
- **Pandoc**: Converts plain text (`.txt`) to PDF via Tectonic.
- **WeasyPrint**: Renders HTML (`.html`) files to PDF with full CSS and image support.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Backend** | Python 3.11, FastAPI, Uvicorn |
| **Workers** | Celery, Redis (Broker & Cache) |
| **Security** | SlowAPI, Python-Magic |
| **Cloud** | AWS S3 (via `boto3`) |
| **Frontend** | React 19, Next.js 15 (App Router), TypeScript 5 |
| **UI** | Tailwind CSS v4, Lucide React |
| **Editor** | Monaco Editor (`@monaco-editor/react`) |
| **File Parsing** | JSZip |
| **Engines** | Tectonic, Pandoc, WeasyPrint |
| **DevOps** | Docker (multi-stage), Docker Compose, GitHub Actions |

---

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl+S` | Compile document |
| `Ctrl+P` | Download PDF |

---

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/) and Docker Compose installed.
- AWS Credentials (optional, for S3 uploads).

---

## Getting Started

### Run via Docker Compose

```bash
docker-compose up --build
```

Then open **http://localhost:8000** in your browser.

---

## Local Development (Without Docker)

Run all four services in separate terminals.

### Prerequisites

- Node.js 20.19+ or 22.12+ (required for Next.js)
- Python 3.10+
- Redis running on `localhost:6379`
- [Tectonic](https://tectonic-typesetting.github.io/en-US/) on your `PATH`
- [Pandoc](https://pandoc.org/installing.html) on your `PATH`
- WeasyPrint GTK3 runtime (for HTML→PDF) — [Installation Guide](https://doc.courtbouillon.org/weasyprint/stable/first_steps.html#installation)

### Environment Variables

Create a `.env` file in the project root:

```env
# Optional AWS S3 Integration
AWS_ACCESS_KEY_ID=your_access_key
AWS_SECRET_ACCESS_KEY=your_secret_key
AWS_REGION=us-east-1
S3_BUCKET_NAME=your-bucket-name

# Override Redis URL if needed (defaults to redis://localhost:6379/0)
REDIS_URL=redis://localhost:6379/0
```

### Setup

```bash
# Terminal 1 — Python virtual environment + FastAPI
python -m venv venv
venv\Scripts\activate          # Windows
# source venv/bin/activate     # macOS / Linux
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload

# Terminal 2 — Celery worker
# Note: --pool=solo is required on Windows to avoid PermissionError
celery -A app.worker.celery_app worker --loglevel=info --pool=solo

# Terminal 3 — Next.js frontend dev server (proxies API calls to :8000)
cd frontend-next
npm install
npm run dev
```

Then open the Next.js dev server URL (usually **http://localhost:3000**) for hot-module reloading during development.

---

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/convert` | Upload a file for compilation. Returns `{ task_id, status }`. |
| `GET` | `/download/{task_id}` | Download the compiled PDF. |
| `WS` | `/ws/logs/{task_id}` | Stream live compilation logs. |
| `GET` | `/synctex-query/{task_id}` | Query SyncTeX for click-to-scroll mapping. |

Interactive API docs (auto-generated by FastAPI) are available while the server is running:
- Swagger UI: **http://localhost:8000/docs**
- ReDoc: **http://localhost:8000/redoc**

---

## Project Structure

```text
pdfMaker/
├── .github/
│   └── workflows/
│       └── main.yml              # CI/CD: lint, test, Docker build
├── app/                          # FastAPI application
│   ├── main.py                   # App entry point, CORS, rate limiting
│   ├── api/
│   │   ├── routes.py             # POST /convert, GET /download
│   │   └── websockets.py         # WS /ws/logs/{task_id}
│   ├── core/
│   │   ├── config.py             # Redis / AWS settings
│   │   └── security.py           # Rate limiting, MIME validation
│   ├── services/
│   │   ├── aws_s3.py             # S3 upload / pre-signed URL logic
│   │   └── converter.py          # Tectonic / Pandoc / WeasyPrint wrappers
│   └── worker/
│       ├── celery_app.py         # Celery initialisation
│       └── tasks.py              # Background compilation tasks
├── frontend-next/                # Next.js App (App Router + Tailwind)
│   ├── src/
│   │   ├── app/
│   │   │   ├── layout.tsx        # Global layout and metadata
│   │   │   ├── page.tsx          # Dashboard host component
│   │   │   ├── globals.css       # Tailwind v4 + custom scrollbar styles
│   │   │   └── editor/[id]/
│   │   │       └── page.tsx      # Dynamic Editor workspace component
│   │   ├── components/
│   │   │   ├── Dashboard.tsx     # Landing page with templates and recent projects
│   │   │   ├── Editor.tsx        # Monaco Editor + status bar + error markers
│   │   │   ├── FileExplorer.tsx  # Collapsible file tree with drag-and-drop
│   │   │   ├── LogPanel.tsx      # Compilation log terminal panel
│   │   │   └── PdfPreview.tsx    # PDF viewer + compile overlay + SyncTeX
│   │   └── lib/
│   │       └── SyncTeXParser.ts  # In-browser SyncTeX decompression and mapping
│   ├── package.json
│   └── next.config.ts            # Next.js config + dev proxy rules
├── tests/
│   └── test_api.py               # Pytest endpoint tests
├── docker-compose.yml            # Orchestration: Web + Worker + Redis
├── Dockerfile                    # Multi-stage build (Node → Python)
├── requirements.txt              # Python dependencies
├── .gitignore
└── README.md
```
