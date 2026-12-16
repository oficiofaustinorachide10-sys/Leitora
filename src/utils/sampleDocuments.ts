import { jsPDF } from 'jspdf';
import { ParsedDocument } from '../types/reader';

function buildMonografiaPdfBytes(): ArrayBuffer {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });

  // Page 1
  pdf.setFillColor(15, 23, 42);
  pdf.rect(0, 0, 595.28, 86, 'F');
  pdf.setTextColor(248, 250, 252);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(18);
  pdf.text('LEITORA OFFICE — Monografia Técnica', 48, 46);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(148, 163, 184);
  pdf.text('Documento PDF Nativo · Renderização Fiel 1:1 em Modo Somente Leitura', 48, 66);

  pdf.setTextColor(15, 23, 42);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(13);
  pdf.text('1. Arquitectura Offline e Motor PDFium / PDF.js', 48, 128);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10.5);
  pdf.setTextColor(51, 65, 85);
  const p1 = pdf.splitTextToSize(
    'O LEITORA OFFICE renderiza todas as páginas em canvas de alta resolução sem extrair ou reescrever o conteúdo original. Margens, fontes incorporadas, tabelas e elementos gráficos permanecem idênticos ao ficheiro original.',
    499
  ) as string[];
  pdf.text(p1, 48, 150);

  pdf.setTextColor(15, 23, 42);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(13);
  pdf.text('2. Isolamento de Estado por Separador', 48, 224);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10.5);
  pdf.setTextColor(51, 65, 85);
  const p2 = pdf.splitTextToSize(
    'Cada separador aberto mantém de forma independente o seu nível de zoom, rotação, página actual e posição exacta de scroll, permitindo consultar vários relatórios e apresentações em paralelo.',
    499
  ) as string[];
  pdf.text(p2, 48, 246);

  // Embedded diagram frame
  pdf.setDrawColor(203, 213, 225);
  pdf.setFillColor(248, 250, 252);
  pdf.roundedRect(48, 308, 499, 130, 6, 6, 'FD');
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  pdf.setTextColor(2, 132, 199);
  pdf.text('Pipeline Unificado de Renderização Visual', 68, 336);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(51, 65, 85);
  pdf.text('PDF / DOCX / PPTX  -->  Stream PDF em Memória  -->  Canvas Alta Resolução (PDF.js)', 68, 366);
  pdf.text('Estado Isolado por Aba: Scroll Y/X  ·  Zoom Independiente  ·  Rotação 90°', 68, 392);

  pdf.setFontSize(9);
  pdf.setTextColor(100, 116, 139);
  pdf.text('Página 1 de 2 · LEITORA OFFICE', 48, 804);

  // Page 2
  pdf.addPage('a4', 'portrait');
  pdf.setTextColor(15, 23, 42);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(14);
  pdf.text('3. Compatibilidade Windows 11 e Atalhos Corporativos', 48, 64);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10.5);
  pdf.setTextColor(51, 65, 85);
  const bullets = [
    '• Windows 11 Desktop: Instalação directa offline via Edge/Chrome sem ficheiros ZIP.',
    '• Leitura Protegida: Nenhuma ferramenta de edição de texto ou imagem é disponibilizada.',
    '• Ctrl+O: Abrir ficheiros locais | Ctrl+B: Recolher painel lateral | F11: Ecrã inteiro.',
    '• Arrastar e largar: Abra múltiplos PDF, DOCX, PPTX e imagens em simultâneo.',
  ];
  let y = 96;
  bullets.forEach((b) => {
    pdf.text(b, 48, y);
    y += 22;
  });

  pdf.setFontSize(9);
  pdf.setTextColor(100, 116, 139);
  pdf.text('Página 2 de 2 · LEITORA OFFICE', 48, 804);

  return pdf.output('arraybuffer');
}

function buildTrabalhoDocxVisualPdfBytes(): ArrayBuffer {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });

  // Mimics 1:1 paginated A4 Word document layout
  pdf.setDrawColor(226, 232, 240);
  pdf.line(56, 56, 539, 56);
  pdf.setFont('times', 'italic');
  pdf.setFontSize(9);
  pdf.setTextColor(100, 116, 139);
  pdf.text('Trabalho.docx — Relatório Técnico Corporativo', 56, 46);

  pdf.setFont('times', 'bold');
  pdf.setFontSize(20);
  pdf.setTextColor(15, 23, 42);
  pdf.text('Relatório de Conformidade Documental', 56, 98);

  pdf.setFont('times', 'normal');
  pdf.setFontSize(11.5);
  pdf.setTextColor(30, 41, 59);
  const intro = pdf.splitTextToSize(
    'Este documento Word (.docx) é exibido em fidelidade visual 1:1 através do pipeline OOXML-para-PDF em memória, preservando margens A4, cabeçalhos, tipografia serifada, tabelas formatadas e espaçamento original sem conversão para texto simples.',
    483
  ) as string[];
  pdf.text(intro, 56, 128);

  pdf.setFont('times', 'bold');
  pdf.setFontSize(14);
  pdf.setTextColor(15, 23, 42);
  pdf.text('1. Matriz de Formatos e Motores Visuais', 56, 206);

  // Table header
  const colX = [56, 176, 336, 539];
  pdf.setFillColor(241, 245, 249);
  pdf.rect(56, 224, 483, 28, 'F');
  pdf.setDrawColor(148, 163, 184);
  pdf.rect(56, 224, 483, 112);
  [176, 336].forEach((x) => pdf.line(x, 224, x, 336));
  [252, 280, 308].forEach((yLine) => pdf.line(56, yLine, 539, yLine));

  pdf.setFont('times', 'bold');
  pdf.setFontSize(10.5);
  pdf.text('Formato', colX[0] + 10, 242);
  pdf.text('Pipeline Visual', colX[1] + 10, 242);
  pdf.text('Garantia', colX[2] + 10, 242);

  const rows = [
    ['PDF (.pdf)', 'PDF.js / PDFium Canvas', 'Layout original milimétrico'],
    ['Word (.docx)', 'docx-preview -> PDF Canvas', 'Margens, tabelas e fontes intactas'],
    ['PowerPoint (.pptx)', 'DrawingML -> PDF Canvas', 'Diapositivos e imagens 1:1'],
  ];
  pdf.setFont('times', 'normal');
  rows.forEach((r, idx) => {
    const rowY = 270 + idx * 28;
    pdf.text(r[0], colX[0] + 10, rowY);
    pdf.text(r[1], colX[1] + 10, rowY);
    pdf.text(r[2], colX[2] + 10, rowY);
  });

  pdf.setFont('times', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(100, 116, 139);
  pdf.text('1', 297, 804, { align: 'center' });

  return pdf.output('arraybuffer');
}

function buildApresentacaoPptxVisualPdfBytes(): ArrayBuffer {
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'pt', format: [960, 540] });

  // Slide 1 — Hero dark corporate slide
  pdf.setFillColor(15, 23, 42);
  pdf.rect(0, 0, 960, 540, 'F');
  pdf.setFillColor(2, 132, 199);
  pdf.rect(0, 0, 18, 540, 'F');

  pdf.setTextColor(56, 189, 248);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(12);
  pdf.text('LEITORA OFFICE · APRESENTAÇÃO EXECUTIVA', 64, 96);

  pdf.setTextColor(248, 250, 252);
  pdf.setFontSize(36);
  pdf.text('Visualização Fiel 1:1 de Documentos', 64, 186);

  pdf.setTextColor(203, 213, 225);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(16);
  pdf.text(
    'Renderização contínua estilo PDF para PDF, Word e PowerPoint no Windows 11.',
    64,
    240
  );

  pdf.setDrawColor(51, 65, 85);
  pdf.setFillColor(30, 41, 59);
  pdf.roundedRect(64, 310, 820, 130, 8, 8, 'FD');
  pdf.setTextColor(248, 250, 252);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(13);
  pdf.text('Sem extração de texto simples · Sem ferramentas de edição · 100% Offline', 92, 355);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(12);
  pdf.setTextColor(148, 163, 184);
  pdf.text('Cada diapositivo preserva formas vectoriais, cores do tema, tabelas e imagens.', 92, 392);

  pdf.setFontSize(10);
  pdf.text('Diapositivo 1 / 2', 880, 506, { align: 'right' });

  // Slide 2 — Light corporate slide
  pdf.addPage([960, 540], 'landscape');
  pdf.setFillColor(248, 250, 252);
  pdf.rect(0, 0, 960, 540, 'F');
  pdf.setFillColor(15, 23, 42);
  pdf.rect(0, 0, 960, 76, 'F');

  pdf.setTextColor(248, 250, 252);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(22);
  pdf.text('Fluxo Multi-Abas e Controlo Independente', 48, 48);

  const cards = [
    { title: 'Abas Isoladas', desc: 'Zoom, rotação e posição de scroll preservados por documento.' },
    { title: 'Motor PDF.js', desc: 'Canvas de alta resolução com worker isolado em produção.' },
    { title: 'Windows 11', desc: 'Instalação directa no sistema com funcionamento offline.' },
  ];

  cards.forEach((c, idx) => {
    const x = 48 + idx * 296;
    pdf.setFillColor(255, 255, 255);
    pdf.setDrawColor(203, 213, 225);
    pdf.roundedRect(x, 128, 272, 280, 8, 8, 'FD');
    pdf.setFillColor(2, 132, 199);
    pdf.rect(x, 128, 272, 8, 'F');

    pdf.setTextColor(15, 23, 42);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(16);
    pdf.text(c.title, x + 24, 178);

    pdf.setTextColor(71, 85, 105);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(12);
    const wrapped = pdf.splitTextToSize(c.desc, 224) as string[];
    pdf.text(wrapped, x + 24, 214);
  });

  pdf.setTextColor(100, 116, 139);
  pdf.setFontSize(10);
  pdf.text('Diapositivo 2 / 2', 880, 506, { align: 'right' });

  return pdf.output('arraybuffer');
}

export function createSampleDocuments(): ParsedDocument[] {
  const monografiaPdf = buildMonografiaPdfBytes();
  const trabalhoPdf = buildTrabalhoDocxVisualPdfBytes();
  const apresentacaoPdf = buildApresentacaoPptxVisualPdfBytes();

  return [
    {
      id: 'sample-pdf-monografia',
      name: 'Monografia.pdf',
      extension: 'pdf',
      formatLabel: 'PDF',
      category: 'pdf',
      sizeBytes: monografiaPdf.byteLength,
      lastModified: Date.now(),
      isSample: true,
      engineLabel: 'Motor PDF.js / PDFium (Canvas 1:1)',
      totalPages: 2,
      outline: [
        { title: '1. Arquitectura Offline e Motor PDFium', page: 1, level: 1 },
        { title: '2. Isolamento de Estado por Separador', page: 1, level: 1 },
        { title: '3. Compatibilidade Windows 11', page: 2, level: 1 },
      ],
      pdfBytes: monografiaPdf,
    },
    {
      id: 'sample-docx-trabalho',
      name: 'Trabalho.docx',
      extension: 'docx',
      formatLabel: 'DOCX',
      category: 'word',
      sizeBytes: trabalhoPdf.byteLength,
      lastModified: Date.now(),
      isSample: true,
      engineLabel: 'Pipeline Visual DOCX -> PDF (Canvas 1:1)',
      totalPages: 1,
      outline: [
        { title: 'Relatório de Conformidade Documental', page: 1, level: 1 },
        { title: '1. Matriz de Formatos e Motores Visuais', page: 1, level: 2 },
      ],
      pdfBytes: trabalhoPdf,
    },
    {
      id: 'sample-pptx-apresentacao',
      name: 'Apresentação.pptx',
      extension: 'pptx',
      formatLabel: 'PPTX',
      category: 'powerpoint',
      sizeBytes: apresentacaoPdf.byteLength,
      lastModified: Date.now(),
      isSample: true,
      engineLabel: 'Pipeline Visual PPTX -> PDF (Canvas 1:1)',
      totalPages: 2,
      outline: [
        { title: '1. Visualização Fiel 1:1 de Documentos', page: 1, level: 1 },
        { title: '2. Fluxo Multi-Abas e Controlo Independente', page: 2, level: 1 },
      ],
      pdfBytes: apresentacaoPdf,
    },
  ];
}
