import { DocumentCategory, OutlineItem, ParsedDocument } from '../types/reader';
import {
  convertDocxToPdfBytes,
  convertPptxToPdfBytes,
  convertTextDocumentToPdfBytes,
  tryIsolatedOfficeToPdfService,
} from './officeToPdf';
import { pdfjsLib } from './pdfConfig';

export const SUPPORTED_EXTENSIONS = new Set([
  'pdf',
  'doc',
  'docx',
  'txt',
  'rtf',
  'ppt',
  'pptx',
  'jpg',
  'jpeg',
  'png',
  'bmp',
  'gif',
  'webp',
  'tiff',
]);

export function getExtension(filename: string): string {
  const parts = filename.split('.');
  return parts.length > 1 ? parts.pop()!.toLowerCase() : '';
}

export function isSupportedFile(filename: string): boolean {
  return SUPPORTED_EXTENSIONS.has(getExtension(filename));
}

function getCategory(ext: string): DocumentCategory {
  if (ext === 'pdf') return 'pdf';
  if (ext === 'doc' || ext === 'docx') return 'word';
  if (ext === 'ppt' || ext === 'pptx') return 'powerpoint';
  if (ext === 'txt' || ext === 'rtf') return 'text';
  return 'image';
}

function stripRtfToReadableParagraphs(rtf: string): string {
  let clean = rtf.replace(/\{\\(fonttbl|colortbl|stylesheet|info|pict|object)[\s\S]*?\}/gi, '');
  clean = clean.replace(/\\par\b|\\line\b/g, '\n');
  clean = clean.replace(/\\tab\b/g, '    ');
  clean = clean.replace(/\\'([0-9a-fA-F]{2})/g, (_, hex) =>
    String.fromCharCode(parseInt(hex, 16))
  );
  clean = clean.replace(/\\u(-?\d+)\??/g, (_, codeStr) => {
    const code = parseInt(codeStr, 10);
    return String.fromCharCode(code < 0 ? code + 65536 : code);
  });
  clean = clean.replace(/\\[a-zA-Z]+-?\d*\s?/g, '');
  clean = clean.replace(/[{}]/g, '');
  return clean.replace(/\n{3,}/g, '\n\n').trim();
}

function extractLegacyBinaryRuns(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunks: string[] = [];
  let current = '';

  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if ((b >= 32 && b <= 126) || b === 10 || b === 13 || b >= 192) {
      current += String.fromCharCode(b);
    } else {
      if (current.trim().length >= 12) chunks.push(current.trim());
      current = '';
    }
  }
  if (current.trim().length >= 12) chunks.push(current.trim());

  return chunks
    .filter((line) => /[a-zA-ZÀ-ÿ]{3,}/.test(line) && !line.startsWith('Root Entry'))
    .slice(0, 220)
    .join('\n\n');
}

async function extractPdfOutline(pdfBytes: ArrayBuffer): Promise<{
  totalPages: number;
  outline: OutlineItem[];
}> {
  const pdf = await pdfjsLib.getDocument({ data: pdfBytes.slice(0) }).promise;
  const totalPages = pdf.numPages;
  const outline: OutlineItem[] = [];

  try {
    const rawOutline = await pdf.getOutline();
    if (rawOutline && rawOutline.length > 0) {
      for (const item of rawOutline.slice(0, 50)) {
        let pageNum = 1;
        if (Array.isArray(item.dest) && item.dest[0]) {
          try {
            const idx = await pdf.getPageIndex(item.dest[0]);
            pageNum = idx + 1;
          } catch {
            pageNum = 1;
          }
        }
        outline.push({ title: item.title || 'Secção', page: pageNum, level: 1 });
      }
    }
  } catch {
    // PDF without bookmarks
  }

  if (outline.length === 0) {
    for (let i = 1; i <= totalPages; i++) {
      outline.push({ title: `Página ${i}`, page: i, level: 1 });
    }
  }

  return { totalPages, outline };
}

export async function parseLocalFile(file: File): Promise<ParsedDocument> {
  const ext = getExtension(file.name);
  if (!SUPPORTED_EXTENSIONS.has(ext)) {
    throw new Error(`Formato .${ext || 'desconhecido'} não suportado pelo LEITORA OFFICE.`);
  }

  const category = getCategory(ext);
  const formatLabel = ext.toUpperCase();
  const id = `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 7)}`;

  // 1. Native PDF -> Direct PDF.js / PDFium high-DPI canvas stream
  if (category === 'pdf') {
    const buffer = await file.arrayBuffer();
    const { totalPages, outline } = await extractPdfOutline(buffer);

    return {
      id,
      name: file.name,
      extension: ext,
      formatLabel,
      category,
      sizeBytes: file.size,
      lastModified: file.lastModified,
      engineLabel: 'Motor PDF.js / PDFium (Canvas 1:1)',
      totalPages,
      outline,
      pdfBytes: buffer,
    };
  }

  // 2. Word (.docx / .doc) -> Isolated Office-to-PDF or 1:1 OOXML-to-PDF visual canvas pipeline
  if (category === 'word') {
    const remotePdf = await tryIsolatedOfficeToPdfService(file);
    if (remotePdf) {
      const { totalPages, outline } = await extractPdfOutline(remotePdf);
      return {
        id,
        name: file.name,
        extension: ext,
        formatLabel,
        category,
        sizeBytes: file.size,
        lastModified: file.lastModified,
        engineLabel: 'Serviço LibreOffice -> PDF (Canvas 1:1)',
        totalPages,
        outline,
        pdfBytes: remotePdf,
      };
    }

    const buffer = await file.arrayBuffer();
    if (ext === 'docx') {
      const converted = await convertDocxToPdfBytes(buffer, file.name);
      return {
        id,
        name: file.name,
        extension: ext,
        formatLabel,
        category,
        sizeBytes: file.size,
        lastModified: file.lastModified,
        engineLabel: 'Pipeline Visual DOCX -> PDF (Canvas 1:1)',
        totalPages: converted.totalPages,
        outline: converted.outline,
        pdfBytes: converted.pdfBytes,
      };
    }

    // Legacy binary .doc fallback rendered as paginated PDF visual stream
    const legacyContent = extractLegacyBinaryRuns(buffer);
    const converted = await convertTextDocumentToPdfBytes(
      legacyContent || 'Ficheiro binário .DOC legado sem blocos textuais legíveis offline.',
      file.name,
      'Formato legado .DOC: para fidelidade gráfica total, utilize um serviço LibreOffice isolado ou a aplicação Windows 11 com LibreOfficeKit.'
    );
    return {
      id,
      name: file.name,
      extension: ext,
      formatLabel,
      category,
      sizeBytes: file.size,
      lastModified: file.lastModified,
      engineLabel: 'Motor Visual .DOC -> PDF (Stream Contínua)',
      totalPages: converted.totalPages,
      outline: converted.outline,
      pdfBytes: converted.pdfBytes,
    };
  }

  // 3. PowerPoint (.pptx / .ppt) -> Isolated Office-to-PDF or 1:1 DrawingML Canvas-to-PDF pipeline
  if (category === 'powerpoint') {
    const remotePdf = await tryIsolatedOfficeToPdfService(file);
    if (remotePdf) {
      const { totalPages, outline } = await extractPdfOutline(remotePdf);
      return {
        id,
        name: file.name,
        extension: ext,
        formatLabel,
        category,
        sizeBytes: file.size,
        lastModified: file.lastModified,
        engineLabel: 'Serviço LibreOffice -> PDF (Canvas 1:1)',
        totalPages,
        outline,
        pdfBytes: remotePdf,
      };
    }

    const buffer = await file.arrayBuffer();
    if (ext === 'pptx') {
      const converted = await convertPptxToPdfBytes(buffer, file.name);
      return {
        id,
        name: file.name,
        extension: ext,
        formatLabel,
        category,
        sizeBytes: file.size,
        lastModified: file.lastModified,
        engineLabel: 'Pipeline Visual PPTX -> PDF (Canvas 1:1)',
        totalPages: converted.totalPages,
        outline: converted.outline,
        pdfBytes: converted.pdfBytes,
      };
    }

    const legacyContent = extractLegacyBinaryRuns(buffer);
    const converted = await convertTextDocumentToPdfBytes(
      legacyContent || 'Ficheiro binário .PPT legado sem blocos legíveis offline.',
      file.name,
      'Formato legado .PPT: para fidelidade gráfica total, utilize um serviço LibreOffice isolado ou a aplicação Windows 11 com LibreOfficeKit.'
    );
    return {
      id,
      name: file.name,
      extension: ext,
      formatLabel,
      category,
      sizeBytes: file.size,
      lastModified: file.lastModified,
      engineLabel: 'Motor Visual .PPT -> PDF (Stream Contínua)',
      totalPages: converted.totalPages,
      outline: converted.outline,
      pdfBytes: converted.pdfBytes,
    };
  }

  // 4. Text / RTF -> Rendered onto paginated PDF canvas pages
  if (category === 'text') {
    const raw = await file.text();
    const content = ext === 'rtf' ? stripRtfToReadableParagraphs(raw) : raw;
    const converted = await convertTextDocumentToPdfBytes(content, file.name);
    return {
      id,
      name: file.name,
      extension: ext,
      formatLabel,
      category,
      sizeBytes: file.size,
      lastModified: file.lastModified,
      engineLabel: 'Motor Paginado TXT/RTF -> PDF (Canvas)',
      totalPages: converted.totalPages,
      outline: converted.outline,
      pdfBytes: converted.pdfBytes,
    };
  }

  // 5. High-resolution Image Viewer
  const imageUrl = URL.createObjectURL(file);
  const dimensions = await new Promise<{ width: number; height: number }>((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve({ width: 0, height: 0 });
    img.src = imageUrl;
  });

  return {
    id,
    name: file.name,
    extension: ext,
    formatLabel: 'IMG',
    category: 'image',
    sizeBytes: file.size,
    lastModified: file.lastModified,
    engineLabel: 'Visualizador de Imagem Nativo',
    totalPages: 1,
    outline: [{ title: `${file.name} (${dimensions.width}×${dimensions.height})`, page: 1, level: 1 }],
    imageUrl,
    imageDimensions: dimensions,
  };
}
