export function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export function splitIntoWords(text: string): string[] {
  return text.split(/\s+/).filter(w => w.length > 0);
}

export function createBlanks(words: string[], blankRatio: number = 0.35, previousBlankIndices?: Set<number>): { display: string[]; blanks: Map<number, string> } {
  const blanks = new Map<number, string>();
  const display = [...words];
  const blankCount = Math.max(1, Math.ceil(words.length * blankRatio));
  const allIndices = Array.from({ length: words.length }, (_, i) => i);

  let chosen: number[];
  if (previousBlankIndices && previousBlankIndices.size > 0) {
    const nonPrevIndices = allIndices.filter(i => !previousBlankIndices.has(i));
    if (nonPrevIndices.length >= blankCount) {
      chosen = shuffleArray(nonPrevIndices).slice(0, blankCount);
    } else {
      chosen = [...shuffleArray(nonPrevIndices)];
      const remaining = blankCount - chosen.length;
      const prevIndices = allIndices.filter(i => previousBlankIndices.has(i));
      chosen = chosen.concat(shuffleArray(prevIndices).slice(0, remaining));
    }
  } else {
    chosen = shuffleArray(allIndices).slice(0, blankCount);
  }

  chosen.forEach(idx => {
    blanks.set(idx, words[idx]);
    display[idx] = '____';
  });

  return { display, blanks };
}

export function normalizeText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

export function compareTexts(input: string, original: string): { correct: boolean; similarity: number } {
  const normalInput = normalizeText(input);
  const normalOriginal = normalizeText(original);

  if (normalInput === normalOriginal) {
    return { correct: true, similarity: 1 };
  }

  const inputWords = normalInput.split(' ');
  const originalWords = normalOriginal.split(' ');
  let matches = 0;

  inputWords.forEach((word, i) => {
    if (i < originalWords.length && word === originalWords[i]) {
      matches++;
    }
  });

  const similarity = matches / Math.max(originalWords.length, 1);
  return { correct: similarity >= 0.95, similarity };
}
