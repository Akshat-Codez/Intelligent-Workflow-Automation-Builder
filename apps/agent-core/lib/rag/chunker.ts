export type ChunkOptions = {
  maxChars?: number;
  overlapChars?: number;
};

/**
 * Splits policy/SOP text into overlapping chunks along paragraph and sentence boundaries.
 */
export function chunkText(raw: string, opts: ChunkOptions = {}): string[] {
  const maxChars = opts.maxChars ?? 750;
  const overlapChars = opts.overlapChars ?? 120;

  const text = raw.replace(/\r\n/g, "\n").trim();
  if (!text) return [];
  if (text.length <= maxChars) return [text];

  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = "";

  const pushChunk = (value: string) => {
    const clean = value.trim();
    if (clean) chunks.push(clean);
  };

  for (const para of paragraphs) {
    if (para.length > maxChars) {
      if (current) {
        pushChunk(current);
        current = "";
      }
      // Split oversized paragraph by sentence, then hard-slice if needed
      const sentences = para.split(/(?<=[.!?])\s+/);
      let buf = "";
      for (const s of sentences) {
        if ((buf + " " + s).trim().length <= maxChars) {
          buf = (buf + " " + s).trim();
        } else {
          if (buf) pushChunk(buf);
          if (s.length <= maxChars) {
            buf = s;
          } else {
            for (let i = 0; i < s.length; i += maxChars - overlapChars) {
              pushChunk(s.slice(i, i + maxChars));
            }
            buf = "";
          }
        }
      }
      if (buf) pushChunk(buf);
      continue;
    }

    const candidate = current ? `${current}\n\n${para}` : para;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      pushChunk(current);
      const tail = current.slice(-overlapChars).trim();
      current = tail && tail.length + para.length + 2 <= maxChars ? `${tail}\n\n${para}` : para;
    }
  }

  if (current) pushChunk(current);
  return chunks;
}
