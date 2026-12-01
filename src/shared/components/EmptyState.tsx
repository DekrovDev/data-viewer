import React from 'react';
import {
  Database,
  Upload,
  FileCode,
  ShieldCheck,
} from 'lucide-react';
import { Button } from './ui/button';
import { DataFormat } from '../../core/detection/types';

interface EmptyStateProps {
  activeFormat?: DataFormat;
  onLoadSampleJson?: () => void;
  onLoadSampleSqlite?: () => void;
  onLoadSampleCsv?: () => void;
  onOpenFilePicker: () => void;
  onPasteJson?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  onOpenFilePicker,
  onPasteJson,
}) => {
  return (
    <div className="flex-1 h-full overflow-y-auto flex flex-col items-center justify-center p-6 select-none bg-background/50">
      <div className="max-w-xl w-full flex flex-col items-center text-center space-y-6">
        {/* Title */}
        <div className="flex flex-col items-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
            <Database className="w-6 h-6 text-primary" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            Data Viewer
          </h1>
          <p className="text-xs text-muted-foreground">
            JSON · JSONL · YAML · CSV / TSV · SQLite
          </p>
        </div>

        {/* Upload Dropzone */}
        <button
          type="button"
          onClick={onOpenFilePicker}
          className="w-full group rounded-xl border-2 border-dashed border-primary/35 hover:border-primary/70 bg-primary/[0.03] hover:bg-primary/[0.06] transition-all px-6 py-10 flex flex-col items-center justify-center gap-2.5 cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/40"
        >
          <div className="w-11 h-11 rounded-full bg-primary/15 border border-primary/30 flex items-center justify-center text-primary group-hover:scale-105 transition-transform">
            <Upload className="w-5 h-5" />
          </div>
          <div className="text-sm font-semibold text-foreground">
            Drop a file here or <span className="text-primary underline underline-offset-4">browse</span>
          </div>
          <div className="text-[11px] text-muted-foreground">
            or press <kbd className="px-1.5 py-0.5 rounded bg-muted border border-border font-mono text-[10px] text-foreground">Ctrl+V</kbd> to paste
          </div>
        </button>

        {/* Secondary Action */}
        {onPasteJson && (
          <Button
            variant="secondary"
            size="sm"
            onClick={onPasteJson}
            className="gap-1.5 font-medium"
          >
            <FileCode className="w-3.5 h-3.5 text-sky-400" />
            <span>Write / Paste JSON</span>
          </Button>
        )}

        {/* Minimal Footer */}
        <div className="flex items-center justify-center gap-3 text-[11px] text-muted-foreground/80 pt-2">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            100% local
          </span>
          <span>·</span>
          <a
            href="https://links.dekrov.com"
            target="_blank"
            rel="noopener noreferrer"
            className="font-mono hover:text-primary transition-colors underline underline-offset-4"
          >
            links.dekrov.com
          </a>
        </div>
      </div>
    </div>
  );
};
