import React, { useState, useCallback, useRef } from 'react';
import { Header } from './shared/components/Header';
import { EmptyState } from './shared/components/EmptyState';
import { JsonModule } from './modules/json/components/JsonModule';
import { StatusBar } from './modules/json/components/StatusBar';
import { HistoryPanel } from './modules/json/components/HistoryPanel';
import { SqliteModule } from './modules/sqlite/components/SqliteModule';
import { CsvModule } from './modules/csv';
import { useJsonParser } from './modules/json/hooks/useJsonParser';
import { useJsonHistory } from './modules/json/hooks/useJsonHistory';
import { detectDataFormat } from './core/detection/formatDetector';
import { DataFormat } from './core/detection/types';
import { readTextFile, readBinaryFile } from './core/files/file';
import {
  detectTextFormat,
  jsonArrayToCsv,
  parseJsonlToJson,
  parseYamlToJson,
} from './core/formats/converters';
import { toast } from 'sonner';

export const App: React.FC = () => {
  const [activeFormat, setActiveFormat] = useState<DataFormat>('json');
  const [isHistoryOpen, setIsHistoryOpen] = useState<boolean>(false);

  // SQLite state
  const [sqliteBytes, setSqliteBytes] = useState<Uint8Array | null>(null);
  const [sqliteFileName, setSqliteFileName] = useState<string | null>(null);

  // CSV state
  const [csvContent, setCsvContent] = useState<string | null>(null);
  const [csvFileName, setCsvFileName] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    rawJson,
    setRawJson,
    parseResult,
    isParsing,
    format,
    minify,
    clear,
    loadSample,
    loadContent,
  } = useJsonParser();

  const {
    history,
    saveToHistory,
    removeItem,
    clearHistory,
  } = useJsonHistory();

  // Auto-save valid JSON to history
  React.useEffect(() => {
    if (parseResult.isValid && rawJson.trim().length > 0) {
      const timer = window.setTimeout(() => {
        saveToHistory(rawJson);
      }, 1200);
      return () => window.clearTimeout(timer);
    }
  }, [parseResult, rawJson, saveToHistory]);

  // ─── File Handling ───────────────────────────────────────────────────────────

  const handleFile = useCallback(async (file: File) => {
    const detected = await detectDataFormat(file);

    if (detected === 'json') {
      try {
        const result = await readTextFile(file);
        const lower = result.filename.toLowerCase();
        let contentToLoad = result.content;
        let label = 'JSON';

        if (lower.endsWith('.jsonl') || lower.endsWith('.ndjson')) {
          const conv = parseJsonlToJson(result.content);
          contentToLoad = conv.jsonText;
          label = `JSONL -> ${conv.itemCount ?? 0} items`;
        } else if (lower.endsWith('.yaml') || lower.endsWith('.yml')) {
          const conv = parseYamlToJson(result.content);
          contentToLoad = conv.jsonText;
          label = 'YAML -> JSON';
        }

        setActiveFormat('json');
        setSqliteBytes(null);
        setSqliteFileName(null);
        setCsvContent(null);
        setCsvFileName(null);
        loadContent(contentToLoad);
        toast.success(`Loaded "${result.filename}" (${label}, ${(result.sizeBytes / 1024).toFixed(1)} KB)`);
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : 'Failed to read structured file');
      }

    } else if (detected === 'sqlite') {
      try {
        const result = await readBinaryFile(file);
        const bytes = new Uint8Array(result.buffer);
        setActiveFormat('sqlite');
        setSqliteBytes(bytes);
        setSqliteFileName(result.filename);
        toast.success(`Loaded "${result.filename}" (SQLite, ${(result.sizeBytes / 1024).toFixed(1)} KB)`);
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : 'Failed to read SQLite file');
      }

    } else if (detected === 'csv') {
      try {
        const result = await readTextFile(file);
        setActiveFormat('csv');
        setCsvContent(result.content);
        setCsvFileName(result.filename);
        toast.success(`Loaded "${result.filename}" (CSV, ${(result.sizeBytes / 1024).toFixed(1)} KB)`);
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : 'Failed to read CSV file');
      }

    } else {
      toast.error(`Unsupported file format: "${file.name}". Supported: JSON, SQLite (.db/.sqlite/.sqlite3), CSV/TSV (.csv/.tsv)`);
    }
  }, [loadContent]);

  const handleFileInputChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) await handleFile(file);
    // reset input so same file can be re-picked
    e.target.value = '';
  }, [handleFile]);

  const handleOpenFilePicker = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  // ─── Drag & Drop ─────────────────────────────────────────────────────────────

  const handleGlobalDrop = useCallback(async (e: React.DragEvent) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('textarea')) return;
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) await handleFile(file);
  }, [handleFile]);

  const handleGlobalDragOver = useCallback((e: React.DragEvent) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('textarea')) return;
    e.preventDefault();
  }, []);

  // ─── Sample Loaders ───────────────────────────────────────────────────────────

  const handleLoadSampleJson = useCallback(() => {
    setActiveFormat('json');
    setSqliteBytes(null);
    setSqliteFileName(null);
    setCsvContent(null);
    setCsvFileName(null);
    loadSample();
    toast.success('Sample JSON dataset loaded');
  }, [loadSample]);

  const handleLoadSampleSqlite = useCallback(async () => {
    const toastId = toast.loading('Fetching sample.db...');
    try {
      const resp = await fetch('/sample.db');
      if (!resp.ok) throw new Error(`HTTP ${resp.status}: ${resp.statusText}`);
      const buffer = await resp.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      setActiveFormat('sqlite');
      setSqliteBytes(bytes);
      setSqliteFileName('sample.db');
      setCsvContent(null);
      setCsvFileName(null);
      toast.success(`Sample SQLite database loaded (${(bytes.length / 1024).toFixed(1)} KB)`, { id: toastId });
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to load sample SQLite DB', { id: toastId });
    }
  }, []);

  const handleLoadSampleCsv = useCallback(async () => {
    const toastId = toast.loading('Fetching sample.csv...');
    try {
      const resp = await fetch('/sample.csv');
      if (!resp.ok) throw new Error(`HTTP ${resp.status}: ${resp.statusText}`);
      const text = await resp.text();
      setActiveFormat('csv');
      setCsvContent(text);
      setCsvFileName('sample.csv');
      setSqliteBytes(null);
      setSqliteFileName(null);
      toast.success(`Sample CSV dataset loaded (${(text.length / 1024).toFixed(1)} KB)`, { id: toastId });
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to load sample CSV', { id: toastId });
    }
  }, []);

  // ─── Header Sample handler (unified per active format) ────────────────────────

  const handleHeaderLoadSample = useCallback(() => {
    if (activeFormat === 'sqlite') {
      handleLoadSampleSqlite();
    } else if (activeFormat === 'csv') {
      handleLoadSampleCsv();
    } else {
      handleLoadSampleJson();
    }
  }, [activeFormat, handleLoadSampleJson, handleLoadSampleSqlite, handleLoadSampleCsv]);

  // ─── Format Switch ───────────────────────────────────────────────────────────

  const handleSelectFormat = useCallback((fmt: DataFormat) => {
    setActiveFormat(fmt);
    // Don't destroy data when switching—just show the right module or empty state
  }, []);

  const handleCloseSqlite = useCallback(() => {
    setSqliteBytes(null);
    setSqliteFileName(null);
  }, []);

  const handleCloseCsv = useCallback(() => {
    setCsvContent(null);
    setCsvFileName(null);
  }, []);

  const handleClearAll = useCallback(() => {
    clear();
    setSqliteBytes(null);
    setSqliteFileName(null);
    setCsvContent(null);
    setCsvFileName(null);
    toast.success('Cleared workspace');
  }, [clear]);

  const handleOpenJsonAsTable = useCallback((data: unknown) => {
    const csv = jsonArrayToCsv(data);
    if (!csv) {
      toast.error('Cannot convert this JSON structure to a CSV table');
      return;
    }
    setActiveFormat('csv');
    setCsvContent(csv);
    setCsvFileName('from-json.csv');
    setSqliteBytes(null);
    setSqliteFileName(null);
    toast.success('Opened JSON array in CSV Table view');
  }, []);

  // Global smart Ctrl+V paste when not typing in an input or CodeMirror editor
  React.useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable ||
          target.closest('.cm-editor'))
      ) {
        return;
      }

      const text = e.clipboardData?.getData('text');
      if (!text || !text.trim()) return;

      const kind = detectTextFormat(text);
      if (kind === 'unknown') return;

      e.preventDefault();
      try {
        if (kind === 'csv') {
          setActiveFormat('csv');
          setCsvContent(text);
          setCsvFileName('pasted.csv');
          setSqliteBytes(null);
          setSqliteFileName(null);
          toast.success('Pasted CSV/TSV detected and loaded');
        } else if (kind === 'jsonl') {
          const conv = parseJsonlToJson(text);
          setActiveFormat('json');
          setSqliteBytes(null);
          setSqliteFileName(null);
          setCsvContent(null);
          setCsvFileName(null);
          loadContent(conv.jsonText);
          toast.success(`Pasted JSONL detected (${conv.itemCount ?? 0} items)`);
        } else if (kind === 'yaml') {
          const conv = parseYamlToJson(text);
          setActiveFormat('json');
          setSqliteBytes(null);
          setSqliteFileName(null);
          setCsvContent(null);
          setCsvFileName(null);
          loadContent(conv.jsonText);
          toast.success('Pasted YAML detected and converted to JSON');
        } else {
          setActiveFormat('json');
          setSqliteBytes(null);
          setSqliteFileName(null);
          setCsvContent(null);
          setCsvFileName(null);
          loadContent(text);
          toast.success('Pasted JSON detected and loaded');
        }
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : 'Failed to parse pasted data');
      }
    };

    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [loadContent]);

  // ─── Determine what to show ──────────────────────────────────────────────────

  const showSqliteModule = activeFormat === 'sqlite' && sqliteBytes !== null;
  const showCsvModule = activeFormat === 'csv' && csvContent !== null;
  const showJsonModule = activeFormat === 'json' && rawJson.trim().length > 0;
  const showEmptyState = !showSqliteModule && !showJsonModule && !showCsvModule;

  return (
    <div
      className="flex flex-col h-screen w-screen bg-background text-foreground select-none overflow-hidden"
      onDrop={handleGlobalDrop}
      onDragOver={handleGlobalDragOver}
    >
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.jsonl,.ndjson,.yaml,.yml,.db,.sqlite,.sqlite3,.csv,.tsv,application/json,application/x-sqlite3,text/csv,text/tab-separated-values"
        className="hidden"
        onChange={handleFileInputChange}
      />

      {/* Top Header */}
      <Header
        activeFormat={activeFormat}
        onSelectFormat={handleSelectFormat}
        onOpenHistory={() => setIsHistoryOpen(true)}
        historyCount={history.length}
        onLoadSample={handleHeaderLoadSample}
        currentDataText={rawJson}
        isValidData={parseResult.isValid}
        hasData={!showEmptyState}
        onClearAll={handleClearAll}
      />

      {/* Main Split Body */}
      <main className="flex-1 flex overflow-hidden">
        {showSqliteModule && (
          <SqliteModule
            fileBytes={sqliteBytes}
            fileName={sqliteFileName}
            onCloseFile={handleCloseSqlite}
          />
        )}

        {showCsvModule && (
          <CsvModule
            content={csvContent}
            fileName={csvFileName}
            onCloseFile={handleCloseCsv}
          />
        )}

        {showJsonModule && (
          <JsonModule
            rawJson={rawJson}
            setRawJson={setRawJson}
            parseResult={parseResult}
            format={format}
            minify={minify}
            clear={clear}
            loadSample={handleLoadSampleJson}
            loadContent={loadContent}
            onOpenFilePicker={handleOpenFilePicker}
            onOpenAsTable={handleOpenJsonAsTable}
          />
        )}

        {showEmptyState && (
          <EmptyState
            activeFormat={activeFormat}
            onLoadSampleJson={handleLoadSampleJson}
            onLoadSampleSqlite={handleLoadSampleSqlite}
            onLoadSampleCsv={handleLoadSampleCsv}
            onOpenFilePicker={handleOpenFilePicker}
            onPasteJson={() => {
              setActiveFormat('json');
              loadContent('{\n  \n}');
            }}
          />
        )}
      </main>

      {/* Status Bar (JSON only) */}
      {activeFormat === 'json' && rawJson.trim().length > 0 && (
        <StatusBar parseResult={parseResult} isParsing={isParsing} />
      )}

      {/* History Slide-over (JSON only) */}
      <HistoryPanel
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        history={history}
        onRestore={(content) => {
          setActiveFormat('json');
          loadContent(content);
        }}
        onRemoveItem={removeItem}
        onClearHistory={clearHistory}
      />
    </div>
  );
};

export default App;
