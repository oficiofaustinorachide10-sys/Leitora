import React, { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { ZoomMode } from '../types/reader';
import { pdfjsLib } from '../utils/pdfConfig';

interface PdfViewportProps {
  docId: string;
  pdfBytes: ArrayBuffer;
  zoom: number;
  zoomMode: ZoomMode;
  rotation: number;
  containerWidth: number;
  containerHeight: number;
  scrollTrigger: { page: number; nonce: number } | null;
  scrollRootRef: React.RefObject<HTMLDivElement | null>;
  onVisiblePageChange: (page: number) => void;
}

interface PdfPageCanvasProps {
  pdfDoc: PDFDocumentProxy;
  pageNumber: number;
  zoom: number;
  zoomMode: ZoomMode;
  rotation: number;
  containerWidth: number;
  containerHeight: number;
  scrollRootRef: React.RefObject<HTMLDivElement | null>;
  registerPageRef: (page: number, el: HTMLDivElement | null) => void;
}

const PdfPageCanvas: React.FC<PdfPageCanvasProps> = ({
  pdfDoc,
  pageNumber,
  zoom,
  zoomMode,
  rotation,
  containerWidth,
  containerHeight,
  scrollRootRef,
  registerPageRef,
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isVisible, setIsVisible] = useState(pageNumber <= 3);
  const [dimensions, setDimensions] = useState<{ width: number; height: number }>({
    width: 794,
    height: 1123,
  });
  const [rendering, setRendering] = useState(false);

  // Observe proximity to viewport for smooth continuous multi-page rendering
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setIsVisible(true);
          }
        }
      },
      {
        root: scrollRootRef.current,
        rootMargin: '800px 0px',
        threshold: 0.01,
      }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [scrollRootRef]);

  // Compute page CSS dimensions immediately so scrollbar height stays accurate
  useEffect(() => {
    let cancelled = false;

    async function updateLayoutMetrics() {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1, rotation });
        let effectiveScale = zoom;

        if (zoomMode === 'fit-width' && containerWidth > 120) {
          effectiveScale = Math.max(0.35, (containerWidth - 64) / baseViewport.width);
        } else if (zoomMode === 'fit-page' && containerWidth > 120 && containerHeight > 120) {
          const scaleW = (containerWidth - 64) / baseViewport.width;
          const scaleH = (containerHeight - 48) / baseViewport.height;
          effectiveScale = Math.max(0.35, Math.min(scaleW, scaleH));
        }

        const cssViewport = page.getViewport({ scale: effectiveScale, rotation });
        setDimensions({
          width: Math.floor(cssViewport.width),
          height: Math.floor(cssViewport.height),
        });
      } catch {
        // ignore layout metric error
      }
    }

    updateLayoutMetrics();
    return () => {
      cancelled = true;
    };
  }, [pdfDoc, pageNumber, zoom, zoomMode, rotation, containerWidth, containerHeight]);

  // Render high-resolution canvas when visible
  useEffect(() => {
    if (!isVisible) return;

    let cancelled = false;
    let renderTask: ReturnType<Awaited<ReturnType<PDFDocumentProxy['getPage']>>['render']> | null = null;

    async function renderCanvas() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      setRendering(true);

      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1, rotation });
        let effectiveScale = zoom;

        if (zoomMode === 'fit-width' && containerWidth > 120) {
          effectiveScale = Math.max(0.35, (containerWidth - 64) / baseViewport.width);
        } else if (zoomMode === 'fit-page' && containerWidth > 120 && containerHeight > 120) {
          const scaleW = (containerWidth - 64) / baseViewport.width;
          const scaleH = (containerHeight - 48) / baseViewport.height;
          effectiveScale = Math.max(0.35, Math.min(scaleW, scaleH));
        }

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale: effectiveScale * dpr, rotation });
        const cssViewport = page.getViewport({ scale: effectiveScale, rotation });

        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.width = `${Math.floor(cssViewport.width)}px`;
        canvas.style.height = `${Math.floor(cssViewport.height)}px`;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        renderTask = page.render({
          canvasContext: ctx,
          viewport,
          canvas,
        });
        await renderTask.promise;
      } catch {
        // ignore cancelled render
      } finally {
        if (!cancelled) setRendering(false);
      }
    }

    renderCanvas();

    return () => {
      cancelled = true;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [isVisible, pdfDoc, pageNumber, zoom, zoomMode, rotation, containerWidth, containerHeight]);

  return (
    <div
      ref={(el) => {
        wrapperRef.current = el;
        registerPageRef(pageNumber, el);
      }}
      data-page-number={pageNumber}
      style={{
        width: `${dimensions.width}px`,
        minHeight: `${dimensions.height}px`,
      }}
      className="relative flex items-center justify-center rounded-sm bg-white shadow-xl ring-1 ring-slate-900/15 dark:ring-white/10 overflow-hidden"
    >
      <canvas ref={canvasRef} className="block bg-white" />
      {rendering && (
        <span className="absolute bottom-2 right-2 rounded-xs bg-slate-900/75 px-2 py-0.5 text-[10px] font-mono text-white">
          Pág. {pageNumber}
        </span>
      )}
    </div>
  );
};

export const PdfViewport: React.FC<PdfViewportProps> = ({
  docId,
  pdfBytes,
  zoom,
  zoomMode,
  rotation,
  containerWidth,
  containerHeight,
  scrollTrigger,
  scrollRootRef,
  onVisiblePageChange,
}) => {
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const pageRefs = useRef<Record<number, HTMLDivElement | null>>({});

  useEffect(() => {
    let cancelled = false;
    const loadingTask = pdfjsLib.getDocument({ data: pdfBytes.slice(0) });
    setPdfDoc(null);
    setErrorMsg(null);
    pageRefs.current = {};

    async function loadDocument() {
      try {
        const loadedPdf = await loadingTask.promise;
        if (cancelled) {
          loadingTask.destroy().catch(() => {});
          return;
        }
        setPdfDoc(loadedPdf);
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error ? err.message : 'Erro ao carregar documento PDF.'
          );
        }
      }
    }

    loadDocument();

    return () => {
      cancelled = true;
      loadingTask.destroy().catch(() => {});
    };
  }, [docId, pdfBytes]);

  // Handle explicit jump-to-page commands (Next/Prev, Thumbnails, Outline)
  useEffect(() => {
    if (!scrollTrigger || !pdfDoc) return;
    const targetEl = pageRefs.current[scrollTrigger.page];
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [scrollTrigger, pdfDoc]);

  // Track which page is currently most visible during vertical scrolling
  useEffect(() => {
    if (!pdfDoc || !scrollRootRef.current) return;
    const root = scrollRootRef.current;

    const handleScroll = () => {
      const rootRect = root.getBoundingClientRect();
      const centerLine = rootRect.top + rootRect.height * 0.35;
      let bestPage = 1;
      let bestDist = Infinity;

      for (const [pageStr, el] of Object.entries(pageRefs.current)) {
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const mid = (rect.top + rect.bottom) / 2;
        const dist = Math.abs(mid - centerLine);
        if (dist < bestDist) {
          bestDist = dist;
          bestPage = Number(pageStr);
        }
      }
      onVisiblePageChange(bestPage);
    };

    root.addEventListener('scroll', handleScroll, { passive: true });
    return () => root.removeEventListener('scroll', handleScroll);
  }, [pdfDoc, scrollRootRef, onVisiblePageChange]);

  const registerPageRef = (page: number, el: HTMLDivElement | null) => {
    pageRefs.current[page] = el;
  };

  if (errorMsg) {
    return (
      <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-700 dark:text-rose-300">
        Não foi possível renderizar o documento: {errorMsg}
      </div>
    );
  }

  if (!pdfDoc) {
    return (
      <div className="py-16 text-xs font-medium text-slate-500 dark:text-slate-400">
        A compor stream visual 1:1 de alta resolução...
      </div>
    );
  }

  const pageNumbers = Array.from({ length: pdfDoc.numPages }, (_, i) => i + 1);

  return (
    <div className="flex flex-col items-center gap-6 pb-8">
      {pageNumbers.map((pageNum) => (
        <PdfPageCanvas
          key={`${docId}-page-${pageNum}`}
          pdfDoc={pdfDoc}
          pageNumber={pageNum}
          zoom={zoom}
          zoomMode={zoomMode}
          rotation={rotation}
          containerWidth={containerWidth}
          containerHeight={containerHeight}
          scrollRootRef={scrollRootRef}
          registerPageRef={registerPageRef}
        />
      ))}
    </div>
  );
};

interface PdfThumbnailProps {
  pdfBytes: ArrayBuffer;
  pageNumber: number;
  active: boolean;
  onSelect: (page: number) => void;
}

export const PdfThumbnailItem: React.FC<PdfThumbnailProps> = ({
  pdfBytes,
  pageNumber,
  active,
  onSelect,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadingTask = pdfjsLib.getDocument({ data: pdfBytes.slice(0) });

    async function renderThumb() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      try {
        const pdfInstance = await loadingTask.promise;
        if (cancelled) return;
        const page = await pdfInstance.getPage(pageNumber);
        if (cancelled) return;
        const base = page.getViewport({ scale: 1 });
        const scale = 136 / base.width;
        const viewport = page.getViewport({ scale });
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      } catch {
        // ignore thumb errors
      }
    }

    renderThumb();
    return () => {
      cancelled = true;
      loadingTask.destroy().catch(() => {});
    };
  }, [pdfBytes, pageNumber]);

  return (
    <button
      type="button"
      onClick={() => onSelect(pageNumber)}
      className={`w-full flex flex-col items-center gap-1.5 rounded-lg p-2 border transition-colors cursor-pointer ${
        active
          ? 'border-sky-600 bg-sky-600/10 dark:bg-sky-500/15'
          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800/60'
      }`}
    >
      <canvas
        ref={canvasRef}
        className="w-[136px] rounded-xs bg-white shadow-xs ring-1 ring-slate-900/10"
      />
      <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
        Página {pageNumber}
      </span>
    </button>
  );
};
