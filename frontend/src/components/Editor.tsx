import { useRef, useEffect, useState } from 'react';
import MonacoEditor, { type OnMount } from '@monaco-editor/react';
import { type editor } from 'monaco-editor';

interface EditorProps {
    code: string;
    language: string;
    onChange: (val: string) => void;
    syncLine: number | null;
}

export function Editor({ code, language, onChange, syncLine }: EditorProps) {
    const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);
    const [cursorInfo, setCursorInfo] = useState({ line: 1, col: 1 });

    const handleMount: OnMount = (editorInstance) => {
        editorRef.current = editorInstance;
        editorInstance.onDidChangeCursorPosition((e) => {
            setCursorInfo({
                line: e.position.lineNumber,
                col: e.position.column,
            });
        });
    };

    useEffect(() => {
        if (syncLine && editorRef.current) {
            editorRef.current.revealLineInCenter(syncLine);
            editorRef.current.setPosition({ lineNumber: syncLine, column: 1 });
            editorRef.current.focus();
        }
    }, [syncLine]);

    const langLabel =
        language === 'latex'
            ? 'LaTeX'
            : language === 'html'
            ? 'HTML'
            : language === 'plaintext'
            ? 'Plain Text'
            : language.toUpperCase();

    return (
        <div className="w-full bg-gray-950 flex flex-col relative h-full">
            {/* Monaco Editor */}
            <div className="flex-1 w-full relative overflow-hidden">
                <MonacoEditor
                    theme="vs-dark"
                    language={language}
                    value={code}
                    onChange={(val) => onChange(val || '')}
                    onMount={handleMount}
                    options={{
                        minimap: { enabled: true, side: 'right' },
                        automaticLayout: true,
                        fontSize: 13,
                        lineHeight: 22,
                        fontFamily: '"JetBrains Mono", "Fira Code", "Cascadia Code", monospace',
                        fontLigatures: true,
                        scrollBeyondLastLine: false,
                        renderLineHighlight: 'gutter',
                        smoothScrolling: true,
                        cursorBlinking: 'smooth',
                        cursorSmoothCaretAnimation: 'on',
                        bracketPairColorization: { enabled: true },
                        padding: { top: 8, bottom: 8 },
                    }}
                />
            </div>

            {/* VS Code-style Status Bar */}
            <div className="h-6 bg-blue-900/60 border-t border-white/5 flex items-center px-3 gap-4 shrink-0 select-none">
                <span className="text-[10px] text-blue-200/80 font-mono">
                    Ln {cursorInfo.line}, Col {cursorInfo.col}
                </span>
                <span className="text-[10px] text-blue-200/60 font-mono">{langLabel}</span>
                <span className="text-[10px] text-blue-200/60 font-mono ml-auto">UTF-8</span>
                <span className="text-[10px] text-blue-200/60 font-mono">Spaces: 2</span>
            </div>
        </div>
    );
}
