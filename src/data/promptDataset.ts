import type { DiscoursePreset } from '../types/shabdabodha';

export const SYSTEM_EXPERT_PROMPT = `You are a Sanskrit expert in Pāṇinian Vyākaraṇa, Navya-Nyāya Śābdabodha, and computational discourse-level verbal cognition.

Provide a one-line discourse representation as "sb_discourse" at the end, considering all input sentences as a unified Mahāvākya with a single ultimate semantic head. Before that, provide full sentence-level parsing (morphological analysis, kāraka mapping, dependency structure), "sb_words" (Pada level), "sb_sentence" (Vākya level), and structural explanation for each sentence.

Hierarchical Tagging & Bracketing Specification:
Tags = निष्ठ-प्रकारता, निष्ठ-विशेष्यता, मुख्य-विशेष्यता, प्र-मुख्य-विशेष्यता (and प्र-प्र-मुख्य-विशेष्यता for higher-level Mahāvākya connectors).

1. Pada (P) = (...)
   - Constituent form: (R1 + T1)
   - Headedness at Pada level is marked as निष्ठ-विशेष्यता.
   - Each निष्ठ-विशेष्यता tag is preceded by or associated with a निष्ठ-प्रकारता tag at the Pada level, except the verbal element (क्रियापद) which serves as the base of sentence headedness.

2. Vākya (V) = {...}
   - Sentence analysis formula: {(R1 + T1) + (R2 + T2) + (R3 + T3)}
   - Headedness at Vākya level is marked as मुख्य-विशेष्यता.
   - मुख्य-विशेष्यता is NEVER modified or followed by निष्ठ-प्रकारता within {}. It comprises more than one निष्ठ-विशेष्यता tags from the Pada level.
   - Because each sentence has one मुख्य-विशेष्यता, counting मुख्य-विशेष्यता tags in sb_discourse directly gives the number of sentences in the discourse.

3. Mahāvākya (MV) = [...]
   - Discourse analysis formula: [{(R1 + T1) + (R2 + T2) + (R3 + T3)} + {(R1 + T1) + (R2 + T2) + (R3 + T3)} + ...]
   - Headedness at Mahāvākya level is marked as प्र-मुख्य-विशेष्यता.
   - प्र-मुख्य-विशेष्यता is NEVER modified or followed by निष्ठ-प्रकारता within []; it connects the मुख्य-विशेष्यता heads across sentences at the discourse level.
   - Multiple Mahāvākyas can be connected via प्र-प्र-मुख्य-विशेष्यता.

Rules for joining consecutive sentences into sb_discourse:
1. Pronominal Co-reference (Nyāya view): If the next sentence has a pronoun (e.g., सः, सा, तम्, तस्य) referring to a noun in the previous sentence, treat the nominative word as head, replace the co-reference with its exact referent, and embed it as qualifier.
2. Action Co-reference (Vyākaraṇa view): If an adverbial/discourse marker (e.g., ततः, अतः, तदर्थम्) refers to the prior verbal action, treat the verb as head and embed that prior verbal head as qualifier to the co-reference.
3. Consequent / Coordinated Action: Keep the Vyākaraṇa verbal head and link Vākya {} blocks via explicit discourse relation nodes (e.g., समुच्चय, आनन्तर्य, प्रयोजन, कार्यकारण, आवश्यकतापरिणाम, विरोध, विकल्प) under the single प्र-मुख्य-विशेष्यता.`;

export const FEW_SHOT_REFERENCE_EXAMPLE = `Input data:
रामः गृहं गमिष्यति। (Rama will go home.)
ततः गृहात् स काशीं गमिष्यति। (Then from home he will go to Kashi.)
तदर्थं सः आवेदनपत्रं लिखति। (He writes an application letter for that.)

Section I — Sentence Level:
S1: रामः गृहं गमिष्यति। (Rama will go home.)
Sentence constituents (sb_words · Pada P = ()):
W1: राम + सु -> (प्रकृत्यर्थ-राम-निष्ठ-प्रकारता-निरूपित-प्रत्ययार्थ-राम-निष्ठ-विशेष्यता)
W2: गृह + अम् -> (गृह-निष्ठ-प्रकारता-निरूपित-कर्म-निष्ठ-विशेष्यता)
W3: गम् + ति -> (भविष्यत्काल-निष्ठ-प्रकारता-निरूपित-(प्रथमपुरुष-एकवचन-निष्ठ-प्रकारता-निरूपित-कर्तृ-निष्ठ-विशेष्यता)-निष्ठ-प्रकारता-निरूपित-गमन-मुख्य-विशेष्यता)
Vākya (V = {}) sb_sentence:
{(भविष्यत्काल-निष्ठ-प्रकारता-निरूपित-((प्रथमपुरुष-एकवचन-निष्ठ-प्रकारता-निरूपित-((प्रकृत्यर्थ-राम-निष्ठ-प्रकारता-निरूपित-प्रत्ययार्थ-राम-निष्ठ-विशेष्यता)-निष्ठ-प्रकारता-निरूपित-कर्तृ-निष्ठ-विशेष्यता))-निष्ठ-प्रकारता-निरूपित-((गृह-निष्ठ-प्रकारता-निरूपित-कर्म-निष्ठ-विशेष्यता)-निष्ठ-प्रकारता-निरूपित-गमन))-मुख्य-विशेष्यता)}
Sentence Head (मुख्य-विशेष्यता): गमन-मुख्य-विशेष्यता

S2: ततः गृहात् स काशीं गमिष्यति। (Then from home he will go to Kashi.)
Sentence constituents (sb_words · Pada P = ()):
W1: तद् + तसिल् -> (तद्-निष्ठ-प्रकारता-निरूपित-अनन्तर-निष्ठ-विशेष्यता)
W2: गृह + ङसि -> (गृह-निष्ठ-प्रकारता-निरूपित-अपादान-निष्ठ-विशेष्यता)
W3: तद् + सु -> (प्रकृत्यर्थ-तद्-निष्ठ-प्रकारता-निरूपित-प्रत्ययार्थ-तद्-निष्ठ-विशेष्यता)
W4: काशी + अम् -> (काशी-निष्ठ-प्रकारता-निरूपित-कर्म-निष्ठ-विशेष्यता)
W5: गम् + ति -> (भविष्यत्काल-निष्ठ-प्रकारता-निरूपित-(प्रथमपुरुष-एकवचन-निष्ठ-प्रकारता-निरूपित-कर्तृ-निष्ठ-विशेष्यता)-निष्ठ-प्रकारता-निरूपित-गमन-मुख्य-विशेष्यता)
Vākya (V = {}) sb_sentence:
{(भविष्यत्काल-निष्ठ-प्रकारता-निरूपित-((प्रथमपुरुष-एकवचन-निष्ठ-प्रकारता-निरूपित-((प्रकृत्यर्थ-तद्-निष्ठ-प्रकारता-निरूपित-प्रत्ययार्थ-तद्-निष्ठ-विशेष्यता)-निष्ठ-प्रकारता-निरूपित-कर्तृ-निष्ठ-विशेष्यता))-निष्ठ-प्रकारता-निरूपित-(तद्-निष्ठ-प्रकारता-निरूपित-अनन्तर-निष्ठ-विशेष्यता)-निष्ठ-प्रकारता-निरूपित-((गृह-निष्ठ-प्रकारता-निरूपित-अपादान-निष्ठ-विशेष्यता)-निष्ठ-प्रकारता-निरूपित-((काशी-निष्ठ-प्रकारता-निरूपित-कर्म-निष्ठ-विशेष्यता)-निष्ठ-प्रकारता-निरूपित-गमन)))-मुख्य-विशेष्यता)}
Sentence Head (मुख्य-विशेष्यता): गमन-मुख्य-विशेष्यता

S3: तदर्थं सः आवेदनपत्रं लिखति। (He writes an application letter for that.)
Sentence constituents (sb_words · Pada P = ()):
W1: इदम् + तसिल् -> (प्रकृत्यर्थ-तद्-निष्ठ-प्रकारता-निरूपित-प्रयोजन-निष्ठ-विशेष्यता)
W2: तद् + सु -> (प्रकृत्यर्थ-तद्-निष्ठ-प्रकारता-निरूपित-प्रत्ययार्थ-तद्-निष्ठ-विशेष्यता)
W3: आवेदनपत्र + अम् -> (आवेदनपत्र-निष्ठ-प्रकारता-निरूपित-कर्म-निष्ठ-विशेष्यता)
W4: लिख् + ति -> (वर्तमान-निष्ठ-प्रकारता-निरूपित-(प्रथमपुरुष-एकवचन-निष्ठ-प्रकारता-निरूपित-कर्तृ-निष्ठ-विशेष्यता)-निष्ठ-प्रकारता-निरूपित-लेखन-मुख्य-विशेष्यता)
Vākya (V = {}) sb_sentence:
{(वर्तमान-निष्ठ-प्रकारता-निरूपित-((प्रथमपुरुष-एकवचन-निष्ठ-प्रकारता-निरूपित-((प्रकृत्यर्थ-तद्-निष्ठ-प्रकारता-निरूपित-प्रत्ययार्थ-तद्-निष्ठ-विशेष्यता)-निष्ठ-प्रकारता-निरूपित-कर्तृ-निष्ठ-विशेष्यता))-निष्ठ-प्रकारता-निरूपित-(तद्-निष्ठ-प्रकारता-निरूपित-प्रयोजन-निष्ठ-विशेष्यता)-निष्ठ-प्रकारता-निरूपित-(आवेदनपत्र-निष्ठ-प्रकारता-निरूपित-कर्म-निष्ठ-विशेष्यता)-निष्ठ-प्रकारता-निरूपित-लेखन)-मुख्य-विशेष्यता)}
Sentence Head (मुख्य-विशेष्यता): लेखन-मुख्य-विशेष्यता

Section II — Discourse Level (Mahāvākya MV = []):
3 मुख्य-विशेष्यता heads connected under 1 प्र-मुख्य-विशेष्यता:
[{(वर्तमान-निष्ठ-प्रकारता-निरूपित-((प्रथमपुरुष-एकवचन-निष्ठ-प्रकारता-निरूपित-((प्रकृत्यर्थ-राम-निष्ठ-प्रकारता-निरूपित-प्रत्ययार्थ-राम-निष्ठ-विशेष्यता)-निष्ठ-प्रकारता-निरूपित-कर्तृ-निष्ठ-विशेष्यता))-निष्ठ-प्रकारता-निरूपित-(काशीगमन-निष्ठ-प्रकारता-निरूपित-प्रयोजन-निष्ठ-विशेष्यता)-निष्ठ-प्रकारता-निरूपित-(आवेदनपत्र-निष्ठ-प्रकारता-निरूपित-कर्म-निष्ठ-विशेष्यता)-निष्ठ-प्रकारता-निरूपित-लेखन)-मुख्य-विशेष्यता)}+(प्रयोजन)+{(भविष्यत्काल-निष्ठ-प्रकारता-निरूपित-((प्रथमपुरुष-एकवचन-निष्ठ-प्रकारता-निरूपित-((प्रकृत्यर्थ-राम-निष्ठ-प्रकारता-निरूपित-प्रत्ययार्थ-राम-निष्ठ-विशेष्यता)-निष्ठ-प्रकारता-निरूपित-कर्तृ-निष्ठ-विशेष्यता))-निष्ठ-प्रकारता-निरूपित-(गृहगमन-निष्ठ-प्रकारता-निरूपित-अनन्तर-निष्ठ-विशेष्यता)-निष्ठ-प्रकारता-निरूपित-((गृह-निष्ठ-प्रकारता-निरूपित-अपादान-निष्ठ-विशेष्यता)-निष्ठ-प्रकारता-निरूपित-((काशी-निष्ठ-प्रकारता-निरूपित-कर्म-निष्ठ-विशेष्यता)-निष्ठ-प्रकारता-निरूपित-गमन)))-मुख्य-विशेष्यता)}+(समुच्चय-आनन्तर्य)+{(भविष्यत्काल-निष्ठ-प्रकारता-निरूपित-((प्रथमपुरुष-एकवचन-निष्ठ-प्रकारता-निरूपित-((प्रकृत्यर्थ-राम-निष्ठ-प्रकारता-निरूपित-प्रत्ययार्थ-राम-निष्ठ-विशेष्यता)-निष्ठ-प्रकारता-निरूपित-कर्तृ-निष्ठ-विशेष्यता))-निष्ठ-प्रकारता-निरूपित-((गृह-निष्ठ-प्रकारता-निरूपित-कर्म-निष्ठ-विशेष्यता)-निष्ठ-प्रकारता-निरूपित-गमन))-मुख्य-विशेष्यता)}-प्र-मुख्य-विशेष्यता]`;

export const DISCOURSE_PRESETS: DiscoursePreset[] = [
  {
    id: 'prompt-target',
    title: 'Rāma School-to-Home-to-Play',
    subtitle: '3 sentences · Coreference (सः) + Consequent action (ततः)',
    sentences: `रामः विद्यालये पठति।\nसः अधुना गृहम् आगच्छति।\nततः क्रीडितुं गमिष्यति।`,
    notes:
      'Prompt target sequence: S1 introduces रामः at विद्यालयः; S2 co-refers via सः (Nyāya/Vyākaraṇa binding); S3 links consequent temporal action via ततः + तुमुन् (क्रीडितुम्).',
  },
  {
    id: 'reference-kashi',
    title: 'Rāma Home-to-Kāśī & Application',
    subtitle: '3 sentences · समुच्चय + प्रयोजन discourse relations',
    sentences: `रामः गृहं गमिष्यति।\nततः गृहात् स काशीं गमिष्यति।\nतदर्थं सः आवेदनपत्रं लिखति।`,
    notes:
      'Annotated gold reference sequence: demonstrates S1 → S2 (ततः / सः) and S2 → S3 (तदर्थम् / प्रयोजन) unified into one Mahāvākya sb_discourse with 3 मुख्य-विशेष्यता heads and 1 प्र-मुख्य-विशेष्यता.',
  },
  {
    id: 'conditional-consequent-discourse',
    title: 'Conditional & Consequent Discourse',
    subtitle: '3 sentences · कार्यकारण + आवश्यकतापरिणाम + समुच्चय',
    sentences: `यतः अवर्षत् ततः मयूरः नृत्यति।\nसः स्वपक्षाणि प्रसारयति।\nअपि च सर्वः जनः तत् पश्यति।`,
    notes:
      'Combines item 107.1 from the 226-sentence reference dataset with subsequent discourse sentences resolving सः → मयूरः and तत् → मयूरनर्तनम्.',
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
