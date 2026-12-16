import JSZip from 'jszip';
import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { DocumentCategory, OutlineItem, ParsedDocument, PptSlideData } from '../types/reader';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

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

function stripRtfToText(rtf: string): string {
  // Remove ignored RTF header groups
  let clean = rtf.replace(/\{\\(fonttbl|colortbl|stylesheet|info|pict|object)[\s\S]*?\}/gi, '');
  // Convert paragraph and line breaks
  clean = clean.replace(/\\par\b|\\line\b/g, '\n');
  clean = clean.replace(/\\tab\b/g, '\t');
  // Decode hex escapes \'xx
  clean = clean.replace(/\\'([0-9a-fA-F]{2})/g, (_, hex) => {
    const code = parseInt(hex, 16);
    return String.fromCharCode(code);
  });
  // Decode unicode escapes \uN?
  clean = clean.replace(/\\u(-?\d+)\??/g, (_, codeStr) => {
    const code = parseInt(codeStr, 10);
    return String.fromCharCode(code < 0 ? code + 65536 : code);
  });
  // Remove remaining RTF control words and braces
  clean = clean.replace(/\\[a-zA-Z]+-?\d*\s?/g, '');
  clean = clean.replace(/[{}]/g, '');
  return clean.replace(/\n{3,}/g, '\n\n').trim();
}

function extractReadableBinaryText(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunks: string[] = [];
  let current = '';

  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if ((b >= 32 && b <= 126) || b === 10 || b === 13 || b >= 192) {
      current += String.fromCharCode(b);
    } else {
      if (current.trim().length >= 12) {
        chunks.push(current.trim());
      }
      current = '';
    }
  }
  if (current.trim().length >= 12) {
    chunks.push(current.trim());
  }

  return chunks
    .filter((line) => /[a-zA-ZÀ-ÿ]{3,}/.test(line) && !line.startsWith('Root Entry'))
    .slice(0, 250)
    .join('\n\n');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export async function parseLocalFile(file: File): Promise<ParsedDocument> {
  const ext = getExtension(file.name);
  if (!SUPPORTED_EXTENSIONS.has(ext)) {
    throw new Error(`Formato .${ext || 'desconhecido'} não suportado pelo LEITORA OFFICE.`);
  }

  const category = getCategory(ext);
  const formatLabel = ext.toUpperCase();
  const id = `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 7)}`;

  if (category === 'pdf') {
    const buffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: buffer.slice(0) });
    const pdf = await loadingTask.promise;
    const totalPages = pdf.numPages;

    const pdfPageTexts: string[] = [];
    for (let p = 1; p <= Math.min(totalPages, 120); p++) {
      const page = await pdf.getPage(p);
      const content = await page.getTextContent();
      const text = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      pdfPageTexts.push(text);
    }

    const outline: OutlineItem[] = [];
    try {
      const rawOutline = await pdf.getOutline();
      if (rawOutline && rawOutline.length > 0) {
        for (const item of rawOutline.slice(0, 40)) {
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
      // PDF without outline bookmarks
    }

    if (outline.length === 0) {
      for (let i = 1; i <= totalPages; i++) {
        outline.push({ title: `Página ${i}`, page: i, level: 1 });
      }
    }

    return {
      id,
      name: file.name,
      extension: ext,
      formatLabel,
      category,
      sizeBytes: file.size,
      lastModified: file.lastModified,
      engineLabel: 'Motor PDF.js / PDFium Offline',
      totalPages,
      outline,
      pdfBytes: buffer,
      pdfPageTexts,
    };
  }

  if (category === 'word') {
    const buffer = await file.arrayBuffer();
    if (ext === 'docx') {
      const result = await mammoth.convertToHtml({ arrayBuffer: buffer });
      const html = result.value || '<p>Documento sem conteúdo textual visível.</p>';
      const docParser = new DOMParser();
      const dom = docParser.parseFromString(html, 'text/html');
      const outline: OutlineItem[] = [];
      dom.querySelectorAll('h1, h2, h3').forEach((el) => {
        const title = el.textContent?.trim();
        if (title) {
          outline.push({
            title,
            page: 1,
            level: el.tagName === 'H1' ? 1 : el.tagName === 'H2' ? 2 : 3,
          });
        }
      });
      const plainText = dom.body.textContent?.replace(/\s+/g, ' ').trim() || '';

      return {
        id,
        name: file.name,
        extension: ext,
        formatLabel,
        category,
        sizeBytes: file.size,
        lastModified: file.lastModified,
        engineLabel: 'Motor OpenXML (Leitura Local)',
        totalPages: 1,
        outline: outline.length > 0 ? outline : [{ title: file.name, page: 1, level: 1 }],
        htmlContent: html,
        plainText,
      };
    }

    // Legacy .doc binary fallback
    const extracted = extractReadableBinaryText(buffer);
    const htmlContent = `
      <div class="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs">
        <strong>Nota de motor legado (.doc):</strong> A versão Windows instalada utiliza o LibreOfficeKit nativo para renderização integral. Nesta pré-visualização portátil, o texto estruturado foi extraído localmente.
      </div>
      ${extracted
        .split('\n\n')
        .map((p) => `<p>${escapeHtml(p)}</p>`)
        .join('')}
    `;
    return {
      id,
      name: file.name,
      extension: ext,
      formatLabel,
      category,
      sizeBytes: file.size,
      lastModified: file.lastModified,
      engineLabel: 'Extrator Binário .DOC Offline',
      totalPages: 1,
      outline: [{ title: file.name, page: 1, level: 1 }],
      htmlContent,
      plainText: extracted,
    };
  }

  if (category === 'powerpoint') {
    const buffer = await file.arrayBuffer();
    if (ext === 'pptx') {
      const zip = await JSZip.loadAsync(buffer);
      const slidePaths = Object.keys(zip.files)
        .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
        .sort((a, b) => {
          const numA = parseInt(a.match(/\d+/)?.[0] || '0', 10);
          const numB = parseInt(b.match(/\d+/)?.[0] || '0', 10);
          return numA - numB;
        });

      const slides: PptSlideData[] = [];
      const xmlParser = new DOMParser();

      for (let i = 0; i < slidePaths.length; i++) {
        const xmlText = await zip.files[slidePaths[i]].async('text');
        const xmlDoc = xmlParser.parseFromString(xmlText, 'application/xml');
        const pNodes = Array.from(xmlDoc.getElementsByTagName('a:p'));
        const lines: string[] = [];

        for (const pNode of pNodes) {
          const tNodes = Array.from(pNode.getElementsByTagName('a:t'));
          const line = tNodes.map((n) => n.textContent || '').join('').trim();
          if (line) lines.push(line);
        }

        // Optional slide notes
        const slideNum = slidePaths[i].match(/\d+/)?.[0];
        let notesText = '';
        if (slideNum) {
          const notesFile = zip.files[`ppt/notesSlides/notesSlide${slideNum}.xml`];
          if (notesFile) {
            const notesXml = await notesFile.async('text');
            const notesDoc = xmlParser.parseFromString(notesXml, 'application/xml');
            notesText = Array.from(notesDoc.getElementsByTagName('a:t'))
              .map((n) => n.textContent || '')
              .join(' ')
              .trim();
          }
        }

        const title = lines[0] || `Diapositivo ${i + 1}`;
        const paragraphs = lines.length > 1 ? lines.slice(1) : lines.length === 1 ? [] : ['(Diapositivo sem texto extraível)'];

        slides.push({
          index: i + 1,
          title,
          paragraphs,
          notes: notesText || undefined,
        });
      }

      if (slides.length === 0) {
        slides.push({
          index: 1,
          title: file.name,
          paragraphs: ['Não foram encontrados diapositivos neste ficheiro PPTX.'],
        });
      }

      return {
        id,
        name: file.name,
        extension: ext,
        formatLabel,
        category,
        sizeBytes: file.size,
        lastModified: file.lastModified,
        engineLabel: 'Motor SlideML Offline',
        totalPages: slides.length,
        outline: slides.map((s) => ({
          title: `${s.index}. ${s.title}`,
          page: s.index,
          level: 1,
        })),
        slides,
        plainText: slides.map((s) => `${s.title} ${s.paragraphs.join(' ')}`).join(' '),
      };
    }

    // Legacy .ppt binary fallback
    const extracted = extractReadableBinaryText(buffer);
    const chunks = extracted.split('\n\n').filter(Boolean);
    const slides: PptSlideData[] = [
      {
        index: 1,
        title: `${file.name} (Modo Compatibilidade .PPT)`,
        paragraphs: chunks.length > 0 ? chunks.slice(0, 12) : ['Ficheiro binário .PPT legado. No aplicativo Windows instalado, é renderizado integralmente via LibreOfficeKit.'],
      },
    ];
    return {
      id,
      name: file.name,
      extension: ext,
      formatLabel,
      category,
      sizeBytes: file.size,
      lastModified: file.lastModified,
      engineLabel: 'Extrator Binário .PPT Offline',
      totalPages: slides.length,
      outline: [{ title: slides[0].title, page: 1, level: 1 }],
      slides,
      plainText: extracted,
    };
  }

  if (category === 'text') {
    const rawText = await file.text();
    const content = ext === 'rtf' ? stripRtfToText(rawText) : rawText;
    return {
      id,
      name: file.name,
      extension: ext,
      formatLabel,
      category,
      sizeBytes: file.size,
      lastModified: file.lastModified,
      engineLabel: ext === 'rtf' ? 'Descodificador RTF Offline' : 'Leitor de Texto UTF-8 Offline',
      totalPages: 1,
      outline: [{ title: file.name, page: 1, level: 1 }],
      plainText: content,
    };
  }

  // Image viewer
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
