import { useState, useRef, useCallback, useEffect } from 'react';
import { Folder, File as FileIcon, ChevronRight, ChevronDown } from 'lucide-react';

export interface FileNode {
    name: string;
    path: string;
    type: 'file' | 'folder';
    children?: FileNode[];
}

interface FileExplorerProps {
    files: FileNode[];
    activeFile: string | null;
    onFileSelect: (path: string) => void;
    isOpen: boolean;
    onToggle: () => void;
    onFileDrop?: (file: File) => void;
    onRename?: (oldPath: string, newName: string) => void;
    onDelete?: (path: string) => void;
}

function FileTreeItem({
    node,
    activeFile,
    onFileSelect,
    onContextMenu,
    depth,
}: {
    node: FileNode;
    activeFile: string | null;
    onFileSelect: (path: string) => void;
    onContextMenu?: (e: React.MouseEvent, path: string) => void;
    depth: number;
}) {
    const [expanded, setExpanded] = useState(true);
    const isActive = node.path === activeFile;

    if (node.type === 'folder') {
        return (
            <div>
                <button
                    onClick={() => setExpanded(!expanded)}
                    className="flex items-center gap-1 w-full px-2 py-0.5 hover:bg-white/5 rounded text-xs text-gray-400 transition-colors"
                    style={{ paddingLeft: `${8 + depth * 12}px` }}
                >
                    {expanded ? (
                        <ChevronDown className="w-3 h-3 shrink-0" />
                    ) : (
                        <ChevronRight className="w-3 h-3 shrink-0" />
                    )}
                    <Folder className="w-3.5 h-3.5 shrink-0 text-yellow-400" />
                    <span className="truncate">{node.name}</span>
                </button>
                {expanded &&
                    node.children?.map((child) => (
                        <FileTreeItem
                            key={child.path}
                            node={child}
                            activeFile={activeFile}
                            onFileSelect={onFileSelect}
                            onContextMenu={onContextMenu}
                            depth={depth + 1}
                        />
                    ))}
            </div>
        );
    }

    const ext = node.name.split('.').pop() ?? '';
    const iconColor =
        ext === 'tex' || ext === 'sty' || ext === 'bib'
            ? 'text-blue-400'
            : ext === 'png' || ext === 'jpg' || ext === 'jpeg' || ext === 'pdf'
            ? 'text-green-400'
            : 'text-gray-400';

    return (
        <button
            onClick={() => onFileSelect(node.path)}
            onContextMenu={(e) => onContextMenu?.(e, node.path)}
            className={`flex items-center gap-1.5 w-full py-0.5 rounded text-xs transition-colors ${
                isActive
                    ? 'bg-blue-500/20 text-blue-300'
                    : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'
            }`}
            style={{ paddingLeft: `${20 + depth * 12}px` }}
        >
            <FileIcon className={`w-3.5 h-3.5 shrink-0 ${iconColor}`} />
            <span className="truncate">{node.name}</span>
        </button>
    );
}

export function FileExplorer({
    files,
    activeFile,
    onFileSelect,
    isOpen,
    onToggle,
    ...props
}: FileExplorerProps) {
    const [width, setWidth] = useState(200);
    const [contextMenu, setContextMenu] = useState<{ x: number; y: number; path: string } | null>(null);
    const [renameState, setRenameState] = useState<{ path: string; newName: string } | null>(null);
    const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
    const dragging = useRef(false);
    const startX = useRef(0);
    const startW = useRef(0);

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0 && props.onFileDrop) {
            props.onFileDrop(e.dataTransfer.files[0]);
        }
    };

    useEffect(() => {
        const closeMenu = () => setContextMenu(null);
        window.addEventListener('click', closeMenu);
        return () => window.removeEventListener('click', closeMenu);
    }, []);

    const onMouseDown = useCallback((e: React.MouseEvent) => {
        dragging.current = true;
        startX.current = e.clientX;
        startW.current = width;
        const onMove = (ev: MouseEvent) => {
            if (!dragging.current) return;
            const delta = ev.clientX - startX.current;
            setWidth(Math.max(140, Math.min(400, startW.current + delta)));
        };
        const onUp = () => {
            dragging.current = false;
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
    }, [width]);

    if (!isOpen) {
        return (
            <button
                onClick={onToggle}
                title="Show File Explorer"
                className="w-8 bg-gray-900 border-r border-white/5 flex flex-col items-center pt-3 gap-2 shrink-0 hover:bg-gray-800 transition-colors"
            >
                <Folder className="w-4 h-4 text-gray-500" />
            </button>
        );
    }

    return (
        <div
            className="bg-gray-900 border-r border-white/5 flex flex-col shrink-0 select-none"
            style={{ width }}
        >
            {/* Header */}
            <div className="flex items-center justify-between px-3 py-2 border-b border-white/5 shrink-0">
                <span className="text-[10px] font-semibold uppercase tracking-widest text-gray-500">
                    Explorer
                </span>
                <button
                    onClick={onToggle}
                    className="text-gray-600 hover:text-gray-300 transition-colors"
                    title="Collapse"
                >
                    <ChevronRight className="w-3.5 h-3.5" />
                </button>
            </div>
            {/* File Tree */}
            <div 
                className="flex-1 overflow-y-auto py-1"
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
            >
                {files.length === 0 ? (
                    <p className="text-[10px] text-gray-600 px-3 py-2">No files</p>
                ) : (
                    files.map((node) => (
                        <FileTreeItem
                            key={node.path}
                            node={node}
                            activeFile={activeFile}
                            onFileSelect={onFileSelect}
                            onContextMenu={(e, path) => {
                                e.preventDefault();
                                setContextMenu({ x: e.clientX, y: e.clientY, path });
                            }}
                            depth={0}
                        />
                    ))
                )}
            </div>
            {/* Context Menu */}
            {contextMenu && (
                <div 
                    className="fixed z-40 bg-gray-800 border border-gray-700 rounded shadow-xl py-1 text-xs min-w-[120px]"
                    style={{ top: contextMenu.y, left: contextMenu.x }}
                >
                    <button 
                        className="w-full text-left px-3 py-1.5 hover:bg-blue-600 text-gray-200" 
                        onClick={() => {
                            setRenameState({ path: contextMenu.path, newName: contextMenu.path });
                            setContextMenu(null);
                        }}
                    >
                        Rename
                    </button>
                    <button 
                        className="w-full text-left px-3 py-1.5 hover:bg-red-600 text-gray-200" 
                        onClick={() => {
                            setDeleteConfirm(contextMenu.path);
                            setContextMenu(null);
                        }}
                    >
                        Delete
                    </button>
                </div>
            )}
            {/* Rename Modal */}
            {renameState && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
                    <div className="bg-gray-900 border border-gray-700 p-5 rounded-xl shadow-xl w-80">
                        <h3 className="text-lg font-bold text-gray-200 mb-4">Rename File</h3>
                        <input
                            type="text"
                            autoFocus
                            value={renameState.newName}
                            onChange={(e) => setRenameState({ ...renameState, newName: e.target.value })}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    if (renameState.newName && renameState.newName !== renameState.path) {
                                        props.onRename?.(renameState.path, renameState.newName);
                                    }
                                    setRenameState(null);
                                }
                                if (e.key === 'Escape') setRenameState(null);
                            }}
                            className="w-full bg-gray-800 border border-gray-600 rounded px-3 py-2 text-sm text-gray-200 focus:outline-none focus:border-blue-500 mb-4"
                        />
                        <div className="flex justify-end gap-2 text-sm">
                            <button
                                onClick={() => setRenameState(null)}
                                className="px-3 py-1.5 rounded text-gray-400 hover:text-gray-200 hover:bg-gray-800 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={() => {
                                    if (renameState.newName && renameState.newName !== renameState.path) {
                                        props.onRename?.(renameState.path, renameState.newName);
                                    }
                                    setRenameState(null);
                                }}
                                className="px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white transition-colors"
                            >
                                Rename
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {/* Delete Modal */}
            {deleteConfirm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
                    <div className="bg-gray-900 border border-gray-700 p-5 rounded-xl shadow-xl w-80">
                        <h3 className="text-lg font-bold text-gray-200 mb-2">Delete File</h3>
                        <p className="text-sm text-gray-400 mb-4">
                            Are you sure you want to delete <span className="text-gray-200 font-mono">{deleteConfirm}</span>?
                        </p>
                        <div className="flex justify-end gap-2 text-sm">
                            <button
                                onClick={() => setDeleteConfirm(null)}
                                className="px-3 py-1.5 rounded text-gray-400 hover:text-gray-200 hover:bg-gray-800 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={() => {
                                    props.onDelete?.(deleteConfirm);
                                    setDeleteConfirm(null);
                                }}
                                className="px-3 py-1.5 rounded bg-red-600 hover:bg-red-500 text-white transition-colors"
                            >
                                Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {/* Resize Handle */}
            <div
                onMouseDown={onMouseDown}
                className="absolute top-0 right-0 w-1 h-full cursor-col-resize hover:bg-blue-500/30 transition-colors"
                style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 4 }}
            />
        </div>
    );
}
