import { useEffect, useRef } from 'react';
import { Terminal, X } from 'lucide-react';

interface LogPanelProps {
    logs: string;
    onClose: () => void;
}

export function LogPanel({ logs, onClose }: LogPanelProps) {
    const logRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (logRef.current) {
            logRef.current.scrollTop = logRef.current.scrollHeight;
        }
    }, [logs]);

    return (
        <div className="w-full h-full bg-black/90 flex flex-col z-20">
            <div className="px-4 py-1.5 bg-gray-800/80 flex justify-between items-center border-b border-gray-700 shrink-0 select-none">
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
