export const TEMPLATE_JSON = `{
  "title": "Hearth template",
  "subject": "Example",
  "overview": "Replace this file with a set built from your PDF or notes. Hearth imports this exact JSON shape as both a structured reviewer and a randomized quiz.",
  "sections": [
    {
      "heading": "How a section looks (Source: lesson.pdf, pp. 1-2)",
      "summary": "Preserve the source's terminology, definitions, classifications, dates, formulas, and framing faithfully rather than writing a loose paraphrase.",
      "points": [
        "One specific, complete source fact per bullet with exact terms.",
        "Keep source statements separate from editorial notes or clarifications.",
        "Flag unclear, cropped, incomplete, or contradictory source content explicitly.",
        "Include filename and page/slide reference for lesson validity."
      ],
      "remember": "Call out the #1 exam trap, common mix-up, or memory hook for this section."
    }
  ],
  "questions": [
    {
      "type": "mcq",
      "topic": "Shape",
      "prompt": "What must an mcq answer match?",
      "choices": [
        "A single letter label",
        "The topic tag string",
        "The exact full choice text",
        "A choice position number"
      ],
      "answer": "The exact full choice text",
      "explanation": "Hearth grades choice questions by matching the exact choice text, not by letter or number."
    },
    {
      "type": "tf",
      "topic": "Shape",
      "prompt": "A true or false item uses the choices True and False.",
      "choices": ["True", "False"],
      "answer": "True",
      "explanation": "The answer must be the exact word True or False."
    },
    {
      "type": "short",
      "topic": "Shape",
      "prompt": "Which character separates acceptable identification aliases?",
      "choices": [],
      "answer": "vertical bar|pipe",
      "explanation": "List the canonical answer first, followed by unambiguous short forms or abbreviations joined by a vertical bar."
    }
  ]
}
`;

export const TEMPLATE_TXT = `You are building a Hearth offline study deck (both a detailed reviewer and a randomized quiz bank) from the attached PDF or notes.
Output ONE valid JSON object and nothing else — no markdown code fences, no intro, no commentary.

=== 1. HOW TO BUILD THE REVIEWER (sections) — STRICT SOURCE FIDELITY ===
- Source fidelity and citations belong on the REVIEWER side to ensure lesson validity.
- Inventory every file/topic in the source and cover it evenly (up to 24 sections). Do not silently omit sections or files.
- Preserve the source's substantive wording, terminology, names, definitions, lists, classifications, processes, sequences, dates, formulas, examples, tables, and framing. Do NOT paraphrase the source into a loose summary.
- Do NOT invent missing facts, silently fix source inconsistencies, or guess unreadable/cropped content. Preserve the source statement and flag uncertainties or editorial notes clearly.
- Include the actual source filename and page/slide reference in each section's "heading" or "summary" (e.g., "Source: lecture01.pdf, pp. 3–6").
- For each section:
  - "heading": Clear topic title + source range if helpful (max 80 chars).
  - "summary": Detailed synthesis preserving exact source terms and meaning (up to 1800 chars).
  - "points": Up to 12 concrete, complete facts per section (max 260 chars each).
  - "remember": 1 crisp distinction, exam trap, or note/flag (max 260 chars).

=== 2. HOW TO BUILD THE QUIZ (questions) ===
- Question count:
  - If the user asks for a specific count (e.g., 50, 100, 150), generate that exact count (max 400).
  - Tip: Generating a larger bank (e.g., 100–150 questions) works great — Hearth automatically rotates unseen questions first when a smaller round length is selected in Settings.
- Question-type mix (follow the user's requested mode; default is Mixed MCQ + True/False):
  - Default ("mcq-tf"): ~75% "mcq", ~25% "tf", 0% "short".
  - If the user asks for all types ("all"): ~60% "mcq", ~20% "tf", ~20% "short" (or 95% "mcq" / 5% "short" if requested).
  - If the user asks for a single template ("mcq" only, "tf" only, or "short" only): generate 100% of that type.
- Difficulty mix (UNSEGREGATED):
  - Naturally vary difficulty across the bank: roughly 25% Moderate, 55% Difficult, and 20% Very Difficult (at least 75% requiring reasoning, application, cause-and-effect, comparison, or distinction rather than simple recall).
  - Do NOT segregate, group, label, tag, rank, or prioritize questions by difficulty. Treat every item equally as a regular question in the single "questions" array with no difficulty field.
  - Keep stems direct, fair, and unambiguous — challenge comes from reasoning, not confusing grammar or trick wording.
- "topic": 1 to 3 words. Reuse exact topic names across related questions so Hearth's "Topics slipping" tracker groups weak areas accurately.

=== 3. MCQ QUALITY — STRICT PARITY & DISTRACTORS ===
- Every "mcq" must have exactly 4 distinct choices — no duplicates, no jokes, and exactly ONE defensible correct answer.
- Include a meaningful subset (~20–25% of MCQs) of multiple-statement evaluation questions (statements I, II, III, IV) with valid, non-overlapping combination choices. Vary the correct combinations.
- Option length & construction parity:
  - Match all 4 choices closely in word count, grammar, specificity, and technical vocabulary.
  - Aim for no more than a 2-word difference between the shortest and longest option.
  - Never pad distractors with filler wording, and never let the correct answer stand out by being longer or more detailed.
- Distractor plausibility:
  - Build distractors from realistic misconceptions, closely related concepts, reversed relationships, mistaken functions, or incorrect sequences.
  - Avoid obviously absurd options, stem-word echoes that reveal the answer, or "All of the above" / "None of the above" / "Both A and B" shortcuts.
- Randomize correct answer position evenly across slots 1, 2, 3, and 4.
- "answer" MUST match the EXACT full text of the correct choice (never a letter like "A").

=== 4. TRUE / FALSE & IDENTIFICATION RULES ===
- "tf" rules:
  - "choices" MUST be ["True", "False"].
  - Balance True and False roughly 50/50. Make False statements realistic (flip one key fact or condition).
  - "answer" MUST be exactly "True" or "False".
- "short" (Identification) rules (when requested):
  - "choices" MUST be [].
  - Flexible alias grading: list the canonical answer FIRST, followed by unambiguous accepted aliases, standard short forms, abbreviations, and common spelling variants separated by "|" (e.g., "Krebs cycle|Citric acid cycle|TCA cycle|Tricarboxylic acid cycle").
  - Do not include vague terms that could match multiple unrelated concepts.
- "explanation": 1 clear sentence explaining why the answer is right (and briefly why the top misconception is wrong when helpful).

=== 5. EXACT JSON SCHEMA ===
{
  "title": "Short, clear title of the deck",
  "subject": "1 to 3 words",
  "overview": "2 to 3 sentences summarizing what this study set covers",
  "sections": [
    {
      "heading": "Section title (Source: file.pdf, pp. 1-3)",
      "summary": "Detailed reviewer prose preserving exact source terminology and meaning",
      "points": ["Complete source fact 1", "Complete source fact 2"],
      "remember": "Key distinction, exam trap, or source uncertainty flag"
    }
  ],
  "questions": [
    {
      "type": "mcq",
      "topic": "1 to 3 words",
      "prompt": "Clear, unambiguous question",
      "choices": ["Plausible wrong A", "Correct full text", "Plausible wrong C", "Plausible wrong D"],
      "answer": "Correct full text",
      "explanation": "One clear sentence explaining why."
    },
    {
      "type": "tf",
      "topic": "1 to 3 words",
      "prompt": "A single clear statement to judge",
      "choices": ["True", "False"],
      "answer": "False",
      "explanation": "One clear sentence stating what is actually true."
    },
    {
      "type": "short",
      "topic": "1 to 3 words",
      "prompt": "Specific identification prompt",
      "choices": [],
      "answer": "Canonical term|Short form|Abbreviation",
      "explanation": "One clear sentence explaining the concept."
    }
  ]
}

=== 6. FINAL SELF-CHECK BEFORE OUTPUTTING ===
- Output is valid JSON with zero trailing commas, zero markdown fences, and zero extra text.
- Reviewer sections preserve source wording/details with filename + page/slide citations.
- Questions are unsegregated (no difficulty labels or grouping), balanced across slots 1–4, with closely matched option lengths (<=2-word spread) and plausible distractors.
- Every MCQ has 4 unique choices and its "answer" matches one choice character-for-character.
- Every "tf" has ["True", "False"] and answer "True" or "False".
- Every "short" item lists its canonical answer first with unambiguous "|" aliases.
`;
