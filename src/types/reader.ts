export type DocumentCategory = 'pdf' | 'word' | 'text' | 'powerpoint' | 'image';

export interface OutlineItem {
  title: string;
  page: number;
  level: number;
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
  // Unified 1:1 visual PDF stream for PDF, DOCX, DOC, PPTX, PPT, TXT, RTF
  pdfBytes?: ArrayBuffer;
  // Direct high-resolution image payload for image formats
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
}
