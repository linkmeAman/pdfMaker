import { useState, useEffect, useRef, useCallback } from 'react';
import Split from 'react-split';
import JSZip from 'jszip';
import { UploadZone } from './components/UploadZone';
import { Editor } from './components/Editor';
import { PdfPreview } from './components/PdfPreview';
import { LogPanel } from './components/LogPanel';
import { FileExplorer, type FileNode } from './components/FileExplorer';
import {
    Play,
    FilePlus,
    CheckCircle2,
    XCircle,
    Loader2,
    PanelLeft,
    Terminal,
} from 'lucide-react';

type CompileStatus = 'idle' | 'compiling' | 'success' | 'error';

// Derive Monaco language from file extension
function langFromName(name: string): string {
    const ext = name.split('.').pop()?.toLowerCase() ?? '';
    if (['tex', 'sty', 'cls', 'bib', 'bst'].includes(ext)) return 'latex';
    if (['html', 'htm'].includes(ext)) return 'html';
    if (['css'].includes(ext)) return 'css';
    if (['json'].includes(ext)) return 'json';
    if (['js', 'mjs'].includes(ext)) return 'javascript';
    if (['ts'].includes(ext)) return 'typescript';
    if (['md', 'markdown'].includes(ext)) return 'markdown';
    if (['yaml', 'yml'].includes(ext)) return 'yaml';
    if (['py'].includes(ext)) return 'python';
    if (['sh', 'bash'].includes(ext)) return 'shell';
    return 'plaintext';
}

// Build a FileNode tree from a flat list of paths
function buildTree(paths: string[]): FileNode[] {
    const root: FileNode[] = [];
    const map: Record<string, FileNode> = {};

    paths.forEach((p) => {
        const parts = p.split('/');
        let current = root;
        let cumPath = '';
        parts.forEach((part, i) => {
            cumPath = cumPath ? `${cumPath}/${part}` : part;
            if (!map[cumPath]) {
                const node: FileNode = {
                    name: part,
                    path: cumPath,
                    type: i === parts.length - 1 ? 'file' : 'folder',
                    children: i === parts.length - 1 ? undefined : [],
                };
                map[cumPath] = node;
                current.push(node);
            }
            if (map[cumPath].type === 'folder') {
                current = map[cumPath].children!;
            }
        });
    });

    return root;
}

export default function App() {
    // File state
    const [file, setFile] = useState<File | null>(null);
    const [projectFiles, setProjectFiles] = useState<Record<string, string>>({}); // path -> content
    const [fileTree, setFileTree] = useState<FileNode[]>([]);
    const [activeFile, setActiveFile] = useState<string | null>(null);

    // Editor / compile state
    const [code, setCode] = useState('');
    const [isDirty, setIsDirty] = useState(false);
    const [compileStatus, setCompileStatus] = useState<CompileStatus>('idle');
    const [logs, setLogs] = useState('');
    const [isLogOpen, setIsLogOpen] = useState(false);
    const [taskId, setTaskId] = useState<string | null>(null);
    const [pdfUrl, setPdfUrl] = useState<string | null>(null);
    const [syncLine, setSyncLine] = useState<number | null>(null);

    // UI state
    const [docTitle, setDocTitle] = useState('document');
    const [isEditingTitle, setIsEditingTitle] = useState(false);
    const [explorerOpen, setExplorerOpen] = useState(true);
    const titleInputRef = useRef<HTMLInputElement>(null);

    const isCompiling = compileStatus === 'compiling';

    // ── Load file ──────────────────────────────────────────────────────────────
    useEffect(() => {
        if (!file) return;
        const baseName = file.name.replace(/\.[^.]+$/, '');
        setDocTitle(baseName);

        if (file.name.endsWith('.zip')) {
            JSZip.loadAsync(file).then((zip) => {
                const textExts = ['tex', 'sty', 'cls', 'bib', 'bst', 'html', 'htm', 'css', 'txt', 'md', 'json', 'yaml', 'yml'];
                const entries: Record<string, string> = {};
                const promises: Promise<void>[] = [];
                zip.forEach((relPath, entry) => {
                    if (!entry.dir) {
                        const ext = relPath.split('.').pop()?.toLowerCase() ?? '';
                        if (textExts.includes(ext)) {
                            promises.push(
                                entry.async('string').then((content) => {
                                    entries[relPath] = content;
                                })
                            );
                        }
                    }
                });
                Promise.all(promises).then(() => {
                    setProjectFiles(entries);
                    const paths = Object.keys(entries).sort();
                    setFileTree(buildTree(paths));
                    // Pick main entry point
                    const main = paths.find((p) => p.endsWith('main.tex') || p.endsWith('.tex')) ?? paths[0];
                    if (main) {
                        setActiveFile(main);
                        setCode(entries[main]);
                    }
                });
            });
        } else {
            file.text().then((text) => {
                const path = file.name;
                setProjectFiles({ [path]: text });
                setFileTree(buildTree([path]));
                setActiveFile(path);
                setCode(text);
            });
        }
        setIsDirty(true);
    }, [file]);

    // ── Switch active file ────────────────────────────────────────────────────
    const handleFileSelect = useCallback((path: string) => {
        if (activeFile && projectFiles[activeFile] !== undefined) {
            setProjectFiles((prev) => ({ ...prev, [activeFile]: code }));
        }
        setActiveFile(path);
        setCode(projectFiles[path] ?? '');
    }, [activeFile, code, projectFiles]);

    // ── Compile ───────────────────────────────────────────────────────────────
    const handleCompile = useCallback(async () => {
        if (isCompiling) return;
        setCompileStatus('compiling');
        setLogs('');
        setIsLogOpen(true);

        // Save current editor content
        const current = activeFile ? { ...projectFiles, [activeFile]: code } : projectFiles;

        let blob: Blob;
        let fileName: string;
        const paths = Object.keys(current);

        if (paths.length === 1) {
            blob = new Blob([current[paths[0]]]);
            fileName = paths[0];
        } else {
            // Re-zip for multi-file projects
            const zip = new JSZip();
            paths.forEach((p) => zip.file(p, current[p]));
            blob = await zip.generateAsync({ type: 'blob' });
            fileName = `${docTitle}.zip`;
        }

        const formData = new FormData();
        formData.append('file', blob, fileName);

        try {
            const response = await fetch('/convert', { method: 'POST', body: formData });
            if (!response.ok) throw new Error('Compilation request failed');
            const data = await response.json();
            setTaskId(data.task_id);

            if (data.status === 'cached') {
                await loadPdfPreview(data.task_id);
            } else {
                connectWebSocket(data.task_id);
            }
        } catch (err: any) {
            setLogs((prev) => prev + `\nError: ${err.message}`);
            setCompileStatus('error');
        }
    }, [isCompiling, activeFile, code, projectFiles, docTitle]);

    const connectWebSocket = (currentTaskId: string) => {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const ws = new WebSocket(`${protocol}//${window.location.host}/ws/logs/${currentTaskId}`);
        ws.onmessage = (event) => {
            const msg = JSON.parse(event.data);
            if (msg.log) {
                setLogs((prev) => prev + msg.log);
                // Fallback: if we see the completion message in the log stream, trigger success
                if (msg.log.includes('Command completed successfully.')) {
                    ws.close();
                    loadPdfPreview(currentTaskId);
                }
            }
            if (msg.status === 'success') {
                ws.close();
                loadPdfPreview(currentTaskId);
            }
            if (msg.status === 'error') {
                ws.close();
                setCompileStatus('error');
            }
        };
        ws.onerror = () => {
            setCompileStatus('error');
        };
    };

    const loadPdfPreview = async (currentTaskId: string) => {
        try {
            const response = await fetch(`/download/${currentTaskId}`);
            if (!response.ok) throw new Error('PDF not ready');
            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            setPdfUrl(url);
            setIsDirty(false);
            setCompileStatus('success');
        } catch (err: any) {
            setLogs((prev) => prev + `\nError loading PDF: ${err.message}`);
            setCompileStatus('error');
        }
    };

    const handleDownload = useCallback(() => {
        if (taskId) {
            const a = document.createElement('a');
            a.href = `/download/${taskId}`;
            a.download = `${docTitle}.pdf`;
            a.click();
        }
    }, [taskId, docTitle]);

    // ── Keyboard shortcuts ────────────────────────────────────────────────────
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 's') {
                e.preventDefault();
                handleCompile();
            }
            if ((e.ctrlKey || e.metaKey) && e.key === 'p') {
                e.preventDefault();
                handleDownload();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [handleCompile, handleDownload]);

    // ── Status indicator ──────────────────────────────────────────────────────
    const StatusIndicator = () => {
        if (compileStatus === 'compiling')
            return <Loader2 className="w-4 h-4 text-blue-400 animate-spin" />;
        if (compileStatus === 'success')
            return <CheckCircle2 className="w-4 h-4 text-emerald-400" />;
        if (compileStatus === 'error')
            return <XCircle className="w-4 h-4 text-red-400" />;
        return null;
    };

    if (!file) return <UploadZone onFileSelected={setFile} />;

    const language = langFromName(activeFile ?? file.name);

    return (
        <div className="h-screen flex flex-col overflow-hidden bg-gray-950 text-gray-100">
            {/* ── Top Navigation Bar ─────────────────────────────────── */}
            <header className="h-12 bg-gray-900/90 backdrop-blur-xl border-b border-white/5 flex items-center px-4 gap-3 shrink-0 z-30 shadow-md">
                {/* Logo */}
                <div className="w-7 h-7 rounded-md bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shadow-lg shadow-blue-500/30 shrink-0">
                    <span className="text-white font-bold text-[11px]">TeX</span>
                </div>

                {/* Editable Document Title */}
                <div className="flex items-center gap-1.5 min-w-0">
                    {isEditingTitle ? (
                        <input
                            ref={titleInputRef}
                            autoFocus
                            value={docTitle}
                            onChange={(e) => setDocTitle(e.target.value)}
                            onBlur={() => setIsEditingTitle(false)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === 'Escape') setIsEditingTitle(false);
                            }}
                            className="bg-gray-800 border border-blue-500 rounded px-2 py-0.5 text-sm text-gray-100 outline-none min-w-0 w-48"
                        />
                    ) : (
                        <button
                            onClick={() => setIsEditingTitle(true)}
                            title="Click to rename"
                            className="text-sm font-semibold text-gray-200 hover:text-white transition-colors truncate max-w-[200px] hover:bg-white/5 px-2 py-0.5 rounded"
                        >
                            {docTitle}
                        </button>
                    )}
                    {isDirty && (
                        <span className="w-1.5 h-1.5 rounded-full bg-orange-400 shrink-0" title="Unsaved changes" />
                    )}
                </div>

                <div className="flex-1" />

                {/* Status + Compile */}
                <div className="flex items-center gap-2">
                    <StatusIndicator />

                    {/* Compile button */}
                    <button
                        id="btn-compile"
                        onClick={handleCompile}
                        disabled={isCompiling}
                        title="Compile PDF (Ctrl+S)"
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                            isCompiling
                                ? 'bg-gray-700 text-gray-400 cursor-not-allowed'
                                : isDirty
                                ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-blue-500/20 shadow-md'
                                : 'bg-gray-700 hover:bg-gray-600 text-gray-200 border border-gray-600'
                        }`}
                    >
                        {isCompiling ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                            <Play className="w-3.5 h-3.5 fill-current" />
                        )}
                        Compile
                    </button>

                    {/* Logs toggle */}
                    <button
                        onClick={() => setIsLogOpen((v) => !v)}
                        title="Toggle Compilation Logs"
                        className={`p-1.5 rounded-md transition-colors border ${
                            isLogOpen
                                ? 'bg-gray-700 border-gray-600 text-gray-200'
                                : 'border-transparent text-gray-500 hover:text-gray-300 hover:bg-white/5'
                        }`}
                    >
                        <Terminal className="w-4 h-4" />
                    </button>

                    {/* New file */}
                    <button
                        onClick={() => {
                            setFile(null);
                            setCode('');
                            setPdfUrl(null);
                            setProjectFiles({});
                            setFileTree([]);
                            setActiveFile(null);
                            setCompileStatus('idle');
                        }}
                        title="New Document"
                        className="p-1.5 rounded-md text-gray-500 hover:text-gray-300 hover:bg-white/5 transition-colors border border-transparent"
                    >
                        <FilePlus className="w-4 h-4" />
                    </button>
                </div>
            </header>

            {/* ── Main Body ─────────────────────────────────────────── */}
            <div className="flex-1 flex overflow-hidden relative">
                {/* File Explorer sidebar */}
                <button
                    onClick={() => setExplorerOpen((v) => !v)}
                    title={explorerOpen ? 'Collapse Explorer' : 'Expand Explorer'}
                    className="absolute left-0 top-0 bottom-0 z-10 flex items-center"
                    style={{ display: 'none' }}
                />

                {/* Explorer toggle button (always visible) */}
                <div className="shrink-0 flex">
                    {!explorerOpen && (
                        <button
                            onClick={() => setExplorerOpen(true)}
                            title="Show File Explorer"
                            className="w-8 bg-gray-900 border-r border-white/5 flex flex-col items-center pt-3 gap-2 hover:bg-gray-800 transition-colors"
                        >
                            <PanelLeft className="w-4 h-4 text-gray-500" />
                        </button>
                    )}

                    {explorerOpen && (
                        <FileExplorer
                            files={fileTree}
                            activeFile={activeFile}
                            onFileSelect={handleFileSelect}
                            isOpen={explorerOpen}
                            onToggle={() => setExplorerOpen(false)}
                        />
                    )}
                </div>

                {/* Split editor + PDF */}
                <Split
                    className="flex-1 flex overflow-hidden"
                    sizes={[50, 50]}
                    minSize={280}
                    gutterSize={5}
                    gutterAlign="center"
                >
                    {/* Editor pane */}
                    <div className="h-full relative" style={{ minWidth: 0 }}>
                        <Editor
                            code={code}
                            language={language}
                            onChange={(val) => {
                                setCode(val);
                                setIsDirty(true);
                                if (compileStatus !== 'idle') setCompileStatus('idle');
                            }}
                            syncLine={syncLine}
                        />
                    </div>

                    {/* PDF pane */}
                    <div className="h-full" style={{ minWidth: 0 }}>
                        <PdfPreview
                            pdfUrl={pdfUrl}
                            taskId={taskId}
                            isCompiling={isCompiling}
                            docTitle={docTitle}
                            onSyncTex={(line) => setSyncLine(line)}
                            onDownload={handleDownload}
                        />
                    </div>
                </Split>
            </div>

            {/* ── Log Panel ─────────────────────────────────────────── */}
            <LogPanel logs={logs} isOpen={isLogOpen} onClose={() => setIsLogOpen(false)} />
        </div>
    );
}
