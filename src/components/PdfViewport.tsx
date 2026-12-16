import React, { useEffect, useRef, useState } from 'react';
import { ZoomMode } from '../types/reader';
import { pdfjsLib } from '../utils/pdfConfig';

interface PdfViewportProps {
  pdfBytes: ArrayBuffer;
  currentPage: number;
  zoom: number;
  zoomMode: ZoomMode;
  rotation: number;
  containerWidth: number;
  containerHeight: number;
}

export const PdfViewport: React.FC<PdfViewportProps> = ({
  pdfBytes,
  currentPage,
  zoom,
  zoomMode,
  rotation,
  containerWidth,
  containerHeight,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [rendering, setRendering] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    async function renderPage() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      setRendering(true);
      setErrorMsg(null);

      try {
        const loadingTask = pdfjsLib.getDocument({ data: pdfBytes.slice(0) });
        const pdf = await loadingTask.promise;
        if (cancelled) return;

        const safePage = Math.max(1, Math.min(currentPage, pdf.numPages));
        const page = await pdf.getPage(safePage);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1, rotation });
        let effectiveScale = zoom;

        if (zoomMode === 'fit-width' && containerWidth > 120) {
          effectiveScale = Math.max(0.4, (containerWidth - 64) / baseViewport.width);
        } else if (zoomMode === 'fit-page' && containerWidth > 120 && containerHeight > 120) {
          const scaleW = (containerWidth - 64) / baseViewport.width;
          const scaleH = (containerHeight - 48) / baseViewport.height;
          effectiveScale = Math.max(0.4, Math.min(scaleW, scaleH));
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
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Erro ao renderizar página PDF.');
        }
      } finally {
        if (!cancelled) setRendering(false);
      }
    }

    renderPage();

    return () => {
      cancelled = true;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // ignore cancellation
        }
      }
    };
  }, [pdfBytes, currentPage, zoom, zoomMode, rotation, containerWidth, containerHeight]);

  if (errorMsg) {
    return (
      <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-700 dark:text-rose-300">
        Não foi possível renderizar esta página PDF: {errorMsg}
      </div>
    );
  }

  return (
    <div className="relative inline-flex flex-col items-center">
      <canvas
        ref={canvasRef}
        className="rounded-sm bg-white shadow-xl ring-1 ring-slate-900/10 dark:ring-white/10"
      />
      {rendering && (
        <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          A renderizar página...
        </div>
      )}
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
    async function renderThumb() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      try {
        const pdf = await pdfjsLib.getDocument({ data: pdfBytes.slice(0) }).promise;
        if (cancelled) return;
        const page = await pdf.getPage(pageNumber);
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
