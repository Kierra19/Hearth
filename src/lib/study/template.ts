export type TemplatePrimary = "full" | "mcq" | "tf" | "short";

export type TemplatePreset = {
  id: string;
  primary: TemplatePrimary;
  label: string;
  summary: string;
  fileSlug: string;
  mcqPct: number;
  tfPct: number;
  shortPct: number;
};

export const TEMPLATE_PRIMARIES: { id: TemplatePrimary; label: string; description: string }[] = [
  { id: "full", label: "Full (100% single type)", description: "All questions use one format only." },
  { id: "mcq", label: "MCQ (mixed ratio)", description: "Multiple choice primary, mixed with T/F or ID." },
  { id: "tf", label: "True / False (mixed ratio)", description: "True/False primary, mixed with MCQ or ID." },
  { id: "short", label: "Identification (mixed ratio)", description: "Identification primary, mixed with MCQ or T/F." },
];

export const TEMPLATE_PRESETS: TemplatePreset[] = [
  // Full (100% single type)
  {
    id: "full-mcq",
    primary: "full",
    label: "Full MCQ (100% MCQ)",
    summary: "100% Multiple Choice · 0% T/F · 0% Identification",
    fileSlug: "full-mcq",
    mcqPct: 100,
    tfPct: 0,
    shortPct: 0,
  },
  {
    id: "full-tf",
    primary: "full",
    label: "Full True / False (100% T/F)",
    summary: "0% Multiple Choice · 100% T/F · 0% Identification",
    fileSlug: "full-tf",
    mcqPct: 0,
    tfPct: 100,
    shortPct: 0,
  },
  {
    id: "full-short",
    primary: "full",
    label: "Full Identification (100% ID)",
    summary: "0% Multiple Choice · 0% T/F · 100% Identification",
    fileSlug: "full-id",
    mcqPct: 0,
    tfPct: 0,
    shortPct: 100,
  },
  // MCQ-centered mixes
  {
    id: "mcq-75-tf-25",
    primary: "mcq",
    label: "75% MCQ / 25% True/False",
    summary: "75% Multiple Choice · 25% T/F · 0% Identification",
    fileSlug: "mcq-75-tf-25",
    mcqPct: 75,
    tfPct: 25,
    shortPct: 0,
  },
  {
    id: "mcq-70-short-30",
    primary: "mcq",
    label: "70% MCQ / 30% Identification",
    summary: "70% Multiple Choice · 0% T/F · 30% Identification",
    fileSlug: "mcq-70-id-30",
    mcqPct: 70,
    tfPct: 0,
    shortPct: 30,
  },
  {
    id: "mcq-60-tf-20-short-20",
    primary: "mcq",
    label: "60% MCQ / 20% T/F / 20% Identification",
    summary: "60% Multiple Choice · 20% T/F · 20% Identification",
    fileSlug: "mcq-60-tf-20-id-20",
    mcqPct: 60,
    tfPct: 20,
    shortPct: 20,
  },
  // True / False-centered mixes
  {
    id: "tf-75-mcq-25",
    primary: "tf",
    label: "75% T/F / 25% MCQ",
    summary: "25% Multiple Choice · 75% T/F · 0% Identification",
    fileSlug: "tf-75-mcq-25",
    mcqPct: 25,
    tfPct: 75,
    shortPct: 0,
  },
  {
    id: "tf-70-short-30",
    primary: "tf",
    label: "70% T/F / 30% Identification",
    summary: "0% Multiple Choice · 70% T/F · 30% Identification",
    fileSlug: "tf-70-id-30",
    mcqPct: 0,
    tfPct: 70,
    shortPct: 30,
  },
  {
    id: "tf-60-mcq-20-short-20",
    primary: "tf",
    label: "60% T/F / 20% MCQ / 20% Identification",
    summary: "20% Multiple Choice · 60% T/F · 20% Identification",
    fileSlug: "tf-60-mcq-20-id-20",
    mcqPct: 20,
    tfPct: 60,
    shortPct: 20,
  },
  // Identification-centered mixes
  {
    id: "short-75-mcq-25",
    primary: "short",
    label: "75% ID / 25% MCQ",
    summary: "25% Multiple Choice · 0% T/F · 75% Identification",
    fileSlug: "id-75-mcq-25",
    mcqPct: 25,
    tfPct: 0,
    shortPct: 75,
  },
  {
    id: "short-70-tf-30",
    primary: "short",
    label: "70% ID / 30% T/F",
    summary: "0% Multiple Choice · 30% T/F · 70% Identification",
    fileSlug: "id-70-tf-30",
    mcqPct: 0,
    tfPct: 30,
    shortPct: 70,
  },
  {
    id: "short-60-mcq-20-tf-20",
    primary: "short",
    label: "60% ID / 20% MCQ / 20% T/F",
    summary: "20% Multiple Choice · 20% T/F · 60% Identification",
    fileSlug: "id-60-mcq-20-tf-20",
    mcqPct: 20,
    tfPct: 20,
    shortPct: 60,
  },
];

export function getPresetsForPrimary(primary: TemplatePrimary): TemplatePreset[] {
  return TEMPLATE_PRESETS.filter((preset) => preset.primary === primary);
}

export function getTemplatePreset(presetId: string): TemplatePreset {
  return TEMPLATE_PRESETS.find((preset) => preset.id === presetId) ?? TEMPLATE_PRESETS[3]!;
}

const EXAMPLE_MCQ = {
  type: "mcq",
  topic: "Shape",
  prompt: "What must an mcq answer match?",
  choices: [
    "A single letter label",
    "The topic tag string",
    "The exact full choice text",
    "A choice position number",
  ],
  answer: "The exact full choice text",
  explanation: "Hearth grades choice questions by matching the exact choice text, not by letter or number.",
};

const EXAMPLE_TF = {
  type: "tf",
  topic: "Shape",
  prompt: "A true or false item uses the choices True and False.",
  choices: ["True", "False"],
  answer: "True",
  explanation: "The answer must be the exact word True or False.",
};

const EXAMPLE_SHORT = {
  type: "short",
  topic: "Shape",
  prompt: "Which character separates acceptable identification aliases?",
  choices: [] as string[],
  answer: "vertical bar|pipe",
  explanation: "List the canonical answer first, followed by unambiguous short forms or abbreviations joined by a vertical bar.",
};

export function buildTemplateJson(presetId: string): string {
  const preset = getTemplatePreset(presetId);
  const questions: object[] = [];
  if (preset.mcqPct > 0) questions.push(EXAMPLE_MCQ);
  if (preset.tfPct > 0) questions.push(EXAMPLE_TF);
  if (preset.shortPct > 0) questions.push(EXAMPLE_SHORT);

  const payload = {
    title: "Hearth template",
    subject: "Example",
    overview: `Replace this file with a set built from your PDF or notes (${preset.label}). Hearth imports this exact JSON shape as both a structured reviewer and a randomized quiz.`,
    sections: [
      {
        heading: "How a section looks (Source: lesson.pdf, pp. 1-2)",
        summary:
          "Preserve the source's terminology, definitions, classifications, dates, formulas, and framing faithfully rather than writing a loose paraphrase.",
        points: [
          "One specific, complete source fact per bullet with exact terms.",
          "Keep source statements separate from editorial notes or clarifications.",
          "Flag unclear, cropped, incomplete, or contradictory source content explicitly.",
          "Include filename and page/slide reference for lesson validity.",
        ],
        remember: "Call out the #1 exam trap, common mix-up, or memory hook for this section.",
      },
    ],
    questions,
  };

  return `${JSON.stringify(payload, null, 2)}\n`;
}

export function buildTemplateInstructions(presetId: string): string {
  const preset = getTemplatePreset(presetId);
  const schemaExamples: string[] = [];
  if (preset.mcqPct > 0) {
    schemaExamples.push(`    {
      "type": "mcq",
      "topic": "1 to 3 words",
      "prompt": "Clear, unambiguous question",
      "choices": ["Plausible wrong A", "Correct full text", "Plausible wrong C", "Plausible wrong D"],
      "answer": "Correct full text",
      "explanation": "One clear sentence explaining why."
    }`);
  }
  if (preset.tfPct > 0) {
    schemaExamples.push(`    {
      "type": "tf",
      "topic": "1 to 3 words",
      "prompt": "A single clear statement to judge",
      "choices": ["True", "False"],
      "answer": "False",
      "explanation": "One clear sentence stating what is actually true."
    }`);
  }
  if (preset.shortPct > 0) {
    schemaExamples.push(`    {
      "type": "short",
      "topic": "1 to 3 words",
      "prompt": "Specific identification prompt",
      "choices": [],
      "answer": "Canonical term|Short form|Abbreviation",
      "explanation": "One clear sentence explaining the concept."
    }`);
  }

  const sectionParts: string[] = [];
  let sectionNum = 1;

  sectionParts.push(`=== ${sectionNum}. HOW TO BUILD THE REVIEWER (sections) — STRICT SOURCE FIDELITY ===
- Source fidelity and citations belong on the REVIEWER side to ensure lesson validity.
- Inventory every file/topic in the source and cover it evenly (up to 24 sections). Do not silently omit sections or files.
- Preserve the source's substantive wording, terminology, names, definitions, lists, classifications, processes, sequences, dates, formulas, examples, tables, and framing. Do NOT paraphrase the source into a loose summary.
- Do NOT invent missing facts, silently fix source inconsistencies, or guess unreadable/cropped content. Preserve the source statement and flag uncertainties or editorial notes clearly.
- Include the actual source filename and page/slide reference in each section's "heading" or "summary" (e.g., "Source: lecture01.pdf, pp. 3–6").
- For each section:
  - "heading": Clear topic title + source range if helpful (max 80 chars).
  - "summary": Detailed synthesis preserving exact source terms and meaning (up to 1800 chars).
  - "points": Up to 12 concrete, complete facts per section (max 260 chars each).
  - "remember": 1 crisp distinction, exam trap, or note/flag (max 260 chars).`);
  sectionNum += 1;

  sectionParts.push(`=== ${sectionNum}. HOW TO BUILD THE QUIZ (questions) ===
- Selected preset: ${preset.label}
- EXACT Question-type mix (follow strictly):
  - "mcq": ${preset.mcqPct}%${preset.mcqPct === 0 ? " (include ZERO mcq items)" : ""}
  - "tf": ${preset.tfPct}%${preset.tfPct === 0 ? " (include ZERO tf items)" : ""}
  - "short" (Identification): ${preset.shortPct}%${preset.shortPct === 0 ? " (include ZERO short items)" : ""}
- Question count:
  - If the user asks for a specific count (e.g., 50, 100, 150), generate that exact count (max 400) split closely to the percentages above.
  - Tip: Generating a larger bank (e.g., 100–150 questions) works great — Hearth automatically rotates unseen questions first when a smaller round length is selected in Settings.
- Difficulty mix (UNSEGREGATED):
  - Naturally vary difficulty across the bank: roughly 25% Moderate, 55% Difficult, and 20% Very Difficult (at least 75% requiring reasoning, application, cause-and-effect, comparison, or distinction rather than simple recall).
  - Do NOT segregate, group, label, tag, rank, or prioritize questions by difficulty. Treat every item equally as a regular question in the single "questions" array with no difficulty field.
  - Keep stems direct, fair, and unambiguous — challenge comes from reasoning, not confusing grammar or trick wording.
- "topic": 1 to 3 words. Reuse exact topic names across related questions so Hearth's "Topics slipping" tracker groups weak areas accurately.`);
  sectionNum += 1;

  if (preset.mcqPct > 0) {
    sectionParts.push(`=== ${sectionNum}. MCQ QUALITY — STRICT PARITY & DISTRACTORS ===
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
- "answer" MUST match the EXACT full text of the correct choice (never a letter like "A").`);
    sectionNum += 1;
  }

  if (preset.tfPct > 0 || preset.shortPct > 0) {
    const lines: string[] = [];
    if (preset.tfPct > 0) {
      lines.push(`- "tf" rules:
  - "choices" MUST be ["True", "False"].
  - Balance True and False roughly 50/50. Make False statements realistic (flip one key fact or condition).
  - "answer" MUST be exactly "True" or "False".`);
    }
    if (preset.shortPct > 0) {
      lines.push(`- "short" (Identification) rules:
  - "choices" MUST be [].
  - Flexible alias grading: list the canonical answer FIRST, followed by unambiguous accepted aliases, standard short forms, abbreviations, and common spelling variants separated by "|" (e.g., "Krebs cycle|Citric acid cycle|TCA cycle|Tricarboxylic acid cycle").
  - Do not include vague terms that could match multiple unrelated concepts.`);
    }
    lines.push(`- "explanation": 1 clear sentence explaining why the answer is right (and briefly why the top misconception is wrong when helpful).`);
    sectionParts.push(`=== ${sectionNum}. ${preset.tfPct > 0 && preset.shortPct > 0 ? "TRUE / FALSE & IDENTIFICATION RULES" : preset.tfPct > 0 ? "TRUE / FALSE RULES" : "IDENTIFICATION RULES"} ===\n${lines.join("\n")}`);
    sectionNum += 1;
  } else {
    sectionParts.push(`=== ${sectionNum}. EXPLANATION RULE ===
- "explanation": 1 clear sentence explaining why the answer is right (and briefly why the top misconception is wrong when helpful).`);
    sectionNum += 1;
  }

  sectionParts.push(`=== ${sectionNum}. EXACT JSON SCHEMA ===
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
${schemaExamples.join(",\n")}
  ]
}`);
  sectionNum += 1;

  const selfChecks: string[] = [
    "- Output is valid JSON with zero trailing commas, zero markdown fences, and zero extra text.",
    "- Reviewer sections preserve source wording/details with filename + page/slide citations.",
    `- Question counts strictly match the ${preset.label} split (${preset.mcqPct}% mcq / ${preset.tfPct}% tf / ${preset.shortPct}% short).`,
    "- Questions are unsegregated (no difficulty labels or grouping).",
  ];
  if (preset.mcqPct > 0) {
    selfChecks.push(
      "- Every MCQ has 4 unique choices, balanced across slots 1–4, with closely matched option lengths (<=2-word spread), ~20–25% I–IV statement items, plausible distractors, and an exact full-text answer match.",
    );
  }
  if (preset.tfPct > 0) {
    selfChecks.push('- Every "tf" has ["True", "False"] and answer "True" or "False".');
  }
  if (preset.shortPct > 0) {
    selfChecks.push('- Every "short" item lists its canonical answer first with unambiguous "|" aliases.');
  }

  sectionParts.push(`=== ${sectionNum}. FINAL SELF-CHECK BEFORE OUTPUTTING ===\n${selfChecks.join("\n")}`);

  return `You are building a Hearth offline study deck (both a detailed reviewer and a randomized quiz bank) from the attached PDF or notes.
Output ONE valid JSON object and nothing else — no markdown code fences, no intro, no commentary.

${sectionParts.join("\n\n")}
`;
}

export const TEMPLATE_JSON = buildTemplateJson("mcq-75-tf-25");
export const TEMPLATE_TXT = buildTemplateInstructions("mcq-75-tf-25");
