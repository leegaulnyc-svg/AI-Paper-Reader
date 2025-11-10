// This assumes pdf.js is loaded from a CDN and available on the window object.
// We are using the modular build loaded from the CDN in index.html.
// Fix: Cast `globalThis` to `any` to resolve TypeScript error for `pdfjsLib` which is loaded dynamically.
const { pdfjsLib } = globalThis as any;
if (pdfjsLib) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://mozilla.github.io/pdf.js/build/pdf.worker.mjs`;
}

export async function extractTextFromPdf(file: File): Promise<string> {
  if (!pdfjsLib) {
    throw new Error("pdf.js is not loaded. Please check the CDN link in your HTML file.");
  }

  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const numPages = pdf.numPages;
  let fullText = '';

  for (let i = 1; i <= numPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    const pageText = textContent.items.map((item: any) => item.str).join(' ');
    fullText += pageText + '\n\n';
  }

  return fullText;
}
