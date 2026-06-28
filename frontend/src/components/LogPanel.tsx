import { useEffect, useRef } from 'react';
import { Terminal, X } from 'lucide-react';

interface LogPanelProps {
    logs: string;
    isOpen: boolean;
    onClose: () => void;
}

export function LogPanel({ logs, isOpen, onClose }: LogPanelProps) {
    const logRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (logRef.current) {
            logRef.current.scrollTop = logRef.current.scrollHeight;
        }
    }, [logs]);

    return (
        <div 
            className={`absolute bottom-0 left-0 w-full h-48 bg-black/90 border-t border-gray-700 transform transition-transform duration-300 flex flex-col z-20 ${isOpen ? 'translate-y-0' : 'translate-y-full'}`}
        >
            <div className="px-4 py-1.5 bg-gray-800/80 flex justify-between items-center border-b border-gray-700 shrink-0">
                <div className="flex items-center gap-2 text-xs font-mono text-gray-300">
                    <Terminal className="w-4 h-4 text-gray-400" />
                    Compilation Logs
                </div>
                <button onClick={onClose} className="text-gray-500 hover:text-gray-300">
                    <X className="w-4 h-4" />
                </button>
            </div>
            <div ref={logRef} className="flex-1 p-3 overflow-y-auto font-mono text-xs text-green-400 whitespace-pre-wrap">
                {logs}
            </div>
        </div>
    );
}
