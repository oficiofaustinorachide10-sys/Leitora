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
    engine: 'PDF.js / PDFium (Offline)',
    capabilities: 'Miniaturas, pesquisa de texto, rotação 90°, ajuste à largura/página',
    icon: FileText,
  },
  {
    category: 'Word',
    extensions: '.doc, .docx',
    engine: 'OpenXML / LibreOfficeKit',
    capabilities: 'Leitura estruturada sem Microsoft Office, índice automático, pesquisa',
    icon: BookOpen,
  },
  {
    category: 'PowerPoint',
    extensions: '.ppt, .pptx',
    engine: 'SlideML / LibreOfficeKit',
    capabilities: 'Navegação por diapositivos, miniaturas laterais e notas do apresentador',
    icon: FileSpreadsheet,
  },
  {
    category: 'Texto',
    extensions: '.txt, .rtf',
    engine: 'Descodificador Nativo UTF-8 / RTF',
    capabilities: 'Numeração de linhas, pesquisa instantânea e leitura sem alterações',
    icon: FileCode2,
  },
  {
    category: 'Imagens',
    extensions: '.jpg, .jpeg, .png, .bmp, .gif, .webp, .tiff',
    engine: 'Descodificador Nativo de Imagem',
    capabilities: 'Zoom de precisão, rotação, dimensões reais e ecrã inteiro',
    icon: FileImage,
  },
];

const WINDOWS_INSTALL_STEPS = [
  {
    os: 'Windows 10 e Windows 11 (Instalação Directa sem ZIP)',
    steps: [
      'Abra este endereço no Microsoft Edge ou Google Chrome no seu computador Windows.',
      'Clique no botão "Instalar App Offline" abaixo (ou no ícone de instalação na barra de endereço).',
      'O Windows instala o LEITORA OFFICE no Menu Iniciar, Ambiente de Trabalho e Definições > Aplicações, funcionando 100% offline e sem aviso de vírus.',
    ],
  },
  {
    os: 'Windows 7 SP1, Windows 8 e Windows 8.1 (.exe Nativo)',
    steps: [
      'Este servidor web funciona em Linux e não consegue compilar ficheiros executáveis .exe nativos para Windows.',
      'Para obter um instalador .exe tradicional para Windows 7/8/8.1, é necessário compilar um projecto desktop (C# WPF + PDFium + LibreOfficeKit + Inno Setup) directamente num PC com Windows ou via GitHub Actions.',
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
      await navigator.clipboard.writeText(window.location.origin);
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
              Arquitectura
            </a>
            <a
              href="#instalar"
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Instalar
            </a>
            <a
              href="#compatibilidade"
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Windows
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
                Leitor Universal de Documentos · Modo Somente Leitura
              </p>
              <h1
                className="mt-4 font-display font-bold tracking-tight text-slate-900 dark:text-slate-50 leading-[1.08]"
                style={{
                  fontSize: 'clamp(2.25rem, 4vw, 3.5rem)',
                  textWrap: 'balance',
                }}
              >
                Leitor universal de documentos, instalado e funcional offline.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
                O <strong>LEITORA OFFICE</strong> lê PDF, Word, PowerPoint,
                ficheiros de texto e imagens numa única janela com múltiplos
                separadores, painel lateral recolhível e modo escuro. Concebido
                exclusivamente para leitura protegida, sem edição e sem envio de
                ficheiros para a Internet.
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
                  Como instalar no Windows sem ficheiros ZIP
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
                <span>Processamento 100% local</span>
                <span aria-hidden="true">·</span>
                <span>Sem Microsoft Office necessário</span>
                <span aria-hidden="true">·</span>
                <span>Leitura protegida sem ferramentas de edição</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 flex">
            {!heroImgError ? (
              <div className="w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-900 shadow-lg">
                <img
                  src={heroWorkstationImg}
                  alt="Estação de trabalho executando o leitor multi-abas LEITORA OFFICE em modo escuro"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="h-full w-full object-cover min-h-[280px]"
                />
              </div>
            ) : (
              <div className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-900 p-8 flex flex-col justify-between min-h-[300px] text-slate-100">
                <div className="text-xs font-mono text-sky-400">
                  LEITORA OFFICE · Ambiente Desktop
                </div>
                <div>
                  <div className="text-2xl font-display font-bold">
                    PDF · DOCX · PPTX · TXT · Imagens
                  </div>
                  <p className="mt-2 text-sm text-slate-400">
                    Múltiplos separadores, painel recolhível e visualização
                    protegida sem ligação à Internet.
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
              Formatos Suportados
            </div>
            <div className="mt-1 font-display text-xl font-bold tabular-nums">
              14 Extensões
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              PDF, Word, PowerPoint, Texto e Imagens
            </div>
          </div>
          <div className="p-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Execução Offline
            </div>
            <div className="mt-1 font-display text-xl font-bold">
              Zero Internet
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Motores locais guardados no dispositivo
            </div>
          </div>
          <div className="p-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Integridade Documental
            </div>
            <div className="mt-1 font-display text-xl font-bold">
              100% Somente Leitura
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Sem edição de texto ou imagem
            </div>
          </div>
          <div className="p-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Instalação Limpa
            </div>
            <div className="mt-1 font-display text-xl font-bold">
              Sem ZIP nem Scripts
            </div>
            <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Instalação directa via Windows Edge / Chrome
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
              Todos os seus documentos numa única janela de leitura
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-300">
              Cada formato abre no seu próprio separador em modo de leitura
              protegida, mantendo todos os dados no dispositivo do utilizador.
            </p>
          </div>

          <div className="mt-8 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/40">
                  <th className="py-3.5 px-5">Categoria</th>
                  <th className="py-3.5 px-5">Extensões</th>
                  <th className="py-3.5 px-5">Motor Integrado</th>
                  <th className="py-3.5 px-5">Recursos de Leitura</th>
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

      {/* Section 2: Arquitectura Desktop & Hardware */}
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
                    alt="Portátil Windows e armazenamento externo offline representando operação local segura"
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
                Interface empresarial concebida para leitura contínua
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-300">
                Tudo o que precisa para consultar documentos sem ferramentas de
                edição ou distracções.
              </p>

              <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
                  <h3 className="font-display text-base font-semibold">
                    01. Barra de Separadores Simultâneos
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                    Mantenha Monografia.pdf, Trabalho.docx e Apresentação.pptx
                    abertos em paralelo com alternância instantânea.
                  </p>
                </div>

                <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
                  <h3 className="font-display text-base font-semibold">
                    02. Painel Lateral Recolhível
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                    Consulte miniaturas das páginas, índice, informações do
                    ficheiro e histórico recente — ou recolha com Ctrl+B.
                  </p>
                </div>

                <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
                  <h3 className="font-display text-base font-semibold">
                    03. Modo Escuro e Ecrã Inteiro
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                    Alterne entre tema claro tradicional e modo escuro confortável
                    com atalho F11 para leitura sem distracções.
                  </p>
                </div>

                <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
                  <h3 className="font-display text-base font-semibold">
                    04. Leitura Protegida Sem Edição
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                    Nenhuma ferramenta de alteração de texto ou imagem está
                    disponível, preservando a integridade dos ficheiros.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Instalação Directa no Windows & Transparência Técnica */}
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
              Instalar no Windows e compatibilidade de sistema
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-300">
              Sem ficheiros ZIP nem scripts que disparam falsos positivos no
              antivírus do Windows.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Direct Installable Offline App Card */}
            <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-sky-600 dark:text-sky-400" />
                <h3 className="font-display text-lg font-bold">
                  Instalação Directa Offline (Windows 10 / 11 e Telemóvel)
                </h3>
              </div>

              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                O <strong>LEITORA OFFICE</strong> instala-se directamente como
                aplicação autónoma no sistema através do Microsoft Edge ou
                Google Chrome — sem descarregar pacotes ZIP e sem avisos do
                Windows Defender.
              </p>

              <ul className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300 border-y border-slate-200 dark:border-slate-800 py-4">
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  Cria ícone no Ambiente de Trabalho e entrada no Menu Iniciar
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  Abre em janela própria sem barra de endereço e funciona sem Internet
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  Desinstalador nativo em Definições &gt; Aplicações do Windows
                </li>
                <li className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  Leitura estritamente local: os documentos nunca saem do computador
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

            {/* Honest Technical Note on .exe compilation */}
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
                    Sobre o ficheiro instalador .exe nativo
                  </strong>
                  Este ambiente web corre num servidor Linux e não dispõe das
                  ferramentas Windows (.NET WPF + Inno Setup) para gerar um
                  binário <code className="font-mono">.exe</code> assinado e
                  pronto a executar no Windows 7/8/8.1/10/11. A opção acima
                  instala a versão offline completa no Windows 10/11 sem ZIP;
                  para um <code className="font-mono">.exe</code> nativo para
                  Windows 7 e 8, a compilação tem de ser feita num computador
                  Windows.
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
            <span>Leitor Universal de Documentos em Modo Somente Leitura</span>
          </div>
          <div className="flex items-center gap-5">
            <a href="#formatos" className="hover:text-slate-900 dark:hover:text-slate-200">
              Formatos
            </a>
            <a href="#arquitectura" className="hover:text-slate-900 dark:hover:text-slate-200">
              Arquitectura
            </a>
            <a href="#instalar" className="hover:text-slate-900 dark:hover:text-slate-200">
              Instalar
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
