import { useState, useRef, useCallback } from 'react';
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
}

function FileTreeItem({
    node,
    activeFile,
    onFileSelect,
    depth,
}: {
    node: FileNode;
    activeFile: string | null;
    onFileSelect: (path: string) => void;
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
}: FileExplorerProps) {
    const [width, setWidth] = useState(200);
    const dragging = useRef(false);
    const startX = useRef(0);
    const startW = useRef(0);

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
            <div className="flex-1 overflow-y-auto py-1">
                {files.length === 0 ? (
                    <p className="text-[10px] text-gray-600 px-3 py-2">No files</p>
                ) : (
                    files.map((node) => (
                        <FileTreeItem
                            key={node.path}
                            node={node}
                            activeFile={activeFile}
                            onFileSelect={onFileSelect}
                            depth={0}
                        />
                    ))
                )}
            </div>
            {/* Resize Handle */}
            <div
                onMouseDown={onMouseDown}
                className="absolute top-0 right-0 w-1 h-full cursor-col-resize hover:bg-blue-500/30 transition-colors"
                style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 4 }}
            />
        </div>
    );
}
