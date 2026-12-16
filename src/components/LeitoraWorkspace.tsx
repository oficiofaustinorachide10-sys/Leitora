import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Clock,
  Columns2,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Info,
  ListTree,
  Lock,
  Maximize2,
  Minimize2,
  Moon,
  Plus,
  RotateCw,
  Search,
  Settings,
  Sun,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ParsedDocument,
  ReaderSettings,
  RecentFileEntry,
  ZoomMode,
} from '../types/reader';
import { isSupportedFile, parseLocalFile } from '../utils/documentParser';
import { createSampleDocuments } from '../utils/sampleDocuments';
import { PdfThumbnailItem, PdfViewport } from './PdfViewport';
import { PWAInstallButton } from './PWAInstallButton';

interface TabViewState {
  page: number;
  zoom: number;
  zoomMode: ZoomMode;
  rotation: number;
}

interface LeitoraWorkspaceProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onBackToPortal: () => void;
}

const RECENT_STORAGE_KEY = 'leitora_office_recent_v1';
const SETTINGS_STORAGE_KEY = 'leitora_office_settings_v1';

const DEFAULT_SETTINGS: ReaderSettings = {
  defaultZoomMode: 'fit-width',
  sidebarOpenByDefault: true,
  showTextLineNumbers: true,
  highContrastReadingPage: true,
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function highlightTextMatches(text: string, query: string): React.ReactNode {
  const q = query.trim();
  if (!q) return text;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = text.split(regex);
  return parts.map((part, idx) =>
    part.toLowerCase() === q.toLowerCase() ? (
      <mark
        key={idx}
        className="rounded-xs bg-amber-300/80 dark:bg-amber-400/35 text-slate-950 dark:text-amber-100 px-0.5"
      >
        {part}
      </mark>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

/**
 * Safely maps sanitized HTML DOM from mammoth (.docx) into React nodes
 * without ever using raw HTML injection.
 */
function renderSafeHtmlNodes(
  htmlString: string,
  searchQuery: string
): React.ReactNode {
  const parser = new DOMParser();
  const parsed = parser.parseFromString(htmlString, 'text/html');

  const convertNode = (node: ChildNode, key: string): React.ReactNode => {
    if (node.nodeType === Node.TEXT_NODE) {
      return highlightTextMatches(node.textContent || '', searchQuery);
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return null;

    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    const children = Array.from(el.childNodes).map((child, idx) =>
      convertNode(child, `${key}-${idx}`)
    );

    switch (tag) {
      case 'h1':
        return <h1 key={key}>{children}</h1>;
      case 'h2':
        return <h2 key={key}>{children}</h2>;
      case 'h3':
        return <h3 key={key}>{children}</h3>;
      case 'h4':
        return <h4 key={key}>{children}</h4>;
      case 'p':
        return <p key={key}>{children}</p>;
      case 'strong':
      case 'b':
        return <strong key={key}>{children}</strong>;
      case 'em':
      case 'i':
        return <em key={key}>{children}</em>;
      case 'u':
        return <u key={key}>{children}</u>;
      case 'ul':
        return <ul key={key}>{children}</ul>;
      case 'ol':
        return <ol key={key}>{children}</ol>;
      case 'li':
        return <li key={key}>{children}</li>;
      case 'blockquote':
        return (
          <blockquote
            key={key}
            className="my-3 border-slate-300 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-800/50 rounded-md px-4 py-2 italic"
          >
            {children}
          </blockquote>
        );
      case 'table':
        return <table key={key}>{children}</table>;
      case 'thead':
        return <thead key={key}>{children}</thead>;
      case 'tbody':
        return <tbody key={key}>{children}</tbody>;
      case 'tr':
        return <tr key={key}>{children}</tr>;
      case 'th':
        return <th key={key}>{children}</th>;
      case 'td':
        return <td key={key}>{children}</td>;
      case 'br':
        return <br key={key} />;
      case 'div':
        return (
          <div key={key} className={el.className || undefined}>
            {children}
          </div>
        );
      default:
        return <span key={key}>{children}</span>;
    }
  };

  return Array.from(parsed.body.childNodes).map((node, i) =>
    convertNode(node, `root-${i}`)
  );
}

export const LeitoraWorkspace: React.FC<LeitoraWorkspaceProps> = ({
  theme,
  onToggleTheme,
  onBackToPortal,
}) => {
  const [settings, setSettings] = useState<ReaderSettings>(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (saved) return { ...DEFAULT_SETTINGS, ...JSON.parse(saved) };
    } catch {
      // ignore storage errors
    }
    return DEFAULT_SETTINGS;
  });

  const [documents, setDocuments] = useState<ParsedDocument[]>(() =>
    createSampleDocuments()
  );
  const [activeDocId, setActiveDocId] = useState<string>(
    'sample-pdf-monografia'
  );
  const [tabStates, setTabStates] = useState<Record<string, TabViewState>>({});
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(
    settings.sidebarOpenByDefault
  );
  const [sidebarSection, setSidebarSection] = useState<
    'thumbnails' | 'outline' | 'info' | 'history'
  >('thumbnails');

  const [recentFiles, setRecentFiles] = useState<RecentFileEntry[]>(() => {
    try {
      const saved = localStorage.getItem(RECENT_STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return createSampleDocuments().map((d) => ({
      id: d.id,
      name: d.name,
      formatLabel: d.formatLabel,
      sizeBytes: d.sizeBytes,
      openedAt: d.lastModified,
      isSample: true,
    }));
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [viewportDims, setViewportDims] = useState({ width: 900, height: 700 });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const viewportContainerRef = useRef<HTMLDivElement | null>(null);

  const activeDoc = useMemo(
    () => documents.find((d) => d.id === activeDocId) || documents[0] || null,
    [documents, activeDocId]
  );

  const activeViewState: TabViewState = useMemo(() => {
    if (!activeDoc) {
      return { page: 1, zoom: 1, zoomMode: settings.defaultZoomMode, rotation: 0 };
    }
    return (
      tabStates[activeDoc.id] || {
        page: 1,
        zoom: 1,
        zoomMode: settings.defaultZoomMode,
        rotation: 0,
      }
    );
  }, [activeDoc, tabStates, settings.defaultZoomMode]);

  const updateActiveViewState = useCallback(
    (updater: (prev: TabViewState) => TabViewState) => {
      if (!activeDoc) return;
      setTabStates((prev) => {
        const current = prev[activeDoc.id] || {
          page: 1,
          zoom: 1,
          zoomMode: settings.defaultZoomMode,
          rotation: 0,
        };
        return { ...prev, [activeDoc.id]: updater(current) };
      });
    },
    [activeDoc, settings.defaultZoomMode]
  );

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  useEffect(() => {
    const el = viewportContainerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setViewportDims({
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        });
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const showNotice = useCallback((msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => {
      setStatusNotice((curr) => (curr === msg ? null : curr));
    }, 4000);
  }, []);

  const recordRecent = useCallback((doc: ParsedDocument) => {
    setRecentFiles((prev) => {
      const filtered = prev.filter((item) => item.name !== doc.name);
      const next: RecentFileEntry[] = [
        {
          id: doc.id,
          name: doc.name,
          formatLabel: doc.formatLabel,
          sizeBytes: doc.sizeBytes,
          openedAt: Date.now(),
          isSample: doc.isSample,
        },
        ...filtered,
      ].slice(0, 20);
      try {
        localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const handleOpenFilesList = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;

      const supported = files.filter((f) => isSupportedFile(f.name));
      const unsupportedCount = files.length - supported.length;

      if (supported.length === 0) {
        showNotice(
          'Nenhum formato suportado seleccionado. Use PDF, DOC, DOCX, TXT, RTF, PPT, PPTX ou Imagens.'
        );
        return;
      }

      setLoadingFiles(true);
      const opened: ParsedDocument[] = [];
      for (const file of supported.slice(0, 20)) {
        try {
          const parsed = await parseLocalFile(file);
          opened.push(parsed);
          recordRecent(parsed);
        } catch (err) {
          showNotice(
            err instanceof Error ? err.message : `Falha ao abrir ${file.name}.`
          );
        }
      }

      if (opened.length > 0) {
        setDocuments((prev) => [...prev, ...opened]);
        setActiveDocId(opened[opened.length - 1].id);
        setSearchQuery('');
        showNotice(
          opened.length === 1
            ? `Aberto em modo somente leitura: ${opened[0].name}`
            : `${opened.length} ficheiros abertos em novos separadores.`
        );
      }

      if (unsupportedCount > 0) {
        showNotice(
          `${unsupportedCount} ficheiro(s) ignorado(s) por formato não suportado.`
        );
      }
      setLoadingFiles(false);
    },
    [recordRecent, showNotice]
  );

  const handleCloseTab = (docId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setDocuments((prev) => {
      const target = prev.find((d) => d.id === docId);
      if (target?.imageUrl) {
        URL.revokeObjectURL(target.imageUrl);
      }
      const next = prev.filter((d) => d.id !== docId);
      if (activeDocId === docId) {
        const idx = prev.findIndex((d) => d.id === docId);
        const fallback = next[Math.max(0, idx - 1)] || next[0] || null;
        setActiveDocId(fallback ? fallback.id : '');
      }
      return next;
    });
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      showNotice('Ecrã inteiro não disponível neste navegador.');
    }
  };

  // Search matching across active document
  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !activeDoc) return [];
    const results: { page: number; snippet: string }[] = [];

    if (activeDoc.category === 'pdf' && activeDoc.pdfPageTexts) {
      activeDoc.pdfPageTexts.forEach((text, idx) => {
        const lower = text.toLowerCase();
        let pos = lower.indexOf(q);
        while (pos !== -1) {
          const start = Math.max(0, pos - 24);
          const end = Math.min(text.length, pos + q.length + 36);
          results.push({
            page: idx + 1,
            snippet: text.slice(start, end),
          });
          pos = lower.indexOf(q, pos + q.length);
        }
      });
    } else if (activeDoc.category === 'powerpoint' && activeDoc.slides) {
      activeDoc.slides.forEach((slide) => {
        const combined = `${slide.title} ${slide.paragraphs.join(' ')}`;
        const lower = combined.toLowerCase();
        let pos = lower.indexOf(q);
        while (pos !== -1) {
          results.push({
            page: slide.index,
            snippet: combined.slice(Math.max(0, pos - 20), pos + q.length + 30),
          });
          pos = lower.indexOf(q, pos + q.length);
        }
      });
    } else if (activeDoc.plainText) {
      const lower = activeDoc.plainText.toLowerCase();
      let pos = lower.indexOf(q);
      while (pos !== -1) {
        results.push({
          page: 1,
          snippet: activeDoc.plainText.slice(Math.max(0, pos - 20), pos + q.length + 30),
        });
        pos = lower.indexOf(q, pos + q.length);
      }
    }

    return results;
  }, [searchQuery, activeDoc]);

  useEffect(() => {
    setActiveMatchIdx(0);
    if (searchMatches.length > 0 && activeDoc) {
      updateActiveViewState((s) => ({ ...s, page: searchMatches[0].page }));
    }
  }, [searchQuery, activeDoc?.id]);

  const jumpToMatch = (direction: 1 | -1) => {
    if (searchMatches.length === 0) return;
    const nextIdx =
      (activeMatchIdx + direction + searchMatches.length) % searchMatches.length;
    setActiveMatchIdx(nextIdx);
    const targetPage = searchMatches[nextIdx].page;
    updateActiveViewState((s) => ({ ...s, page: targetPage }));
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA';

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        fileInputRef.current?.click();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setSidebarOpen((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'F11') {
        e.preventDefault();
        toggleFullscreen();
      } else if (!isInput && activeDoc) {
        if (e.key === 'ArrowRight' || e.key === 'PageDown') {
          e.preventDefault();
          updateActiveViewState((s) => ({
            ...s,
            page: Math.min(activeDoc.totalPages, s.page + 1),
          }));
        } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
          e.preventDefault();
          updateActiveViewState((s) => ({
            ...s,
            page: Math.max(1, s.page - 1),
          }));
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDoc, updateActiveViewState]);

  const getCategoryIcon = (category: ParsedDocument['category']) => {
    switch (category) {
      case 'pdf':
        return <FileText className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />;
      case 'word':
        return <BookOpen className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />;
      case 'powerpoint':
        return <FileSpreadsheet className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />;
      case 'image':
        return <FileImage className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />;
      default:
        return <FileCode2 className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400 shrink-0" />;
    }
  };

  const renderDocumentContent = () => {
    if (!activeDoc) {
      return (
        <div className="flex flex-col items-center justify-center text-center max-w-md mx-auto py-20 px-6">
          <div className="w-14 h-14 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-center mb-4">
            <Upload className="w-6 h-6 text-sky-600 dark:text-sky-400" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Nenhum documento aberto
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Arraste e largue ficheiros PDF, Word, PowerPoint, Texto ou Imagens nesta área, ou utilize os botões no cabeçalho.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="rounded-lg bg-sky-600 hover:bg-sky-700 px-4 py-2 text-sm font-semibold text-white cursor-pointer"
            >
              Abrir Ficheiros
            </button>
            <button
              type="button"
              onClick={() => {
                const samples = createSampleDocuments();
                setDocuments(samples);
                setActiveDocId(samples[0].id);
              }}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-sm font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Carregar Documentos de Exemplo
            </button>
          </div>
        </div>
      );
    }

    if (activeDoc.category === 'pdf' && activeDoc.pdfBytes) {
      return (
        <PdfViewport
          pdfBytes={activeDoc.pdfBytes}
          currentPage={activeViewState.page}
          zoom={activeViewState.zoom}
          zoomMode={activeViewState.zoomMode}
          rotation={activeViewState.rotation}
          containerWidth={viewportDims.width}
          containerHeight={viewportDims.height}
        />
      );
    }

    if (activeDoc.category === 'word' && activeDoc.htmlContent) {
      const pageWidth =
        activeViewState.zoomMode === 'fit-width'
          ? '100%'
          : `${Math.round(780 * activeViewState.zoom)}px`;
      return (
        <article
          style={{
            width: pageWidth,
            maxWidth: activeViewState.zoomMode === 'fit-width' ? '920px' : 'none',
            transform: `rotate(${activeViewState.rotation}deg)`,
          }}
          className={`leitora-prose mx-auto rounded-md border p-8 sm:p-12 shadow-lg transition-transform ${
            settings.highContrastReadingPage && theme === 'dark'
              ? 'border-slate-800 bg-slate-900 text-slate-100'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
          }`}
        >
          {renderSafeHtmlNodes(activeDoc.htmlContent, searchQuery)}
        </article>
      );
    }

    if (activeDoc.category === 'powerpoint' && activeDoc.slides) {
      const slide =
        activeDoc.slides[Math.max(0, activeViewState.page - 1)] ||
        activeDoc.slides[0];
      const slideWidth =
        activeViewState.zoomMode === 'fit-width'
          ? 'min(960px, 100%)'
          : `${Math.round(840 * activeViewState.zoom)}px`;

      return (
        <div
          style={{
            width: slideWidth,
            transform: `rotate(${activeViewState.rotation}deg)`,
          }}
          className="mx-auto space-y-4 transition-transform"
        >
          <div className="aspect-video w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-8 sm:p-12 shadow-xl flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 pb-3 mb-6">
                <span>{activeDoc.name}</span>
                <span className="tabular-nums">
                  Diapositivo {slide.index} de {activeDoc.slides.length}
                </span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-50 leading-tight mb-6">
                {highlightTextMatches(slide.title, searchQuery)}
              </h2>
              <ul className="space-y-3.5 text-base sm:text-lg text-slate-700 dark:text-slate-200 list-disc pl-6">
                {slide.paragraphs.map((para, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {highlightTextMatches(para, searchQuery)}
                  </li>
                ))}
              </ul>
            </div>
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-400">
              <span>LEITORA OFFICE · Apresentação Somente Leitura</span>
              <span className="tabular-nums">Slide {slide.index}</span>
            </div>
          </div>

          {slide.notes && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 py-4 text-sm text-slate-600 dark:text-slate-300">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                Notas do diapositivo:{' '}
              </span>
              {highlightTextMatches(slide.notes, searchQuery)}
            </div>
          )}
        </div>
      );
    }

    if (activeDoc.category === 'text') {
      const lines = (activeDoc.plainText || '').split(/\r?\n/);
      return (
        <div
          style={{
            width:
              activeViewState.zoomMode === 'fit-width'
                ? 'min(920px, 100%)'
                : `${Math.round(780 * activeViewState.zoom)}px`,
            fontSize: `${Math.round(14 * activeViewState.zoom)}px`,
            transform: `rotate(${activeViewState.rotation}deg)`,
          }}
          className="mx-auto rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-lg font-mono text-slate-800 dark:text-slate-200"
        >
          {lines.map((line, i) => (
            <div key={i} className="flex gap-4 leading-relaxed hover:bg-slate-50 dark:hover:bg-slate-800/40 px-1 rounded-xs">
              {settings.showTextLineNumbers && (
                <span className="w-10 shrink-0 select-none text-right text-xs text-slate-400 dark:text-slate-600 tabular-nums pt-0.5">
                  {i + 1}
                </span>
              )}
              <span className="whitespace-pre-wrap break-words flex-1">
                {line ? highlightTextMatches(line, searchQuery) : '\u00A0'}
              </span>
            </div>
          ))}
        </div>
      );
    }

    if (activeDoc.category === 'image' && activeDoc.imageUrl) {
      return (
        <div className="flex items-center justify-center min-h-[400px]">
          <img
            src={activeDoc.imageUrl}
            alt={activeDoc.name}
            referrerPolicy="no-referrer"
            style={{
              transform: `rotate(${activeViewState.rotation}deg) scale(${
                activeViewState.zoomMode === 'custom' ? activeViewState.zoom : 1
              })`,
              maxWidth:
                activeViewState.zoomMode === 'fit-width' ||
                activeViewState.zoomMode === 'fit-page'
                  ? '100%'
                  : 'none',
              maxHeight:
                activeViewState.zoomMode === 'fit-page'
                  ? 'calc(100vh - 210px)'
                  : 'none',
            }}
            className="rounded-md shadow-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 object-contain transition-transform"
          />
        </div>
      );
    }

    return null;
  };

  return (
    <div
      className="flex h-screen w-full flex-col overflow-hidden bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 select-text"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node)) return;
        setIsDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files?.length) {
          handleOpenFilesList(e.dataTransfer.files);
        }
      }}
    >
      {/* Hidden File & Folder Pickers */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,.doc,.docx,.txt,.rtf,.ppt,.pptx,.jpg,.jpeg,.png,.bmp,.gif,.webp,.tiff"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) handleOpenFilesList(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        webkitdirectory=""
        className="hidden"
        onChange={(e) => {
          if (e.target.files) handleOpenFilesList(e.target.files);
          e.target.value = '';
        }}
      />

      {/* A. Cabeçalho Corporativo do Aplicativo */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 sm:px-4">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackToPortal}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            title="Voltar ao Portal de Download"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Portal</span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <img src="./icon.svg" alt="LEITORA OFFICE" className="w-7 h-7 rounded-md" />
            <span className="font-display text-sm sm:text-base font-bold tracking-tight whitespace-nowrap">
              LEITORA OFFICE
            </span>
          </div>

          <div className="h-5 w-px bg-slate-200 dark:bg-slate-800 hidden md:block" />

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Abrir Ficheiros</span>
            </button>
            <button
              type="button"
              onClick={() => folderInputRef.current?.click()}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>Abrir Pasta</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden lg:flex">
            <PWAInstallButton variant="secondary" className="py-1.5! px-3! text-xs!" />
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            title="Alternar Modo Claro / Escuro"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden md:inline">Modo Claro</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-slate-700" />
                <span className="hidden md:inline">Modo Escuro</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowSettingsModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            title="Definições"
          >
            <Settings className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Definições</span>
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            title="Ecrã Inteiro (F11)"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </header>

      {/* B. Barra de Separadores (Tabs) */}
      <div className="flex h-10 shrink-0 items-center gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 px-2">
        {documents.map((doc) => {
          const isActive = doc.id === activeDoc?.id;
          return (
            <div
              key={doc.id}
              onClick={() => {
                setActiveDocId(doc.id);
                setSearchQuery('');
              }}
              role="tab"
              aria-selected={isActive}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setActiveDocId(doc.id);
                }
              }}
              className={`group flex h-8 max-w-[230px] shrink-0 items-center gap-2 rounded-md border px-2.5 text-xs transition-colors cursor-pointer ${
                isActive
                  ? 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 font-semibold shadow-2xs'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {getCategoryIcon(doc.category)}
              <span className="font-mono text-[10px] tracking-tight text-slate-500 dark:text-slate-400 shrink-0">
                {doc.formatLabel}
              </span>
              <span className="truncate">{doc.name}</span>
              <button
                type="button"
                onClick={(e) => handleCloseTab(doc.id, e)}
                className="ml-1 rounded-xs p-0.5 text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                aria-label={`Fechar ${doc.name}`}
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          );
        })}

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="ml-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
          title="Abrir novo separador (Ctrl+O)"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* Barra de Ferramentas de Leitura (Somente Leitura) */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 shrink-0">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              sidebarOpen
                ? 'border-sky-600/40 bg-sky-600/10 text-sky-700 dark:text-sky-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            title="Mostrar/Ocultar Painel Lateral (Ctrl+B)"
          >
            <Columns2 className="w-3.5 h-3.5" />
            <span>Painel</span>
          </button>

          {activeDoc && (
            <>
              <div className="h-4 w-px bg-slate-200 dark:bg-slate-800 mx-1" />
              <button
                type="button"
                disabled={activeViewState.page <= 1}
                onClick={() =>
                  updateActiveViewState((s) => ({
                    ...s,
                    page: Math.max(1, s.page - 1),
                  }))
                }
                className="rounded-md p-1 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                title="Página Anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap px-1">
                {activeViewState.page} / {activeDoc.totalPages}
              </span>
              <button
                type="button"
                disabled={activeViewState.page >= activeDoc.totalPages}
                onClick={() =>
                  updateActiveViewState((s) => ({
                    ...s,
                    page: Math.min(activeDoc.totalPages, s.page + 1),
                  }))
                }
                className="rounded-md p-1 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                title="Próxima Página"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          )}
        </div>

        {/* Zoom, Fit, Rotate */}
        {activeDoc && (
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() =>
                updateActiveViewState((s) => ({
                  ...s,
                  zoomMode: 'custom',
                  zoom: Math.max(0.4, Number((s.zoom - 0.15).toFixed(2))),
                }))
              }
              className="rounded-md border border-slate-200 dark:border-slate-700 p-1 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="Diminuir Zoom"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="w-12 text-center text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
              {activeViewState.zoomMode === 'fit-width'
                ? 'Larg.'
                : activeViewState.zoomMode === 'fit-page'
                ? 'Pág.'
                : `${Math.round(activeViewState.zoom * 100)}%`}
            </span>
            <button
              type="button"
              onClick={() =>
                updateActiveViewState((s) => ({
                  ...s,
                  zoomMode: 'custom',
                  zoom: Math.min(2.5, Number((s.zoom + 0.15).toFixed(2))),
                }))
              }
              className="rounded-md border border-slate-200 dark:border-slate-700 p-1 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="Aumentar Zoom"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() =>
                updateActiveViewState((s) => ({ ...s, zoomMode: 'fit-width' }))
              }
              className={`hidden md:inline-flex rounded-md border px-2 py-1 text-xs font-medium whitespace-nowrap cursor-pointer ${
                activeViewState.zoomMode === 'fit-width'
                  ? 'border-sky-600/40 bg-sky-600/10 text-sky-700 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Ajustar à largura
            </button>
            <button
              type="button"
              onClick={() =>
                updateActiveViewState((s) => ({ ...s, zoomMode: 'fit-page' }))
              }
              className={`hidden lg:inline-flex rounded-md border px-2 py-1 text-xs font-medium whitespace-nowrap cursor-pointer ${
                activeViewState.zoomMode === 'fit-page'
                  ? 'border-sky-600/40 bg-sky-600/10 text-sky-700 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Ajustar à página
            </button>
            <button
              type="button"
              onClick={() =>
                updateActiveViewState((s) => ({
                  ...s,
                  rotation: (s.rotation + 90) % 360,
                }))
              }
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="Rodar 90°"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Rodar</span>
            </button>
          </div>
        )}

        {/* Search & Read-only lock */}
        <div className="flex items-center gap-2">
          {activeDoc && activeDoc.category !== 'image' && (
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Pesquisar..."
                className="w-32 sm:w-44 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-8 pr-2 py-1 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-sky-600"
              />
              {searchQuery.trim() && (
                <div className="ml-1.5 flex items-center gap-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  <span>
                    {searchMatches.length > 0
                      ? `${activeMatchIdx + 1}/${searchMatches.length}`
                      : '0'}
                  </span>
                  {searchMatches.length > 1 && (
                    <button
                      type="button"
                      onClick={() => jumpToMatch(1)}
                      className="rounded-xs border border-slate-300 dark:border-slate-700 px-1 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      title="Próxima correspondência"
                    >
                      ↓
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          <div
            className="hidden md:flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 pl-2 border-l border-slate-200 dark:border-slate-800 whitespace-nowrap"
            title="Aplicação estritamente de leitura — edição desactivada"
          >
            <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Leitura Protegida</span>
          </div>
        </div>
      </div>

      {/* Área Principal: Painel Lateral Recolhível + Viewport */}
      <div className="relative flex flex-1 overflow-hidden">
        {/* C. Painel Lateral Recolhível */}
        {sidebarOpen && (
          <aside className="w-64 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col overflow-hidden z-20">
            <div className="grid grid-cols-4 border-b border-slate-200 dark:border-slate-800 p-1 gap-1 bg-slate-50 dark:bg-slate-950/40">
              <button
                type="button"
                onClick={() => setSidebarSection('thumbnails')}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-md py-1.5 text-[10px] font-medium cursor-pointer ${
                  sidebarSection === 'thumbnails'
                    ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Columns2 className="w-3.5 h-3.5" />
                <span>Páginas</span>
              </button>
              <button
                type="button"
                onClick={() => setSidebarSection('outline')}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-md py-1.5 text-[10px] font-medium cursor-pointer ${
                  sidebarSection === 'outline'
                    ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <ListTree className="w-3.5 h-3.5" />
                <span>Índice</span>
              </button>
              <button
                type="button"
                onClick={() => setSidebarSection('info')}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-md py-1.5 text-[10px] font-medium cursor-pointer ${
                  sidebarSection === 'info'
                    ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Info className="w-3.5 h-3.5" />
                <span>Ficheiro</span>
              </button>
              <button
                type="button"
                onClick={() => setSidebarSection('history')}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-md py-1.5 text-[10px] font-medium cursor-pointer ${
                  sidebarSection === 'history'
                    ? 'bg-white dark:bg-slate-800 text-sky-700 dark:text-sky-300 shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Recentes</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {sidebarSection === 'thumbnails' && activeDoc && (
                <>
                  {activeDoc.category === 'pdf' && activeDoc.pdfBytes ? (
                    Array.from(
                      { length: Math.min(activeDoc.totalPages, 50) },
                      (_, i) => i + 1
                    ).map((pageNum) => (
                      <PdfThumbnailItem
                        key={`${activeDoc.id}-thumb-${pageNum}`}
                        pdfBytes={activeDoc.pdfBytes!}
                        pageNumber={pageNum}
                        active={activeViewState.page === pageNum}
                        onSelect={(p) =>
                          updateActiveViewState((s) => ({ ...s, page: p }))
                        }
                      />
                    ))
                  ) : activeDoc.category === 'powerpoint' && activeDoc.slides ? (
                    activeDoc.slides.map((s) => (
                      <button
                        key={s.index}
                        type="button"
                        onClick={() =>
                          updateActiveViewState((prev) => ({
                            ...prev,
                            page: s.index,
                          }))
                        }
                        className={`w-full text-left rounded-lg border p-2.5 transition-colors cursor-pointer ${
                          activeViewState.page === s.index
                            ? 'border-sky-600 bg-sky-600/10 dark:bg-sky-500/15'
                            : 'border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                          Diapositivo {s.index}
                        </div>
                        <div className="mt-1 text-xs font-semibold text-slate-900 dark:text-slate-100 line-clamp-2">
                          {s.title}
                        </div>
                      </button>
                    ))
                  ) : (
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 text-xs text-slate-600 dark:text-slate-400">
                      <p className="font-semibold text-slate-900 dark:text-slate-200">
                        Vista Contínua ({activeDoc.formatLabel})
                      </p>
                      <p className="mt-1">
                        Este formato é apresentado em fluxo contínuo de leitura protegida.
                      </p>
                    </div>
                  )}
                </>
              )}

              {sidebarSection === 'outline' && activeDoc && (
                <div className="space-y-1">
                  {activeDoc.outline.map((item, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() =>
                        updateActiveViewState((s) => ({ ...s, page: item.page }))
                      }
                      style={{ paddingLeft: `${(item.level - 1) * 12 + 8}px` }}
                      className="w-full flex items-center justify-between gap-2 rounded-md py-1.5 pr-2 text-left text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <span className="truncate">{item.title}</span>
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                        {item.page}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {sidebarSection === 'info' && activeDoc && (
                <dl className="space-y-3 text-xs">
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Nome do ficheiro</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100 break-all">
                      {activeDoc.name}
                    </dd>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">Formato</dt>
                      <dd className="mt-0.5 font-mono font-medium">{activeDoc.formatLabel}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">Tamanho</dt>
                      <dd className="mt-0.5 font-mono tabular-nums">
                        {formatBytes(activeDoc.sizeBytes)}
                      </dd>
                    </div>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Motor de Leitura</dt>
                    <dd className="mt-0.5 font-medium text-slate-800 dark:text-slate-200">
                      {activeDoc.engineLabel}
                    </dd>
                  </div>
                  {activeDoc.imageDimensions && (
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">Dimensões</dt>
                      <dd className="mt-0.5 font-mono tabular-nums">
                        {activeDoc.imageDimensions.width} × {activeDoc.imageDimensions.height} px
                      </dd>
                    </div>
                  )}
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                    <dt className="text-slate-500 dark:text-slate-400">Permissões</dt>
                    <dd className="mt-1 inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
                      <Lock className="w-3.5 h-3.5" />
                      Somente Leitura (Edição bloqueada)
                    </dd>
                  </div>
                </dl>
              )}

              {sidebarSection === 'history' && (
                <div className="space-y-1.5">
                  {recentFiles.map((entry) => (
                    <button
                      key={`${entry.id}-${entry.openedAt}`}
                      type="button"
                      onClick={() => {
                        const existing = documents.find((d) => d.name === entry.name);
                        if (existing) {
                          setActiveDocId(existing.id);
                        } else if (entry.isSample) {
                          const sample = createSampleDocuments().find(
                            (d) => d.name === entry.name
                          );
                          if (sample) {
                            setDocuments((prev) => [...prev, sample]);
                            setActiveDocId(sample.id);
                          }
                        } else {
                          showNotice(
                            `Para reabrir "${entry.name}", seleccione o ficheiro novamente no dispositivo.`
                          );
                          fileInputRef.current?.click();
                        }
                      }}
                      className="w-full text-left rounded-md border border-slate-200 dark:border-slate-800 p-2 hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                    >
                      <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                        {entry.name}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        <span>{entry.formatLabel}</span>
                        <span>·</span>
                        <span>{formatBytes(entry.sizeBytes)}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </aside>
        )}

        {/* D. Área de Leitura Central */}
        <main
          ref={viewportContainerRef}
          className="relative flex-1 overflow-auto bg-slate-200/70 dark:bg-slate-950 p-4 sm:p-8"
        >
          {loadingFiles && (
            <div className="mb-4 rounded-lg border border-sky-600/30 bg-sky-600/10 px-4 py-2 text-xs font-medium text-sky-800 dark:text-sky-200">
              A carregar e descodificar documento localmente...
            </div>
          )}

          {statusNotice && (
            <div className="fixed bottom-4 right-4 z-40 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-xs font-medium text-slate-800 dark:text-slate-100 shadow-lg">
              {statusNotice}
            </div>
          )}

          <div className="flex justify-center min-h-full">{renderDocumentContent()}</div>

          {isDragging && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-sky-950/75 backdrop-blur-xs border-2 border-dashed border-sky-400 m-3 rounded-xl text-white pointer-events-none">
              <Upload className="w-10 h-10 mb-3 text-sky-300" />
              <p className="text-lg font-bold">Largue os ficheiros para abrir em novos separadores</p>
              <p className="mt-1 text-xs text-sky-200">
                PDF, DOC, DOCX, TXT, RTF, PPT, PPTX e Imagens · Processamento 100% local
              </p>
            </div>
          )}
        </main>
      </div>

      {/* Modal de Definições & Atalhos */}
      {showSettingsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-title"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h2 id="settings-title" className="text-lg font-bold">
                Definições do LEITORA OFFICE
              </h2>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4 text-sm">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="font-semibold">Modo Visual</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Alternar entre interface clara e escura confortável
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {theme === 'dark' ? 'Modo Escuro Activo' : 'Modo Claro Activo'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="font-semibold">Ajuste de Zoom Inicial</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Comportamento padrão ao abrir novos documentos
                  </div>
                </div>
                <select
                  value={settings.defaultZoomMode}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      defaultZoomMode: e.target.value as ZoomMode,
                    }))
                  }
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium"
                >
                  <option value="fit-width">Ajustar à largura</option>
                  <option value="fit-page">Ajustar à página</option>
                  <option value="custom">100% Original</option>
                </select>
              </div>

              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <div>
                  <div className="font-semibold">Mostrar números de linha em TXT / RTF</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Facilita a leitura de logs e textos técnicos
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.showTextLineNumbers}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      showTextLineNumbers: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-sky-600"
                />
              </label>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                <div className="font-semibold mb-2 text-xs text-slate-500 dark:text-slate-400">
                  Atalhos de Teclado
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="flex justify-between rounded-md bg-slate-100 dark:bg-slate-800 px-2.5 py-1.5">
                    <span>Abrir ficheiros</span>
                    <kbd className="font-mono font-semibold">Ctrl+O</kbd>
                  </div>
                  <div className="flex justify-between rounded-md bg-slate-100 dark:bg-slate-800 px-2.5 py-1.5">
                    <span>Painel lateral</span>
                    <kbd className="font-mono font-semibold">Ctrl+B</kbd>
                  </div>
                  <div className="flex justify-between rounded-md bg-slate-100 dark:bg-slate-800 px-2.5 py-1.5">
                    <span>Pesquisar texto</span>
                    <kbd className="font-mono font-semibold">Ctrl+F</kbd>
                  </div>
                  <div className="flex justify-between rounded-md bg-slate-100 dark:bg-slate-800 px-2.5 py-1.5">
                    <span>Ecrã inteiro</span>
                    <kbd className="font-mono font-semibold">F11</kbd>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="rounded-lg bg-sky-600 hover:bg-sky-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Concluir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
