/* ══════════════════════════════════════════════════════════════════════
   Read the text out of a document, in the browser.

   Used by "Import from a document" so a student's activity list never
   leaves their device: the file is read here and only the activities they
   choose are saved. Supports .docx (Word, Google Docs → Download → .docx),
   .txt, .md and .csv. A .docx is a zip of XML files; the text lives in
   word/document.xml. A tiny zip reader and the browser's built-in
   DecompressionStream do the job without a library.

   Paragraphs become lines, list items get a "• " so the parser sees them
   as bullets, and table rows become tab-separated lines.
   ══════════════════════════════════════════════════════════════════════ */

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

export class DocTextError extends Error {}

export async function readDocumentText(file: File): Promise<string> {
  if (file.size > MAX_IMPORT_BYTES) throw new DocTextError('That file is over 5 MB. Try copying the text and pasting it instead.');
  const name = file.name.toLowerCase();
  if (/\.(txt|md|markdown|csv|tsv|text)$/.test(name) || file.type.startsWith('text/')) return file.text();
  if (name.endsWith('.docx')) return docxText(await file.arrayBuffer());
  if (name.endsWith('.pdf')) throw new DocTextError('PDFs can’t be read here yet. Open the PDF, select all the text, copy it, and paste it below.');
  if (name.endsWith('.doc')) throw new DocTextError('That’s an older Word file (.doc). Save it as .docx, or copy the text and paste it below.');
  if (name.endsWith('.pages')) throw new DocTextError('Pages files can’t be read here. Export it as Word (.docx), or copy the text and paste it below.');
  throw new DocTextError('That file type isn’t supported. Use a Word file (.docx) or a text file, or paste the text below.');
}

/* ─── a minimal zip reader: find one entry and inflate it ─── */
async function zipEntry(buf: ArrayBuffer, wanted: string): Promise<Uint8Array | null> {
  const v = new DataView(buf), u8 = new Uint8Array(buf);
  // End of central directory: last occurrence of 0x06054b50 within the final 64 KB
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) {
    if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) return null;
  const count = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  for (let n = 0; n < count && p + 46 <= buf.byteLength; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) return null;
    const method = v.getUint16(p + 10, true), csize = v.getUint32(p + 20, true);
    const fnLen = v.getUint16(p + 28, true), exLen = v.getUint16(p + 30, true), cmLen = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const fname = dec.decode(u8.subarray(p + 46, p + 46 + fnLen));
    if (fname === wanted) {
      if (v.getUint32(local, true) !== 0x04034b50) return null;
      const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
      const data = u8.subarray(start, start + csize);
      if (method === 0) return data;
      if (method !== 8 || typeof DecompressionStream === 'undefined') return null;
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    }
    p += 46 + fnLen + exLen + cmLen;
  }
  return null;
}

async function docxText(buf: ArrayBuffer): Promise<string> {
  const xml = await zipEntry(buf, 'word/document.xml');
  if (!xml) throw new DocTextError('Couldn’t open that Word file. Try copying the text and pasting it below.');
  const doc = new DOMParser().parseFromString(new TextDecoder().decode(xml), 'application/xml');
  const body = doc.getElementsByTagNameNS('*', 'body')[0];
  if (!body) return '';
  const out: string[] = [];
  const paraText = (p: Element): string => {
    let s = '';
    const walk = (el: Element) => {
      for (const c of Array.from(el.children)) {
        const ln = c.localName;
        if (ln === 't') s += c.textContent || '';
        else if (ln === 'tab') s += '\t';
        else if (ln === 'br' || ln === 'cr') s += '\n';
        else if (ln !== 'pPr' && ln !== 'rPr' && ln !== 'instrText') walk(c);
      }
    };
    walk(p);
    return s;
  };
  const para = (p: Element) => {
    const pPr = Array.from(p.children).find((c) => c.localName === 'pPr');
    const isList = !!pPr && (pPr.getElementsByTagNameNS('*', 'numPr').length > 0
      || /list/i.test(pPr.getElementsByTagNameNS('*', 'pStyle')[0]?.getAttribute('w:val') || ''));
    const text = paraText(p).replace(/\s+$/, '');
    out.push(text && isList ? `• ${text}` : text);
  };
  for (const node of Array.from(body.children)) {
    if (node.localName === 'p') para(node);
    else if (node.localName === 'tbl') {
      for (const tr of Array.from(node.getElementsByTagNameNS('*', 'tr'))) {
        const cells = Array.from(tr.children).filter((c) => c.localName === 'tc')
          .map((tc) => Array.from(tc.getElementsByTagNameNS('*', 'p')).map(paraText).join(' ').replace(/\s+/g, ' ').trim());
        out.push(cells.join('\t'));
      }
      out.push('');
    } else if (node.localName === 'sdt') {
      for (const p of Array.from(node.getElementsByTagNameNS('*', 'p'))) para(p);
    }
  }
  return out.join('\n');
}
