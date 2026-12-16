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
  scrollTop: number;
  scrollLeft: number;
}

interface LeitoraWorkspaceProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onBackToPortal: () => void;
}

const RECENT_STORAGE_KEY = 'leitora_office_recent_v1';
const SETTINGS_STORAGE_KEY = 'leitora_office_settings_v2';

const DEFAULT_SETTINGS: ReaderSettings = {
  defaultZoomMode: 'fit-width',
  sidebarOpenByDefault: true,
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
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
  const [scrollTrigger, setScrollTrigger] = useState<{
    page: number;
    nonce: number;
  } | null>(null);
  const [pageInput, setPageInput] = useState<string>('1');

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

  const [isDragging, setIsDragging] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [viewportDims, setViewportDims] = useState({ width: 900, height: 700 });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const viewportContainerRef = useRef<HTMLDivElement | null>(null);

  const activeDoc = useMemo(
    () => documents.find((d) => d.id === activeDocId) || documents[0] || null,
    [documents, activeDocId]
  );

  const makeDefaultTabState = useCallback(
    (): TabViewState => ({
      page: 1,
      zoom: 1,
      zoomMode: settings.defaultZoomMode,
      rotation: 0,
      scrollTop: 0,
      scrollLeft: 0,
    }),
    [settings.defaultZoomMode]
  );

  const activeViewState: TabViewState = useMemo(() => {
    if (!activeDoc) return makeDefaultTabState();
    return tabStates[activeDoc.id] || makeDefaultTabState();
  }, [activeDoc, tabStates, makeDefaultTabState]);

  useEffect(() => {
    setPageInput(String(activeViewState.page));
  }, [activeViewState.page, activeDoc?.id]);

  const updateTabStateById = useCallback(
    (docId: string, updater: (prev: TabViewState) => TabViewState) => {
      setTabStates((prev) => {
        const current = prev[docId] || makeDefaultTabState();
        return { ...prev, [docId]: updater(current) };
      });
    },
    [makeDefaultTabState]
  );

  const updateActiveViewState = useCallback(
    (updater: (prev: TabViewState) => TabViewState) => {
      if (!activeDoc) return;
      updateTabStateById(activeDoc.id, updater);
    },
    [activeDoc, updateTabStateById]
  );

  // Save current tab scroll before switching and restore target tab scroll after render
  const switchToTab = useCallback(
    (nextDocId: string) => {
      if (activeDoc && viewportContainerRef.current) {
        const currentScrollTop = viewportContainerRef.current.scrollTop;
        const currentScrollLeft = viewportContainerRef.current.scrollLeft;
        updateTabStateById(activeDoc.id, (s) => ({
          ...s,
          scrollTop: currentScrollTop,
          scrollLeft: currentScrollLeft,
        }));
      }

      setScrollTrigger(null);
      setActiveDocId(nextDocId);

      const targetState = tabStates[nextDocId];
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (viewportContainerRef.current) {
            viewportContainerRef.current.scrollTop = targetState?.scrollTop ?? 0;
            viewportContainerRef.current.scrollLeft = targetState?.scrollLeft ?? 0;
          }
        });
      });
    },
    [activeDoc, tabStates, updateTabStateById]
  );

  // Persist active scroll position per tab
  const handleViewportScroll = useCallback(() => {
    if (!activeDoc || !viewportContainerRef.current) return;
    const { scrollTop, scrollLeft } = viewportContainerRef.current;
    updateTabStateById(activeDoc.id, (s) =>
      s.scrollTop === scrollTop && s.scrollLeft === scrollLeft
        ? s
        : { ...s, scrollTop, scrollLeft }
    );
  }, [activeDoc, updateTabStateById]);

  const handleVisiblePageChange = useCallback(
    (page: number) => {
      if (!activeDoc) return;
      updateTabStateById(activeDoc.id, (s) =>
        s.page === page ? s : { ...s, page }
      );
    },
    [activeDoc, updateTabStateById]
  );

  const jumpToPage = useCallback(
    (targetPage: number) => {
      if (!activeDoc) return;
      const safePage = Math.max(1, Math.min(activeDoc.totalPages, targetPage));
      updateActiveViewState((s) => ({ ...s, page: safePage }));
      setScrollTrigger({ page: safePage, nonce: Date.now() });
    },
    [activeDoc, updateActiveViewState]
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
        if (activeDoc && viewportContainerRef.current) {
          const { scrollTop, scrollLeft } = viewportContainerRef.current;
          updateTabStateById(activeDoc.id, (s) => ({
            ...s,
            scrollTop,
            scrollLeft,
          }));
        }

        setDocuments((prev) => [...prev, ...opened]);
        const targetId = opened[opened.length - 1].id;
        setActiveDocId(targetId);
        setScrollTrigger(null);
        requestAnimationFrame(() => {
          if (viewportContainerRef.current) {
            viewportContainerRef.current.scrollTop = 0;
            viewportContainerRef.current.scrollLeft = 0;
          }
        });

        showNotice(
          opened.length === 1
            ? `Aberto com fidelidade visual 1:1: ${opened[0].name}`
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
    [activeDoc, recordRecent, showNotice, updateTabStateById]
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
    setTabStates((prev) => {
      const copy = { ...prev };
      delete copy[docId];
      return copy;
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
      } else if (e.key === 'F11') {
        e.preventDefault();
        toggleFullscreen();
      } else if (!isInput && activeDoc) {
        if (e.key === 'ArrowRight' || e.key === 'PageDown') {
          e.preventDefault();
          jumpToPage(activeViewState.page + 1);
        } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
          e.preventDefault();
          jumpToPage(activeViewState.page - 1);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDoc, activeViewState.page, jumpToPage]);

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
            Arraste e largue ficheiros PDF, Word, PowerPoint, Texto ou Imagens nesta área para visualização fiel 1:1.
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

    if (activeDoc.pdfBytes) {
      return (
        <PdfViewport
          docId={activeDoc.id}
          pdfBytes={activeDoc.pdfBytes}
          zoom={activeViewState.zoom}
          zoomMode={activeViewState.zoomMode}
          rotation={activeViewState.rotation}
          containerWidth={viewportDims.width}
          containerHeight={viewportDims.height}
          scrollTrigger={scrollTrigger}
          scrollRootRef={viewportContainerRef}
          onVisiblePageChange={handleVisiblePageChange}
        />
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
      className="flex h-screen w-full flex-col overflow-hidden bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 select-none"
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

      {/* A. Cabeçalho Corporativo */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 sm:px-4">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackToPortal}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            title="Voltar ao Portal Windows 11"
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

      {/* B. Barra de Separadores (Tabs com estado isolado) */}
      <div className="flex h-10 shrink-0 items-center gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 px-2">
        {documents.map((doc) => {
          const isActive = doc.id === activeDoc?.id;
          return (
            <div
              key={doc.id}
              onClick={() => switchToTab(doc.id)}
              role="tab"
              aria-selected={isActive}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  switchToTab(doc.id);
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

      {/* Barra de Ferramentas de Visualização Fiel 1:1 */}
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
                onClick={() => jumpToPage(activeViewState.page - 1)}
                className="rounded-md p-1 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                title="Página Anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const n = parseInt(pageInput, 10);
                  if (!Number.isNaN(n)) jumpToPage(n);
                }}
                className="flex items-center gap-1 text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300"
              >
                <input
                  type="text"
                  inputMode="numeric"
                  value={pageInput}
                  onChange={(e) => setPageInput(e.target.value)}
                  onBlur={() => {
                    const n = parseInt(pageInput, 10);
                    if (!Number.isNaN(n)) jumpToPage(n);
                    else setPageInput(String(activeViewState.page));
                  }}
                  aria-label="Página actual"
                  className="w-10 rounded-xs border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-1 py-0.5 text-center text-xs focus:outline-none focus:border-sky-600"
                />
                <span className="text-slate-400">/ {activeDoc.totalPages}</span>
              </form>
              <button
                type="button"
                disabled={activeViewState.page >= activeDoc.totalPages}
                onClick={() => jumpToPage(activeViewState.page + 1)}
                className="rounded-md p-1 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                title="Próxima Página"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          )}
        </div>

        {/* Zoom, Fit, Rotate (isolado por aba) */}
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

        {/* Fidelidade Visual + Read-only Lock */}
        <div className="flex items-center gap-3">
          {activeDoc && (
            <span className="hidden xl:inline text-[11px] font-mono text-slate-500 dark:text-slate-400">
              {activeDoc.engineLabel}
            </span>
          )}
          <div
            className="hidden md:flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 pl-2 border-l border-slate-200 dark:border-slate-800 whitespace-nowrap"
            title="Aplicação estritamente de leitura — fidelidade visual 1:1 sem edição"
          >
            <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Leitura Protegida 1:1</span>
          </div>
        </div>
      </div>

      {/* Área Principal: Painel Lateral Recolhível + Stream Contínua de Canvas */}
      <div className="relative flex flex-1 overflow-hidden">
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
                  {activeDoc.pdfBytes ? (
                    Array.from(
                      { length: Math.min(activeDoc.totalPages, 60) },
                      (_, i) => i + 1
                    ).map((pageNum) => (
                      <PdfThumbnailItem
                        key={`${activeDoc.id}-thumb-${pageNum}`}
                        pdfBytes={activeDoc.pdfBytes!}
                        pageNumber={pageNum}
                        active={activeViewState.page === pageNum}
                        onSelect={jumpToPage}
                      />
                    ))
                  ) : (
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 text-xs text-slate-600 dark:text-slate-400">
                      <p className="font-semibold text-slate-900 dark:text-slate-200">
                        Imagem Única ({activeDoc.formatLabel})
                      </p>
                      <p className="mt-1">
                        Ficheiro gráfico apresentado em resolução original.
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
                      onClick={() => jumpToPage(item.page)}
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
                    <dt className="text-slate-500 dark:text-slate-400">Motor de Renderização</dt>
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
                      Somente Leitura (Fidelidade 1:1)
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
                          switchToTab(existing.id);
                        } else if (entry.isSample) {
                          const sample = createSampleDocuments().find(
                            (d) => d.name === entry.name
                          );
                          if (sample) {
                            setDocuments((prev) => [...prev, sample]);
                            switchToTab(sample.id);
                          }
                        } else {
                          showNotice(
                            `Para reabrir "${entry.name}", seleccione o ficheiro no computador.`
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

        {/* D. Área de Leitura Contínua (Canvas Visual Stream) */}
        <main
          ref={viewportContainerRef}
          onScroll={handleViewportScroll}
          className="relative flex-1 overflow-auto bg-slate-200/80 dark:bg-slate-950 p-4 sm:p-8"
        >
          {loadingFiles && (
            <div className="mb-4 rounded-lg border border-sky-600/30 bg-sky-600/10 px-4 py-2 text-xs font-medium text-sky-800 dark:text-sky-200">
              A compor páginas em alta resolução (pipeline PDF 1:1)...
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
                PDF, DOC, DOCX, TXT, RTF, PPT, PPTX e Imagens · Renderização visual 1:1 local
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
                  <div className="font-semibold">Mostrar painel lateral ao iniciar</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Exibe miniaturas de páginas e índice por defeito
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.sidebarOpenByDefault}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      sidebarOpenByDefault: e.target.checked,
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
                    <span>Página anterior / seguinte</span>
                    <kbd className="font-mono font-semibold">← / →</kbd>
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
