import type { DiscoursePreset } from '../types/shabdabodha';

export const SYSTEM_EXPERT_PROMPT = `You are a Sanskrit expert, having the essential sense of diverse-level understanding for this task across Pāṇinian Vyākaraṇa, Navya-Nyāya Śābdabodha, and University of Hyderabad (UoH) computational Śābdabodha annotation.

Provide a one-line shabdabodha as "sb_discourse" at the end, which considers all input sentences as a single complex sentence, having a single semantic head. Before that, also provide full sentence-level parsing (morphological analysis, kāraka mapping, dependency structure), "sb_words" (Word-Level Mapping / WM), "sb_sentence" (Sentence-Level Mapping / SM), and structural explanation for each sentence.

Rules for joining consecutive sentences into sb_discourse:
1. If the next sentence has an expected co-reference mentioned in the previous one:
   - Pronominal co-reference (e.g., सः, सा, तम्, तस्य referring to a noun in the previous sentence): follow the Nyāya view of śābdabodha (the word in the nominative becomes the semantic head), and make that head the qualifier replacing the co-reference in the next sentence as per discourse analysis principles.
   - Action co-reference (e.g., ततः, अतः, तदर्थम्, तस्मात् referring to the verbal action denoted in the previous sentence): follow the Vyākaraṇa view of śābdabodha (consider the verb as head), and make that prior verbal head the qualifier replacing the co-reference in the next sentence.
2. If the next sentence expresses a consequent, conditional, causal, or coordinated action (without direct pronominal overlap): keep the Vyākaraṇa śābdabodha (main verb as head) and join both sentences using appropriate UoH discourse wrappers or relation nodes (e.g., समुच्चयविशिष्ट_, अनन्तरकालविशिष्ट_, आवश्यकतापरिणामविशिष्ट_, कार्यकारणविशिष्ट_, विरोधविशिष्ट_, विकल्पविशिष्ट_, or प्रयोजन / आनन्तर्य) with one ultimate semantic head.`;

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
Verbal cognition of the above sentence (sb_sentence):
[भविष्यत्कालनिष्ठप्रकारतानिरूपित-((प्रथमपुरुषैकवचन-निष्ठप्रकारतानिरूपित-((प्रकृत्यर्थ-तद्-निष्ठप्रकारतानिरूपित-प्रत्ययार्थ-तद्-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-कर्तृ-निष्ठविशेष्यता)-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-(तद्-निष्ठप्रकारतानिरूपित-अनन्तर-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-((गृह-निष्ठप्रकारतानिरूपित-अपादान-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-((काशी-निष्ठप्रकारतानिरूपित-कर्म-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-गमन-निष्ठप्रकारतानिरूपित-निष्ठविशेष्यता-निष्ठविशेष्यता)-निष्ठविशेष्यता)-निष्ठविशेष्यता]

S3: अतः सः आवेदनपत्रं लिखति। (He writes an application letter for that.)
Sentence constituents (sb_words):
W1: इदम् + तसिल्
W2: तद् + सु
W3: आवेदनपत्र + अम्
W4: लिख् + ति
Verbal cognition of the above sentence (sb_sentence):
[वर्तमाननिष्ठप्रकारतानिरूपित-((प्रथमपुरुषैकवचन-निष्ठप्रकारतानिरूपित-((प्रकृत्यर्थ-तद्-निष्ठप्रकारतानिरूपित-प्रत्ययार्थ-तद्-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-कर्तृ-निष्ठविशेष्यता)-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-(इदम्-निष्ठप्रकारतानिरूपित-कारण-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-(आवेदनपत्र-निष्ठप्रकारतानिरूपित-कर्म-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-लेखन-निष्ठविशेष्यता-निष्ठविशेष्यता)-निष्ठविशेष्यता)-निष्ठविशेष्यता]

Section II (Discourse level)
One single meaning of the cohesive unit (1+2+3) — sb_discourse:
3.[वर्तमाननिष्ठप्रकारतानिरूपित-((प्रथमपुरुषैकवचन-निष्ठप्रकारतानिरूपित-((प्रकृत्यर्थ-तद्-निष्ठप्रकारतानिरूपित-प्रत्ययार्थ-तद्-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-कर्तृ-निष्ठविशेष्यता)-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-(इदम्-निष्ठप्रकारतानिरूपित-कारण-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-(आवेदनपत्र-निष्ठप्रकारतानिरूपित-कर्म-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-लेखन-निष्ठविशेष्यता-निष्ठविशेष्यता)-निष्ठविशेष्यता)-निष्ठविशेष्यता]-निष्ठप्रकारतानिरूपित-(प्रयोजन)-2.[भविष्यत्कालनिष्ठप्रकारतानिरूपित-((प्रथमपुरुषैकवचन-निष्ठप्रकारतानिरूपित-((प्रकृत्यर्थ-तद्-निष्ठप्रकारतानिरूपित-प्रत्ययार्थ-तद्-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-कर्तृ-निष्ठविशेष्यता)-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-(तद्-निष्ठप्रकारतानिरूपित-अनन्तर-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-((गृह-निष्ठप्रकारतानिरूपित-अपादान-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-((काशी-निष्ठप्रकारतानिरूपित-कर्म-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-गमन-निष्ठप्रकारतानिरूपित-निष्ठविशेष्यता-निष्ठविशेष्यता)-निष्ठविशेष्यता)-निष्ठविशेष्यता]-निष्ठप्रकारतानिरूपित-(समुच्चय)-1.[भविष्यत्कालनिष्ठप्रकारतानिरूपित-((प्रथमपुरुषैकवचन-निष्ठप्रकारतानिरूपित-((प्रकृत्यर्थ-राम-निष्ठप्रकारतानिरूपित-प्रत्ययार्थ-राम-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-कर्तृ-निष्ठविशेष्यता)-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-((गृह-निष्ठप्रकारतानिरूपित-कर्म-निष्ठविशेष्यता)-निष्ठप्रकारतानिरूपित-गमन-निष्ठविशेष्यता)-निष्ठविशेष्यता)-निष्ठविशेष्यता]-निष्ठविशेष्यता-निष्ठविशेष्यता

UoH Compact Reference Style (from 226-sentence Sentence Dataset):
- WM example: (प्रकृ_राम_प्रनि_त्यर्थ_राम_वि), (गृह_प्रनि_कर्म_वि), (वर्तमान_प्रनि_((प्रपु_एव_प्रनि_कर्तृ_वि)_प्रनि_गमन_वि)_वि)
- SM example: (वर्तमान_प्रनि_(((प्रकृ_राम_प्रनि_त्यर्थ_राम_वि)_प्रनि_(प्रपु_एव_प्रनि_कर्तृ_वि)_वि)_प्रनि_((गृह_प्रनि_कर्म_वि)_प्रनि_गमन_वि)_वि)_वि)
- Discourse wrapper example: (कार्यकारणविशिष्ट_(भूतकाल_प्रनि_((प्रपु_एव_प्रनि_कर्तृ_वि)_प्रनि_वर्षण_वि)_वि)_प्रनि_(वर्तमान_प्रनि_(((प्रकृ_मयूर_प्रनि_त्यर्थ_मयूर_वि)_प्रनि_(प्रपु_एव_प्रनि_कर्तृ_वि)_वि)_प्रनि_नर्तन_वि)_वि)_वि)`;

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
      'Annotated gold reference dataset from your prompt: demonstrates S1 → S2 (ततः / सः) and S2 → S3 (तदर्थम् / प्रयोजन) unified into one sb_discourse.',
  },
  {
    id: 'uoh-conditional-discourse',
    title: 'UoH Conditional & Consequent Discourse',
    subtitle: '3 sentences · कार्यकारण + आवश्यकतापरिणाम + समुच्चय',
    sentences: `यतः अवर्षत् ततः मयूरः नृत्यति।\nसः स्वपक्षाणि प्रसारयति।\nअपि च सर्वः जनः तत् पश्यति।`,
    notes:
      'Combines item 107.1 from the 226-sentence UoH dataset with subsequent discourse sentences resolving सः → मयूरः and तत् → मयूरनर्तनम्.',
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
