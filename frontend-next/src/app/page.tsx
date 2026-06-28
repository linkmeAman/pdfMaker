'use client';
import { useRouter } from 'next/navigation';
import JSZip from 'jszip';
import { Dashboard } from '../components/Dashboard';

export default function Home() {
    const router = useRouter();

    const generateId = () => Date.now().toString();

    const saveAndRoute = (id: string, title: string, files: Record<string, string>, activeFile: string) => {
        const project = { id, title, timestamp: Date.now(), files, activeFile };
        
        try {
            const saved = JSON.parse(localStorage.getItem('pdfmaker_recent_projects') || '[]');
            // Remove existing project if editing same title to avoid duplicates (optional cleanup)
            const idx = saved.findIndex((p: any) => p.id === id || (!p.id && p.title === title));
            if (idx >= 0) saved.splice(idx, 1);
            saved.unshift(project);
            localStorage.setItem('pdfmaker_recent_projects', JSON.stringify(saved.slice(0, 5)));
        } catch(e) {}
        
        router.push(`/editor/${id}`);
    };

    const handleFileSelected = (file: File) => {
        const id = generateId();
        const title = file.name.replace(/\.[^/.]+$/, "");
        
        if (file.name.endsWith('.zip')) {
            const reader = new FileReader();
            reader.onload = async (e) => {
                try {
                    const zip = await JSZip.loadAsync(e.target?.result as ArrayBuffer);
                    const files: Record<string, string> = {};
                    let mainFile: string | null = null;
                    
                    for (const [path, zipEntry] of Object.entries(zip.files)) {
                        if (!zipEntry.dir) {
                            const content = await zipEntry.async('text');
                            files[path] = content;
                            if (path.endsWith('.tex')) {
                                if (path === 'main.tex' || !mainFile) mainFile = path;
                            }
                        }
                    }
                    saveAndRoute(id, title, files, mainFile || Object.keys(files)[0] || 'main.tex');
                } catch(error) {
                    alert('Error loading zip file.');
                }
            };
            reader.readAsArrayBuffer(file);
        } else {
            const reader = new FileReader();
            reader.onload = (e) => {
                const content = e.target?.result as string;
                saveAndRoute(id, title, { [file.name]: content }, file.name);
            };
            reader.readAsText(file);
        }
    };

    const handleTemplateSelected = (name: string, content: string) => {
        const id = generateId();
        saveAndRoute(id, name, { 'main.tex': content }, 'main.tex');
    };

    const handleRecentSelected = (project: any) => {
        // Fallback for older projects without an ID
        const id = project.id || generateId();
        if (!project.id) {
            saveAndRoute(id, project.title, project.files, project.activeFile);
        } else {
            router.push(`/editor/${id}`);
        }
    };

    return (
        <Dashboard 
            onFileSelected={handleFileSelected}
            onTemplateSelected={handleTemplateSelected}
            onRecentSelected={handleRecentSelected}
        />
    );
}
