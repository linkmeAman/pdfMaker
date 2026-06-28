import { useRef, useState, useEffect } from 'react';
import { FileText, Download, Loader2, ZoomIn, ZoomOut, Maximize2, Monitor } from 'lucide-react';
import { pdfjs, Document, Page } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';
import { SyncTexParser } from '../lib/SyncTeXParser';

pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

interface PdfPreviewProps {
    pdfUrl: string | null;
    taskId: string | null;
    isCompiling: boolean;
    docTitle: string;
    onSyncTex: (line: number) => void;
    onDownload: () => void;
}

export function PdfPreview({ pdfUrl, taskId, isCompiling, docTitle, onSyncTex, onDownload }: PdfPreviewProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [numPages, setNumPages] = useState<number>();
    const [scale, setScale] = useState<number>(1.2);
    const [fitMode, setFitMode] = useState<'width' | 'page' | 'custom'>('custom');
    const [containerDimensions, setContainerDimensions] = useState({ width: 0, height: 0 });
    const [synctexParser, setSynctexParser] = useState<SyncTexParser | null>(null);

    useEffect(() => {
        if (!containerRef.current) return;
        const resizeObserver = new ResizeObserver((entries) => {
            for (let entry of entries) {
                setContainerDimensions({
                    width: entry.contentRect.width,
                    height: entry.contentRect.height
                });
            }
        });
        resizeObserver.observe(containerRef.current);
        return () => resizeObserver.disconnect();
    }, []);

    useEffect(() => {
        if (taskId && pdfUrl) {
            SyncTexParser.fetchAndParse(taskId).then(setSynctexParser);
        } else {
            setSynctexParser(null);
        }
    }, [taskId, pdfUrl]);

    function onDocumentLoadSuccess({ numPages }: { numPages: number }) {
        setNumPages(numPages);
    }

    const handleDoubleClick = (e: React.MouseEvent, pageIndex: number) => {
        if (!synctexParser) return;
        
        const pageElement = (e.currentTarget as HTMLElement).querySelector('.react-pdf__Page');
        if (!pageElement) return;

        const rect = pageElement.getBoundingClientRect();
        const clientX = e.clientX - rect.left;
        const clientY = e.clientY - rect.top;

        // Estimate scale by comparing rendered width to typical A4 width (595 points)
        // or we can use the scale property if in custom mode.
        const pageScale = pageElement.clientWidth / 595;
        const x = clientX / pageScale;
        const y = clientY / pageScale;

        const line = synctexParser.getLineForPosition(pageIndex, x, y);
        if (line) {
            onSyncTex(line);
        }
    };

    return (
        <div className="flex flex-col h-full bg-gray-900" style={{ minWidth: 0 }}>
            {/* PDF pane toolbar */}
            <div className="h-9 bg-gray-800/70 border-b border-white/5 flex items-center px-3 gap-2 shrink-0">
                <span className="text-[11px] font-mono text-gray-400 uppercase tracking-widest">PDF Preview</span>
                <div className="ml-auto flex items-center gap-2">
                    {pdfUrl && (
                        <>
                            <button
                                onClick={() => { setFitMode('custom'); setScale(s => Math.max(0.5, s - 0.2)); }}
                                className={`p-1.5 rounded transition-colors ${fitMode === 'custom' ? 'text-gray-200 bg-white/10' : 'text-gray-400 hover:text-gray-200 hover:bg-white/10'}`}
                                title="Zoom Out"
                            >
                                <ZoomOut className="w-4 h-4" />
                            </button>
                            <span className="text-xs text-gray-400 font-mono w-10 text-center">
                                {fitMode === 'custom' ? Math.round(scale * 100) + '%' : 'FIT'}
                            </span>
                            <button
                                onClick={() => { setFitMode('custom'); setScale(s => Math.min(3, s + 0.2)); }}
                                className={`p-1.5 rounded transition-colors mr-2 ${fitMode === 'custom' ? 'text-gray-200 bg-white/10' : 'text-gray-400 hover:text-gray-200 hover:bg-white/10'}`}
                                title="Zoom In"
                            >
                                <ZoomIn className="w-4 h-4" />
                            </button>
                            
                            <div className="w-px h-4 bg-gray-600 mx-1"></div>

                            <button
                                onClick={() => setFitMode('width')}
                                className={`p-1.5 rounded transition-colors ${fitMode === 'width' ? 'text-blue-400 bg-blue-500/20' : 'text-gray-400 hover:text-gray-200 hover:bg-white/10'}`}
                                title="Fit to Width"
                            >
                                <Maximize2 className="w-4 h-4" />
                            </button>
                            <button
                                onClick={() => setFitMode('page')}
                                className={`p-1.5 rounded transition-colors mr-2 ${fitMode === 'page' ? 'text-blue-400 bg-blue-500/20' : 'text-gray-400 hover:text-gray-200 hover:bg-white/10'}`}
                                title="Fit to Page"
                            >
                                <Monitor className="w-4 h-4" />
                            </button>
                            
                            <button
                                onClick={onDownload}
                                title={`Download "${docTitle}.pdf" (Ctrl+P)`}
                                className="flex items-center gap-1.5 px-3 py-1 bg-emerald-600/80 hover:bg-emerald-500 text-white rounded text-xs font-medium transition-colors"
                            >
                                <Download className="w-3.5 h-3.5" />
                                Download PDF
                            </button>
                        </>
                    )}
                </div>
            </div>

            {/* Viewer area */}
            <div
                ref={containerRef}
                className="flex-1 relative flex items-center justify-center overflow-hidden"
            >
                {pdfUrl ? (
                    <div className="w-full h-full overflow-auto bg-[#1e1e1e] flex flex-col items-center py-8">
                        <Document
                            file={pdfUrl}
                            onLoadSuccess={onDocumentLoadSuccess}
                            loading={
                                <div className="flex items-center gap-2 text-gray-500">
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    <span className="text-sm">Loading PDF...</span>
                                </div>
                            }
                            error={
                                <div className="text-red-400 text-sm p-4 bg-red-950/30 rounded border border-red-900/50">
                                    Failed to load PDF preview.
                                </div>
                            }
                        >
                            {Array.from(new Array(numPages), (_, index) => (
                                <div 
                                    key={`page_${index + 1}`} 
                                    className="mb-6 shadow-xl relative ring-1 ring-white/10 cursor-text"
                                    onDoubleClick={(e) => handleDoubleClick(e, index + 1)}
                                >
                                    <Page
                                        pageNumber={index + 1}
                                        scale={fitMode === 'custom' ? scale : undefined}
                                        width={fitMode === 'width' && containerDimensions.width ? containerDimensions.width - 48 : undefined}
                                        height={fitMode === 'page' && containerDimensions.height ? containerDimensions.height - 48 : undefined}
                                        renderTextLayer={true}
                                        renderAnnotationLayer={true}
                                        className="bg-white"
                                    />
                                </div>
                            ))}
                        </Document>
                    </div>
                ) : (
                    <div className="flex flex-col items-center gap-3 text-gray-600">
                        <FileText className="w-12 h-12 opacity-30" />
                        <p className="text-sm font-medium tracking-wide">Compile to see preview</p>
                        <p className="text-xs text-gray-700">Press Ctrl+S or click Compile</p>
                    </div>
                )}

                {/* Compile loading overlay */}
                {isCompiling && (
                    <div className="absolute inset-0 bg-gray-950/60 backdrop-blur-[2px] flex flex-col items-center justify-center gap-3 z-10">
                        <div className="relative">
                            <div className="w-14 h-14 rounded-full border-2 border-blue-500/20 border-t-blue-500 animate-spin" />
                            <div className="absolute inset-0 flex items-center justify-center">
                                <Loader2 className="w-5 h-5 text-blue-400 animate-spin" />
                            </div>
                        </div>
                        <p className="text-sm font-medium text-blue-300 tracking-wide">Compiling…</p>
                    </div>
                )}
            </div>
        </div>
    );
}
