// Vite turns "?url" imports into the file's built address (BOK-B03: PDF.js's worker ships with the app).
declare module "pdfjs-dist/build/pdf.worker.min.js?url" {
  const url: string;
  export default url;
}
