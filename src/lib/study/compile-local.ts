import type { Question, Section } from "@/lib/study/types";
import { clip, clipBlock, toQuestion, toSection } from "@/lib/study/shape";

export type StudyPack = {
  title: string;
  subject: string;
  overview: string;
  sections: Section[];
  questions: Question[];
};

type Fact = {
  topic: string;
  term: string;
  definition: string;
  sentence: string;
};

type DraftSection = {
  heading: string;
  lines: string[];
};

const MAX_LOCAL_QUESTIONS = 60;

function freshId(prefix: string): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function cleanLine(line: string): string {
  return line
    .replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function splitSentences(text: string): string[] {
  const raw = text
    .replace(/\n+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"“])/);
  return raw
    .map((s) => s.trim())
    .filter((s) => s.length >= 18 && s.length <= 320);
}

function isHeading(line: string): string | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  const md = trimmed.match(/^#{1,4}\s+(.+)$/);
  if (md) return clip(md[1], 80);
  if (
    trimmed.length >= 3 &&
    trimmed.length <= 68 &&
    !/[.!?,;]$/.test(trimmed) &&
    !/^[-*•]/.test(trimmed) &&
    !trimmed.includes(":") &&
    (trimmed === trimmed.toUpperCase() && /[A-Z]/.test(trimmed))
  ) {
    const titled = trimmed.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
    return clip(titled, 80);
  }
  const colonHeader = trimmed.match(/^([A-Z][A-Za-z0-9\s/-]{2,50}):$/);
  if (colonHeader) return clip(colonHeader[1], 80);
  return null;
}

function groupSections(rawText: string, fallbackTitle: string): DraftSection[] {
  const lines = rawText.replace(/\r/g, "").split("\n");
  const groups: DraftSection[] = [];
  let current: DraftSection | null = null;

  for (const line of lines) {
    const heading = isHeading(line);
    if (heading) {
      if (current && current.lines.length > 0) groups.push(current);
      current = { heading, lines: [] };
      continue;
    }
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (!current) {
      current = { heading: fallbackTitle, lines: [] };
    }
    current.lines.push(trimmed);
  }
  if (current && current.lines.length > 0) groups.push(current);

  if (groups.length === 1 && groups[0]!.lines.length > 8) {
    // Split a single long block into 3–6 digestible sections
    const allLines = groups[0]!.lines;
    const chunkCount = Math.min(6, Math.max(3, Math.ceil(allLines.length / 6)));
    const chunkSize = Math.ceil(allLines.length / chunkCount);
    const split: DraftSection[] = [];
    for (let i = 0; i < allLines.length; i += chunkSize) {
      const slice = allLines.slice(i, i + chunkSize);
      const first = cleanLine(slice[0] ?? "").slice(0, 48);
      const partLabel = split.length + 1;
      split.push({
        heading: first.length > 6 && !/[.!?]$/.test(first) ? first : `Part ${partLabel}`,
        lines: slice,
      });
    }
    return split;
  }

  return groups.slice(0, 12);
}

function pickRememberLine(lines: string[], sentences: string[]): string {
  const signal = /\b(remember|important|note|trap|never|always|only|except|must|unlike|instead|difference|distinction|not)\b/i;
  const fromLines = lines.map(cleanLine).find((l) => l.length >= 20 && l.length <= 165 && signal.test(l));
  if (fromLines) return clip(fromLines, 175);
  const fromSentences = sentences.find((s) => s.length >= 20 && s.length <= 165 && signal.test(s));
  if (fromSentences) return clip(fromSentences, 175);
  return clip(sentences[sentences.length - 1] ?? "", 175);
}

function extractFacts(sections: DraftSection[]): Fact[] {
  const facts: Fact[] = [];
  const seenTerms = new Set<string>();

  const pushFact = (topic: string, term: string, definition: string, sentence: string) => {
    const cleanTerm = clip(term.replace(/^the\s+/i, ""), 64);
    const cleanDef = clip(definition.replace(/[.]+$/, ""), 175);
    const key = cleanTerm.toLowerCase();
    if (cleanTerm.length < 2 || cleanDef.length < 10) return;
    if (cleanTerm.split(/\s+/).length > 6) return;
    if (/^(it|this|that|they|these|those|he|she|we|you|there|here)$/i.test(cleanTerm)) return;
    if (seenTerms.has(key)) return;
    seenTerms.add(key);
    facts.push({
      topic: clip(topic, 32) || "General",
      term: cleanTerm,
      definition: cleanDef,
      sentence: clip(sentence, 240),
    });
  };

  for (const section of sections) {
    for (const rawLine of section.lines) {
      const line = cleanLine(rawLine);
      if (line.length < 12) continue;

      // Pattern 1: "Term: definition" or "Term — definition" or "Term - definition"
      const sepMatch = line.match(/^([A-Za-z0-9][A-Za-z0-9\s/()'-]{1,48})\s*(?::|—|–|\s-\s)\s*(.{10,200})$/);
      if (sepMatch) {
        pushFact(section.heading, sepMatch[1]!, sepMatch[2]!, line);
        continue;
      }

      // Pattern 2: CSV-like "term,definition"
      const commaMatch = rawLine.match(/^([^,\n]{2,42}),\s*([^,\n]{10,180})$/);
      if (commaMatch && !rawLine.startsWith("-")) {
        pushFact(section.heading, commaMatch[1]!, commaMatch[2]!, `${commaMatch[1]!.trim()}: ${commaMatch[2]!.trim()}`);
        continue;
      }

      // Pattern 3: Sentences using linking verbs ("X is/are/refers to/means Y")
      for (const sentence of splitSentences(line)) {
        const verbMatch = sentence.match(
          /^([A-Za-z0-9][A-Za-z0-9\s/'-]{1,42}?)\s+(?:is|are|refers to|means|represents|describes|consists of)\s+(?:a|an|the)?\s*([^.;]{12,180})[.!?]?$/i,
        );
        if (verbMatch) {
          pushFact(section.heading, verbMatch[1]!, verbMatch[2]!, sentence);
        }
      }
    }
  }

  return facts;
}

function deterministicShuffle<T>(items: T[], seed: number): T[] {
  const copy = [...items];
  let state = seed || 1337;
  const nextRand = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRand() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

function pickDistractors(correct: string, pool: string[], seed: number): string[] {
  const normCorrect = correct.trim().toLowerCase();
  const candidates = [...new Set(pool.map((p) => p.trim()).filter(Boolean))].filter(
    (item) => item.toLowerCase() !== normCorrect,
  );
  return deterministicShuffle(candidates, seed).slice(0, 3);
}

function buildFalseStatement(fact: Fact, allTerms: string[], seed: number): string | null {
  const others = allTerms.filter((t) => t.toLowerCase() !== fact.term.toLowerCase());
  if (others.length > 0) {
    const swap = others[seed % others.length]!;
    return `${swap} refers to ${fact.definition}.`;
  }
  if (/\bis\b/i.test(fact.sentence) && !/\bis not\b/i.test(fact.sentence)) {
    return fact.sentence.replace(/\bis\b/i, "is not");
  }
  return null;
}

function titleFromFilename(filename: string, rawText: string): string {
  const firstHeading = rawText
    .split("\n")
    .map((line) => isHeading(line))
    .find(Boolean);
  if (firstHeading && firstHeading.length >= 3 && firstHeading.length <= 68) {
    return firstHeading;
  }
  const cleanFile = filename.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
  if (cleanFile && !/^pasted\s+notes?$/i.test(cleanFile)) {
    return clip(cleanFile.replace(/\b\w/g, (c) => c.toUpperCase()), 72);
  }
  const firstWords = cleanLine(rawText.split("\n").find((l) => l.trim().length > 8) ?? "Study notes")
    .split(/\s+/)
    .slice(0, 6)
    .join(" ")
    .replace(/[.:;,!?]+$/, "");
  return clip(firstWords || "Study notes", 72);
}

function buildQuestionsFromFacts(
  facts: Fact[],
  existingPrompts: Set<string>,
  targetCount: number,
  seedOffset = 0,
): Question[] {
  const generated: Question[] = [];
  const allTerms = facts.map((f) => f.term);
  const allDefs = facts.map((f) => f.definition);

  const pushUnique = (raw: Record<string, unknown>) => {
    const question = toQuestion(raw);
    if (!question) return;
    const key = question.prompt.toLowerCase();
    if (existingPrompts.has(key)) return;
    existingPrompts.add(key);
    generated.push(question);
  };

  // 1) MCQ: ask for term given definition (when we have enough terms)
  facts.forEach((fact, idx) => {
    if (generated.length >= targetCount) return;
    const distractors = pickDistractors(fact.term, allTerms, idx * 17 + 3 + seedOffset);
    if (distractors.length < 3) return;
    const choices = deterministicShuffle([fact.term, ...distractors], idx * 31 + 7 + seedOffset);
    pushUnique({
      id: freshId("q"),
      type: "mcq",
      topic: fact.topic,
      prompt: `Which term matches this description: "${fact.definition}"?`,
      choices,
      answer: fact.term,
      explanation: fact.sentence,
    });
  });

  // 2) MCQ: ask for definition given term
  facts.forEach((fact, idx) => {
    if (generated.length >= targetCount) return;
    const distractors = pickDistractors(fact.definition, allDefs, idx * 23 + 11 + seedOffset);
    if (distractors.length < 3) return;
    const choices = deterministicShuffle([fact.definition, ...distractors], idx * 19 + 5 + seedOffset);
    pushUnique({
      id: freshId("q"),
      type: "mcq",
      topic: fact.topic,
      prompt: `What best describes ${fact.term}?`,
      choices,
      answer: fact.definition,
      explanation: fact.sentence,
    });
  });

  // 3) True / False items (alternating true and swapped-term false)
  facts.forEach((fact, idx) => {
    if (generated.length >= targetCount) return;
    const makeTrue = (idx + seedOffset) % 2 === 0;
    if (makeTrue) {
      pushUnique({
        id: freshId("q"),
        type: "tf",
        topic: fact.topic,
        prompt: `${fact.term} — ${fact.definition}.`,
        choices: ["True", "False"],
        answer: "True",
        explanation: fact.sentence,
      });
    } else {
      const falsePrompt = buildFalseStatement(fact, allTerms, idx * 13 + 9 + seedOffset);
      if (!falsePrompt) return;
      pushUnique({
        id: freshId("q"),
        type: "tf",
        topic: fact.topic,
        prompt: falsePrompt,
        choices: ["True", "False"],
        answer: "False",
        explanation: `Actually: ${fact.term} — ${fact.definition}.`,
      });
    }
  });

  // 4) Short-answer items
  facts.forEach((fact) => {
    if (generated.length >= targetCount) return;
    pushUnique({
      id: freshId("q"),
      type: "short",
      topic: fact.topic,
      prompt: `Name the term described here: ${fact.definition}.`,
      choices: [],
      answer: fact.term,
      explanation: fact.sentence,
    });
  });

  return generated;
}

function buildFallbackQuestions(
  sections: Section[],
  existingPrompts: Set<string>,
  targetCount: number,
): Question[] {
  const generated: Question[] = [];
  for (const section of sections) {
    const sentences = [...section.points, ...splitSentences(section.summary)];
    for (const sentence of sentences) {
      if (generated.length >= targetCount) break;
      const key = `true or false: ${sentence.toLowerCase()}`;
      if (existingPrompts.has(key)) continue;
      existingPrompts.add(key);
      const q = toQuestion({
        id: freshId("q"),
        type: "tf",
        topic: section.heading,
        prompt: sentence,
        choices: ["True", "False"],
        answer: "True",
        explanation: `From "${section.heading}".`,
      });
      if (q) generated.push(q);
    }
  }
  return generated;
}

/**
 * 100% offline, deterministic study-pack compiler.
 * Zero network calls, zero API keys, zero server required.
 */
export function compileLocalStudyPack(input: {
  filename: string;
  text: string;
  kind?: "create" | "more";
  existingPrompts?: string[];
}): { ok: true; pack: StudyPack } | { ok: false; error: string } {
  const text = input.text.trim();
  if (text.length < 40) {
    return { ok: false, error: "Add at least a short paragraph before building a desk." };
  }

  const title = titleFromFilename(input.filename, text);
  const draftSections = groupSections(text, title);

  const sections: Section[] = draftSections
    .map((group) => {
      const cleaned = group.lines.map(cleanLine).filter(Boolean);
      const sentences = splitSentences(cleaned.join(" "));
      const summary = clipBlock(sentences.slice(0, 2).join(" ") || cleaned.slice(0, 2).join(" "), 560);
      const points = cleaned
        .filter((line) => line.length >= 10 && line.length <= 180)
        .slice(0, 5);
      const remember = pickRememberLine(cleaned, sentences);
      return toSection({
        id: freshId("s"),
        heading: group.heading,
        summary,
        points: points.length > 0 ? points : sentences.slice(0, 4),
        remember,
      });
    })
    .filter((section): section is Section => Boolean(section));

  const existingPrompts = new Set((input.existingPrompts ?? []).map((p) => p.toLowerCase()));
  const facts = extractFacts(draftSections);
  const target = input.kind === "more" ? 12 : Math.min(MAX_LOCAL_QUESTIONS, Math.max(12, facts.length * 2));
  const seedOffset = input.kind === "more" ? existingPrompts.size + 7 : 0;

  let questions = buildQuestionsFromFacts(facts, existingPrompts, target, seedOffset);
  if (questions.length < 4 && sections.length > 0) {
    questions = [...questions, ...buildFallbackQuestions(sections, existingPrompts, 8 - questions.length)];
  }

  if (sections.length === 0 && questions.length === 0) {
    return { ok: false, error: "Nothing readable came through. Try structured notes with headings or Term: definition lines." };
  }

  const firstSummary = sections[0]?.summary ?? "";
  const overview = clipBlock(
    firstSummary ||
      `Compiled locally from ${input.filename}. ${sections.length} section${sections.length === 1 ? "" : "s"} and ${questions.length} practice item${questions.length === 1 ? "" : "s"} ready offline.`,
    600,
  );

  return {
    ok: true,
    pack: {
      title,
      subject: clip(draftSections[0]?.heading === title ? "Local notes" : draftSections[0]?.heading ?? "Local notes", 32),
      overview,
      sections: input.kind === "more" ? [] : sections,
      questions,
    },
  };
}
