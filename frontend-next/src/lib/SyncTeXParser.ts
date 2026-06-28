import * as pako from 'pako';

export interface SyncTexBlock {
    page: number;
    fileId: number;
    line: number;
    left: number;
    bottom: number;
    width: number;
    height: number;
}

export class SyncTexParser {
    blocks: SyncTexBlock[] = [];
    files: Record<number, string> = {};

    constructor(text: string) {
        this.parse(text);
    }

    private parse(text: string) {
        const lines = text.split('\n');
        let currentPage = 1;

        for (const line of lines) {
            if (line.startsWith('Input:')) {
                // Input:1:main.tex
                const parts = line.split(':');
                if (parts.length >= 3) {
                    this.files[parseInt(parts[1], 10)] = parts.slice(2).join(':');
                }
                continue;
            }

            if (line.startsWith('{')) {
                currentPage = parseInt(line.substring(1), 10);
                continue;
            }

            // Box or element: [id,line:x:y:w:h:d] or h1,12:100:200:50:10
            const match = line.match(/^([a-zA-Z\[\(])(\d+),(\d+):(-?\d+):(-?\d+)(?::(-?\d+):(-?\d+))?/);
            if (match) {
                const type = match[1];
                const fileId = parseInt(match[2], 10);
                const lineNum = parseInt(match[3], 10);
                // SyncTeX coordinates are in TeX points scaled by 65536
                const left = parseInt(match[4], 10) / 65536;
                const bottom = parseInt(match[5], 10) / 65536;
                const width = match[6] ? parseInt(match[6], 10) / 65536 : 0;
                const height = match[7] ? parseInt(match[7], 10) / 65536 : 0;

                this.blocks.push({
                    page: currentPage,
                    fileId,
                    line: lineNum,
                    left,
                    bottom,
                    width,
                    height
                });
            }
        }
    }

    public getLineForPosition(page: number, x: number, y: number): number | null {
        // SyncTeX coordinates are scaled to TeX points.
        // We will do a simple distance match.
        let closestLine = null;
        let minDistance = Infinity;

        for (const block of this.blocks) {
            if (block.page !== page) continue;
            
            const dx = block.left - x;
            const dy = block.bottom - y;
            const dist = dx * dx + dy * dy;

            if (dist < minDistance) {
                minDistance = dist;
                closestLine = block.line;
            }
        }

        return closestLine;
    }

    public getPositionForLine(line: number): SyncTexBlock | null {
        for (const block of this.blocks) {
            if (block.line === line) {
                return block;
            }
        }
        return null;
    }

    public static async fetchAndParse(taskId: string): Promise<SyncTexParser | null> {
        try {
            const res = await fetch(`/synctex/${taskId}`);
            if (!res.ok) return null;
            const buffer = await res.arrayBuffer();
            const decompressed = pako.inflate(new Uint8Array(buffer));
            const text = new TextDecoder('utf-8').decode(decompressed);
            return new SyncTexParser(text);
        } catch (e) {
            console.error('Failed to parse SyncTeX', e);
            return null;
        }
    }
}
