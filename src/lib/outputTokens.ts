export interface OutputAnnotation {
  id: string;
  match: string;
  label: string;
  meaning: string;
  action: string;
}

export interface TokenSegment {
  text: string;
  annotation?: OutputAnnotation;
}

export function tokenizeLine(line: string, annotations: OutputAnnotation[]): TokenSegment[] {
  if (!annotations.length || !line) {
    return [{ text: line }];
  }

  const segments: TokenSegment[] = [];
  let cursor = 0;

  while (cursor < line.length) {
    let bestIdx = -1;
    let bestAnn: OutputAnnotation | null = null;

    for (const ann of annotations) {
      if (!ann.match) continue;
      const idx = line.indexOf(ann.match, cursor);
      if (idx === -1) continue;
      if (
        bestIdx === -1 ||
        idx < bestIdx ||
        (idx === bestIdx && bestAnn && ann.match.length > bestAnn.match.length)
      ) {
        bestIdx = idx;
        bestAnn = ann;
      }
    }

    if (bestIdx === -1 || !bestAnn) {
      segments.push({ text: line.slice(cursor) });
      break;
    }

    if (bestIdx > cursor) {
      segments.push({ text: line.slice(cursor, bestIdx) });
    }
    segments.push({ text: bestAnn.match, annotation: bestAnn });
    cursor = bestIdx + bestAnn.match.length;
  }

  return segments;
}
