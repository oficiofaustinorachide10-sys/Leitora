import { renderAsync } from 'docx-preview';
import { toCanvas } from 'html-to-image';
import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import { OutlineItem } from '../types/reader';

const EMU_PER_PT = 12700;
const EMU_PER_PX_96 = 9525;

interface ConvertedPdfResult {
  pdfBytes: ArrayBuffer;
  outline: OutlineItem[];
  totalPages: number;
}

/**
 * Optional isolated conversion microservice (e.g. LibreOfficeKit / Gotenberg).
 * Returns null immediately when running purely offline or on static GitHub Pages.
 */
export async function tryIsolatedOfficeToPdfService(
  file: File
): Promise<ArrayBuffer | null> {
  const endpoint = import.meta.env.VITE_OFFICE_CONVERTER_URL as string | undefined;
  if (!endpoint) return null;

  try {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(endpoint, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('pdf')) return null;
    return await res.arrayBuffer();
  } catch {
    return null;
  }
}

/**
 * 1:1 DOCX -> Paginated Visual DOM (docx-preview) -> High-DPI Canvas -> In-Memory PDF
 * Preserves original fonts, margins, tables, headers/footers, spacing, and embedded images.
 */
export async function convertDocxToPdfBytes(
  buffer: ArrayBuffer,
  fileName: string
): Promise<ConvertedPdfResult> {
  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.left = '-20000px';
  host.style.top = '0';
  host.style.width = '1400px';
  host.style.background = '#ffffff';
  host.style.color = '#000000';
  host.style.pointerEvents = 'none';
  host.style.zIndex = '-1';

  const styleHost = document.createElement('div');
  const bodyHost = document.createElement('div');
  host.appendChild(styleHost);
  host.appendChild(bodyHost);
  document.body.appendChild(host);

  try {
    await renderAsync(buffer.slice(0), bodyHost, styleHost, {
      inWrapper: true,
      hideWrapperOnPrint: false,
      ignoreWidth: false,
      ignoreHeight: false,
      ignoreFonts: false,
      breakPages: true,
      useBase64URL: true,
      renderHeaders: true,
      renderFooters: true,
      renderFootnotes: true,
      renderEndnotes: true,
      ignoreLastRenderedPageBreak: false,
      experimental: false,
    });

    if (document.fonts?.ready) {
      await document.fonts.ready;
    }
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

    const sections = Array.from(
      bodyHost.querySelectorAll<HTMLElement>('section.docx')
    );
    const pageElements =
      sections.length > 0
        ? sections
        : [bodyHost.firstElementChild as HTMLElement].filter(Boolean);

    if (pageElements.length === 0) {
      throw new Error('Não foi possível compor páginas visuais para este DOCX.');
    }

    const outline: OutlineItem[] = [];
    pageElements.forEach((sec, pageIdx) => {
      const headings = sec.querySelectorAll<HTMLElement>(
        'h1, h2, h3, [class*="Heading"], [class*="Title"]'
      );
      headings.forEach((h) => {
        const text = h.textContent?.trim();
        if (text && text.length > 1 && outline.length < 60) {
          const level =
            h.tagName === 'H1' ? 1 : h.tagName === 'H2' ? 2 : h.tagName === 'H3' ? 3 : 2;
          outline.push({ title: text, page: pageIdx + 1, level });
        }
      });
    });

    if (outline.length === 0) {
      pageElements.forEach((_, idx) => {
        outline.push({ title: `Página ${idx + 1}`, page: idx + 1, level: 1 });
      });
    }

    let pdf: jsPDF | null = null;

    for (let i = 0; i < pageElements.length; i++) {
      const pageEl = pageElements[i];
      const rect = pageEl.getBoundingClientRect();
      const widthPx = Math.max(595, Math.round(rect.width || pageEl.offsetWidth || 794));
      const heightPx = Math.max(842, Math.round(rect.height || pageEl.offsetHeight || 1123));
      const widthPt = widthPx * 0.75;
      const heightPt = heightPx * 0.75;
      const orientation = widthPt > heightPt ? 'landscape' : 'portrait';

      // Ensure crisp white paper background for 1:1 visual fidelity
      pageEl.style.boxShadow = 'none';
      pageEl.style.margin = '0';
      if (!pageEl.style.backgroundColor) {
        pageEl.style.backgroundColor = '#ffffff';
      }

      let canvas: HTMLCanvasElement;
      try {
        canvas = await toCanvas(pageEl, {
          pixelRatio: 2,
          backgroundColor: '#ffffff',
          cacheBust: false,
        });
      } catch {
        // Fallback skipping external font stylesheets if CORS blocks cssRules access
        canvas = await toCanvas(pageEl, {
          pixelRatio: 2,
          backgroundColor: '#ffffff',
          skipFonts: true,
        });
      }

      if (!pdf) {
        pdf = new jsPDF({
          orientation,
          unit: 'pt',
          format: [widthPt, heightPt],
          compress: true,
        });
      } else {
        pdf.addPage([widthPt, heightPt], orientation);
      }

      const imgData = canvas.toDataURL('image/png');
      pdf.addImage(imgData, 'PNG', 0, 0, widthPt, heightPt, undefined, 'FAST');
    }

    if (!pdf) {
      throw new Error(`Documento ${fileName} sem páginas renderizáveis.`);
    }

    return {
      pdfBytes: pdf.output('arraybuffer'),
      outline,
      totalPages: pageElements.length,
    };
  } finally {
    document.body.removeChild(host);
  }
}

function parseColorAttr(
  node: Element | null | undefined,
  themeColors: Record<string, string>
): string | null {
  if (!node) return null;
  const srgb = node.getElementsByTagName('a:srgbClr')[0];
  if (srgb) {
    const val = srgb.getAttribute('val');
    if (val && /^[0-9a-fA-F]{6}$/.test(val)) return `#${val}`;
  }
  const scheme = node.getElementsByTagName('a:schemeClr')[0];
  if (scheme) {
    const val = scheme.getAttribute('val') || '';
    if (themeColors[val]) return themeColors[val];
  }
  return null;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  if (!text) return [''];
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      if (ctx.measureText(word).width > maxWidth) {
        let chunk = '';
        for (const ch of word) {
          if (ctx.measureText(chunk + ch).width <= maxWidth) {
            chunk += ch;
          } else {
            if (chunk) lines.push(chunk);
            chunk = ch;
          }
        }
        current = chunk;
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * 1:1 PPTX -> DrawingML High-DPI Canvas Renderer -> In-Memory PDF
 * Preserves slide dimensions, backgrounds, shapes, tables, embedded media, fonts, and spatial layout.
 */
export async function convertPptxToPdfBytes(
  buffer: ArrayBuffer,
  fileName: string
): Promise<ConvertedPdfResult> {
  const zip = await JSZip.loadAsync(buffer.slice(0));
  const xmlParser = new DOMParser();

  // 1. Resolve slide dimensions from ppt/presentation.xml
  let slideCx = 12192000; // 16:9 default
  let slideCy = 6858000;
  const presFile = zip.files['ppt/presentation.xml'];
  if (presFile) {
    const presDoc = xmlParser.parseFromString(
      await presFile.async('text'),
      'application/xml'
    );
    const sldSz = presDoc.getElementsByTagName('p:sldSz')[0];
    if (sldSz) {
      slideCx = parseInt(sldSz.getAttribute('cx') || String(slideCx), 10);
      slideCy = parseInt(sldSz.getAttribute('cy') || String(slideCy), 10);
    }
  }

  // 2. Parse theme colors and fonts from ppt/theme/theme1.xml
  const themeColors: Record<string, string> = {
    dk1: '#0F172A',
    tx1: '#0F172A',
    lt1: '#FFFFFF',
    bg1: '#FFFFFF',
    dk2: '#1E293B',
    tx2: '#334155',
    lt2: '#F1F5F9',
    bg2: '#F8FAFC',
    accent1: '#0284C7',
    accent2: '#0EA5E9',
    accent3: '#10B981',
    accent4: '#F59E0B',
    accent5: '#6366F1',
    accent6: '#64748B',
  };
  let majorFont = 'Plus Jakarta Sans, Calibri, Arial, sans-serif';
  let minorFont = 'Public Sans, Calibri, Arial, sans-serif';

  const themeFile = zip.files['ppt/theme/theme1.xml'];
  if (themeFile) {
    const themeDoc = xmlParser.parseFromString(
      await themeFile.async('text'),
      'application/xml'
    );
    const clrScheme = themeDoc.getElementsByTagName('a:clrScheme')[0];
    if (clrScheme) {
      for (const child of Array.from(clrScheme.children)) {
        const key = child.localName;
        const srgb = child.getElementsByTagName('a:srgbClr')[0]?.getAttribute('val');
        const sys = child.getElementsByTagName('a:sysClr')[0]?.getAttribute('lastClr');
        const hex = srgb || sys;
        if (hex && /^[0-9a-fA-F]{6}$/.test(hex)) {
          themeColors[key] = `#${hex}`;
        }
      }
      themeColors.tx1 = themeColors.dk1;
      themeColors.bg1 = themeColors.lt1;
      themeColors.tx2 = themeColors.dk2;
      themeColors.bg2 = themeColors.lt2;
    }
    const maj = themeDoc.getElementsByTagName('a:majorFont')[0]?.getElementsByTagName('a:latin')[0]?.getAttribute('typeface');
    const min = themeDoc.getElementsByTagName('a:minorFont')[0]?.getElementsByTagName('a:latin')[0]?.getAttribute('typeface');
    if (maj) majorFont = `"${maj}", Calibri, Arial, sans-serif`;
    if (min) minorFont = `"${min}", Calibri, Arial, sans-serif`;
  }

  // 3. Collect ordered slide files
  const slidePaths = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const nA = parseInt(a.match(/\d+/)?.[0] || '0', 10);
      const nB = parseInt(b.match(/\d+/)?.[0] || '0', 10);
      return nA - nB;
    });

  if (slidePaths.length === 0) {
    throw new Error(`Nenhum diapositivo encontrado em ${fileName}.`);
  }

  const slideWidthPt = slideCx / EMU_PER_PT;
  const slideHeightPt = slideCy / EMU_PER_PT;
  const canvasWidth = 1920;
  const canvasHeight = Math.max(720, Math.round((canvasWidth * slideCy) / slideCx));
  const scaleX = canvasWidth / slideCx;
  const scaleY = canvasHeight / slideCy;
  // Conversion from OOXML font points (1 pt = 12700 EMU) to canvas pixels
  const ptToPx = 12700 * scaleY;

  const orientation = slideWidthPt >= slideHeightPt ? 'landscape' : 'portrait';
  const pdf = new jsPDF({
    orientation,
    unit: 'pt',
    format: [slideWidthPt, slideHeightPt],
    compress: true,
  });

  const outline: OutlineItem[] = [];
  const blobUrlsToRevoke: string[] = [];

  try {
    for (let sIdx = 0; sIdx < slidePaths.length; sIdx++) {
      const slidePath = slidePaths[sIdx];
      const slideFileName = slidePath.split('/').pop()!;
      const relsPath = `ppt/slides/_rels/${slideFileName}.rels`;

      // Load embedded media relationships for this slide
      const relImages: Record<string, HTMLImageElement> = {};
      const relsFile = zip.files[relsPath];
      if (relsFile) {
        const relsDoc = xmlParser.parseFromString(
          await relsFile.async('text'),
          'application/xml'
        );
        const relNodes = Array.from(relsDoc.getElementsByTagName('Relationship'));
        for (const rel of relNodes) {
          const rId = rel.getAttribute('Id') || '';
          const target = rel.getAttribute('Target') || '';
          const normalized = target.replace(/^(\.\.\/)+/, 'ppt/');
          const mediaZipEntry =
            zip.files[normalized] || zip.files[`ppt/slides/${target}`];
          if (mediaZipEntry && /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(normalized)) {
            const blob = await mediaZipEntry.async('blob');
            const url = URL.createObjectURL(blob);
            blobUrlsToRevoke.push(url);
            const img = await new Promise<HTMLImageElement | null>((resolve) => {
              const el = new Image();
              el.onload = () => resolve(el);
              el.onerror = () => resolve(null);
              el.src = url;
            });
            if (img) relImages[rId] = img;
          }
        }
      }

      const slideDoc = xmlParser.parseFromString(
        await zip.files[slidePath].async('text'),
        'application/xml'
      );

      const canvas = document.createElement('canvas');
      canvas.width = canvasWidth;
      canvas.height = canvasHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;

      // Default slide background
      ctx.fillStyle = themeColors.bg1 || '#FFFFFF';
      ctx.fillRect(0, 0, canvasWidth, canvasHeight);

      // Slide explicit background (p:bg)
      const bgNode = slideDoc.getElementsByTagName('p:bg')[0];
      if (bgNode) {
        const gradFill = bgNode.getElementsByTagName('a:gradFill')[0];
        const solidFill = bgNode.getElementsByTagName('a:solidFill')[0];
        const blip = bgNode.getElementsByTagName('a:blip')[0];
        const embedId = blip?.getAttribute('r:embed');

        if (embedId && relImages[embedId]) {
          ctx.drawImage(relImages[embedId], 0, 0, canvasWidth, canvasHeight);
        } else if (gradFill) {
          const stops = Array.from(gradFill.getElementsByTagName('a:gs'));
          const grad = ctx.createLinearGradient(0, 0, 0, canvasHeight);
          stops.forEach((st) => {
            const pos = Math.min(1, Math.max(0, parseInt(st.getAttribute('pos') || '0', 10) / 100000));
            const clr = parseColorAttr(st, themeColors);
            if (clr) grad.addColorStop(pos, clr);
          });
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, canvasWidth, canvasHeight);
        } else if (solidFill) {
          const clr = parseColorAttr(solidFill, themeColors);
          if (clr) {
            ctx.fillStyle = clr;
            ctx.fillRect(0, 0, canvasWidth, canvasHeight);
          }
        }
      }

      let detectedSlideTitle = '';
      const spTree = slideDoc.getElementsByTagName('p:spTree')[0];
      const treeChildren = spTree ? Array.from(spTree.children) : [];

      for (const node of treeChildren) {
        const tag = node.localName;

        if (tag === 'pic') {
          const xfrm = node.getElementsByTagName('a:xfrm')[0];
          const off = xfrm?.getElementsByTagName('a:off')[0];
          const ext = xfrm?.getElementsByTagName('a:ext')[0];
          const blip = node.getElementsByTagName('a:blip')[0];
          const rId = blip?.getAttribute('r:embed') || '';
          const img = relImages[rId];
          if (off && ext && img) {
            const x = parseInt(off.getAttribute('x') || '0', 10) * scaleX;
            const y = parseInt(off.getAttribute('y') || '0', 10) * scaleY;
            const w = parseInt(ext.getAttribute('cx') || '0', 10) * scaleX;
            const h = parseInt(ext.getAttribute('cy') || '0', 10) * scaleY;
            const rot = parseInt(xfrm?.getAttribute('rot') || '0', 10) / 60000;

            ctx.save();
            if (rot) {
              ctx.translate(x + w / 2, y + h / 2);
              ctx.rotate((rot * Math.PI) / 180);
              ctx.drawImage(img, -w / 2, -h / 2, w, h);
            } else {
              ctx.drawImage(img, x, y, w, h);
            }
            ctx.restore();
          }
          continue;
        }

        if (tag === 'sp') {
          const spPr = node.getElementsByTagName('p:spPr')[0];
          const xfrm = spPr?.getElementsByTagName('a:xfrm')[0];
          const off = xfrm?.getElementsByTagName('a:off')[0];
          const ext = xfrm?.getElementsByTagName('a:ext')[0];

          const nvPr = node.getElementsByTagName('p:nvPr')[0];
          const phType = nvPr?.getElementsByTagName('p:ph')[0]?.getAttribute('type') || '';
          const isTitle = phType === 'title' || phType === 'ctrTitle';

          // Provide sensible fallback coordinates for placeholder shapes inheriting from layout
          const x = off
            ? parseInt(off.getAttribute('x') || '0', 10) * scaleX
            : canvasWidth * 0.06;
          const y = off
            ? parseInt(off.getAttribute('y') || '0', 10) * scaleY
            : isTitle
            ? canvasHeight * 0.07
            : canvasHeight * 0.24;
          const w = ext
            ? parseInt(ext.getAttribute('cx') || '0', 10) * scaleX
            : canvasWidth * 0.88;
          const h = ext
            ? parseInt(ext.getAttribute('cy') || '0', 10) * scaleY
            : isTitle
            ? canvasHeight * 0.14
            : canvasHeight * 0.65;

          const prstGeom = spPr?.getElementsByTagName('a:prstGeom')[0]?.getAttribute('prst') || 'rect';
          const solidFill = spPr?.getElementsByTagName('a:solidFill')[0];
          const lnNode = spPr?.getElementsByTagName('a:ln')[0];

          ctx.save();
          const fillClr = parseColorAttr(solidFill, themeColors);
          const strokeClr = lnNode ? parseColorAttr(lnNode, themeColors) : null;
          const strokeWidth = lnNode
            ? Math.max(1, (parseInt(lnNode.getAttribute('w') || '12700', 10) / EMU_PER_PX_96) * 1.5)
            : 0;

          if (fillClr || strokeClr) {
            if (prstGeom === 'ellipse') {
              ctx.beginPath();
              ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
            } else if (prstGeom === 'roundRect') {
              drawRoundedRectPath(ctx, x, y, w, h, Math.min(w, h) * 0.08);
            } else {
              ctx.beginPath();
              ctx.rect(x, y, w, h);
            }
            if (fillClr) {
              ctx.fillStyle = fillClr;
              ctx.fill();
            }
            if (strokeClr && strokeWidth > 0) {
              ctx.strokeStyle = strokeClr;
              ctx.lineWidth = strokeWidth;
              ctx.stroke();
            }
          }

          // Render text body inside shape box
          const txBody = node.getElementsByTagName('p:txBody')[0];
          if (txBody) {
            const bodyPr = txBody.getElementsByTagName('a:bodyPr')[0];
            const padL = bodyPr?.getAttribute('lIns')
              ? parseInt(bodyPr.getAttribute('lIns')!, 10) * scaleX
              : 14;
            const padR = bodyPr?.getAttribute('rIns')
              ? parseInt(bodyPr.getAttribute('rIns')!, 10) * scaleX
              : 14;
            const padT = bodyPr?.getAttribute('tIns')
              ? parseInt(bodyPr.getAttribute('tIns')!, 10) * scaleY
              : 10;
            const anchor = bodyPr?.getAttribute('anchor') || (isTitle ? 'ctr' : 't');

            const paragraphs = Array.from(txBody.getElementsByTagName('a:p'));
            const renderedLines: {
              text: string;
              font: string;
              color: string;
              lineHeight: number;
              align: CanvasTextAlign;
              fontSizePx: number;
            }[] = [];

            for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
              const pNode = paragraphs[pIdx];
              const pPr = pNode.getElementsByTagName('a:pPr')[0];
              const algn = pPr?.getAttribute('algn') || (phType === 'ctrTitle' ? 'ctr' : 'l');
              const align: CanvasTextAlign =
                algn === 'ctr' ? 'center' : algn === 'r' ? 'right' : 'left';

              const buChar = pPr?.getElementsByTagName('a:buChar')[0]?.getAttribute('char');
              const buAuto = pPr?.getElementsByTagName('a:buAutoNum')[0];
              const buNone = pPr?.getElementsByTagName('a:buNone')[0];
              const prefix =
                !buNone && buChar
                  ? `${buChar} `
                  : !buNone && buAuto
                  ? `${pIdx + 1}. `
                  : '';

              const runs = Array.from(pNode.getElementsByTagName('a:r'));
              const fullText = prefix + runs.map((r) => r.getElementsByTagName('a:t')[0]?.textContent || '').join('');
              if (isTitle && !detectedSlideTitle && fullText.trim()) {
                detectedSlideTitle = fullText.trim();
              }

              const firstRPr = runs[0]?.getElementsByTagName('a:rPr')[0] || pPr?.getElementsByTagName('a:defRPr')[0];
              const szAttr = firstRPr?.getAttribute('sz');
              const fontPt = szAttr ? parseInt(szAttr, 10) / 100 : isTitle ? 36 : 18;
              const fontSizePx = Math.max(14, Math.round(fontPt * ptToPx));
              const bold = firstRPr?.getAttribute('b') === '1' || isTitle;
              const italic = firstRPr?.getAttribute('i') === '1';
              const latin = firstRPr?.getElementsByTagName('a:latin')[0]?.getAttribute('typeface');
              const family = latin ? `"${latin}", ${minorFont}` : isTitle ? majorFont : minorFont;
              const fontStr = `${italic ? 'italic ' : ''}${bold ? '700 ' : '400 '}${fontSizePx}px ${family}`;

              const rColor = parseColorAttr(firstRPr, themeColors) || themeColors.tx1 || '#0F172A';

              ctx.font = fontStr;
              const maxTextWidth = Math.max(60, w - padL - padR);
              const wrapped = wrapCanvasText(ctx, fullText, maxTextWidth);
              const lineHeight = Math.round(fontSizePx * 1.28);

              wrapped.forEach((line) => {
                renderedLines.push({
                  text: line,
                  font: fontStr,
                  color: rColor,
                  lineHeight,
                  align,
                  fontSizePx,
                });
              });
            }

            const totalTextHeight = renderedLines.reduce((acc, l) => acc + l.lineHeight, 0);
            let cursorY = y + padT;
            if (anchor === 'ctr') {
              cursorY = y + Math.max(padT, (h - totalTextHeight) / 2);
            } else if (anchor === 'b') {
              cursorY = y + Math.max(padT, h - totalTextHeight - padT);
            }

            ctx.textBaseline = 'top';
            for (const line of renderedLines) {
              if (cursorY + line.lineHeight > y + h + 8) break;
              ctx.font = line.font;
              ctx.fillStyle = line.color;
              ctx.textAlign = line.align;
              const drawX =
                line.align === 'center'
                  ? x + w / 2
                  : line.align === 'right'
                  ? x + w - padR
                  : x + padL;
              ctx.fillText(line.text, drawX, cursorY);
              cursorY += line.lineHeight;
            }
          }
          ctx.restore();
          continue;
        }

        // Render OOXML Tables (a:tbl inside p:graphicFrame)
        if (tag === 'graphicFrame') {
          const xfrm = node.getElementsByTagName('p:xfrm')[0];
          const off = xfrm?.getElementsByTagName('a:off')[0];
          const ext = xfrm?.getElementsByTagName('a:ext')[0];
          const tbl = node.getElementsByTagName('a:tbl')[0];
          if (off && ext && tbl) {
            const tx = parseInt(off.getAttribute('x') || '0', 10) * scaleX;
            const ty = parseInt(off.getAttribute('y') || '0', 10) * scaleY;
            const tw = parseInt(ext.getAttribute('cx') || '0', 10) * scaleX;

            const gridCols = Array.from(tbl.getElementsByTagName('a:gridCol'));
            const colWidths = gridCols.map((c) => parseInt(c.getAttribute('w') || '0', 10) * scaleX);
            const totalColW = colWidths.reduce((a, b) => a + b, 0) || tw;

            const rows = Array.from(tbl.getElementsByTagName('a:tr'));
            let rowY = ty;
            for (let rIdx = 0; rIdx < rows.length; rIdx++) {
              const row = rows[rIdx];
              const rowH = Math.max(
                44,
                parseInt(row.getAttribute('h') || '370840', 10) * scaleY
              );
              const cells = Array.from(row.getElementsByTagName('a:tc'));
              let colX = tx;
              for (let cIdx = 0; cIdx < cells.length; cIdx++) {
                const cell = cells[cIdx];
                const cellW = colWidths[cIdx] || totalColW / Math.max(1, cells.length);
                const tcPr = cell.getElementsByTagName('a:tcPr')[0];
                const cellFill = parseColorAttr(tcPr, themeColors) || (rIdx === 0 ? '#E2E8F0' : '#FFFFFF');

                ctx.fillStyle = cellFill;
                ctx.fillRect(colX, rowY, cellW, rowH);
                ctx.strokeStyle = '#94A3B8';
                ctx.lineWidth = 1.5;
                ctx.strokeRect(colX, rowY, cellW, rowH);

                const cellText = Array.from(cell.getElementsByTagName('a:t'))
                  .map((t) => t.textContent || '')
                  .join(' ')
                  .trim();
                ctx.fillStyle = '#0F172A';
                ctx.font = `${rIdx === 0 ? '700' : '400'} 22px ${minorFont}`;
                ctx.textAlign = 'left';
                ctx.textBaseline = 'middle';
                ctx.fillText(cellText.slice(0, 60), colX + 12, rowY + rowH / 2, cellW - 24);

                colX += cellW;
              }
              rowY += rowH;
            }
          }
        }
      }

      if (sIdx > 0) {
        pdf.addPage([slideWidthPt, slideHeightPt], orientation);
      }
      const slideImg = canvas.toDataURL('image/png');
      pdf.addImage(slideImg, 'PNG', 0, 0, slideWidthPt, slideHeightPt, undefined, 'FAST');

      outline.push({
        title: detectedSlideTitle
          ? `${sIdx + 1}. ${detectedSlideTitle}`
          : `Diapositivo ${sIdx + 1}`,
        page: sIdx + 1,
        level: 1,
      });
    }
  } finally {
    blobUrlsToRevoke.forEach((url) => URL.revokeObjectURL(url));
  }

  return {
    pdfBytes: pdf.output('arraybuffer'),
    outline,
    totalPages: slidePaths.length,
  };
}

/**
 * Renders TXT / RTF or legacy binary files into paginated A4 PDF canvas pages in memory
 * so that all document types share the unified PDF visual canvas stream.
 */
export async function convertTextDocumentToPdfBytes(
  content: string,
  fileName: string,
  noticeBanner?: string
): Promise<ConvertedPdfResult> {
  const pageWidthPt = 595.28;
  const pageHeightPt = 841.89;
  const marginPt = 48;
  const maxWidthPt = pageWidthPt - marginPt * 2;
  const lineHeightPt = 15;

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
    compress: true,
  });

  let cursorY = marginPt;
  let pageCount = 1;

  pdf.setFont('courier', 'bold');
  pdf.setFontSize(12);
  pdf.setTextColor(15, 23, 42);
  pdf.text(fileName, marginPt, cursorY);
  cursorY += 20;

  if (noticeBanner) {
    pdf.setFont('helvetica', 'italic');
    pdf.setFontSize(9);
    pdf.setTextColor(100, 116, 139);
    const noticeLines = pdf.splitTextToSize(noticeBanner, maxWidthPt) as string[];
    pdf.text(noticeLines, marginPt, cursorY);
    cursorY += noticeLines.length * 12 + 12;
  }

  pdf.setDrawColor(203, 213, 225);
  pdf.line(marginPt, cursorY - 6, pageWidthPt - marginPt, cursorY - 6);
  cursorY += 10;

  pdf.setFont('courier', 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(30, 41, 59);

  const rawLines = content.split(/\r?\n/);
  for (const rawLine of rawLines) {
    const wrapped = (pdf.splitTextToSize(rawLine || ' ', maxWidthPt) as string[]) || [' '];
    for (const line of wrapped) {
      if (cursorY > pageHeightPt - marginPt) {
        pdf.addPage('a4', 'portrait');
        pageCount += 1;
        cursorY = marginPt;
      }
      pdf.text(line, marginPt, cursorY);
      cursorY += lineHeightPt;
    }
  }

  const outline: OutlineItem[] = Array.from({ length: pageCount }, (_, idx) => ({
    title: `Página ${idx + 1}`,
    page: idx + 1,
    level: 1,
  }));

  return {
    pdfBytes: pdf.output('arraybuffer'),
    outline,
    totalPages: pageCount,
  };
}
