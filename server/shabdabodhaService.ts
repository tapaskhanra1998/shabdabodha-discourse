import { GoogleGenAI, Type } from '@google/genai';
import { GoogleAuth } from 'google-auth-library';
import type {
  DiscourseShabdabodhaResult,
  DiscourseTransition,
  ModelCapabilities,
  NotationStyle,
  SentenceShabdabodha,
  WordConstituent,
} from '../src/types/shabdabodha.js';
import {
  FEW_SHOT_REFERENCE_EXAMPLE,
  SYSTEM_EXPERT_PROMPT,
} from '../src/data/promptDataset.js';
import { selectRelevantDatasetExamples } from './datasetParser.js';

const BASE_MODEL = 'gemini-4-hydrogen';

interface DetectedVertexConfig {
  endpointOrModel: string | null;
  fullUrl: string | null;
  projectId: string | null;
  location: string;
  apiKey: string | null;
  geminiApiKey: string | null;
  accessToken: string | null;
  serviceAccountCredentials: Record<string, unknown> | null;
}

function tryParseJson(value: string): Record<string, unknown> | null {
  const trimmed = value.trim();
  if (!trimmed.startsWith('{')) return null;
  try {
    const parsed = JSON.parse(trimmed);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function firstEnv(names: string[]): string | null {
  for (const name of names) {
    const v = process.env[name]?.trim();
    if (v) return v;
  }
  return null;
}

export function detectModelConfig(): DetectedVertexConfig {
  const explicitEndpoint = firstEnv([
    'VERTEX_TUNED_MODEL',
    'TUNED_MODEL',
    'TUNED_MODEL_NAME',
    'TUNED_MODEL_ID',
    'TUNED_MODEL_ENDPOINT',
    'VERTEX_ENDPOINT',
    'VERTEX_ENDPOINT_ID',
    'GEMINI_ENDPOINT_ID',
    'ENDPOINT_ID',
    'MODEL_ENDPOINT',
  ]);

  const explicitModel = firstEnv([
    'VERTEX_MODEL',
    'VERTEX_MODEL_ID',
    'GEMINI_MODEL_ID',
  ]);

  let endpointOrModel =
    (explicitEndpoint && explicitEndpoint.includes('projects/') ? explicitEndpoint : null) ||
    (explicitModel && explicitModel.includes('projects/') ? explicitModel : null) ||
    explicitEndpoint ||
    explicitModel;

  let projectId = firstEnv([
    'VERTEX_PROJECT_ID',
    'GOOGLE_CLOUD_PROJECT',
    'GCP_PROJECT_ID',
    'PROJECT_ID',
    'CLOUD_PROJECT_ID',
  ]);

  let location =
    firstEnv([
      'VERTEX_LOCATION',
      'GOOGLE_CLOUD_LOCATION',
      'GCP_LOCATION',
      'VERTEX_REGION',
      'REGION',
      'LOCATION',
    ]) || 'us-central1';

  let fullUrl: string | null = null;
  const geminiApiKey = firstEnv(['GEMINI_API_KEY', 'GOOGLE_API_KEY', 'API_KEY']);
  let apiKey = firstEnv(['VERTEX_API_KEY', 'GOOGLE_CLOUD_API_KEY']) || geminiApiKey;
  let accessToken = firstEnv([
    'VERTEX_ACCESS_TOKEN',
    'GOOGLE_ACCESS_TOKEN',
    'GCP_ACCESS_TOKEN',
    'ACCESS_TOKEN',
  ]);
  let serviceAccountCredentials: Record<string, unknown> | null = null;

  // Scan environment keys safely for service account JSON, resource paths, or JSON config blobs
  for (const [key, rawVal] of Object.entries(process.env)) {
    if (!rawVal) continue;
    const val = rawVal.trim();

    const parsedJson = tryParseJson(val);
    if (parsedJson) {
      if (
        parsedJson.type === 'service_account' &&
        typeof parsedJson.private_key === 'string' &&
        typeof parsedJson.client_email === 'string'
      ) {
        serviceAccountCredentials = parsedJson;
        if (!projectId && typeof parsedJson.project_id === 'string') {
          projectId = parsedJson.project_id;
        }
        continue;
      }

      if (
        /vertex|tuned|model|endpoint/i.test(key) ||
        'endpoint' in parsedJson ||
        'endpointId' in parsedJson ||
        'tunedModel' in parsedJson ||
        'model' in parsedJson
      ) {
        const candidateModel =
          parsedJson.endpoint ||
          parsedJson.endpointId ||
          parsedJson.tunedModel ||
          parsedJson.model ||
          parsedJson.modelId ||
          parsedJson.resourceName;
        if (typeof candidateModel === 'string' && !endpointOrModel) {
          endpointOrModel = candidateModel;
        }
        if (typeof parsedJson.projectId === 'string' && !projectId) {
          projectId = parsedJson.projectId;
        }
        if (typeof parsedJson.project_id === 'string' && !projectId) {
          projectId = parsedJson.project_id;
        }
        if (typeof parsedJson.location === 'string') {
          location = parsedJson.location;
        }
        if (typeof parsedJson.region === 'string') {
          location = parsedJson.region;
        }
        if (typeof parsedJson.apiKey === 'string' && !apiKey) {
          apiKey = parsedJson.apiKey;
        }
      }
    }

    if (
      val.startsWith('https://') &&
      (val.includes('aiplatform.googleapis.com') || val.includes('generativelanguage.googleapis.com'))
    ) {
      fullUrl = val;
    }

    if (
      !endpointOrModel &&
      /^(projects\/[^/]+\/locations\/[^/]+\/(endpoints|models)\/[^/\s]+|tunedModels\/[^/\s]+)$/.test(
        val
      )
    ) {
      endpointOrModel = val;
    }

    if (
      !endpointOrModel &&
      /tuned.*model|vertex.*(model|endpoint)|endpoint.*id/i.test(key) &&
      val.length > 0
    ) {
      endpointOrModel = val;
    }
  }

  // Extract project/location if embedded in full resource path
  for (const candidate of [fullUrl, explicitEndpoint, explicitModel, endpointOrModel]) {
    if (!candidate) continue;
    const resourceMatch = candidate.match(
      /projects\/([^/]+)\/locations\/([^/]+)\/(endpoints|models)\/([^/:?\s]+)/
    );
    if (resourceMatch) {
      projectId = projectId || resourceMatch[1];
      location = resourceMatch[2] || location;
      if (!endpointOrModel || /^\d+$/.test(endpointOrModel)) {
        endpointOrModel = `projects/${resourceMatch[1]}/locations/${resourceMatch[2]}/${resourceMatch[3]}/${resourceMatch[4]}`;
      }
    }
  }

  // If only a numeric/short endpoint ID was provided with projectId + location, expand it
  if (
    endpointOrModel &&
    !endpointOrModel.startsWith('projects/') &&
    !endpointOrModel.startsWith('tunedModels/') &&
    !endpointOrModel.startsWith('https://') &&
    projectId
  ) {
    if (/^\d+$/.test(endpointOrModel)) {
      endpointOrModel = `projects/${projectId}/locations/${location}/endpoints/${endpointOrModel}`;
    }
  }

  return {
    endpointOrModel,
    fullUrl,
    projectId,
    location,
    apiKey,
    geminiApiKey,
    accessToken,
    serviceAccountCredentials,
  };
}

export function getModelCapabilities(): ModelCapabilities {
  const cfg = detectModelConfig();
  const hasTunedModelConfig = Boolean(cfg.endpointOrModel || cfg.fullUrl);
  let tunedModelLabel: string | null = null;
  if (cfg.endpointOrModel) {
    const parts = cfg.endpointOrModel.split('/');
    tunedModelLabel = parts.length > 2 ? `.../${parts.slice(-2).join('/')}` : cfg.endpointOrModel;
  } else if (cfg.fullUrl) {
    tunedModelLabel = 'Configured Vertex Endpoint';
  }

  const explicitVertexApiKey = firstEnv(['VERTEX_API_KEY', 'GOOGLE_CLOUD_API_KEY']);
  const hasVertexAuth = Boolean(
    cfg.serviceAccountCredentials ||
      cfg.accessToken ||
      explicitVertexApiKey ||
      process.env.GOOGLE_APPLICATION_CREDENTIALS
  );

  return {
    hasTunedModelConfig,
    tunedModelLabel,
    hasGeminiApiKey: Boolean(cfg.geminiApiKey),
    hasVertexAuth,
    hasProjectId: Boolean(cfg.projectId),
    defaultBaseModel: BASE_MODEL,
  };
}

function buildPromptText(
  sanskritInput: string,
  systemPrompt: string,
  fewShotExample: string,
  preferredView: string,
  notationStyle: NotationStyle
): string {
  const viewGuidance =
    preferredView === 'auto'
      ? 'Choose Nyaya (nominative head) or Vyakarana (verbal head) per sentence transition following the discourse co-reference and consequent action rules.'
      : `Prioritize the ${preferredView} shabdabodha convention where applicable while preserving discourse co-reference rules.`;

  const notationGuidance =
    notationStyle === 'compact'
      ? 'Use the compact dataset notation (_प्रनि_, _वि, प्रकृ_..._प्रनि_त्यर्थ_..._वि, प्रपु_एव_प्रनि_कर्तृ_वि) inside Pada () units, while marking Vākya {} sentence heads with मुख्य-विशेष्यता and Mahāvākya [] discourse head with प्र-मुख्य-विशेष्यता.'
      : 'Use the 3-level Hierarchical Tagging Specification: Tags = निष्ठ-प्रकारता, निष्ठ-विशेष्यता, मुख्य-विशेष्यता, प्र-मुख्य-विशेष्यता (and प्र-प्र-मुख्य-विशेष्यता if super-discourse). Format Pada P = (...), Vākya V = {...} where मुख्य-विशेष्यता is never modified or followed by निष्ठ-प्रकारता within {}, and Mahāvākya MV = [...] where प्र-मुख्य-विशेष्यता is never modified or followed by निष्ठ-प्रकारता within []. Each sentence must contain exactly one मुख्य-विशेष्यता tag so counting मुख्य-विशेष्यता in sb_discourse equals the sentence count.';

  const retrievedEntries = selectRelevantDatasetExamples(sanskritInput, 4);
  const retrievedCorpusContext = retrievedEntries
    .map(
      (entry) => `[Dataset ${entry.id} · ${entry.categoryLabel}]
Sanskrit Sentence: ${entry.sanskritSentence}
English Translation: ${entry.englishTranslation}
Word-Level Mapping (WM):
${entry.wordMappings.map((wm) => `${wm.word}: ${wm.mapping}`).join('\n')}
Sentence-Level Mapping (SM): ${entry.sentenceMapping}`
    )
    .join('\n\n');

  return `${systemPrompt}

Strict Two-Stage Methodology (Tuned Model Output -> Prompt Modification):
Stage 1 (Fine-Tuned Model Output Baseline):
First produce the exact sentence-level Śābdabodha following the fine-tuned model and dataset output format for each sentence S1..Sn:
- "Sentence constituents:" listing W1: <root> + <suffix>, W2: ...
- "Meaning construction: In Sanskrit:" listing WM1: (...), WM2: ...
- "In English:" using exact tuned phrasing ("root meaning X, which is not different from the suffix meaning X.", "Object which is not different from ...", "the action of ... that will happen / happens in the ... tense whose agent is ...").
- "Verbal cognition of the above sentence:" in [...] with complete nested निष्ठ-प्रकारता-निरूपित and निष्ठ-विशेष्यता chains.
- "Sentence meaning in English:" starting with "The action of ...".

Stage 2 (Modify Strictly as Per Prompt):
Take the Stage 1 tuned output—preserving its exact constituent splits (W1, W2...), lexical roots, grammatical roles, and WM/SM structure—and modify ONLY as required by the prompt:
1. Convert outer sentence brackets into Vākya V = {...} and mark the sentence head as मुख्य-विशेष्यता (never modified or followed by निष्ठ-प्रकारता within {}), keeping one मुख्य-विशेष्यता per sentence.
2. Wrap word-level units as Pada P = (...) using निष्ठ-प्रकारता and निष्ठ-विशेष्यता according to the selected Notation Style.
3. Join all Vākya {} blocks into a single one-line Mahāvākya MV = [...] ending in -प्र-मुख्य-विशेष्यता, replacing all pronominal co-references (Nyāya nominative head) and action co-references (Vyākaraṇa verbal head) and inserting explicit Sanskrit discourse relation nodes.

View Guidance: ${viewGuidance}
Notation Style: ${notationGuidance}

Matched Entries from the Reference Sentence Dataset:
${retrievedCorpusContext}

Reference Annotated Discourse Example (Sentence Level & Section II Discourse Level):
${fewShotExample}

Now analyze the following Sanskrit sentences at the Pada level (sb_words = ()), Vākya level (sb_sentence = {}), and Mahāvākya discourse level (sb_discourse = []):
${sanskritInput}`;
}

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    sentences: {
      type: Type.ARRAY,
      description: 'Per-sentence parsing, Pada () sb_words, Vākya {} sb_sentence with मुख्य-विशेष्यता, and explanation.',
      items: {
        type: Type.OBJECT,
        properties: {
          sentenceId: { type: Type.STRING, description: 'e.g. S1, S2, S3' },
          sanskritText: { type: Type.STRING },
          englishTranslation: { type: Type.STRING },
          sentenceHead: {
            type: Type.STRING,
            description: 'The Vākya-level head (मुख्य-विशेष्यता) of this sentence, e.g. गमन-मुख्य-विशेष्यता.',
          },
          morphologicalAnalysis: {
            type: Type.STRING,
            description: 'Concise morphological breakdown per word (base form, gender/number/case or root/tense/person/voice).',
          },
          karakaMapping: {
            type: Type.STRING,
            description: 'Kāraka / semantic role assignments (कर्तृ, कर्म, करण, सम्प्रदान, अपादान, अधिकरण, क्रिया).',
          },
          dependencyStructure: {
            type: Type.STRING,
            description: 'Head-modifier dependency relations across tokens in the sentence.',
          },
          sbWords: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                wordId: { type: Type.STRING, description: 'e.g. W1, W2' },
                surfaceForm: { type: Type.STRING },
                constituents: { type: Type.STRING, description: 'e.g. राम + सु' },
                sanskritMeaning: {
                  type: Type.STRING,
                  description: 'Pada () WM notation using निष्ठ-प्रकारता and निष्ठ-विशेष्यता.',
                },
                englishMeaning: { type: Type.STRING },
                grammaticalRole: { type: Type.STRING, description: 'e.g. कर्ता, कर्म, क्रिया, अव्यय' },
              },
              required: ['wordId', 'constituents', 'sanskritMeaning', 'englishMeaning'],
            },
          },
          sbSentence: {
            type: Type.STRING,
            description: 'Complete Vākya {} sentence-level Sanskrit shabdabodha ending in मुख्य-विशेष्यता.',
          },
          sentenceMeaningEnglish: { type: Type.STRING },
          explanation: {
            type: Type.STRING,
            description: 'Clear linguistic explanation of the sentence-level Vākya structure.',
          },
        },
        required: [
          'sentenceId',
          'sanskritText',
          'englishTranslation',
          'sentenceHead',
          'sbWords',
          'sbSentence',
          'sentenceMeaningEnglish',
        ],
      },
    },
    transitions: {
      type: Type.ARRAY,
      description: 'Discourse relations connecting Vākya {} blocks inside Mahāvākya [].',
      items: {
        type: Type.OBJECT,
        properties: {
          fromSentence: { type: Type.STRING, description: 'e.g. S1' },
          toSentence: { type: Type.STRING, description: 'e.g. S2' },
          relationNameSanskrit: {
            type: Type.STRING,
            description: 'e.g. समुच्चय, प्रयोजन, आनन्तर्य, कार्यकारण, आवश्यकतापरिणाम, विरोध, विकल्प',
          },
          relationNameEnglish: { type: Type.STRING },
          appliedView: {
            type: Type.STRING,
            description: 'One of: Nyaya, Vyakarana, Consequent Action',
          },
          coreferenceResolution: {
            type: Type.STRING,
            description: 'Exact replacement mapping, e.g. सः → रामः, ततः → पठनानन्तरम्',
          },
          explanation: { type: Type.STRING },
        },
        required: [
          'fromSentence',
          'toSentence',
          'relationNameSanskrit',
          'relationNameEnglish',
          'appliedView',
          'explanation',
        ],
      },
    },
    sbDiscourse: {
      type: Type.STRING,
      description:
        'A single one-line Mahāvākya [] Sanskrit shabdabodha connecting all Vākya {} expressions (each containing मुख्य-विशेष्यता) under one प्र-मुख्य-विशेष्यता.',
    },
    discourseHead: {
      type: Type.STRING,
      description: 'The ultimate Mahāvākya semantic head (प्र-मुख्य-विशेष्यता) in Sanskrit and English.',
    },
    superDiscourseHead: {
      type: Type.STRING,
      description: 'Optional higher-level Mahāvākya connector (प्र-प्र-मुख्य-विशेष्यता) if connecting multiple Mahāvākya blocks.',
    },
    discourseSummaryEnglish: {
      type: Type.STRING,
      description: 'Cohesive single-sentence English rendering of sb_discourse.',
    },
    discourseExplanation: {
      type: Type.STRING,
      description: 'Explanation of how co-references and discourse relations unify the मुख्य-विशेष्यता heads under प्र-मुख्य-विशेष्यता.',
    },
    tunedStageOutput: {
      type: Type.STRING,
      description: 'Stage 1 sentence-level Śābdabodha strictly following the fine-tuned model output format (S1..Sn, W1..Wk, WM1..WMk in Sanskrit & English, Verbal cognition [...], Sentence meaning in English) before prompt discourse modification.',
    },
  },
  required: [
    'sentences',
    'transitions',
    'sbDiscourse',
    'discourseHead',
    'discourseSummaryEnglish',
    'tunedStageOutput',
  ],
};

function normalizeTransitionView(raw?: string): 'Nyaya' | 'Vyakarana' | 'Consequent Action' {
  const lower = (raw || '').toLowerCase();
  if (lower.includes('nyaya') || lower.includes('न्याय')) return 'Nyaya';
  if (lower.includes('consequent') || lower.includes('action')) return 'Consequent Action';
  return 'Vyakarana';
}

function parsePlainTextTunedOutput(
  text: string,
  inputText: string,
  modelUsed: string,
  executionMode: 'tuned-vertex' | 'tuned-gemini'
): DiscourseShabdabodhaResult {
  // Check if the tuned model already returned JSON
  const cleaned = text.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  const maybeJson = tryParseJson(cleaned);
  if (maybeJson && typeof maybeJson.sbDiscourse === 'string') {
    const rawTransitions = Array.isArray(maybeJson.transitions)
      ? (maybeJson.transitions as Array<Record<string, unknown>>)
      : [];
    return {
      inputText,
      modelUsed,
      executionMode,
      sentences: Array.isArray(maybeJson.sentences)
        ? (maybeJson.sentences as SentenceShabdabodha[])
        : [],
      transitions: rawTransitions.map((t) => ({
        fromSentence: String(t.fromSentence || 'S1'),
        toSentence: String(t.toSentence || 'S2'),
        relationNameSanskrit: String(t.relationNameSanskrit || 'समुच्चय'),
        relationNameEnglish: String(t.relationNameEnglish || 'Conjunction'),
        appliedView: normalizeTransitionView(String(t.appliedView || '')),
        coreferenceResolution: t.coreferenceResolution
          ? String(t.coreferenceResolution)
          : undefined,
        explanation: String(t.explanation || ''),
      })),
      sbDiscourse: String(maybeJson.sbDiscourse),
      discourseHead: String(maybeJson.discourseHead || 'मुख्यक्रिया / मुख्यविशेष्य'),
      discourseSummaryEnglish: String(maybeJson.discourseSummaryEnglish || ''),
      rawOutput: text,
    };
  }

  // Extract sb_discourse from text sections
  const discourseMatch =
    text.match(/sb_discourse\s*[:\-]?\s*\n?([\s\S]+)$/i) ||
    text.match(/Discourse level\s*[:\-]?\s*\n?([\s\S]+)$/i) ||
    text.match(/Section II[\s\S]*?(?:\(\d\+\d.*?\)\s*[:\-]?\s*)([\s\S]+)$/i);

  const sbDiscourse = (discourseMatch ? discourseMatch[1] : text)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('');

  // Extract individual sentence blocks (S1, S2, ...)
  const sentenceLines = inputText
    .split(/\n|(?<=।)\s*/)
    .map((s) => s.trim())
    .filter(Boolean);

  const sentenceBlocks = text.split(/(?=S\d+\s*:)/g).filter((b) => /^S\d+\s*:/.test(b.trim()));
  const sentences: SentenceShabdabodha[] = sentenceBlocks.map((block, idx) => {
    const headerMatch = block.match(/^(S\d+)\s*:\s*([^\n(]+)(?:\(([^)]+)\))?/);
    const wMatches = [...block.matchAll(/W(\d+)\s*:\s*([^\n]+)/g)];
    const wmSanskritMatches = [...block.matchAll(/WM(\d+)\s*:\s*(\([^\n]+)/g)];
    const sbSentenceMatch = block.match(
      /(?:sb_sentence|Verbal cognition[^\n]*)\s*[:\-]?\s*\n?(\[[\s\S]*?\])/i
    );
    const engMatch = block.match(/Sentence meaning in English\s*:\s*([^\n]+)/i);

    const sbWords: WordConstituent[] = wMatches.map((m, wi) => ({
      wordId: `W${m[1]}`,
      constituents: m[2].trim(),
      sanskritMeaning: wmSanskritMatches[wi]?.[2]?.trim() || '',
      englishMeaning: '',
    }));

    return {
      sentenceId: headerMatch?.[1] || `S${idx + 1}`,
      sanskritText: headerMatch?.[2]?.trim() || sentenceLines[idx] || '',
      englishTranslation: headerMatch?.[3]?.trim() || '',
      sbWords,
      sbSentence: sbSentenceMatch ? sbSentenceMatch[1].replace(/\n/g, '').trim() : '',
      sentenceMeaningEnglish: engMatch?.[1]?.trim() || '',
    };
  });

  const transitions: DiscourseTransition[] = [];
  for (let i = 0; i < Math.max(0, sentenceLines.length - 1); i++) {
    transitions.push({
      fromSentence: `S${i + 1}`,
      toSentence: `S${i + 2}`,
      relationNameSanskrit: 'समुच्चय / आनन्तर्य',
      relationNameEnglish: 'Discourse link',
      appliedView: 'Vyakarana',
      explanation: `Joined sentence S${i + 1} with S${i + 2} from tuned model output.`,
    });
  }

  return {
    inputText,
    modelUsed,
    executionMode,
    sentences,
    transitions,
    sbDiscourse,
    discourseHead: 'मुख्यविशेष्य',
    discourseSummaryEnglish: '',
    rawOutput: text,
  };
}

async function getVertexAccessToken(cfg: DetectedVertexConfig): Promise<string | null> {
  if (cfg.accessToken) return cfg.accessToken;
  if (!cfg.serviceAccountCredentials && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    return null;
  }
  const auth = new GoogleAuth({
    credentials: cfg.serviceAccountCredentials ?? undefined,
    scopes: ['https://www.googleapis.com/auth/cloud-platform'],
  });
  const client = await auth.getClient();
  const tokenRes = await client.getAccessToken();
  return tokenRes.token ?? null;
}

async function invokeVertexTunedModel(
  cfg: DetectedVertexConfig,
  promptText: string
): Promise<{ text: string; modelLabel: string }> {
  const endpointOrModel = cfg.endpointOrModel || cfg.fullUrl;
  if (!endpointOrModel) {
    throw new Error(
      'No Vertex AI tuned model endpoint or resource was found in environment secrets.'
    );
  }

  // Case A: Full Vertex AI URL provided directly
  if (cfg.fullUrl) {
    const token = await getVertexAccessToken(cfg);
    const urlHasAction = cfg.fullUrl.includes(':generateContent');
    const baseUrl = urlHasAction ? cfg.fullUrl : `${cfg.fullUrl}:generateContent`;
    const url = token || !cfg.apiKey ? baseUrl : `${baseUrl}?key=${encodeURIComponent(cfg.apiKey)}`;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: promptText }] }],
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Vertex AI tuned endpoint returned HTTP ${res.status}: ${errBody}`);
    }

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text =
      data.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim() || '';
    if (!text) {
      throw new Error('Vertex AI tuned endpoint returned an empty response.');
    }
    return { text, modelLabel: 'Vertex Tuned Endpoint' };
  }

  // Case B: Gemini API tunedModels/... resource
  if (endpointOrModel.startsWith('tunedModels/')) {
    if (!cfg.geminiApiKey) {
      throw new Error(
        'A GEMINI_API_KEY secret is required to invoke the tunedModels/... resource. Please verify Settings > Secrets.'
      );
    }
    const ai = new GoogleGenAI({
      apiKey: cfg.geminiApiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    const response = await ai.models.generateContent({
      model: endpointOrModel,
      contents: promptText,
    });
    const text = (response.text || '').trim();
    if (!text) {
      throw new Error('Tuned model returned an empty response.');
    }
    return { text, modelLabel: endpointOrModel };
  }

  // Case C: Vertex AI resource path (projects/.../locations/.../endpoints/... or models/...)
  const token = await getVertexAccessToken(cfg);
  if (token) {
    const ai = new GoogleGenAI({
      vertexai: true,
      project: cfg.projectId || undefined,
      location: cfg.location,
      googleAuthOptions: cfg.serviceAccountCredentials
        ? { credentials: cfg.serviceAccountCredentials }
        : undefined,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    const response = await ai.models.generateContent({
      model: endpointOrModel,
      contents: promptText,
    });
    const text = (response.text || '').trim();
    if (!text) {
      throw new Error('Vertex AI tuned model returned an empty response.');
    }
    return { text, modelLabel: endpointOrModel };
  }

  const explicitVertexApiKey = firstEnv(['VERTEX_API_KEY', 'GOOGLE_CLOUD_API_KEY']);
  if (explicitVertexApiKey) {
    const ai = new GoogleGenAI({
      vertexai: true,
      apiKey: explicitVertexApiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    const response = await ai.models.generateContent({
      model: endpointOrModel,
      contents: promptText,
    });
    const text = (response.text || '').trim();
    if (!text) {
      throw new Error('Vertex AI tuned model returned an empty response.');
    }
    return { text, modelLabel: endpointOrModel };
  }

  throw new Error(
    `Vertex AI tuned endpoint (${endpointOrModel}) requires your GCP Project ID (VERTEX_PROJECT_ID) and Service Account OAuth2 JSON (GOOGLE_APPLICATION_CREDENTIALS_JSON) in Settings > Secrets. Or switch to Auto mode / paste your tuned model output in "Fine-Tuned Model Output (Optional Stage 1 Input)".`
  );
}

async function generateContentWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('high demand') ||
        msg.includes('temporarily');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  }
  throw lastError;
}

async function modifyTunedOutputPerPrompt(
  cfg: DetectedVertexConfig,
  tunedText: string,
  sanskritInput: string,
  systemPrompt: string,
  fewShotExample: string,
  preferredView: string,
  notationStyle: NotationStyle,
  modelLabel: string,
  executionMode: 'tuned-vertex' | 'tuned-gemini' | 'gemini-base'
): Promise<DiscourseShabdabodhaResult> {
  if (!cfg.geminiApiKey) {
    return {
      ...parsePlainTextTunedOutput(
        tunedText,
        sanskritInput,
        modelLabel,
        executionMode === 'gemini-base' ? 'tuned-gemini' : executionMode
      ),
      notationStyle,
      tunedStageOutput: tunedText,
    };
  }

  const ai = new GoogleGenAI({
    apiKey: cfg.geminiApiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const viewGuidance =
    preferredView === 'auto'
      ? 'Choose Nyaya (nominative head) or Vyakarana (verbal head) per sentence transition following the discourse co-reference and consequent action rules.'
      : `Prioritize the ${preferredView} shabdabodha convention where applicable while preserving discourse co-reference rules.`;

  const notationGuidance =
    notationStyle === 'compact'
      ? 'Use the compact dataset notation (_प्रनि_, _वि, प्रकृ_..._प्रनि_त्यर्थ_..._वि) inside Pada () units, while marking Vākya {} sentence heads with मुख्य-विशेष्यता and Mahāvākya [] discourse head with प्र-मुख्य-विशेष्यता.'
      : 'Use the 3-level Hierarchical Tagging Specification: Pada P = (...), Vākya V = {...} where मुख्य-विशेष्यता is never modified or followed by निष्ठ-प्रकारता within {}, and Mahāvākya MV = [...] where प्र-मुख्य-विशेष्यता is never modified or followed by निष्ठ-प्रकारता within []. Each sentence must contain exactly one मुख्य-विशेष्यता.';

  const modificationPrompt = `${systemPrompt}

View Guidance: ${viewGuidance}
Notation Style: ${notationGuidance}

Reference Annotated Discourse Example:
${fewShotExample}

IMPORTANT TASK:
Below is the EXACT output produced by the fine-tuned Gemini/Vertex Śābdabodha model (Stage 1) for the input Sanskrit sentences.
You MUST strictly follow this fine-tuned model output—preserving its exact constituent splits (W1, W2...), word-level Sanskrit WM & English glosses, and core sentence-level Śābdabodha semantics—and modify it ONLY as required by the prompt:
1. Convert each sentence's verbal cognition into Vākya {...} ending in exactly one मुख्य-विशेष्यता.
2. Preserve all Pada () constituents (sb_words) with निष्ठ-प्रकारता / निष्ठ-विशेष्यता.
3. Resolve pronominal co-references (Nyāya view: nominative referent replaces pronoun) and action co-references (Vyākaraṇa view: prior verbal action replaces adverbial co-reference), and join all Vākya {} units under one Mahāvākya [] ending in -प्र-मुख्य-विशेष्यता for sb_discourse.
4. Copy the given Stage-1 fine-tuned text verbatim into tunedStageOutput.

Input Sanskrit Sentences:
${sanskritInput}

Given Fine-Tuned Model Output (Stage 1 — Strictly Follow & Modify Per Prompt):
${tunedText}`;

  const response = await generateContentWithRetry(() =>
    ai.models.generateContent({
      model: BASE_MODEL,
      contents: modificationPrompt,
      config: {
        systemInstruction:
          'You are a foremost scholar in Sanskrit Śābdabodha. Strictly preserve the provided fine-tuned model output for word constituents and sentence semantics, and transform it cleanly according to the 3-level hierarchical tagging rules (Pada (), Vākya {} मुख्य-विशेष्यता, Mahāvākya [] प्र-मुख्य-विशेष्यता) and Nyāya/Vyākaraṇa discourse co-reference rules. Return valid JSON matching the schema.',
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
      },
    })
  );

  const jsonStr = (response.text ?? '').trim();
  if (!jsonStr) {
    throw new Error('Failed to modify tuned model output per prompt.');
  }

  const parsed = JSON.parse(jsonStr) as Omit<
    DiscourseShabdabodhaResult,
    'inputText' | 'modelUsed' | 'executionMode'
  >;

  return {
    inputText: sanskritInput,
    modelUsed: modelLabel,
    executionMode,
    notationStyle,
    sentences: Array.isArray(parsed.sentences) ? parsed.sentences : [],
    transitions: Array.isArray(parsed.transitions)
      ? parsed.transitions.map((t) => ({
          ...t,
          appliedView: normalizeTransitionView(t.appliedView),
        }))
      : [],
    sbDiscourse: parsed.sbDiscourse || '',
    discourseHead: parsed.discourseHead || '',
    superDiscourseHead: parsed.superDiscourseHead || '',
    discourseSummaryEnglish: parsed.discourseSummaryEnglish || '',
    discourseExplanation: parsed.discourseExplanation || '',
    tunedStageOutput: tunedText,
    rawOutput: tunedText,
  };
}

async function invokeBaseGeminiModel(
  cfg: DetectedVertexConfig,
  sanskritInput: string,
  systemPrompt: string,
  fewShotExample: string,
  preferredView: string,
  notationStyle: NotationStyle
): Promise<DiscourseShabdabodhaResult> {
  if (!cfg.geminiApiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please check your API key in Settings > Secrets.'
    );
  }

  const ai = new GoogleGenAI({
    apiKey: cfg.geminiApiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const userPrompt = buildPromptText(
    sanskritInput,
    systemPrompt,
    fewShotExample,
    preferredView,
    notationStyle
  );

  const response = await generateContentWithRetry(() =>
    ai.models.generateContent({
      model: BASE_MODEL,
      contents: userPrompt,
      config: {
        systemInstruction:
          'You are a foremost scholar in Sanskrit Śābdabodha (Computational Śābdabodha, Navya-Nyāya, and Pāṇinian Vyākaraṇa verbal cognition) and discourse analysis. Strictly follow the fine-tuned model output structure first (tunedStageOutput), then modify it strictly per the prompt into the 3-level bracketing and tagging model: Pada () with निष्ठ-प्रकारता and निष्ठ-विशेष्यता, Vākya {} with exactly one मुख्य-विशेष्यता per sentence, and Mahāvākya [] with प्र-मुख्य-विशेष्यता (or प्र-प्र-मुख्य-विशेष्यता for higher-level units). Resolve all co-references across sentences, join consecutive sentences using accurate discourse relations, and output valid JSON matching the schema.',
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
      },
    })
  );

  const jsonStr = (response.text ?? '').trim();
  if (!jsonStr) {
    throw new Error('The model returned an empty response.');
  }

  const parsed = JSON.parse(jsonStr) as Omit<
    DiscourseShabdabodhaResult,
    'inputText' | 'modelUsed' | 'executionMode'
  >;

  return {
    inputText: sanskritInput,
    modelUsed: BASE_MODEL,
    executionMode: 'gemini-base',
    notationStyle,
    sentences: Array.isArray(parsed.sentences) ? parsed.sentences : [],
    transitions: Array.isArray(parsed.transitions)
      ? parsed.transitions.map((t) => ({
          ...t,
          appliedView: normalizeTransitionView(t.appliedView),
        }))
      : [],
    sbDiscourse: parsed.sbDiscourse || '',
    discourseHead: parsed.discourseHead || '',
    superDiscourseHead: parsed.superDiscourseHead || '',
    discourseSummaryEnglish: parsed.discourseSummaryEnglish || '',
    discourseExplanation: parsed.discourseExplanation || '',
    tunedStageOutput: parsed.tunedStageOutput || '',
  };
}

export interface GenerateShabdabodhaRequest {
  sanskritInput: string;
  systemPrompt?: string;
  fewShotExample?: string;
  tunedOutputOverride?: string;
  preferredView?: 'auto' | 'Nyaya' | 'Vyakarana';
  modelMode?: 'auto' | 'tuned' | 'base';
  notationStyle?: NotationStyle;
}

export async function generateDiscourseShabdabodha(
  req: GenerateShabdabodhaRequest
): Promise<DiscourseShabdabodhaResult> {
  const sanskritInput = req.sanskritInput.trim();
  if (!sanskritInput) {
    throw new Error('Please provide two or more Sanskrit sentences to analyze.');
  }

  const systemPrompt = (req.systemPrompt || SYSTEM_EXPERT_PROMPT).trim();
  const fewShotExample = (req.fewShotExample || FEW_SHOT_REFERENCE_EXAMPLE).trim();
  const tunedOutputOverride = (req.tunedOutputOverride || '').trim();
  const preferredView = req.preferredView || 'auto';
  const modelMode = req.modelMode || 'auto';
  const notationStyle: NotationStyle =
    req.notationStyle === 'compact' ? 'compact' : 'hierarchical';

  const cfg = detectModelConfig();

  // If the user explicitly supplied tuned model output, strictly follow it and modify per prompt
  if (tunedOutputOverride) {
    return modifyTunedOutputPerPrompt(
      cfg,
      tunedOutputOverride,
      sanskritInput,
      systemPrompt,
      fewShotExample,
      preferredView,
      notationStyle,
      cfg.endpointOrModel ? `Tuned Input (${cfg.endpointOrModel})` : 'Tuned Output + Prompt Modification',
      'tuned-gemini'
    );
  }

  const explicitVertexApiKey = firstEnv(['VERTEX_API_KEY', 'GOOGLE_CLOUD_API_KEY']);
  const hasTuned = Boolean(cfg.endpointOrModel || cfg.fullUrl);
  const hasVertexAuth = Boolean(
    cfg.serviceAccountCredentials ||
      cfg.accessToken ||
      explicitVertexApiKey ||
      process.env.GOOGLE_APPLICATION_CREDENTIALS
  );
  const canUseTunedInAuto =
    hasTuned &&
    (cfg.endpointOrModel?.startsWith('tunedModels/')
      ? Boolean(cfg.geminiApiKey)
      : hasVertexAuth &&
        Boolean(
          cfg.projectId ||
            cfg.endpointOrModel?.includes('projects/') ||
            cfg.fullUrl
        ));

  if (modelMode === 'tuned' || (modelMode === 'auto' && canUseTunedInAuto)) {
    const promptText = buildPromptText(
      sanskritInput,
      systemPrompt,
      fewShotExample,
      preferredView,
      notationStyle
    );
    const { text, modelLabel } = await invokeVertexTunedModel(cfg, promptText);
    const executionMode = modelLabel.startsWith('tunedModels/')
      ? 'tuned-gemini'
      : 'tuned-vertex';
    return modifyTunedOutputPerPrompt(
      cfg,
      text,
      sanskritInput,
      systemPrompt,
      fewShotExample,
      preferredView,
      notationStyle,
      modelLabel,
      executionMode
    );
  }

  return invokeBaseGeminiModel(
    cfg,
    sanskritInput,
    systemPrompt,
    fewShotExample,
    preferredView,
    notationStyle
  );
}
