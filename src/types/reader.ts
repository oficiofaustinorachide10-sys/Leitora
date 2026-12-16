export type DocumentCategory = 'pdf' | 'word' | 'text' | 'powerpoint' | 'image';

export interface OutlineItem {
  title: string;
  page: number;
  level: number;
}

export interface PptSlideData {
  index: number;
  title: string;
  paragraphs: string[];
  notes?: string;
}

export interface ParsedDocument {
  id: string;
  name: string;
  extension: string;
  formatLabel: string;
  category: DocumentCategory;
  sizeBytes: number;
  lastModified: number;
  isSample?: boolean;
  engineLabel: string;
  totalPages: number;
  outline: OutlineItem[];
  // Format-specific payloads (all strictly read-only)
  pdfBytes?: ArrayBuffer;
  pdfPageTexts?: string[];
  htmlContent?: string;
  plainText?: string;
  slides?: PptSlideData[];
  imageUrl?: string;
  imageDimensions?: { width: number; height: number };
}

export interface RecentFileEntry {
  id: string;
  name: string;
  formatLabel: string;
  sizeBytes: number;
  openedAt: number;
  isSample?: boolean;
}

export type ZoomMode = 'custom' | 'fit-width' | 'fit-page';

export interface ReaderSettings {
  defaultZoomMode: ZoomMode;
  sidebarOpenByDefault: boolean;
  showTextLineNumbers: boolean;
  highContrastReadingPage: boolean;
}
