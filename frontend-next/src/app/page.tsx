'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import Split from 'react-split';
import JSZip from 'jszip';
import { Dashboard } from '../components/Dashboard';
import { Editor } from '../components/Editor';
import dynamic from 'next/dynamic';

const PdfPreview = dynamic(() => import('../components/PdfPreview').then(mod => mod.PdfPreview), {
    ssr: false,
});
import { LogPanel } from '../components/LogPanel';
import { FileExplorer, type FileNode } from '../components/FileExplorer';
import {
    Play,
    FilePlus,
    CheckCircle2,
    XCircle,
    Loader2,
    PanelLeft,
    Terminal,
    Home,
} from 'lucide-react';

type CompileStatus = 'idle' | 'compiling' | 'success' | 'error';
type CompileError = { line: number; message: string };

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
    const [isEditing, setIsEditing] = useState(false);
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
    const [compileErrors, setCompileErrors] = useState<CompileError[]>([]);
    const [taskId, setTaskId] = useState<string | null>(null);
    const [pdfUrl, setPdfUrl] = useState<string | null>(null);
    const [syncLine, setSyncLine] = useState<number | null>(null);

    // UI state
    const [docTitle, setDocTitle] = useState('document');
    const [isEditingTitle, setIsEditingTitle] = useState(false);
    const [explorerOpen, setExplorerOpen] = useState(true);
    const titleInputRef = useRef<HTMLInputElement>(null);
    const [isNewFileModalOpen, setIsNewFileModalOpen] = useState(false);
    const [newFileName, setNewFileName] = useState('');

    const isCompiling = compileStatus === 'compiling';

    // ── LocalStorage ────────────────────────────────────────────────────────
    useEffect(() => {
        if (isEditing && Object.keys(projectFiles).length > 0) {
            try {
                const saved = JSON.parse(localStorage.getItem('pdfmaker_recent_projects') || '[]');
                const idx = saved.findIndex((p: any) => p.title === docTitle);
                const updated = { title: docTitle, timestamp: Date.now(), files: projectFiles, activeFile };
                if (idx >= 0) saved[idx] = updated;
                else saved.unshift(updated);
                localStorage.setItem('pdfmaker_recent_projects', JSON.stringify(saved.slice(0, 5)));
            } catch(e) {}
        }
    }, [projectFiles, docTitle, activeFile, isEditing]);

    const handleTemplateSelected = (name: string, content: string) => {
        setProjectFiles({ 'main.tex': content });
        setActiveFile('main.tex');
        setDocTitle(name);
        setFileTree(buildTree(['main.tex']));
        setIsEditing(true);
        setCode(content);
    };

    const handleRecentSelected = (project: any) => {
        setProjectFiles(project.files);
        setActiveFile(project.activeFile || 'main.tex');
        setDocTitle(project.title);
        setFileTree(buildTree(Object.keys(project.files)));
        setIsEditing(true);
        setCode(project.files[project.activeFile || 'main.tex'] || '');
    };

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

    const handleRenameFile = (oldPath: string, newPath: string) => {
        setProjectFiles(prev => {
            const next = { ...prev };
            next[newPath] = next[oldPath];
            delete next[oldPath];
            setFileTree(buildTree(Object.keys(next)));
            return next;
        });
        if (activeFile === oldPath) setActiveFile(newPath);
    };

    const handleDeleteFile = (path: string) => {
        setProjectFiles(prev => {
            const next = { ...prev };
            delete next[path];
            setFileTree(buildTree(Object.keys(next)));
            return next;
        });
        if (activeFile === path) setActiveFile('main.tex');
    };

    const handleFileDrop = (droppedFile: File) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const content = e.target?.result as string;
            setProjectFiles(prev => {
                const next = { ...prev, [droppedFile.name]: content };
                setFileTree(buildTree(Object.keys(next)));
                return next;
            });
        };
        if (droppedFile.name.match(/\.(png|jpe?g|pdf)$/i)) {
            reader.readAsDataURL(droppedFile);
        } else {
            reader.readAsText(droppedFile);
        }
    };

    const handleCreateNewFile = () => {
        if (!newFileName.trim()) return;
        let finalName = newFileName.trim();
        if (!finalName.includes('.')) finalName += '.tex';

        let counter = 1;
        let attemptName = finalName;
        while (projectFiles[attemptName] !== undefined) {
            const parts = finalName.split('.');
            const ext = parts.pop();
            attemptName = `${parts.join('.')}-${counter}.${ext}`;
            counter++;
        }
        
        const nextFiles = { ...projectFiles };
        if (activeFile) {
            nextFiles[activeFile] = code;
        }
        
        nextFiles[attemptName] = '';
        
        setProjectFiles(nextFiles);
        setFileTree(buildTree(Object.keys(nextFiles)));
        setActiveFile(attemptName);
        setCode('');
        setIsNewFileModalOpen(false);
    };

    // ── Compile ───────────────────────────────────────────────────────────────
    const handleCompile = useCallback(async () => {
        if (isCompiling) return;
        setCompileStatus('compiling');
        setLogs('');
        setCompileErrors([]);

        // Save current editor content
        const current = activeFile ? { ...projectFiles, [activeFile]: code } : projectFiles;

        let blob: Blob;
        let fileName: string;
        const paths = Object.keys(current);

        if (paths.length === 1 && !paths[0].match(/\.(png|jpe?g|pdf)$/i)) {
            blob = new Blob([current[paths[0]]]);
            fileName = paths[0];
        } else {
            // Re-zip for multi-file projects
            const zip = new JSZip();
            paths.forEach((p) => {
                const content = current[p];
                if (content.startsWith('data:')) {
                    const b64 = content.substring(content.indexOf(',') + 1);
                    zip.file(p, b64, { base64: true });
                } else {
                    zip.file(p, content);
                }
            });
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
                if (msg.error_line) {
                    setCompileErrors((prev) => [...prev, { line: msg.error_line, message: msg.log }]);
                }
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

    if (!isEditing) {
        return (
            <Dashboard 
                onFileSelected={(f) => { setFile(f); setIsEditing(true); }}
                onTemplateSelected={handleTemplateSelected}
                onRecentSelected={handleRecentSelected}
            />
        );
    }

    const language = langFromName(activeFile || file?.name || 'main.tex');

    return (
        <div className="h-screen flex flex-col overflow-hidden bg-gray-950 text-gray-100">
            {isNewFileModalOpen && (
                <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
                    <div className="bg-gray-900 border border-gray-700 p-5 rounded-xl shadow-xl w-80">
                        <h3 className="text-lg font-bold text-gray-200 mb-4">Create New File</h3>
                        <input
                            type="text"
                            autoFocus
                            value={newFileName}
                            onChange={(e) => setNewFileName(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') handleCreateNewFile();
                                if (e.key === 'Escape') setIsNewFileModalOpen(false);
                            }}
                            placeholder="untitled.tex"
                            className="w-full bg-gray-800 border border-gray-600 rounded px-3 py-2 text-sm text-gray-200 focus:outline-none focus:border-blue-500 mb-4"
                        />
                        <div className="flex justify-end gap-2 text-sm">
                            <button
                                onClick={() => setIsNewFileModalOpen(false)}
                                className="px-3 py-1.5 rounded text-gray-400 hover:text-gray-200 hover:bg-gray-800 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleCreateNewFile}
                                className="px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white transition-colors"
                            >
                                Create
                            </button>
                        </div>
                    </div>
                </div>
            )}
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
                            setNewFileName('untitled.tex');
                            setIsNewFileModalOpen(true);
                        }}
                        title="New File"
                        className="p-1.5 rounded-md text-gray-500 hover:text-gray-300 hover:bg-white/5 transition-colors border border-transparent"
                    >
                        <FilePlus className="w-4 h-4" />
                    </button>

                    {/* Close Project / Home */}
                    <button
                        onClick={() => {
                            try {
                                // Try to use confirm if available, otherwise just proceed
                                if (window.confirm && !window.confirm('Return to dashboard? Make sure you have downloaded any unsaved changes.')) {
                                    return;
                                }
                            } catch (e) {
                                // Ignore if confirm is not supported in this environment
                            }
                            setFile(null);
                            setCode('');
                            setPdfUrl(null);
                            setProjectFiles({});
                            setFileTree([]);
                            setActiveFile(null);
                            setCompileStatus('idle');
                            setIsEditing(false);
                        }}
                        title="Close Project"
                        className="p-1.5 rounded-md text-gray-500 hover:text-red-400 hover:bg-white/5 transition-colors border border-transparent ml-2"
                    >
                        <Home className="w-4 h-4" />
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
                            onRename={handleRenameFile}
                            onDelete={handleDeleteFile}
                            onFileDrop={handleFileDrop}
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
                    <Split
                        className="h-full relative flex flex-col"
                        direction="vertical"
                        sizes={isLogOpen ? [70, 30] : [100, 0]}
                        minSize={isLogOpen ? [100, 100] : [100, 0]}
                        gutterSize={isLogOpen ? 5 : 0}
                        style={{ minWidth: 0 }}
                    >
                        <div className="h-full relative" style={{ minWidth: 0, overflow: 'hidden' }}>
                            <Editor
                                code={code}
                                language={language}
                                onChange={(val) => {
                                    setCode(val);
                                    setIsDirty(true);
                                    if (compileStatus !== 'idle') setCompileStatus('idle');
                                }}
                                syncLine={syncLine}
                                errors={compileErrors}
                            />
                        </div>
                        {isLogOpen && (
                            <div className="h-full relative" style={{ minWidth: 0, overflow: 'hidden' }}>
                                <LogPanel logs={logs} onClose={() => setIsLogOpen(false)} />
                            </div>
                        )}
                    </Split>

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
        </div>
    );
}
