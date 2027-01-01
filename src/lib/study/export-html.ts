import type { Deck } from "@/lib/study/types";

const AMP = "&";

function esc(value: string): string {
  return value
    .replaceAll(AMP, `${AMP}amp;`)
    .replaceAll("<", `${AMP}lt;`)
    .replaceAll(">", `${AMP}gt;`)
    .replaceAll('"', `${AMP}quot;`)
    .replaceAll("'", `${AMP}#39;`);
}

export function reviewerHtml(deck: Deck): string {
  const sections = deck.sections
    .map((section) => {
      const points = section.points.map((point) => `<li>${esc(point)}</li>`).join("");
      const remember = section.remember
        ? `<p class="remember">${esc(section.remember)}</p>`
        : "";
      return `<section><h2>${esc(section.heading)}</h2><p>${esc(section.summary)}</p>${
        points ? `<ul>${points}</ul>` : ""
      }${remember}</section>`;
    })
    .join("");
  const questions = deck.questions
    .map((question, index) => {
      const choices =
        question.choices.length > 0
          ? `<ul>${question.choices.map((choice) => `<li>${esc(choice)}</li>`).join("")}</ul>`
          : "";
      return `<article><h3>${index + 1}. ${esc(question.prompt)}</h3>${choices}<p class="answer"><b>Answer.</b> ${esc(
        question.answer,
      )}</p>${question.explanation ? `<p>${esc(question.explanation)}</p>` : ""}</article>`;
    })
    .join("");

  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(deck.title)} — reviewer</title>
<style>
  :root { color-scheme: light; }
  body { margin: 0 auto; max-width: 42rem; padding: 2.5rem 1.25rem 4rem; font: 1.05rem/1.55 Georgia, serif; color: #221e1a; background: #fbf7f0; }
  h1 { font-size: 2.2rem; line-height: 1.1; margin-bottom: 0.25rem; }
  .kicker { letter-spacing: 0.08em; text-transform: uppercase; font: 0.75rem/1.4 system-ui, sans-serif; color: #5e564e; }
  section, article { border-top: 1px solid #e4dacd; padding: 1.1rem 0; }
  h2 { font-size: 1.4rem; margin: 0 0 0.4rem; }
  ul { padding-left: 1.2rem; }
  .remember { border-left: 3px solid #9a4318; padding-left: 0.75rem; font-style: italic; }
  .answer { margin-bottom: 0.2rem; }
  @media print { body { background: white; } }
</style>
<p class="kicker">${esc(deck.subject)}</p>
<h1>${esc(deck.title)}</h1>
<p>${esc(deck.overview)}</p>
${sections}
<h2>Question bank</h2>
${questions || "<p>No questions stored.</p>"}
</html>`;
}

export function deckJson(deck: Deck): string {
  return JSON.stringify(deck, null, 2);
}

export type SaveOutcome = "saved" | "cancelled";

function isTauriDesktop(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function filtersFor(filename: string): { name: string; extensions: string[] }[] {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".json")) {
    return [{ name: "JSON file", extensions: ["json"] }];
  }
  if (lower.endsWith(".html") || lower.endsWith(".htm")) {
    return [{ name: "HTML document", extensions: ["html", "htm"] }];
  }
  if (lower.endsWith(".txt")) {
    return [{ name: "Text file", extensions: ["txt"] }];
  }
  return [{ name: "All files", extensions: ["*"] }];
}

function browserDownload(filename: string, content: string, type: string): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Defer revoking so slower browsers/WebView2 don't cancel the blob download mid-stream.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadText(
  filename: string,
  content: string,
  type: string,
): Promise<SaveOutcome> {
  if (isTauriDesktop()) {
    const [{ save }, { writeTextFile }] = await Promise.all([
      import("@tauri-apps/plugin-dialog"),
      import("@tauri-apps/plugin-fs"),
    ]);
    const targetPath = await save({
      defaultPath: filename,
      filters: filtersFor(filename),
    });
    if (!targetPath) {
      return "cancelled";
    }
    await writeTextFile(targetPath, content);
    return "saved";
  }
  browserDownload(filename, content, type);
  return "saved";
}

export function slug(value: string): string {
  const clean = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return clean || "hearth";
}
