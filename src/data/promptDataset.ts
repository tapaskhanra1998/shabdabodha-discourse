import type { DiscoursePreset } from '../types/shabdabodha';

export const SYSTEM_EXPERT_PROMPT = `You are a Sanskrit expert, having the essential sense of diverse-level understanding for this task.

Provide a one-line shabdabodha as "sb_discourse" at the end, which considers all input sentences as a single complex sentence, having a single semantic head. Before that, also provide "sb_sentence" and "sb_words" as usual for each sentence.

Rules for joining the previous sentence to the next:
1. If the next sentence has an expected co-reference mentioned in the previous one:
   - If a pronoun as coreference refers to the noun present in the previous sentence, follow the Nyaya view of shabdabodha (the word in the nominative becomes the semantic head), and that head becomes the qualifier as the co-reference present in the next sentence: replace the co-references with the exact word as per the discourse analysis principle.
   - If an action as coreference refers to the action denoted by the verb present in the previous sentence, follow the Vyakarana view of shabdabodha (consider the verb as head), and that head becomes the qualifier as the co-reference present in the next sentence: replace the co-references with the exact word as per the discourse analysis principle.
2. If the next sentence only expresses the consequent action (without co-referencing), keep it as per the Vyakarana shabdabodha (action denoted by the main verb as head): join both actions of the two sentences and make one as the ultimate head.`;

export const FEW_SHOT_REFERENCE_EXAMPLE = `Input data:
रामः गृहं गमिष्यति। (Rama will go home.)
ततः गृहात् स काशीं गमिष्यति। (Then from home he will go to Kashi.)
तदर्थं सः आवेदनपत्रं लिखति। (He writes an application letter for that.)

Sentence level:
S1: रामः गृहं गमिष्यति। (Rama will go home.)
Sentence constituents (sb_words):
W1: राम + सु
W2: गृह + अम्
W3: गम् + ति
Meaning construction:
In Sanskrit:
WM1: (प्रकृत्यर्थ-राम-निष्ठ-प्रकारता-निरूपित-प्रत्ययार्थ-राम-निष्ठ-विशेष्यता)
WM2: (गृह-निष्ठ-प्रकारता-निरूपित-कर्म-निष्ठ-विशेष्यता)
WM3: (भविष्यत्काल-निष्ठ-प्रकारता-निरूपित-(प्रथमपुरुष-एकवचन-निष्ठ-प्रकारता-निरूपित-कर्तृनिष्ठविशेष्यता)-निष्ठ-प्रकारता-निरूपित-गमन-निष्ठ-विशेष्यता)-निष्ठ-विशेष्यता)
In English:
WM1: root meaning राम, which is not different from the suffix meaning राम.
WM2: Object which is not different from the home.
WM3: the action of going that will happen in the future tense whose agent is third person/singular.
Verbal cognition of the above sentence (sb_sentence):
[भविष्यत्कालनिष्ठप्रकारतानिरूपित-((प्रथमपुरुषैकवचन-निष्ठप्रकारतानिरूपित-((प्रकृत्यर्थ-राम-निष्ठप्रकारतानिरूपित-प्रत्ययार्थ-राम-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-कर्तृ-निष्ठविशेष्यता)-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-((गृह-निष्ठप्रकारतानिरूपित-कर्म-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-गमन-निष्ठविशेष्यता)-निष्ठविशेष्यता)-निष्ठविशेष्यता]
Sentence meaning in English: The action of going that will happen in the future tense and whose agent is third person singular which is not different from root meaning राम which is not different from the suffix meaning राम and whose object is not different from the home.

S2: ततः गृहात् स काशीं गमिष्यति। (Then from home he will go to Kashi.)
Sentence constituents (sb_words):
W1: तद् + तसिल्
W2: गृह + ङसि
W3: तद् + सु
W4: काशी + अम्
W5: गम् + ति
Meaning construction:
In Sanskrit:
WM1: (तद्-निष्ठ-प्रकारता-निरूपित-अनन्तर-निष्ठ-विशेष्यता)
WM2: (गृह-निष्ठ-प्रकारता-निरूपित-अपादान-निष्ठ-विशेष्यता)
WM3: (प्रकृत्यर्थ-तद्-निष्ठ-प्रकारता-निरूपित-प्रत्ययार्थ-तद्-निष्ठ-विशेष्यता)
WM4: (काशी-निष्ठ-प्रकारता-निरूपित-कर्म-निष्ठ-विशेष्यता)
WM5: (भविष्यत्काल-निष्ठ-प्रकारता-निरूपित-(प्रथमपुरुष-एकवचन-निष्ठ-प्रकारता-निरूपित-कर्तृनिष्ठविशेष्यता)-निष्ठ-प्रकारता-निरूपित-गमन-निष्ठ-विशेष्यता)-निष्ठ-विशेष्यता)
In English:
WM1: root meaning तद्, which is not different from the suffix meaning after.
WM2: the place of separation is not different from home.
WM3: root meaning तद्, which is not different from the suffix meaning तद्.
WM4: Object which is not different from the Kashi (a place).
WM5: the action of going that will happen in the future tense whose agent is third person/singular.
Verbal cognition of the above sentence (sb_sentence):
[भविष्यत्कालनिष्ठप्रकारतानिरूपित-((प्रथमपुरुषैकवचन-निष्ठप्रकारतानिरूपित-((प्रकृत्यर्थ-तद्-निष्ठप्रकारतानिरूपित-प्रत्ययार्थ-तद्-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-कर्तृ-निष्ठविशेष्यता)-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-(तद्-निष्ठप्रकारतानिरूपित-अनन्तर-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-((गृह-निष्ठप्रकारतानिरूपित-अपादान-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-((काशी-निष्ठप्रकारतानिरूपित-कर्म-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-गमन-निष्ठप्रकारतानिरूपित-निष्ठविशेष्यता-निष्ठविशेष्यता)-निष्ठविशेष्यता)-निष्ठविशेष्यता]
Sentence meaning in English: The action of going that will happen in the future tense and whose agent is third person singular which is not different from root meaning तद्(राम) which is not different from the suffix meaning तद् and whose object is not different from the Kashi and his place of separation is not different from home.

S3: अतः सः आवेदनपत्रं लिखति। (He writes an application letter for that.)
Sentence constituents (sb_words):
W1: इदम् + तसिल्
W2: तद् + सु
W3: आवेदनपत्र + अम्
W4: लिख् + ति
Meaning construction:
In Sanskrit:
WM1: (प्रकृत्यर्थ(इदम्)-निष्ठ-प्रकारता-निरूपित-प्रत्ययार्थ(कारण)-निष्ठ-विशेष्यता)
WM2: (प्रकृत्यर्थ-तद्-निष्ठ-प्रकारता-निरूपित-प्रत्ययार्थ-तद्-निष्ठ-विशेष्यता)
WM3: (आवेदनपत्र-निष्ठ-प्रकारता-निरूपित-कर्म-निष्ठ-विशेष्यता)
WM4: (वर्तमान-निष्ठ-प्रकारता-निरूपित-(प्रथमपुरुष-एकवचन-निष्ठ-प्रकारता-निरूपित-कर्तृनिष्ठविशेष्यता)-निष्ठ-प्रकारता-निरूपित-लेखन-निष्ठ-विशेष्यता)-निष्ठ-विशेष्यता)
In English:
WM1: root meaning this, which is not different from the suffix meaning cause.
WM2: root meaning तद्, which is not different from the suffix meaning तद्.
WM3: Object which is not different from the application letter.
WM4: the action of writing that happens in the present tense whose agent is third person/singular.
Verbal cognition of the above sentence (sb_sentence):
[वर्तमाननिष्ठप्रकारतानिरूपित-((प्रथमपुरुषैकवचन-निष्ठप्रकारतानिरूपित-((प्रकृत्यर्थ-तद्-निष्ठप्रकारतानिरूपित-प्रत्ययार्थ-तद्-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-कर्तृ-निष्ठविशेष्यता)-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-(इदम्-निष्ठप्रकारतानिरूपित-कारण-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-(आवेदनपत्र-निष्ठप्रकारतानिरूपित-कर्म-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-लेखन-निष्ठविशेष्यता-निष्ठविशेष्यता)-निष्ठविशेष्यता)-निष्ठविशेष्यता]
Sentence meaning in English: The action of writing that happens in the present tense and whose agent is third person singular which is not different from root meaning तद् (राम) which is not different from the suffix meaning तद् and whose object is not different from the application letter.

Section II (Discourse level)
One single meaning of the cohesive unit (1+2+3) — sb_discourse:
3.[वर्तमाननिष्ठप्रकारतानिरूपित-((प्रथमपुरुषैकवचन-निष्ठप्रकारतानिरूपित-((प्रकृत्यर्थ-तद्-निष्ठप्रकारतानिरूपित-प्रत्ययार्थ-तद्-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-कर्तृ-निष्ठविशेष्यता)-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-(इदम्-निष्ठप्रकारतानिरूपित-कारण-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-(आवेदनपत्र-निष्ठप्रकारतानिरूपित-कर्म-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-लेखन-निष्ठविशेष्यता-निष्ठविशेष्यता)-निष्ठविशेष्यता)-निष्ठविशेष्यता]-निष्ठप्रकारतानिरूपित-(प्रयोजन)-2.[भविष्यत्कालनिष्ठप्रकारतानिरूपित-((प्रथमपुरुषैकवचन-निष्ठप्रकारतानिरूपित-((प्रकृत्यर्थ-तद्-निष्ठप्रकारतानिरूपित-प्रत्ययार्थ-तद्-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-कर्तृ-निष्ठविशेष्यता)-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-(तद्-निष्ठप्रकारतानिरूपित-अनन्तर-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-((गृह-निष्ठप्रकारतानिरूपित-अपादान-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-((काशी-निष्ठप्रकारतानिरूपित-कर्म-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-गमन-निष्ठप्रकारतानिरूपित-निष्ठविशेष्यता-निष्ठविशेष्यता)-निष्ठविशेष्यता)-निष्ठविशेष्यता]-निष्ठप्रकारतानिरूपित-(समुच्चय)-1.[भविष्यत्कालनिष्ठप्रकारतानिरूपित-((प्रथमपुरुषैकवचन-निष्ठप्रकारतानिरूपित-((प्रकृत्यर्थ-राम-निष्ठप्रकारतानिरूपित-प्रत्ययार्थ-राम-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-कर्तृ-निष्ठविशेष्यता)-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-((गृह-निष्ठप्रकारतानिरूपित-कर्म-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-गमन-निष्ठविशेष्यता)-निष्ठविशेष्यता)-निष्ठविशेष्यता]-निष्ठविशेष्यता-निष्ठविशेष्यता`;

export const DISCOURSE_PRESETS: DiscoursePreset[] = [
  {
    id: 'prompt-target',
    title: 'Rāma School-to-Home-to-Play',
    subtitle: '3 sentences · Coreference (सः) + Consequent action (ततः)',
    sentences: `रामः विद्यालये पठति।\nसः अधुना गृहम् आगच्छति।\nततः क्रीडितुं गमिष्यति।`,
    notes:
      'Prompt target sequence: S1 introduces रामः at विद्यालयः; S2 co-refers via सः (Nyaya/Vyakarana binding); S3 links consequent temporal action via ततः + तुमन्त (क्रीडितुम्).',
  },
  {
    id: 'reference-kashi',
    title: 'Rāma Home-to-Kāśī & Application',
    subtitle: '3 sentences · समुच्चय + प्रयोजन discourse relations',
    sentences: `रामः गृहं गमिष्यति।\nततः गृहात् स काशीं गमिष्यति।\nतदर्थं सः आवेदनपत्रं लिखति।`,
    notes:
      'Annotated gold reference dataset from your prompt: demonstrates S1 → S2 (ततः / सः) and S2 → S3 (तदर्थम् / प्रयोजन) unified into one sb_discourse.',
  },
  {
    id: 'nyaya-coref',
    title: 'Devadatta Cooking & Eating',
    subtitle: '2 sentences · Nominative co-reference (Nyaya view)',
    sentences: `देवदत्तः ओदनं पचति।\nसः तम् ओदनं भुङ्क्ते।`,
    notes:
      'Classic two-sentence Nyaya discourse example where सः resolves to देवदत्तः and तम् ओदनम् co-refers to the object of पचति.',
  },
  {
    id: 'student-library',
    title: 'Student Reading & Going to Library',
    subtitle: '3 sentences · Action sequence + locative reference (तत्र)',
    sentences: `छात्रः पुस्तकं पठति।\nततः सः ग्रन्थालयं गच्छति।\nतत्र मित्रैः सह चर्चां करोति।`,
    notes:
      'Demonstrates temporal succession (ततः), pronominal subject continuity (सः → छात्रः), and spatial co-reference (तत्र → ग्रन्थालयः).',
  },
];
