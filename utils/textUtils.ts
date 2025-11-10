/**
 * Splits a long string of text into smaller chunks, attempting to break at natural
 * points like paragraphs, sentences, or words to maintain readability when spoken.
 * @param text The full text to be chunked.
 * @param limit The maximum character length for each chunk.
 * @returns An array of text chunks.
 */
export function chunkText(text: string, limit: number = 20000): string[] {
  const chunks: string[] = [];
  if (!text) {
    return chunks;
  }

  let remainingText = text;

  while (remainingText.length > 0) {
    if (remainingText.length <= limit) {
      chunks.push(remainingText);
      break;
    }

    // Get a chunk of max length
    const slice = remainingText.substring(0, limit);

    // Find the last natural breaking point
    const paragraphBreak = slice.lastIndexOf('\n\n');
    const sentenceBreak = slice.lastIndexOf('. ');
    const wordBreak = slice.lastIndexOf(' ');

    let splitIndex = -1;

    // Prioritize paragraph breaks, then sentence, then word
    if (paragraphBreak !== -1) {
      splitIndex = paragraphBreak + 2; // Split after the newlines
    } else if (sentenceBreak !== -1) {
      splitIndex = sentenceBreak + 2; // Split after the period and space
    } else if (wordBreak !== -1) {
      splitIndex = wordBreak + 1; // Split after the space
    }

    // If no break was found, or the break is too early (less than half the chunk),
    // then perform a hard cut to avoid tiny chunks.
    if (splitIndex === -1 || splitIndex < limit / 2) {
      splitIndex = limit;
    }

    chunks.push(remainingText.substring(0, splitIndex));
    remainingText = remainingText.substring(splitIndex);
  }

  return chunks.map(c => c.trim()).filter(c => c.length > 0);
}

/**
 * Extracts the core content of a research paper by trimming text after common
 * concluding sections like "References" or "Appendix".
 * @param text The full text of the paper.
 * @returns The core text of the paper.
 */
export function extractCoreContent(text: string): string {
  // Markers that typically signify the end of the main paper content.
  // Using a regex with `m` (multiline) and `i` (case-insensitive) flags.
  // This will find these words if they appear at the start of a line.
  const endMarkersRegex = /^\s*(references|bibliography|acknowledg[e]?ments|appendix)/im;

  const match = text.match(endMarkersRegex);

  if (match && match.index) {
    // If a marker is found, return the text up to that point.
    return text.substring(0, match.index);
  }

  // If no end marker is found, return the original text as a fallback.
  return text;
}
