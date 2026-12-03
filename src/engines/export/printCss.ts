/**
 * Trigger the browser / WebView print dialog using the A4 @page rules in index.css.
 */
export function triggerPrint(): void {
  window.print();
}

export const PRINT_SPECS = {
  pageSize: 'A4',
  marginMm: 12,
  paperWidthMm: 210,
  paperMinHeightMm: 297,
} as const;
