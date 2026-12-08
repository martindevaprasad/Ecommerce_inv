import { useEffect, useRef, useState, type ReactElement } from "react";
import { pdf, type DocumentProps } from "@react-pdf/renderer";
import clsx from "clsx";
import { Spinner } from "@/components/ui";
import { registerFonts } from "./fonts";

type Doc = ReactElement<DocumentProps>;

/** Render a document to a PDF file in the browser. */
export async function renderPdf(doc: Doc): Promise<Blob> {
  registerFonts();
  return pdf(doc).toBlob();
}

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export async function downloadPdf(doc: Doc, filename: string) {
  saveBlob(await renderPdf(doc), filename.endsWith(".pdf") ? filename : `${filename}.pdf`);
}

/** Base64 without the "data:…;base64," prefix, for attaching to an email. */
export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

/** Share sheet on phones (WhatsApp, Mail…); falls back to a download elsewhere. */
export async function sharePdf(doc: Doc, filename: string, title: string) {
  const blob = await renderPdf(doc);
  const file = new File([blob], filename, { type: "application/pdf" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return "shared" as const;
    } catch (err) {
      if ((err as Error).name === "AbortError") return "cancelled" as const;
    }
  }
  saveBlob(blob, filename);
  return "downloaded" as const;
}

let pdfjsReady: Promise<typeof import("pdfjs-dist")> | undefined;
export function loadPdfjs() {
  pdfjsReady ??= Promise.all([import("pdfjs-dist"), import("pdfjs-dist/build/pdf.worker.min.mjs?url")]).then(([lib, worker]) => {
    lib.GlobalWorkerOptions.workerSrc = worker.default;
    return lib;
  });
  return pdfjsReady;
}

/**
 * Live preview: renders the document to a PDF and paints every page onto a
 * canvas. Canvases (rather than an <iframe>) show the same thing on desktop
 * and on phones, where browsers cannot display a PDF inline.
 */
export function PdfPreview({ doc, depKey, className, pageClassName }: { doc: Doc; /** Changes whenever the document content changes. */ depKey: string; className?: string; pageClassName?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef(doc);
  latest.current = doc;
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setState((s) => (s === "ready" ? s : "loading"));
    // Typing should not re-render the PDF on every keystroke.
    const timer = setTimeout(async () => {
      try {
        const [blob, pdfjs] = await Promise.all([renderPdf(latest.current), loadPdfjs()]);
        const file = await pdfjs.getDocument({ data: await blob.arrayBuffer() }).promise;
        const canvases: HTMLCanvasElement[] = [];
        for (let n = 1; n <= file.numPages; n++) {
          const page = await file.getPage(n);
          const viewport = page.getViewport({ scale: Math.min(2, window.devicePixelRatio || 1) * 1.25 });
          const canvas = document.createElement("canvas");
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          canvas.className = clsx("block h-auto w-full rounded-lg shadow-raised ring-1 ring-black/5", pageClassName);
          canvas.setAttribute("role", "img");
          canvas.setAttribute("aria-label", `Page ${n} of ${file.numPages}`);
          await page.render({ canvas, canvasContext: canvas.getContext("2d")!, viewport }).promise;
          canvases.push(canvas);
        }
        if (cancelled || !host.current) return;
        host.current.replaceChildren(...canvases);
        setState("ready");
      } catch (err) {
        if (cancelled) return;
        setError((err as Error).message ?? "Could not render the preview");
        setState("error");
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [depKey, pageClassName]);

  return (
    <div className={clsx("relative", className)}>
      <div ref={host} className="space-y-4" data-pdf-preview={state} />
      {state === "loading" && (
        <div className="flex aspect-[1/1.414] w-full items-center justify-center rounded-lg bg-ink-100 text-ink-400">
          <Spinner className="h-6 w-6" />
        </div>
      )}
      {state === "error" && <p className="rounded-lg bg-rose-50 p-4 text-sm text-rose-700">Preview failed: {error}</p>}
    </div>
  );
}
