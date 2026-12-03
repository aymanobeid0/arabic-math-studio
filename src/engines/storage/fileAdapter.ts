export interface SaveTextFileOptions {
  defaultName: string;
  content: string;
  filterName: string;
  extensions: string[];
}

export interface SaveBinaryFileOptions {
  defaultName: string;
  bytes: Uint8Array;
  mimeType: string;
  filterName: string;
  extensions: string[];
}

export interface OpenTextFileOptions {
  filterName: string;
  extensions: string[];
}

export interface SaveFileResult {
  saved: boolean;
  path?: string;
}

export interface OpenedFileResult {
  name: string;
  content: string;
}

/**
 * Returns true when running inside the Tauri v2 desktop WebView runtime.
 */
export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

function triggerBrowserBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Save a UTF-8 text file via native Tauri dialog/fs or browser download fallback.
 */
export async function saveTextFile(
  options: SaveTextFileOptions,
): Promise<SaveFileResult> {
  if (isTauriRuntime()) {
    const { save } = await import('@tauri-apps/plugin-dialog');
    const { writeTextFile } = await import('@tauri-apps/plugin-fs');

    const selectedPath = await save({
      defaultPath: options.defaultName,
      filters: [
        {
          name: options.filterName,
          extensions: options.extensions,
        },
      ],
    });

    if (!selectedPath) {
      return { saved: false };
    }

    await writeTextFile(selectedPath, options.content);
    return { saved: true, path: selectedPath };
  }

  const blob = new Blob([options.content], {
    type: 'application/json;charset=utf-8',
  });
  triggerBrowserBlobDownload(blob, options.defaultName);
  return { saved: true };
}

/**
 * Save a binary file (e.g. .docx) via native Tauri dialog/fs or browser download fallback.
 */
export async function saveBinaryFile(
  options: SaveBinaryFileOptions,
): Promise<SaveFileResult> {
  if (isTauriRuntime()) {
    const { save } = await import('@tauri-apps/plugin-dialog');
    const { writeFile } = await import('@tauri-apps/plugin-fs');

    const selectedPath = await save({
      defaultPath: options.defaultName,
      filters: [
        {
          name: options.filterName,
          extensions: options.extensions,
        },
      ],
    });

    if (!selectedPath) {
      return { saved: false };
    }

    await writeFile(selectedPath, options.bytes);
    return { saved: true, path: selectedPath };
  }

  const bufferCopy = new Uint8Array(options.bytes).buffer;
  const blob = new Blob([bufferCopy], { type: options.mimeType });
  triggerBrowserBlobDownload(blob, options.defaultName);
  return { saved: true };
}

/**
 * Open a UTF-8 text file via native Tauri file dialog or browser file input fallback.
 */
export async function openTextFile(
  options: OpenTextFileOptions,
): Promise<OpenedFileResult | null> {
  if (isTauriRuntime()) {
    const { open } = await import('@tauri-apps/plugin-dialog');
    const { readTextFile } = await import('@tauri-apps/plugin-fs');

    const selectedPath = await open({
      multiple: false,
      directory: false,
      filters: [
        {
          name: options.filterName,
          extensions: options.extensions,
        },
      ],
    });

    if (!selectedPath || typeof selectedPath !== 'string') {
      return null;
    }

    const content = await readTextFile(selectedPath);
    const name = selectedPath.split(/[\\/]/).pop() || selectedPath;
    return { name, content };
  }

  return new Promise<OpenedFileResult | null>((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = options.extensions.map((ext) => `.${ext}`).join(',');

    let settled = false;
    const finish = (value: OpenedFileResult | null) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) {
        finish(null);
        return;
      }
      try {
        const content = await file.text();
        finish({ name: file.name, content });
      } catch {
        finish(null);
      }
    };

    input.oncancel = () => finish(null);
    input.click();
  });
}
