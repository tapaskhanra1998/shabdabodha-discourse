import type {
  DiscourseTransition,
  SentenceShabdabodha,
  WordConstituent,
} from '../types/shabdabodha';

export interface HierarchicalGraphExportInput {
  sentences: SentenceShabdabodha[];
  transitions: DiscourseTransition[];
  sbDiscourse: string;
  discourseHead: string;
  superDiscourseHead?: string;
  discourseSummaryEnglish?: string;
}

function escapeXml(value: string): string {
  return (value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function charVisualUnits(ch: string): number {
  const code = ch.charCodeAt(0);
  // Devanagari block + Vedic extensions
  if (code >= 0x0900 && code <= 0x097f) {
    // Vowel signs / virama take less horizontal width
    if (
      (code >= 0x093a && code <= 0x094f) ||
      code === 0x0901 ||
      code === 0x0902 ||
      code === 0x0903 ||
      code === 0x094d
    ) {
      return 0.45;
    }
    return 0.92;
  }
  if (ch === ' ') return 0.35;
  if ('()[]{}+-_:.,/|'.includes(ch)) return 0.5;
  return 0.65;
}

function wrapSanskritText(rawText: string, maxUnits: number): string[] {
  const clean = (rawText || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];

  // Tokenize keeping breakable delimiters (-, +, _, spaces, closing brackets) attached to the preceding token
  const tokens: string[] = [];
  let buf = '';
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    buf += ch;
    if (ch === ' ' || ch === '-' || ch === '+' || ch === '_' || ch === ')' || ch === '}' || ch === ']') {
      tokens.push(buf);
      buf = '';
    }
  }
  if (buf) tokens.push(buf);

  const lines: string[] = [];
  let current = '';
  let currentUnits = 0;

  const measure = (str: string) => {
    let total = 0;
    for (let i = 0; i < str.length; i++) {
      total += charVisualUnits(str[i]);
    }
    return total;
  };

  for (const tok of tokens) {
    const tokUnits = measure(tok);
    if (current && currentUnits + tokUnits > maxUnits) {
      lines.push(current.trimEnd());
      current = tok.trimStart();
      currentUnits = measure(current);
      // Hard wrap if a single token exceeds maxUnits
      while (currentUnits > maxUnits && current.length > 8) {
        let cutIdx = 0;
        let acc = 0;
        for (let j = 0; j < current.length; j++) {
          acc += charVisualUnits(current[j]);
          if (acc >= maxUnits) {
            cutIdx = Math.max(1, j);
            break;
          }
        }
        if (cutIdx === 0) break;
        lines.push(current.slice(0, cutIdx));
        current = current.slice(cutIdx);
        currentUnits = measure(current);
      }
    } else {
      current += tok;
      currentUnits += tokUnits;
    }
  }
  if (current.trim()) {
    lines.push(current.trimEnd());
  }
  return lines;
}

function getWordCoref(
  word: WordConstituent,
  sentenceId: string,
  transitions: DiscourseTransition[]
): DiscourseTransition | undefined {
  return transitions.find((t) => {
    if (t.toSentence !== sentenceId && t.fromSentence !== sentenceId) return false;
    if (!t.coreferenceResolution) return false;
    const surface = (word.surfaceForm || word.constituents.split('+')[0] || '').trim();
    return surface.length >= 1 && t.coreferenceResolution.includes(surface);
  });
}

export function buildHierarchicalGraphSvg(input: HierarchicalGraphExportInput): string {
  const {
    sentences,
    transitions,
    sbDiscourse,
    discourseHead,
    superDiscourseHead,
    discourseSummaryEnglish,
  } = input;

  const count = Math.max(1, sentences.length);
  const paddingX = 44;
  const colWidth = count <= 2 ? 460 : 410;
  const colGap = 156; // Room for directed link arrows and labels between sentence columns
  const contentWidth = count * colWidth + Math.max(0, count - 1) * colGap;
  const svgWidth = Math.max(960, contentWidth + paddingX * 2);

  const fontStack =
    "'Noto Sans Devanagari', 'Kohinoor Devanagari', 'DejaVu Sans', Arial, sans-serif";
  const monoStack =
    "'JetBrains Mono', 'Noto Sans Devanagari', 'DejaVu Sans Mono', monospace";

  const svgParts: string[] = [];
  let cursorY = 28;

  // Header Banner
  svgParts.push(
    `<text x="${paddingX}" y="${cursorY + 18}" font-family="${fontStack}" font-size="18" font-weight="700" fill="#0f172a">Hierarchical Śābdabodha Discourse Graph (Mahāvākya → Vākya → Pada)</text>`
  );
  svgParts.push(
    `<text x="${svgWidth - paddingX}" y="${cursorY + 18}" text-anchor="end" font-family="${fontStack}" font-size="12" font-weight="600" fill="#334155">Developed by Tapas Khanra · Guidance: Prof. Malhar Kulkarni</text>`
  );
  cursorY += 34;
  svgParts.push(
    `<line x1="${paddingX}" y1="${cursorY}" x2="${svgWidth - paddingX}" y2="${cursorY}" stroke="#cbd5e1" stroke-width="1"/>`
  );
  cursorY += 22;

  // Optional Level 0: Super-Discourse Connector
  if (superDiscourseHead && superDiscourseHead.trim()) {
    const superWidth = Math.min(620, svgWidth - paddingX * 2);
    const superX = (svgWidth - superWidth) / 2;
    const superLines = wrapSanskritText(superDiscourseHead, 44);
    const superHeight = 40 + superLines.length * 18;
    svgParts.push(
      `<rect x="${superX}" y="${cursorY}" width="${superWidth}" height="${superHeight}" rx="8" fill="#0f172a"/>`
    );
    svgParts.push(
      `<text x="${svgWidth / 2}" y="${cursorY + 20}" text-anchor="middle" font-family="${monoStack}" font-size="11" font-weight="600" fill="#cbd5e1">Super-Discourse Connector · प्र-प्र-मुख्य-विशेष्यता</text>`
    );
    superLines.forEach((line, idx) => {
      svgParts.push(
        `<text x="${svgWidth / 2}" y="${cursorY + 40 + idx * 18}" text-anchor="middle" font-family="${fontStack}" font-size="13" font-weight="600" fill="#ffffff">${escapeXml(line)}</text>`
      );
    });
    cursorY += superHeight;
    svgParts.push(
      `<line x1="${svgWidth / 2}" y1="${cursorY}" x2="${svgWidth / 2}" y2="${cursorY + 24}" stroke="#475569" stroke-width="2" marker-end="url(#arrow-slate)"/>`
    );
    cursorY += 26;
  }

  // Level 3: Mahavakya [] Root Node with full sb_discourse
  const rootWidth = Math.min(svgWidth - paddingX * 2, Math.max(760, contentWidth * 0.88));
  const rootX = (svgWidth - rootWidth) / 2;
  const rootInnerMaxUnits = Math.floor((rootWidth - 52) / 11.5);
  const headLines = wrapSanskritText(discourseHead || 'प्र-मुख्य-विशेष्यता', rootInnerMaxUnits);
  const summaryLines = discourseSummaryEnglish
    ? wrapSanskritText(discourseSummaryEnglish, Math.floor((rootWidth - 52) / 9.5))
    : [];
  const sbDiscourseLines = sbDiscourse
    ? wrapSanskritText(sbDiscourse, Math.floor((rootWidth - 56) / 10.2))
    : [];

  const sbDiscourseBoxHeight =
    sbDiscourseLines.length > 0 ? 28 + sbDiscourseLines.length * 17 : 0;
  const rootHeight =
    42 +
    headLines.length * 20 +
    (summaryLines.length > 0 ? 8 + summaryLines.length * 16 : 0) +
    (sbDiscourseBoxHeight > 0 ? 12 + sbDiscourseBoxHeight : 0) +
    14;

  svgParts.push(
    `<rect x="${rootX}" y="${cursorY}" width="${rootWidth}" height="${rootHeight}" rx="10" fill="#eff6ff" stroke="#1d4ed8" stroke-width="1.75"/>`
  );
  svgParts.push(
    `<text x="${rootX + 18}" y="${cursorY + 22}" font-family="${monoStack}" font-size="11.5" font-weight="700" fill="#1e3a8a">Mahāvākya [ ] · प्र-मुख्य-विशेष्यता</text>`
  );
  svgParts.push(
    `<text x="${rootX + rootWidth - 18}" y="${cursorY + 22}" text-anchor="end" font-family="${fontStack}" font-size="11.5" font-weight="600" fill="#1e40af">Connects ${sentences.length} मुख्य-विशेष्यता heads</text>`
  );

  let ry = cursorY + 44;
  headLines.forEach((line) => {
    svgParts.push(
      `<text x="${rootX + 18}" y="${ry}" font-family="${fontStack}" font-size="14.5" font-weight="700" fill="#0f172a">${escapeXml(line)}</text>`
    );
    ry += 20;
  });

  if (summaryLines.length > 0) {
    ry += 4;
    summaryLines.forEach((line) => {
      svgParts.push(
        `<text x="${rootX + 18}" y="${ry}" font-family="${fontStack}" font-size="12" fill="#475569">${escapeXml(line)}</text>`
      );
      ry += 16;
    });
  }

  if (sbDiscourseLines.length > 0) {
    ry += 10;
    svgParts.push(
      `<rect x="${rootX + 16}" y="${ry}" width="${rootWidth - 32}" height="${sbDiscourseBoxHeight}" rx="6" fill="#ffffff" stroke="#bfdbfe" stroke-width="1"/>`
    );
    svgParts.push(
      `<text x="${rootX + 26}" y="${ry + 16}" font-family="${monoStack}" font-size="10.5" font-weight="700" fill="#1e40af">Unified sb_discourse (Mahāvākya Śābdabodha)</text>`
    );
    sbDiscourseLines.forEach((line, idx) => {
      svgParts.push(
        `<text x="${rootX + 26}" y="${ry + 33 + idx * 17}" font-family="${monoStack}" font-size="11" fill="#0f172a">${escapeXml(line)}</text>`
      );
    });
  }

  const rootBottomY = cursorY + rootHeight;
  cursorY = rootBottomY + 50;

  // Compute column X positions
  const totalGridW = count * colWidth + Math.max(0, count - 1) * colGap;
  const gridStartX = (svgWidth - totalGridW) / 2;
  const colPositions = sentences.map((_, i) => gridStartX + i * (colWidth + colGap));

  // Branch lines from Root to each Vakya sentence card
  const branchMidY = rootBottomY + 24;
  svgParts.push(
    `<line x1="${svgWidth / 2}" y1="${rootBottomY}" x2="${svgWidth / 2}" y2="${branchMidY}" stroke="#94a3b8" stroke-width="1.75"/>`
  );
  if (sentences.length > 1) {
    const firstCenter = colPositions[0] + colWidth / 2;
    const lastCenter = colPositions[sentences.length - 1] + colWidth / 2;
    svgParts.push(
      `<line x1="${firstCenter}" y1="${branchMidY}" x2="${lastCenter}" y2="${branchMidY}" stroke="#94a3b8" stroke-width="1.75"/>`
    );
  }
  colPositions.forEach((cx) => {
    const centerX = cx + colWidth / 2;
    svgParts.push(
      `<line x1="${centerX}" y1="${branchMidY}" x2="${centerX}" y2="${cursorY - 3}" stroke="#94a3b8" stroke-width="1.75" marker-end="url(#arrow-blue)"/>`
    );
  });

  // Pre-compute Vakya card layouts so all sentence cards align nicely and link arrows connect them cleanly
  interface PreparedSentenceLayout {
    x: number;
    y: number;
    height: number;
    sanskritLines: string[];
    engLines: string[];
    sbLines: string[];
    sbBoxHeight: number;
    padaLayouts: Array<{
      word: WordConstituent;
      coref?: DiscourseTransition;
      constLines: string[];
      wmLines: string[];
      engLines: string[];
      height: number;
    }>;
  }

  const vakyaTopY = cursorY;
  const maxUnitsInCol = Math.floor((colWidth - 36) / 10.2);

  const preparedSentences: PreparedSentenceLayout[] = sentences.map((s, idx) => {
    const x = colPositions[idx];
    const sanskritLines = wrapSanskritText(s.sanskritText, Math.floor((colWidth - 28) / 11));
    const engLines = s.englishTranslation
      ? wrapSanskritText(s.englishTranslation, Math.floor((colWidth - 28) / 9))
      : [];
    const sbLines = s.sbSentence
      ? wrapSanskritText(s.sbSentence, maxUnitsInCol)
      : ['(No sb_sentence generated)'];
    const sbBoxHeight = 28 + sbLines.length * 16.5;

    const cardHeight =
      38 +
      sanskritLines.length * 18 +
      (engLines.length > 0 ? 4 + engLines.length * 15 : 0) +
      12 +
      sbBoxHeight +
      14;

    const padaLayouts = s.sbWords.map((w) => {
      const coref = getWordCoref(w, s.sentenceId, transitions);
      const constLines = wrapSanskritText(`(${w.constituents})`, Math.floor((colWidth - 40) / 11));
      const wmLines = w.sanskritMeaning
        ? wrapSanskritText(w.sanskritMeaning, Math.floor((colWidth - 40) / 10))
        : [];
      const wEngLines = w.englishMeaning
        ? wrapSanskritText(w.englishMeaning, Math.floor((colWidth - 40) / 8.8))
        : [];
      const h =
        26 +
        constLines.length * 16 +
        (coref?.coreferenceResolution ? 18 : 0) +
        (wmLines.length > 0 ? 4 + wmLines.length * 15.5 : 0) +
        (wEngLines.length > 0 ? 4 + wEngLines.length * 14 : 0) +
        10;
      return {
        word: w,
        coref,
        constLines,
        wmLines,
        engLines: wEngLines,
        height: h,
      };
    });

    return {
      x,
      y: vakyaTopY,
      height: cardHeight,
      sanskritLines,
      engLines,
      sbLines,
      sbBoxHeight,
      padaLayouts,
    };
  });

  const maxVakyaHeight = preparedSentences.reduce((m, p) => Math.max(m, p.height), 140);

  // Render Vakya {} cards + Pada () cards
  let maxTotalBottomY = vakyaTopY + maxVakyaHeight;

  preparedSentences.forEach((prep, idx) => {
    const s = sentences[idx];
    const cardH = maxVakyaHeight;

    // Outer column container
    svgParts.push(
      `<rect x="${prep.x}" y="${prep.y}" width="${colWidth}" height="${cardH}" rx="8" fill="#ffffff" stroke="#64748b" stroke-width="1.5"/>`
    );

    // Header strip inside Vakya card
    svgParts.push(
      `<rect x="${prep.x}" y="${prep.y}" width="${colWidth}" height="30" rx="8" fill="#f8fafc"/>`
    );
    svgParts.push(
      `<line x1="${prep.x}" y1="${prep.y + 30}" x2="${prep.x + colWidth}" y2="${prep.y + 30}" stroke="#e2e8f0" stroke-width="1"/>`
    );
    svgParts.push(
      `<text x="${prep.x + 14}" y="${prep.y + 20}" font-family="${monoStack}" font-size="11.5" font-weight="700" fill="#1e40af">${escapeXml(s.sentenceId)} {V}</text>`
    );
    svgParts.push(
      `<text x="${prep.x + colWidth - 14}" y="${prep.y + 20}" text-anchor="end" font-family="${fontStack}" font-size="11" font-weight="600" fill="#334155">${escapeXml(s.sentenceHead || 'मुख्य-विशेष्यता')}</text>`
    );

    let sy = prep.y + 48;
    prep.sanskritLines.forEach((line) => {
      svgParts.push(
        `<text x="${prep.x + 14}" y="${sy}" font-family="${fontStack}" font-size="13.5" font-weight="700" fill="#0f172a">${escapeXml(line)}</text>`
      );
      sy += 18;
    });

    if (prep.engLines.length > 0) {
      sy += 2;
      prep.engLines.forEach((line) => {
        svgParts.push(
          `<text x="${prep.x + 14}" y="${sy}" font-family="${fontStack}" font-size="11.5" fill="#475569">${escapeXml(line)}</text>`
        );
        sy += 15;
      });
    }

    // Full sb_sentence block
    sy += 8;
    svgParts.push(
      `<rect x="${prep.x + 12}" y="${sy}" width="${colWidth - 24}" height="${prep.sbBoxHeight}" rx="6" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>`
    );
    svgParts.push(
      `<text x="${prep.x + 20}" y="${sy + 16}" font-family="${monoStack}" font-size="10" font-weight="700" fill="#1e40af">Sentence Śābdabodha (sb_sentence)</text>`
    );
    prep.sbLines.forEach((line, lIdx) => {
      svgParts.push(
        `<text x="${prep.x + 20}" y="${sy + 32 + lIdx * 16.5}" font-family="${monoStack}" font-size="10.8" fill="#0f172a">${escapeXml(line)}</text>`
      );
    });

    // Vertical connector & Pada () leaf cards
    let py = prep.y + cardH;
    if (prep.padaLayouts.length > 0) {
      const centerX = prep.x + colWidth / 2;
      svgParts.push(
        `<line x1="${centerX}" y1="${py}" x2="${centerX}" y2="${py + 22}" stroke="#94a3b8" stroke-width="1.5" marker-end="url(#arrow-slate)"/>`
      );
      py += 24;

      prep.padaLayouts.forEach((pada, pIdx) => {
        const isCoref = Boolean(pada.coref);
        svgParts.push(
          `<rect x="${prep.x + 8}" y="${py}" width="${colWidth - 16}" height="${pada.height}" rx="6" fill="${isCoref ? '#eff6ff' : '#ffffff'}" stroke="${isCoref ? '#3b82f6' : '#cbd5e1'}" stroke-width="1.2"/>`
        );
        svgParts.push(
          `<text x="${prep.x + 18}" y="${py + 17}" font-family="${monoStack}" font-size="10.5" font-weight="700" fill="#475569">${escapeXml(pada.word.wordId)} · ${escapeXml(pada.word.grammaticalRole || 'पद')}</text>`
        );

        let wy = py + 34;
        pada.constLines.forEach((line) => {
          svgParts.push(
            `<text x="${prep.x + 18}" y="${wy}" font-family="${fontStack}" font-size="12" font-weight="700" fill="#0f172a">${escapeXml(line)}</text>`
          );
          wy += 16;
        });

        if (pada.coref?.coreferenceResolution) {
          svgParts.push(
            `<text x="${prep.x + 18}" y="${wy + 2}" font-family="${fontStack}" font-size="10.5" font-weight="600" fill="#1d4ed8">Co-ref Link: ${escapeXml(pada.coref.coreferenceResolution)}</text>`
          );
          wy += 18;
        }

        pada.wmLines.forEach((line) => {
          svgParts.push(
            `<text x="${prep.x + 18}" y="${wy + 2}" font-family="${monoStack}" font-size="10.2" fill="#334155">${escapeXml(line)}</text>`
          );
          wy += 15.5;
        });

        pada.engLines.forEach((line) => {
          svgParts.push(
            `<text x="${prep.x + 18}" y="${wy + 2}" font-family="${fontStack}" font-size="10" fill="#64748b">${escapeXml(line)}</text>`
          );
          wy += 14;
        });

        py += pada.height;
        if (pIdx < prep.padaLayouts.length - 1) {
          svgParts.push(
            `<line x1="${centerX}" y1="${py}" x2="${centerX}" y2="${py + 10}" stroke="#cbd5e1" stroke-width="1.2"/>`
          );
          py += 10;
        }
      });
    }

    maxTotalBottomY = Math.max(maxTotalBottomY, py);
  });

  // Render Directed Inter-Sentence Links between sentence boxes (S1 -> S2 -> S3, plus any non-adjacent arcs)
  transitions.forEach((t, idx) => {
    const fromIdx = sentences.findIndex((s) => s.sentenceId === t.fromSentence);
    const toIdx = sentences.findIndex((s) => s.sentenceId === t.toSentence);
    const srcIdx = fromIdx >= 0 ? fromIdx : idx;
    const dstIdx = toIdx >= 0 ? toIdx : Math.min(sentences.length - 1, srcIdx + 1);
    if (srcIdx === dstIdx || !preparedSentences[srcIdx] || !preparedSentences[dstIdx]) {
      return;
    }

    const src = preparedSentences[srcIdx];
    const dst = preparedSentences[dstIdx];
    const linkMidY = vakyaTopY + Math.min(95, maxVakyaHeight / 2);

    if (Math.abs(dstIdx - srcIdx) === 1) {
      const goingRight = dstIdx > srcIdx;
      const startX = goingRight ? src.x + colWidth : src.x;
      const endX = goingRight ? dst.x : dst.x + colWidth;
      const midX = (startX + endX) / 2;

      svgParts.push(
        `<line x1="${startX}" y1="${linkMidY}" x2="${endX + (goingRight ? -4 : 4)}" y2="${linkMidY}" stroke="#1d4ed8" stroke-width="2.2" marker-end="url(#arrow-blue)"/>`
      );

      const relLabel = t.relationNameSanskrit || t.relationNameEnglish;
      const viewLabel = `${t.appliedView} View`;
      const corefLines = t.coreferenceResolution
        ? wrapSanskritText(t.coreferenceResolution, 18)
        : [];

      const badgeW = colGap - 18;
      const badgeH = 40 + corefLines.length * 14;
      const badgeX = midX - badgeW / 2;
      const badgeY = linkMidY - badgeH - 10;

      svgParts.push(
        `<rect x="${badgeX}" y="${badgeY}" width="${badgeW}" height="${badgeH}" rx="6" fill="#ffffff" stroke="#2563eb" stroke-width="1.3"/>`
      );
      svgParts.push(
        `<text x="${midX}" y="${badgeY + 16}" text-anchor="middle" font-family="${fontStack}" font-size="11.5" font-weight="700" fill="#1e3a8a">${escapeXml(relLabel)}</text>`
      );
      svgParts.push(
        `<text x="${midX}" y="${badgeY + 31}" text-anchor="middle" font-family="${fontStack}" font-size="10" fill="#475569">${escapeXml(viewLabel)}</text>`
      );
      corefLines.forEach((cl, cIdx) => {
        svgParts.push(
          `<text x="${midX}" y="${badgeY + 45 + cIdx * 14}" text-anchor="middle" font-family="${fontStack}" font-size="10" font-weight="600" fill="#1d4ed8">${escapeXml(cl)}</text>`
        );
      });
    } else {
      // Non-adjacent arc below all sentence cards
      const startX = src.x + colWidth / 2;
      const endX = dst.x + colWidth / 2;
      const arcY = maxTotalBottomY + 34 + idx * 24;
      svgParts.push(
        `<path d="M ${startX} ${src.y + maxVakyaHeight} Q ${(startX + endX) / 2} ${arcY} ${endX} ${dst.y + maxVakyaHeight + 4}" fill="none" stroke="#1d4ed8" stroke-width="1.8" stroke-dasharray="5 3" marker-end="url(#arrow-blue)"/>`
      );
      svgParts.push(
        `<text x="${(startX + endX) / 2}" y="${arcY - 4}" text-anchor="middle" font-family="${fontStack}" font-size="11" font-weight="600" fill="#1e3a8a">${escapeXml(`${t.fromSentence} → ${t.toSentence}: ${t.relationNameSanskrit}`)}</text>`
      );
      maxTotalBottomY = Math.max(maxTotalBottomY, arcY + 18);
    }
  });

  const svgHeight = maxTotalBottomY + 40;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${svgWidth}" height="${svgHeight}" viewBox="0 0 ${svgWidth} ${svgHeight}">
  <defs>
    <marker id="arrow-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#1d4ed8"/>
    </marker>
    <marker id="arrow-slate" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
      <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#64748b"/>
    </marker>
  </defs>
  <rect width="100%" height="100%" fill="#f8fafc"/>
  ${svgParts.join('\n  ')}
</svg>`;
}

export function downloadHierarchicalGraphSvg(
  input: HierarchicalGraphExportInput,
  filename = 'shabdabodha-discourse-graph.svg'
): void {
  const svgString = buildHierarchicalGraphSvg(input);
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function downloadHierarchicalGraphPng(
  input: HierarchicalGraphExportInput,
  filename = 'shabdabodha-discourse-graph.png'
): Promise<void> {
  const svgString = buildHierarchicalGraphSvg(input);
  const widthMatch = svgString.match(/width="(\d+(?:\.\d+)?)"/);
  const heightMatch = svgString.match(/height="(\d+(?:\.\d+)?)"/);
  const width = widthMatch ? Number(widthMatch[1]) : 1400;
  const height = heightMatch ? Number(heightMatch[1]) : 900;

  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable.');
  }

  const encoded = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgString)}`;
  await new Promise<void>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0);
      canvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error('Failed to encode PNG image.'));
          return;
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        resolve();
      }, 'image/png');
    };
    img.onerror = () => reject(new Error('Failed to render SVG graph into PNG.'));
    img.src = encoded;
  });
}
