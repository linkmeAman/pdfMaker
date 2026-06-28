import { useRef } from 'react';
import { UploadCloud } from 'lucide-react';

interface UploadZoneProps {
    onFileSelected: (file: File) => void;
}

export function UploadZone({ onFileSelected }: UploadZoneProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        const files = e.dataTransfer.files;
        if (files && files.length > 0) {
            onFileSelected(files[0]);
        }
    };

    return (
        <div 
            className="flex flex-col items-center justify-center h-full transition-opacity duration-500 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-gray-900 via-gray-950 to-black relative"
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
        >
            <div className="absolute inset-0 bg-grid opacity-20 pointer-events-none"></div>
            <h1 className="text-5xl font-extrabold mb-4 text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-indigo-400 to-purple-500 tracking-tight z-10 drop-shadow-lg">
                LaTeX Studio Pro
            </h1>
            <p className="text-gray-400 mb-12 text-lg font-medium z-10">Professional typesetting, reimagined for the web.</p>

            <div 
                className="w-full max-w-2xl p-12 border-2 border-dashed border-gray-600 rounded-xl bg-gray-800/50 hover:bg-gray-800 transition-colors cursor-pointer flex flex-col items-center justify-center group relative overflow-hidden z-10"
                onClick={() => fileInputRef.current?.click()}
            >
                <UploadCloud className="w-16 h-16 text-gray-500 group-hover:text-blue-400 transition-colors mb-4" />
                <p className="text-lg font-medium text-gray-300">Drag & Drop your file here</p>
                <p className="text-sm text-gray-500 mt-2">or click to browse</p>
                <input 
                    type="file" 
                    ref={fileInputRef} 
                    className="hidden" 
                    accept=".tex,.txt,.html,.zip"
                    onChange={(e) => {
                        if (e.target.files && e.target.files.length > 0) {
                            onFileSelected(e.target.files[0]);
                        }
                    }}
                />
            </div>
        </div>
    );
}
