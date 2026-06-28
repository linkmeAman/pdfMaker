import { useRef, useEffect, useState } from 'react';
import { UploadCloud, FileText, Briefcase, GraduationCap, Plus, Clock } from 'lucide-react';

interface DashboardProps {
    onFileSelected: (file: File) => void;
    onTemplateSelected: (name: string, content: string) => void;
    onRecentSelected: (project: any) => void;
}

const TEMPLATES = {
    blank: `\\documentclass{article}
\\begin{document}
Start typing here...
\\end{document}`,
    article: `\\documentclass{article}
\\title{My Standard Article}
\\author{Author Name}
\\begin{document}
\\maketitle
\\section{Introduction}
This is a standard article template.
\\end{document}`,
    resume: `\\documentclass[10pt,a4paper]{article}
\\usepackage[margin=1in]{geometry}
\\begin{document}
\\centerline{\\Huge \\bf John Doe}
\\vspace{1em}
\\centerline{Email: john@example.com | Phone: 555-1234}
\\section*{Experience}
\\textbf{Software Engineer} \\hfill 2020 - Present \\\\
Company Name \\\\
- Did some things.
\\end{document}`,
    academic: `\\documentclass[twocolumn]{article}
\\usepackage{amsmath}
\\title{A Novel Approach}
\\author{Dr. Scientist}
\\begin{document}
\\maketitle
\\begin{abstract}
This is the abstract.
\\end{abstract}
\\section{Introduction}
Equation:
\\begin{equation}
f(x) = x^2 + 2x + 1
\\end{equation}
\\end{document}`
};

export function Dashboard({ onFileSelected, onTemplateSelected, onRecentSelected }: DashboardProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [recentProjects, setRecentProjects] = useState<any[]>([]);

    useEffect(() => {
        try {
            const saved = localStorage.getItem('pdfmaker_recent_projects');
            if (saved) {
                setRecentProjects(JSON.parse(saved).slice(0, 3));
            }
        } catch(e) {}
    }, []);

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        const files = e.dataTransfer.files;
        if (files && files.length > 0) {
            onFileSelected(files[0]);
        }
    };

    return (
        <div className="flex flex-col items-center justify-center min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-gray-900 via-gray-950 to-black relative overflow-auto py-12 px-4">
            <div className="absolute inset-0 bg-grid opacity-20 pointer-events-none"></div>
            
            {/* Hero */}
            <div className="text-center z-10 mb-16">
                <h1 className="text-5xl font-extrabold mb-4 text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-indigo-400 to-purple-500 tracking-tight drop-shadow-lg">
                    LaTeX Studio Pro
                </h1>
                <p className="text-gray-400 text-lg font-medium">The fastest way to write, compile, and visualize LaTeX in your browser.</p>
            </div>

            {/* Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 w-full max-w-5xl z-10">
                
                {/* Left Column: Create */}
                <div className="flex flex-col gap-6">
                    <h2 className="text-xl font-bold text-gray-200">Create New</h2>
                    
                    <button 
                        onClick={() => onTemplateSelected('Blank Project', TEMPLATES.blank)}
                        className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white p-4 rounded-xl shadow-lg shadow-blue-500/20 font-semibold transition-all hover:scale-[1.02]"
                    >
                        <Plus className="w-5 h-5" />
                        New Blank Project
                    </button>

                    <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mt-4">Start from a Template</h3>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <button 
                            onClick={() => onTemplateSelected('Standard Article', TEMPLATES.article)}
                            className="flex flex-col items-start gap-2 p-4 rounded-xl bg-gray-800/50 hover:bg-gray-800 border border-gray-700 hover:border-gray-500 transition-all text-left"
                        >
                            <FileText className="w-6 h-6 text-indigo-400" />
                            <div>
                                <h4 className="font-semibold text-gray-200">Standard Article</h4>
                                <p className="text-xs text-gray-500 mt-1">Basic margins, title, sections.</p>
                            </div>
                        </button>
                        
                        <button 
                            onClick={() => onTemplateSelected('Professional Resume', TEMPLATES.resume)}
                            className="flex flex-col items-start gap-2 p-4 rounded-xl bg-gray-800/50 hover:bg-gray-800 border border-gray-700 hover:border-gray-500 transition-all text-left"
                        >
                            <Briefcase className="w-6 h-6 text-emerald-400" />
                            <div>
                                <h4 className="font-semibold text-gray-200">Professional Resume</h4>
                                <p className="text-xs text-gray-500 mt-1">Clean, pre-styled CV template.</p>
                            </div>
                        </button>

                        <button 
                            onClick={() => onTemplateSelected('Academic Report', TEMPLATES.academic)}
                            className="flex flex-col items-start gap-2 p-4 rounded-xl bg-gray-800/50 hover:bg-gray-800 border border-gray-700 hover:border-gray-500 transition-all text-left sm:col-span-2"
                        >
                            <GraduationCap className="w-6 h-6 text-purple-400" />
                            <div>
                                <h4 className="font-semibold text-gray-200">Academic Report</h4>
                                <p className="text-xs text-gray-500 mt-1">Two-column layout with dummy math equations.</p>
                            </div>
                        </button>
                    </div>
                </div>

                {/* Right Column: Import */}
                <div className="flex flex-col gap-6">
                    <h2 className="text-xl font-bold text-gray-200">Import Existing</h2>
                    
                    <div 
                        className="w-full p-10 border-2 border-dashed border-gray-600 rounded-xl bg-gray-800/30 hover:bg-gray-800/60 transition-colors cursor-pointer flex flex-col items-center justify-center group"
                        onClick={() => fileInputRef.current?.click()}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={handleDrop}
                    >
                        <UploadCloud className="w-12 h-12 text-gray-500 group-hover:text-blue-400 transition-colors mb-3" />
                        <p className="text-sm font-medium text-gray-300">Drag & Drop .zip or .tex</p>
                        <p className="text-xs text-gray-500 mt-1">or click to browse</p>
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

                    {recentProjects.length > 0 && (
                        <>
                            <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mt-4 flex items-center gap-2">
                                <Clock className="w-4 h-4" />
                                Recent Projects
                            </h3>
                            <div className="flex flex-col gap-3">
                                {recentProjects.map((p, i) => (
                                    <button 
                                        key={i}
                                        onClick={() => onRecentSelected(p)}
                                        className="flex items-center gap-4 p-3 rounded-xl bg-gray-800/40 hover:bg-gray-800 border border-gray-700/50 hover:border-gray-500 transition-all text-left group"
                                    >
                                        <div className="p-2 bg-gray-900 rounded-lg group-hover:bg-gray-700 transition-colors">
                                            <FileText className="w-5 h-5 text-blue-400" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <h4 className="text-sm font-semibold text-gray-200 truncate">{p.title}</h4>
                                            <p className="text-xs text-gray-500 truncate">Last edited {new Date(p.timestamp).toLocaleDateString()}</p>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </>
                    )}
                </div>
                
            </div>
        </div>
    );
}
