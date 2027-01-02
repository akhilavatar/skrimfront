/**
 * Home Vastu check (Jan 2027): a floor or building plan picked by the user,
 * shown behind the compass grid so they can trace rooms over it.
 *
 * The file is read on the phone only. A PDF's first page is drawn to a
 * picture with PDF.js (it ships with the app). Nothing is uploaded, saved or
 * sent anywhere, and no AI reads the plan.
 */
export const PLAN_MAX_BYTES = 25 * 1024 * 1024;

export type PlanPictureResult = { ok: true; url: string; revoke: () => void } | { ok: false; reason: 'too_big' | 'not_a_plan' | 'unreadable' };

export async function loadPlanPicture(file: File): Promise<PlanPictureResult> {
  if (file.size > PLAN_MAX_BYTES) return { ok: false, reason: 'too_big' };
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  if (!isPdf && !file.type.startsWith('image/')) return { ok: false, reason: 'not_a_plan' };
  if (!isPdf) {
    const url = URL.createObjectURL(file);
    return { ok: true, url, revoke: () => URL.revokeObjectURL(url) };
  }
  try {
    const [pdfjsLib, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.js?url')]);
    pdfjsLib.GlobalWorkerOptions.workerSrc = worker.default;
    const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
    const page = await pdf.getPage(1);
    const base = page.getViewport({ scale: 1 });
    // About 1600 px on the long side: sharp enough to trace, light on memory.
    const scale = Math.min(4, 1600 / Math.max(base.width, base.height));
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) return { ok: false, reason: 'unreadable' };
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
    const blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    void pdf.destroy();
    if (!blob) return { ok: false, reason: 'unreadable' };
    const url = URL.createObjectURL(blob);
    return { ok: true, url, revoke: () => URL.revokeObjectURL(url) };
  } catch {
    return { ok: false, reason: 'unreadable' };
  }
}
