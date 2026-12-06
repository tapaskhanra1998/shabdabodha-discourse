# Shabdabodha Discourse

**Computational Sanskrit Discourse-Level Verbal Cognition (Śābdabodha) Workbench**

Developed by **Tapas Khanra** · Guidance: **Prof. Malhar Kulkarni**

---

## Overview

**Shabdabodha Discourse** connects two or more Sanskrit sentences into a unified discourse-level verbal cognition (`sb_discourse`) alongside sentence-level analysis (`sb_sentence`), word constituents (`sb_words`), morphological parsing, kāraka mapping, and dependency structure.

It combines a curated sentence reference corpus with rule-guided co-reference resolution and an interactive correction & GitHub corpus-publishing workflow.

---

## Hierarchical Bracketing & Tagging Specification

All generated and annotated expressions follow a strict three-level hierarchy:

- **Tags**: `निष्ठ-प्रकारता`, `निष्ठ-विशेष्यता`, `मुख्य-विशेष्यता`, `प्र-मुख्य-विशेष्यता` (and `प्र-प्र-मुख्य-विशेष्यता` for connecting multiple Mahāvākya discourses)

```text
Sentence analysis (Vākya):    {(R1 + T1) + (R2 + T2) + (R3 + T3)}
Discourse analysis (Mahāvākya): [{(R1 + T1) + ...} + {(R1 + T1) + ...} + {(R1 + T1) + ...}]
```

1. **Pada (`P`) = `(...)`**
   - Headedness at the word/constituent level is `निष्ठ-विशेष्यता`.
   - Every `निष्ठ-विशेष्यता` tag is preceded by or associated with a `निष्ठ-प्रकारता` tag at the Pada level, except the finite verbal element.
2. **Vākya (`V`) = `{...}`**
   - Headedness at the sentence level is `मुख्य-विशेष्यता`.
   - Never modified or followed by `निष्ठ-प्रकारता` within `{}`.
   - Comprises multiple `निष्ठ-विशेष्यता` tags from the Pada level.
   - Searching for `मुख्य-विशेष्यता` tags in `sb_discourse` directly counts the number of sentences in the discourse.
3. **Mahāvākya (`MV`) = `[...]`**
   - Headedness at the discourse level is `प्र-मुख्य-विशेष्यता`.
   - Never modified or followed by `निष्ठ-प्रकारता` within `[]`.
   - Connects the sentence-level `मुख्य-विशेष्यता` heads across sentences (and `प्र-प्र-मुख्य-विशेष्यता` connects multiple `प्र-मुख्य-विशेष्यता` Mahāvākyas).

---

## Discourse Joining Rules

1. **Pronominal Co-Reference (Nyāya View)**: When a pronoun (e.g., `सः`, `तम्`, `तस्य`) refers to a nominal entity in the preceding sentence, the nominative word becomes the head and replaces the co-reference as a qualifier in the subsequent sentence.
2. **Action Co-Reference (Vyākaraṇa View)**: When an adverbial or connective (e.g., `ततः`, `अतः`, `तदर्थम्`) refers back to a prior verbal action, the verbal head (`आख्यातार्थ-व्यापार`) serves as qualifier to the co-reference.
3. **Consequent & Coordinated Actions**: Subsequent actions are joined via explicit discourse relations (`समुच्चय`, `आनन्तर्य`, `प्रयोजन`, `कार्यकारण`, `आवश्यकतापरिणाम`, `विरोध`, `विकल्प`) under a single `प्र-मुख्य-विशेष्यता`.

---

## Key Features

- **Discourse Analyzer**: Generates `sb_words`, morphological/kāraka/dependency parsing, `sb_sentence`, discourse transitions, and one-line `sb_discourse` with live tag counts.
- **Hierarchical Discourse Graph**: Interactive visualization showing `प्र-मुख्य-विशेष्यता` (`[]`) → `मुख्य-विशेष्यता` (`{}`) → Pada (`()`) leaves and inter-sentence discourse relations.
- **Reference Corpus Explorer**: Searchable sentence reference dataset allowing multi-sentence selection and combination into the Analyzer.
- **Full Inline Correction & Staging Queue**: Edit every generated word constituent, Sanskrit WM, SM expression, head tag, transition, and explanation; revert to model output or stage corrected records locally.
- **Save to GitHub**: OAuth-authenticated commit flow to merge/save corrected JSON or Markdown records—or publish `README.md`—directly into your GitHub repository.

---

## Quick Usage Guide

1. **Input Sentences**: Enter two or more Sanskrit sentences in the **Analyzer**, load a preset, or combine entries from **Reference Corpus**.
2. **Generate & Inspect Graph**: Choose **Hierarchical (`[ { () } ]`)** or **Compact (`_प्रनि_..._वि`)** notation, click **Generate Śābdabodha**, and explore the **Hierarchical Discourse Graph** and `मुख्य-विशेष्यता` tag counts.
3. **Correct Inline**: Click **Correct All Data** (or per-section edit buttons) to refine any constituent, head tag, relation, or explanation, then click **Stage Corrected Record**.
4. **Commit to GitHub**: Click **Save to GitHub**, authorize via GitHub OAuth, select your repository/branch, and commit your corrected corpus or `README.md`.

---

## Environment Setup

Copy `.env.example` and configure the required server-side secrets:

```env
GEMINI_API_KEY=
VERTEX_TUNED_MODEL=
VERTEX_PROJECT_ID=
VERTEX_LOCATION=us-central1
VERTEX_API_KEY=
GOOGLE_APPLICATION_CREDENTIALS_JSON=
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
```

### Run Locally

```bash
npm install
npm run dev
```

The application serves on `http://localhost:3000`.
