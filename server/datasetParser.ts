import fs from 'node:fs';
import path from 'node:path';
import type {
  ReferenceDatasetEntry,
  ReferenceWordMapping,
} from '../src/types/shabdabodha.js';

const DATASET_PATH = path.resolve(
  process.cwd(),
  'public/assets/aistudio/Sentence_dataset__200___9dd20e4e.txt'
);

let cachedEntries: ReferenceDatasetEntry[] | null = null;

function inferCategoryLabel(categoryNumber: number, rawText: string, sm: string): string {
  if (/विकल्पविशिष्ट_/.test(sm) || /अथवा/.test(rawText)) return 'Vikalpa (Alternative · अथवा)';
  if (/व्यभिचारविशिष्ट_|यद्यपि/.test(rawText + sm)) return 'Vyabhicāra (Concessive · यद्यपि-तथापि)';
  if (/आवश्यकतापरिणामविशिष्ट_|यदि/.test(rawText + sm)) return 'Āvaśyakatā-Pariṇāma (Conditional · यदि-तर्हि)';
  if (/कार्यकारणविशिष्ट_|यतः/.test(rawText + sm)) return 'Kārya-Kāraṇa (Causal · यतः-ततः)';
  if (/समुच्चयविशिष्ट_|अपि च/.test(sm + rawText)) return 'Samuccaya (Conjunctive · च / अपि च)';
  if (/अनन्तरकालविशिष्ट_|क्त्वा|ल्यप्/.test(rawText + sm)) return 'Pūrvakāla (Sequential · क्त्वा / ल्यप्)';
  if (/समानकालविशिष्ट_|शतृ|शानच्/.test(rawText + sm)) return 'Samānakāla (Simultaneous · शतृ / शानच्)';
  if (/प्रयोजन|तुमुन्/.test(rawText + sm)) return 'Prayojana (Infinitive Purpose · तुमुन्)';
  if (/कर्मणि|भावे|गम्यते|पठ्यते|पाचयति|खादयति/.test(rawText)) return 'Voice & Causative (कर्मणि / भावे / णिच्)';
  if (/सति सप्तमी|गच्छति.*अनुसरति|अधीयानेषु/.test(rawText)) return 'Locative Absolute (सति सप्तमी)';
  if (categoryNumber <= 10) return 'Core Kāraka & Voice (1–10)';
  if (categoryNumber <= 35) return 'Vibhakti & Upapada (11–35)';
  if (categoryNumber <= 65) return 'Kṛdanta, Avyaya & Modifiers (36–65)';
  if (categoryNumber <= 90) return 'Complex Clauses & Compounds (66–90)';
  return 'Coordinated & Discourse Clauses (91–112)';
}

function cleanLine(value: string): string {
  return value.replace(/^["“]+|["”]+$/g, '').replace(/["“”]+$/g, '').trim();
}

function extractEnglishTranslation(section1: string): string {
  const m =
    section1.match(/English Translation\s*:\s*\n?([^\n]+)/i) ||
    section1.match(/Meaning\s*:\s*\n?([^\n]+)/i);
  return m ? cleanLine(m[1]) : '';
}

function extractSanskritSentence(headerSentence: string, section1: string): string {
  const m = section1.match(/Sanskrit Sentence\s*:\s*\n?([^\n]+)/i);
  if (m && cleanLine(m[1])) {
    return cleanLine(m[1]);
  }
  return cleanLine(headerSentence);
}

function extractWordMappings(section3: string): ReferenceWordMapping[] {
  const wmBlockMatch = section3.match(
    /Word-Level Mapping\s*\(WM\)\s*:\s*([\s\S]*?)(?=(?:Sentence-Level Mapping|Sentence Mapping|Final Corrected Sentence-Level Mapping|Corrected Sentence-Level Mapping|\n4\.\s|$))/i
  );
  if (!wmBlockMatch) return [];

  const lines = wmBlockMatch[1]
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const mappings: ReferenceWordMapping[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // Format 1: WM1: (...) or शब्दः: (...)
    const labeledMatch = line.match(/^([^:()\[\]]+?)\s*:\s*(.+)$/);
    if (labeledMatch) {
      const label = labeledMatch[1].replace(/^[-•*\d.)\s]+/, '').trim();
      const rest = labeledMatch[2].trim();
      if (/^(Note|Gender|Case|Number|Type|Function|Base Form)/i.test(label)) {
        if (mappings.length > 0) {
          const last = mappings[mappings.length - 1];
          last.detail = last.detail ? `${last.detail} · ${line}` : line;
        }
        continue;
      }
      if (label && rest) {
        mappings.push({ word: label, mapping: rest });
        continue;
      }
    }

    // Format 2: Word on one line, (...) mapping on the next line
    const nextLine = lines[i + 1];
    if (
      !/^\(/.test(line) &&
      nextLine &&
      /^\(/.test(nextLine) &&
      !/:$/.test(line) &&
      !/^(Note|Gender|Case|Number|Type|Function|Base Form)/i.test(line)
    ) {
      mappings.push({
        word: line.replace(/^[-•*\d.)\s]+/, '').trim(),
        mapping: nextLine,
      });
      i += 1;
      continue;
    }

    // Format 3: Bare parenthesized mapping line (...)
    if (/^\(/.test(line)) {
      mappings.push({
        word: `WM${mappings.length + 1}`,
        mapping: line,
      });
      continue;
    }

    if (mappings.length > 0 && /^(Note|Gender|Case|Number|Type|Function|Mapping)/i.test(line)) {
      const last = mappings[mappings.length - 1];
      last.detail = last.detail ? `${last.detail} · ${line}` : line;
    }
  }
  return mappings;
}

function extractSentenceMapping(section3: string, fullBody: string): string {
  const boundary = '(?:\\n\\s*(?:Notes?:|Explanation|4\\.\\s|Final Representation|[^\\n:]+:\\s*Represents)|$)';
  const smRegex = new RegExp(
    `(?:Final Corrected Sentence-Level Mapping|Corrected Sentence-Level Mapping|Sentence-Level Mapping|Sentence Mapping)\\s*\\(SM\\)\\s*:?\\s*\\n?([\\s\\S]*?)(?=${boundary})`,
    'i'
  );
  const smHeaderMatch = section3.match(smRegex) || fullBody.match(smRegex);

  let raw = smHeaderMatch ? smHeaderMatch[1].trim() : '';
  if (!raw) {
    const fallbackRegex = new RegExp(`\\bSM\\s*:\\s*\\n?([\\s\\S]*?)(?=${boundary})`, 'i');
    const fallbackSm = section3.match(fallbackRegex) || fullBody.match(fallbackRegex);
    raw = fallbackSm ? fallbackSm[1].trim() : '';
  }
  if (!raw) return '';

  const lines = raw
    .split('\n')
    .map((l) => l.trim().replace(/^SM\s*:\s*/i, '').trim())
    .filter((l) => l && !/^Notes?:/i.test(l));

  // Take contiguous SM bracket lines up to first prose explanation line
  const exprLines: string[] = [];
  for (const line of lines) {
    if (exprLines.length > 0 && /^[A-Za-z][^()]*:/.test(line) && !/_प्रनि_|_वि/.test(line)) {
      break;
    }
    if (exprLines.length > 0 && /^[\u0900-\u097F]+:\s*Represents/i.test(line)) {
      break;
    }
    exprLines.push(line);
  }

  return exprLines.join(' ').replace(/\s+/g, ' ').trim();
}

function parseEntryBlock(block: string, seenIds: Map<string, number>): ReferenceDatasetEntry | null {
  const normalizedBlock = block.replace(/\r\n?/g, '\n');
  const lines = normalizedBlock.split('\n');
  const firstLine = lines[0]?.trim() || '';
  const headerMatch = firstLine.match(/^(\d+\.\d+)\s+(.+)$/);
  if (!headerMatch) return null;

  const baseId = headerMatch[1];
  const seenCount = (seenIds.get(baseId) ?? 0) + 1;
  seenIds.set(baseId, seenCount);
  const id = seenCount > 1 ? `${baseId} (${seenCount})` : baseId;
  const categoryNumber = Number.parseInt(baseId.split('.')[0] || '0', 10) || 0;

  const body = lines.slice(1).join('\n');

  const sec1Match = body.match(/1\.\s*Sentence and Meaning([\s\S]*?)(?=\n2\.\s*[^\n]+)/i);
  const sec2Match = body.match(
    /2\.\s*(?:Parsing[^\n]*|Morphological Parsing[^\n]*)([\s\S]*?)(?=\n3\.\s*[^\n]+)/i
  );
  const sec3FullMatch = body.match(/3\.\s*[^\n]+[\s\S]*?(?=\n4\.\s*[^\n]+|$)/i);
  const sec4Match = body.match(/4\.\s*(?:Explanation[^\n]*)([\s\S]*)$/i);

  const section1 = sec1Match ? sec1Match[1].trim() : '';
  const parsingText = sec2Match ? sec2Match[1].trim() : '';
  const section3 = sec3FullMatch ? sec3FullMatch[0].trim() : '';
  const explanationText = sec4Match ? sec4Match[1].trim() : '';

  const sanskritSentence = extractSanskritSentence(headerMatch[2], section1);
  const englishTranslation = extractEnglishTranslation(section1);
  let wordMappings = extractWordMappings(section3 || body);
  if (wordMappings.length === 0 && parsingText) {
    const parseLines = parsingText.split('\n').map((l) => l.trim()).filter(Boolean);
    const extracted: ReferenceWordMapping[] = [];
    let currentWord = '';
    for (const pl of parseLines) {
      if (
        !/^(Base Form|Gender|Number|Case|Root|Tense|Person|Verb Type|Voice|Type|Meaning|Function|Mapping|Note|Correction|Agent Marker)/i.test(
          pl
        ) &&
        !/^\(/.test(pl) &&
        !/:$/.test(pl) &&
        pl.length <= 45
      ) {
        currentWord = pl.replace(/\s*\(.*\)$/, '').trim();
      }
      const mapMatch = pl.match(/^(?:Word-Level\s+)?Mapping\s*:\s*(\(.+)$/i);
      if (mapMatch) {
        extracted.push({
          word: currentWord || `WM${extracted.length + 1}`,
          mapping: mapMatch[1].trim(),
        });
      }
    }
    wordMappings = extracted;
  }
  const sentenceMapping = extractSentenceMapping(section3 || body, body);
  const categoryLabel = inferCategoryLabel(categoryNumber, normalizedBlock, sentenceMapping);

  return {
    id,
    categoryNumber,
    categoryLabel,
    sanskritSentence,
    englishTranslation,
    parsingText,
    wordMappings,
    sentenceMapping,
    explanationText,
    rawText: normalizedBlock.trim(),
  };
}

export function loadReferenceDataset(): ReferenceDatasetEntry[] {
  if (cachedEntries) return cachedEntries;
  if (!fs.existsSync(DATASET_PATH)) {
    return [];
  }

  const raw = fs.readFileSync(DATASET_PATH, 'utf-8').replace(/\r\n?/g, '\n');
  const blocks = raw
    .split(/(?=^\d+\.\d+\s+)/m)
    .map((b) => b.trim())
    .filter(Boolean);

  const seenIds = new Map<string, number>();
  const parsed: ReferenceDatasetEntry[] = [];
  for (const block of blocks) {
    const entry = parseEntryBlock(block, seenIds);
    if (entry) {
      parsed.push(entry);
    }
  }

  cachedEntries = parsed;
  return cachedEntries;
}

const DISCOURSE_FEATURE_KEYWORDS = [
  'ततः',
  'अतः',
  'तदर्थ',
  'यदि',
  'तर्हि',
  'यद्यपि',
  'तथापि',
  'यतः',
  'अथवा',
  'अपि च',
  'च',
  'सः',
  'सा',
  'तद्',
  'गच्छति',
  'पठति',
  'लिखति',
  'तुमुन्',
  'क्त',
  'शतृ',
];

export function selectRelevantDatasetExamples(
  sanskritInput: string,
  limit = 4
): ReferenceDatasetEntry[] {
  const entries = loadReferenceDataset();
  if (entries.length === 0) return [];

  const tokens = sanskritInput
    .replace(/[।॥,.!?\n]+/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);

  const scored = entries.map((entry) => {
    let score = 0;
    for (const tok of tokens) {
      const stem = tok.slice(0, Math.max(2, tok.length - 1));
      if (entry.sanskritSentence.includes(tok)) score += 5;
      else if (stem.length >= 2 && entry.sanskritSentence.includes(stem)) score += 2;
    }
    for (const kw of DISCOURSE_FEATURE_KEYWORDS) {
      if (sanskritInput.includes(kw) && entry.rawText.includes(kw)) {
        score += 3;
      }
    }
    if (entry.sentenceMapping && entry.wordMappings.length > 0) {
      score += 1;
    }
    return { entry, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, limit).map((s) => s.entry);

  // Guarantee at least one complex connective example (106–112) is present for discourse wrapping reference
  const hasConnective = top.some((e) => e.categoryNumber >= 95);
  if (!hasConnective) {
    const connective = entries.find((e) => e.id === '107.1') || entries[entries.length - 1];
    if (connective && top.length > 0) {
      top[top.length - 1] = connective;
    }
  }

  return top;
}
