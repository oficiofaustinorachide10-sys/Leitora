import { ParsedDocument } from '../types/reader';

/**
 * Generates a valid multi-page PDF-1.4 binary in-memory so sample PDFs
 * are rendered by the real pdfjs-dist engine completely offline.
 */
function buildSamplePdfBytes(): ArrayBuffer {
  const pagesContent = [
    [
      'BT /F1 18 Tf 54 740 Td (LEITORA OFFICE - Monografia Tecnica) Tj ET',
      'BT /F1 11 Tf 54 712 Td (Documento de demonstracao em formato PDF nativo - Modo Somente Leitura) Tj ET',
      'BT /F1 10 Tf 54 680 Td (1. Arquitectura Offline e Independencia de Rede) Tj ET',
      'BT /F1 10 Tf 54 662 Td (O LEITORA OFFICE foi concebido para operar integralmente sem ligacao a Internet.) Tj ET',
      'BT /F1 10 Tf 54 646 Td (Todos os motores de renderizacao PDFium, LibreOfficeKit e descodificadores de imagem) Tj ET',
      'BT /F1 10 Tf 54 630 Td (sao empacotados localmente no instalador para Windows 7, 8, 8.1, 10 e 11.) Tj ET',
      'BT /F1 10 Tf 54 596 Td (2. Garantia de Integridade e Leitura Protegida) Tj ET',
      'BT /F1 10 Tf 54 578 Td (Nenhuma ferramenta de edicao, alteracao de texto ou modificacao de imagem e exposta.) Tj ET',
      'BT /F1 10 Tf 54 562 Td (Isto assegura conformidade documental em auditorias, escolas e escritorios.) Tj ET',
      'BT /F1 9 Tf 54 60 Td (Pagina 1 de 2 - LEITORA OFFICE) Tj ET',
    ].join('\n'),
    [
      'BT /F1 16 Tf 54 740 Td (3. Especificacoes de Compatibilidade Windows) Tj ET',
      'BT /F1 10 Tf 54 708 Td (- Windows 11 e Windows 10: compilacao principal x64 com aceleracao nativa.) Tj ET',
      'BT /F1 10 Tf 54 690 Td (- Windows 8 e Windows 8.1: suporte completo a interfaces DPI e atalhos.) Tj ET',
      'BT /F1 10 Tf 54 672 Td (- Windows 7 SP1: perfil de compatibilidade dedicado sem dependencias externas.) Tj ET',
      'BT /F1 10 Tf 54 636 Td (4. Atalhos de Teclado Recomendados) Tj ET',
      'BT /F1 10 Tf 54 618 Td (Ctrl+O: Abrir Ficheiro | Ctrl+B: Painel Lateral | Ctrl+F: Pesquisar) Tj ET',
      'BT /F1 10 Tf 54 600 Td (F11: Ecra Inteiro | Setas: Navegar Paginas | Ctrl +/-: Ajustar Zoom) Tj ET',
      'BT /F1 9 Tf 54 60 Td (Pagina 2 de 2 - LEITORA OFFICE) Tj ET',
    ].join('\n'),
  ];

  // Build clean PDF object table
  const objects: string[] = [];
  // 1: Catalog, 2: Pages, 3: Font
  objects.push('1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj');
  objects.push('2 0 obj << /Type /Pages /Kids [4 0 R 6 0 R] /Count 2 >> endobj');
  objects.push('3 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj');

  pagesContent.forEach((stream, idx) => {
    const pageObjNum = 4 + idx * 2;
    const contentObjNum = 5 + idx * 2;
    objects.push(
      `${pageObjNum} 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentObjNum} 0 R >> endobj`
    );
    objects.push(
      `${contentObjNum} 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj`
    );
  });

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj + '\n';
  }
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  const encoder = new TextEncoder();
  return encoder.encode(pdf).buffer;
}

export function createSampleDocuments(): ParsedDocument[] {
  const pdfBytes = buildSamplePdfBytes();

  const docxHtml = `
    <h1>Relatório Técnico de Trabalho — Sistema Corporativo</h1>
    <p>Este documento demonstra a visualização de ficheiros <strong>Word (.docx / .doc)</strong> no ambiente de leitura protegida do <strong>LEITORA OFFICE</strong>, sem necessidade de ter o Microsoft Office instalado.</p>
    <h2>1. Requisitos de Leitura Exclusiva</h2>
    <p>A aplicação bloqueia qualquer alteração estrutural, formatação ou gravação sobre o ficheiro original. Os utilizadores podem navegar por capítulos, ampliar o texto e pesquisar termos instantaneamente.</p>
    <table>
      <thead>
        <tr>
          <th>Categoria</th>
          <th>Extensões Suportadas</th>
          <th>Motor Integrado</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>PDF</td>
          <td>.pdf</td>
          <td>PDFium Offline</td>
        </tr>
        <tr>
          <td>Word</td>
          <td>.doc, .docx</td>
          <td>LibreOfficeKit / OpenXML</td>
        </tr>
        <tr>
          <td>Apresentações</td>
          <td>.ppt, .pptx</td>
          <td>LibreOfficeKit / SlideML</td>
        </tr>
        <tr>
          <td>Texto e Imagens</td>
          <td>.txt, .rtf, .png, .jpg, .webp, .tiff</td>
          <td>Nativo Offline</td>
        </tr>
      </tbody>
    </table>
    <h2>2. Gestão por Múltiplos Separadores</h2>
    <p>Tal como nos programas desktop profissionais, cada ficheiro aberto ocupa o seu próprio separador no topo da janela, permitindo alternar entre PDFs, documentos Word, apresentações PowerPoint e imagens sem fechar os restantes ficheiros.</p>
    <h3>2.1. Modo Escuro e Conforto Visual</h3>
    <p>O tema escuro reduz a fadiga ocular durante leituras prolongadas de relatórios, monografias e contratos extensos.</p>
  `;

  const docxPlainText =
    'Relatório Técnico de Trabalho — Sistema Corporativo. Este documento demonstra a visualização de ficheiros Word (.docx / .doc) no ambiente de leitura protegida do LEITORA OFFICE. Requisitos de Leitura Exclusiva. Gestão por Múltiplos Separadores. Modo Escuro e Conforto Visual.';

  return [
    {
      id: 'sample-pdf-monografia',
      name: 'Monografia.pdf',
      extension: 'pdf',
      formatLabel: 'PDF',
      category: 'pdf',
      sizeBytes: pdfBytes.byteLength,
      lastModified: Date.now(),
      isSample: true,
      engineLabel: 'Motor PDFium / PDF.js Offline',
      totalPages: 2,
      outline: [
        { title: '1. Arquitectura Offline e Independência', page: 1, level: 1 },
        { title: '2. Garantia de Integridade', page: 1, level: 1 },
        { title: '3. Compatibilidade Windows 7–11', page: 2, level: 1 },
        { title: '4. Atalhos de Teclado', page: 2, level: 1 },
      ],
      pdfBytes,
      pdfPageTexts: [
        'LEITORA OFFICE - Monografia Tecnica. Documento de demonstracao em formato PDF nativo - Modo Somente Leitura. 1. Arquitectura Offline e Independencia de Rede. 2. Garantia de Integridade e Leitura Protegida.',
        '3. Especificacoes de Compatibilidade Windows: Windows 11, Windows 10, Windows 8, Windows 8.1, Windows 7 SP1. 4. Atalhos de Teclado Recomendados.',
      ],
    },
    {
      id: 'sample-docx-trabalho',
      name: 'Trabalho.docx',
      extension: 'docx',
      formatLabel: 'DOCX',
      category: 'word',
      sizeBytes: 18420,
      lastModified: Date.now(),
      isSample: true,
      engineLabel: 'Motor OpenXML / LibreOfficeKit',
      totalPages: 1,
      outline: [
        { title: 'Relatório Técnico de Trabalho', page: 1, level: 1 },
        { title: '1. Requisitos de Leitura Exclusiva', page: 1, level: 2 },
        { title: '2. Gestão por Múltiplos Separadores', page: 1, level: 2 },
        { title: '2.1. Modo Escuro e Conforto Visual', page: 1, level: 3 },
      ],
      htmlContent: docxHtml,
      plainText: docxPlainText,
    },
    {
      id: 'sample-pptx-apresentacao',
      name: 'Apresentação.pptx',
      extension: 'pptx',
      formatLabel: 'PPTX',
      category: 'powerpoint',
      sizeBytes: 42150,
      lastModified: Date.now(),
      isSample: true,
      engineLabel: 'Motor SlideML / LibreOfficeKit',
      totalPages: 3,
      outline: [
        { title: 'Diapositivo 1: LEITORA OFFICE', page: 1, level: 1 },
        { title: 'Diapositivo 2: Formatos Suportados', page: 2, level: 1 },
        { title: 'Diapositivo 3: Segurança e Instalação Windows', page: 3, level: 1 },
      ],
      slides: [
        {
          index: 1,
          title: 'LEITORA OFFICE — Leitor Universal Desktop',
          paragraphs: [
            'Aplicação profissional concebida exclusivamente para leitura de documentos em Windows 7, 8, 8.1, 10 e 11.',
            'Funcionamento 100% offline após a instalação, sem dependência de navegador ou ligação à Internet.',
            'Interface de múltiplos separadores com modo claro, modo escuro e painel lateral recolhível.',
          ],
          notes: 'Nota do apresentador: Demonstração de leitura protegida de ficheiros PowerPoint sem necessidade de Microsoft Office.',
        },
        {
          index: 2,
          title: 'Motores de Leitura Integrados no Pacote',
          paragraphs: [
            'PDFium: Renderização fiel de documentos PDF com pesquisa de texto, rotação e miniaturas.',
            'LibreOfficeKit: Leitura nativa de DOC, DOCX, PPT e PPTX sem dependências externas.',
            'Descodificador de Texto e Imagens: Suporte imediato a TXT, RTF, JPG, PNG, BMP, GIF, WEBP e TIFF.',
          ],
          notes: 'Todos os formatos abrem no mesmo ambiente unificado com controlo de zoom e ecrã inteiro.',
        },
        {
          index: 3,
          title: 'Instalação e Associação de Ficheiros',
          paragraphs: [
            'Instalador Windows (.exe) com escolha de directório personalizado.',
            'Criação de atalho no Ambiente de Trabalho, Menu Iniciar e desinstalador padrão.',
            'Associação directa de extensões PDF, DOCX e PPTX para abertura com duplo clique.',
          ],
          notes: 'Pode testar este leitor agora mesmo arrastando qualquer ficheiro do seu dispositivo para esta janela.',
        },
      ],
      plainText:
        'LEITORA OFFICE Leitor Universal Desktop. Motores de Leitura Integrados no Pacote. Instalação e Associação de Ficheiros.',
    },
  ];
}
