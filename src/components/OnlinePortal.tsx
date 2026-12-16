import React, { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  Copy,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileText,
  Laptop,
  Lock,
  Monitor,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import heroWorkstationImg from '../assets/images/leitora_hero_workstation_1797409726359.jpg';
import offlineHardwareImg from '../assets/images/leitora_offline_hardware_1797409726962.jpg';
import { PWAInstallButton } from './PWAInstallButton';

interface OnlinePortalProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onLaunchReader: () => void;
}

const FORMAT_ROWS = [
  {
    category: 'PDF',
    extensions: '.pdf',
    engine: 'Motor PDF.js / PDFium (Canvas Alta Resolução)',
    capabilities: 'Stream visual contínua, miniaturas reais, rotação 90° e zoom independente por aba',
    icon: FileText,
  },
  {
    category: 'Word',
    extensions: '.docx, .doc',
    engine: 'Pipeline OOXML -> PDF em Memória (Canvas 1:1)',
    capabilities: 'Fidelidade 1:1 de fontes, margens A4, tabelas, cabeçalhos e imagens sem extração de texto',
    icon: BookOpen,
  },
  {
    category: 'PowerPoint',
    extensions: '.pptx, .ppt',
    engine: 'Pipeline DrawingML -> PDF em Memória (Canvas 1:1)',
    capabilities: 'Renderização fiel de diapositivos, formas vectoriais, fundos, tabelas e imagens embutidas',
    icon: FileSpreadsheet,
  },
  {
    category: 'Texto',
    extensions: '.txt, .rtf',
    engine: 'Motor Paginado -> PDF Canvas',
    capabilities: 'Conversão paginada em memória exibida na mesma stream visual protegida',
    icon: FileCode2,
  },
  {
    category: 'Imagens',
    extensions: '.jpg, .jpeg, .png, .bmp, .gif, .webp, .tiff',
    engine: 'Descodificador Gráfico Nativo',
    capabilities: 'Zoom de precisão, rotação 90°, dimensões originais e ecrã inteiro',
    icon: FileImage,
  },
];

const WINDOWS_INSTALL_STEPS = [
  {
    os: 'Windows 11 Desktop (Instalação Directa Offline sem ZIP)',
    steps: [
      'Abra o endereço da aplicação no Microsoft Edge ou Google Chrome directamente no seu computador com Windows 11.',
      'Clique em "Instalar no Windows 11" (ou no ícone de instalação na barra de endereço).',
      'O Windows 11 cria o atalho no Ambiente de Trabalho, Menu Iniciar e Definições > Aplicações com todos os motores visuais 1:1 em cache offline.',
    ],
  },
  {
    os: 'Ambiente Nativo C# / WPF (.exe)',
    steps: [
      'Este portal web corre numa infra-estrutura estática Linux e não compila binários executáveis .exe directamente no servidor.',
      'A versão instalável para Windows 11 acima inclui integralmente todas as funcionalidades de visualização 1:1, múltiplas abas e funcionamento offline.',
    ],
  },
];

export const OnlinePortal: React.FC<OnlinePortalProps> = ({
  theme,
  onToggleTheme,
  onLaunchReader,
}) => {
  const [heroImgError, setHeroImgError] = useState(false);
  const [hardwareImgError, setHardwareImgError] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const handleCopyWinLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href.split('#')[0]);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 3000);
    } catch {
      setCopiedLink(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top Bar Contract: strictly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#inicio"
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0"
          >
            LEITORA OFFICE
          </a>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a
              href="#formatos"
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Formatos
            </a>
            <a
              href="#arquitectura"
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Fidelidade 1:1
            </a>
            <a
              href="#instalar"
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Windows 11
            </a>
            <a
              href="#compatibilidade"
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Especificações
            </a>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onLaunchReader}
              className="rounded-lg bg-sky-600 hover:bg-sky-700 px-4 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Abrir Leitor Offline
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="inicio" className="mx-auto max-w-7xl px-6 pt-12 pb-16 lg:pt-16 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between gap-8">
            <div>
              <p className="text-xs font-medium tracking-wide text-sky-700 dark:text-sky-400">
                Aplicação Desktop Windows 11 · Renderização Fiel 1:1 Somente Leitura
              </p>
              <h1
                className="mt-4 font-display font-bold tracking-tight text-slate-900 dark:text-slate-50 leading-[1.08]"
                style={{
                  fontSize: 'clamp(2.25rem, 4vw, 3.5rem)',
                  textWrap: 'balance',
                }}
              >
                Leitor universal de documentos com fidelidade visual 1:1 para Windows 11.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
                O <strong>LEITORA OFFICE</strong> processa PDF, Word e PowerPoint
                como uma stream visual contínua em canvas de alta resolução —
                preservando fontes, margens, tabelas e imagens intactas, com abas
                independentes, modo escuro e funcionamento offline completo.
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onLaunchReader}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-700 px-5 py-3 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Monitor className="w-4 h-4" />
                  Abrir LEITORA OFFICE
                </button>
                <PWAInstallButton variant="secondary" />
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="#instalar"
                  className="text-xs font-semibold text-sky-700 dark:text-sky-400 hover:underline underline-offset-4"
                >
                  Instalação directa no Windows 11 sem ZIP
                </a>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  {theme === 'dark' ? (
                    <>
                      <Sun className="w-3.5 h-3.5 text-amber-400" />
                      <span>Modo Claro</span>
                    </>
                  ) : (
                    <>
                      <Moon className="w-3.5 h-3.5" />
                      <span>Modo Escuro</span>
                    </>
                  )}
                </button>
              </div>

              <div className="pt-2 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>Stream visual PDF 1:1</span>
                <span aria-hidden="true">·</span>
                <span>Scroll e zoom isolados por aba</span>
                <span aria-hidden="true">·</span>
                <span>Sem extração de texto nem edição</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 flex">
            {!heroImgError ? (
              <div className="w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-900 shadow-lg">
                <img
                  src={heroWorkstationImg}
                  alt="Estação de trabalho Windows 11 executando o leitor multi-abas LEITORA OFFICE em modo escuro"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="h-full w-full object-cover min-h-[280px]"
                />
              </div>
            ) : (
              <div className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-900 p-8 flex flex-col justify-between min-h-[300px] text-slate-100">
                <div className="text-xs font-mono text-sky-400">
                  LEITORA OFFICE · Windows 11 Desktop
                </div>
                <div>
                  <div className="text-2xl font-display font-bold">
                    PDF · DOCX · PPTX · TXT · Imagens
                  </div>
                  <p className="mt-2 text-sm text-slate-400">
                    Stream visual contínua 1:1 com múltiplos separadores e
                    funcionamento offline.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Full-width 4-column summary strip below hero */}
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
          <div className="p-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Fidelidade Gráfica
            </div>
            <div className="mt-1 font-display text-xl font-bold">
              Canvas 1:1 Contínuo
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Fontes, margens, tabelas e imagens intactas
            </div>
          </div>
          <div className="p-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Isolamento por Aba
            </div>
            <div className="mt-1 font-display text-xl font-bold">
              Scroll & Zoom Próprios
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Cada separador guarda a sua posição exacta
            </div>
          </div>
          <div className="p-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Execução Offline
            </div>
            <div className="mt-1 font-display text-xl font-bold">
              Motores em Memória
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Zero envio de documentos para a rede
            </div>
          </div>
          <div className="p-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Plataforma Alvo
            </div>
            <div className="mt-1 font-display text-xl font-bold">
              Windows 11 Desktop
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Instalação directa sem ZIP nem falsos positivos
            </div>
          </div>
        </div>
      </section>

      {/* Section 1: Formatos Suportados */}
      <section
        id="formatos"
        className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 py-16 lg:py-20"
      >
        <div className="mx-auto max-w-7xl px-6">
          <div className="max-w-2xl">
            <h2
              className="font-display text-2xl sm:text-3xl font-bold tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              Pipeline unificado de renderização visual sem extração de texto
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-300">
              Documentos PDF, Word e PowerPoint convergem no mesmo motor gráfico
              de alta resolução em canvas contínuo, preservando o layout original
              milimetricamente.
            </p>
          </div>

          <div className="mt-8 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/40">
                  <th className="py-3.5 px-5">Categoria</th>
                  <th className="py-3.5 px-5">Extensões</th>
                  <th className="py-3.5 px-5">Pipeline de Renderização</th>
                  <th className="py-3.5 px-5">Garantia Visual 1:1</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {FORMAT_ROWS.map((row) => {
                  const Icon = row.icon;
                  return (
                    <tr
                      key={row.category}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-4 px-5 font-semibold whitespace-nowrap">
                        <span className="inline-flex items-center gap-2.5">
                          <Icon className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                          {row.category}
                        </span>
                      </td>
                      <td className="py-4 px-5 font-mono text-xs text-slate-700 dark:text-slate-300">
                        {row.extensions}
                      </td>
                      <td className="py-4 px-5 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {row.engine}
                      </td>
                      <td className="py-4 px-5 text-slate-600 dark:text-slate-400">
                        {row.capabilities}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Section 2: Arquitectura Desktop & Fidelidade */}
      <section
        id="arquitectura"
        className="border-t border-slate-200 dark:border-slate-800 py-16 lg:py-20"
      >
        <div className="mx-auto max-w-7xl px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-5 flex">
              {!hardwareImgError ? (
                <div className="w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-900">
                  <img
                    src={offlineHardwareImg}
                    alt="Portátil Windows 11 e armazenamento externo offline representando operação local segura"
                    referrerPolicy="no-referrer"
                    onError={() => setHardwareImgError(true)}
                    className="h-full w-full object-cover min-h-[280px]"
                  />
                </div>
              ) : (
                <div className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 p-8 flex items-center justify-center">
                  <Laptop className="w-12 h-12 text-slate-500" />
                </div>
              )}
            </div>

            <div className="lg:col-span-7 flex flex-col justify-center">
              <h2
                className="font-display text-2xl sm:text-3xl font-bold tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                Arquitectura de leitura protegida para estações Windows 11
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-300">
                Cada funcionalidade disponível no portal funciona integralmente
                na aplicação instalada em desktop Windows 11.
              </p>

              <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
                  <h3 className="font-display text-base font-semibold">
                    01. Stream Visual Estilo PDF
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                    Páginas e diapositivos são compostos como imagens/canvas de
                    alta resolução, mantendo margens e tabelas fiéis.
                  </p>
                </div>

                <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
                  <h3 className="font-display text-base font-semibold">
                    02. Estado Independente por Aba
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                    Alterne entre múltiplos ficheiros preservando o scroll exacto,
                    nível de zoom, rotação e página de cada separador.
                  </p>
                </div>

                <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
                  <h3 className="font-display text-base font-semibold">
                    03. Painel Lateral Recolhível
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                    Miniaturas em canvas reais, índice clicável, metadados do
                    ficheiro e histórico recente local.
                  </p>
                </div>

                <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
                  <h3 className="font-display text-base font-semibold">
                    04. Qualidade Sem Compromissos
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                    Workers isolados em memória e cache completa de assets para
                    desempenho fluido em documentos pesados.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Instalação Windows 11 Desktop */}
      <section
        id="instalar"
        className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 py-16 lg:py-24"
      >
        <div id="compatibilidade" className="mx-auto max-w-7xl px-6">
          <div className="max-w-2xl">
            <h2
              className="font-display text-2xl sm:text-3xl font-bold tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              Instalar aplicação completa no Windows 11
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-300">
              Instalação directa para computador Windows 11 com todos os motores
              de visualização 1:1 incluídos em cache offline, sem ficheiros ZIP.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-sky-600 dark:text-sky-400" />
                <h3 className="font-display text-lg font-bold">
                  LEITORA OFFICE para Windows 11
                </h3>
              </div>

              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Desenvolvido para funcionar no seu computador Windows 11 com a
                mesma interface desktop, todas as funcionalidades do leitor e
                execução offline permanente após a instalação.
              </p>

              <ul className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300 border-y border-slate-200 dark:border-slate-800 py-4">
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  Atalho no Ambiente de Trabalho, Barra de Tarefas e Menu Iniciar do Windows 11
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  Motores PDF.js, docx-preview e DrawingML-to-PDF guardados offline no PC
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  Desinstalador padrão em Definições &gt; Aplicações do Windows 11
                </li>
                <li className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  Leitura estritamente local e protegida — zero ferramentas de edição
                </li>
              </ul>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <PWAInstallButton variant="primary" />
                <button
                  type="button"
                  onClick={handleCopyWinLink}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100 transition-colors cursor-pointer"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>Link Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Copiar Link para Windows 11</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onLaunchReader}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100 transition-colors cursor-pointer"
                >
                  Abrir Leitor Agora
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 space-y-4">
              {WINDOWS_INSTALL_STEPS.map((block) => (
                <div
                  key={block.os}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6"
                >
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                    {block.os}
                  </h3>
                  <ol className="mt-3 space-y-2 text-xs text-slate-600 dark:text-slate-300 list-decimal pl-4 leading-relaxed">
                    {block.steps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </div>
              ))}

              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-5 flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                  <strong className="block text-slate-900 dark:text-white mb-1">
                    Nota sobre executável .exe tradicional
                  </strong>
                  Este ambiente web corre num servidor Linux e não dispõe das
                  ferramentas Windows para gerar um instalador{' '}
                  <code className="font-mono">.exe</code> assinado. A instalação
                  directa acima para <strong>Windows 11</strong> instala a
                  aplicação completa no sistema sem precisar de ficheiros ZIP e
                  mantém todos os motores visuais 1:1 disponíveis offline.
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 py-10">
        <div className="mx-auto max-w-7xl px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div>
            <span className="font-display font-bold text-slate-900 dark:text-slate-100">
              LEITORA OFFICE
            </span>
            <span className="mx-2">·</span>
            <span>Leitor Universal de Documentos 1:1 para Windows 11</span>
          </div>
          <div className="flex items-center gap-5">
            <a href="#formatos" className="hover:text-slate-900 dark:hover:text-slate-200">
              Formatos
            </a>
            <a href="#arquitectura" className="hover:text-slate-900 dark:hover:text-slate-200">
              Fidelidade 1:1
            </a>
            <a href="#instalar" className="hover:text-slate-900 dark:hover:text-slate-200">
              Windows 11
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
