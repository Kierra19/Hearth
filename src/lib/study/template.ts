export const TEMPLATE_JSON = `{
  "title": "Hearth template",
  "subject": "Example",
  "overview": "Replace this file with a set built from your PDF. Hearth imports this shape as a reviewer and a quiz.",
  "sections": [
    {
      "heading": "How a section looks",
      "summary": "Each section is one block of the reviewer.",
      "points": ["A point is one fact.", "Keep points short."],
      "remember": "The remember line is the thing people mix up."
    }
  ],
  "questions": [
    {
      "type": "mcq",
      "topic": "Shape",
      "prompt": "What must an mcq answer match?",
      "choices": ["The full text of the correct choice", "A letter such as A", "A number", "The topic name"],
      "answer": "The full text of the correct choice",
      "explanation": "Hearth grades a choice question by the choice text, not by a letter."
    },
    {
      "type": "tf",
      "topic": "Shape",
      "prompt": "A true or false item uses the choices True and False.",
      "choices": ["True", "False"],
      "answer": "True",
      "explanation": "The answer is the word True or the word False."
    },
    {
      "type": "short",
      "topic": "Shape",
      "prompt": "What character separates two acceptable short answers?",
      "choices": [],
      "answer": "a vertical bar|a pipe",
      "explanation": "Join fair wordings with a vertical bar."
    }
  ]
}
`;

export const TEMPLATE_TXT = `You are filling a Hearth study set for two people. Read the attached PDF and output ONE JSON object and nothing else. No markdown fences. No commentary.

Use only facts from the PDF. Do not invent. If a length is named, write that many questions: 50, 100, or 150. Otherwise write 50.

{
  "title": "short name of the material",
  "subject": "1 to 3 words",
  "overview": "2 or 3 sentences covering the whole set",
  "sections": [
    {
      "heading": "section title",
      "summary": "a short paragraph",
      "points": ["one fact", "another fact"],
      "remember": "the trap or the key distinction"
    }
  ],
  "questions": [
    {
      "type": "mcq",
      "topic": "1 to 3 words",
      "prompt": "the question",
      "choices": ["correct full text", "wrong", "wrong", "wrong"],
      "answer": "correct full text",
      "explanation": "one sentence grounded in the PDF"
    }
  ]
}

Rules:
- Write 4 to 8 sections that cover the PDF.
- Mix question types. At least half mcq. Include some tf and some short.
- mcq has exactly 4 choices. answer is the full text of the correct choice, never a letter.
- tf uses choices ["True", "False"]. answer is "True" or "False".
- short uses an empty choices array. answer is a short phrase. If two wordings are fair, join them with |.
- topic is 1 to 3 words and can repeat across related questions.
- Output raw JSON only, so the file can be dropped into Hearth.
`;
