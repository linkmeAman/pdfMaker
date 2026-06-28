import { useRef, useEffect, useState } from 'react';
import MonacoEditor, { type OnMount, useMonaco } from '@monaco-editor/react';
import { type editor } from 'monaco-editor';

interface EditorProps {
    code: string;
    language: string;
    onChange: (val: string) => void;
    syncLine: number | null;
    errors?: { line: number; message: string }[];
}

export function Editor({ code, language, onChange, syncLine, errors }: EditorProps) {
    const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);
    const monaco = useMonaco();
    const [cursorInfo, setCursorInfo] = useState({ line: 1, col: 1 });

    const handleMount: OnMount = (editorInstance, monacoInstance) => {
        editorRef.current = editorInstance;
        editorInstance.onDidChangeCursorPosition((e) => {
            setCursorInfo({
                line: e.position.lineNumber,
                col: e.position.column,
            });
        });

        // Auto-close LaTeX \begin{tag} with \end{tag}
        editorInstance.onKeyUp((e) => {
            if (e.keyCode === monacoInstance.KeyCode.BracketRight) {
                const pos = editorInstance.getPosition();
                if (!pos) return;
                const lineContent = editorInstance.getModel()?.getLineContent(pos.lineNumber) || '';
                // Check if they just typed '}' for a \begin{tag}
                const match = lineContent.slice(0, pos.column).match(/\\begin\{([^}]+)\}$/);
                if (match) {
                    const tag = match[1];
                    editorInstance.executeEdits('auto-close', [{
                        range: new monacoInstance.Range(pos.lineNumber, pos.column, pos.lineNumber, pos.column),
                        text: `\n\t\n\\end{${tag}}`,
                        forceMoveMarkers: true
                    }]);
                    editorInstance.setPosition({ lineNumber: pos.lineNumber + 1, column: 2 });
                }
            }
        });
    };

    // Update error markers
    useEffect(() => {
        if (monaco && editorRef.current) {
            const model = editorRef.current.getModel();
            if (model) {
                const markers = (errors || []).map(err => ({
                    severity: monaco.MarkerSeverity.Error,
                    message: err.message,
                    startLineNumber: err.line,
                    startColumn: 1,
                    endLineNumber: err.line,
                    endColumn: model.getLineMaxColumn(err.line) || 1000
                }));
                monaco.editor.setModelMarkers(model, 'compiler', markers);
            }
        }
    }, [monaco, errors]);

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
                        folding: true,
                        autoClosingBrackets: 'always',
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
