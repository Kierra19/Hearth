### Added
- First-run interactive Onboarding Tour prompt (*Take the quick tour* / *Skip for now*) with a locked spotlight overlay and **5-click early exit** on the dimmed background
- Per-feature **`?` tutorial buttons** paired with opt-in Settings toggles (plus **Replay quick tour** inside Settings → Accessibility)
- **Confidence Rating** toggle (`Sure / Guessed` pills beside Check/Submit + *Lucky guesses* count and **Retry lucky guesses** button on round end)
- **Strike-Through / Eliminate Choices** toggle (right-click or tap the `X` beside MCQ options to cross out distractors)
- **Typo-Tolerant Identification Grading** toggle (optional Levenshtein tolerance for 1–2 letter typos on longer typed answers)
- **Inline Question Note / Personal Hint** (`+ Note` on the Quiz Reveal card & inside Reader's Question bank, plus optional **Show personal hints** toggle in quizzes)
- **Multi-Folder Quiz Mixing** (checkboxes inside Quiz setup's searchable Topic/Folder dropdown to build cumulative exams across multiple lessons)
- **Time Attack Mode** in Quiz setup (60-minute overall cap + selectable **10 / 15 / 20 / 30s** per-question shot clock)
- **Smart "Weak Spots" Quick-Launch** button on the Desk to drill lowest-accuracy topics in one click
- **Combo / Fever Effects** toggle (escalating synth chime pitch and subtle warm border glow at 5, 10, and 15 correct streaks)
- **Ambient Focus Audio** (zero-byte built-in Web Audio rain, brown noise, and cozy crackle) plus dedicated **IndexedDB audio pools** (**15 MB ambient** / **15 MB SFX**, completely bypassing Chromium's `localStorage` limit)
- **Reading Progress %** bars on Folder and Deck cards
- **Inline Text Highlighter & Quick Margin Notes** in Reader (color-coded `amber / sage / rose` excerpts with optional notes)
- **Printable "Cheat Sheet" / Cram Sheet Export** (compact 2-column HTML export of `Remember` callouts and key points for any deck or folder)
- **Folder Rename, Color Tag & Emoji/Icon Picker** inline on active Desk folder pills
- **Keyboard Navigation inside Reader** toggle (`J / K` jump sections, `M` mark done, `/` focus search)
- **Drag-and-Drop Decks onto Folder Pills** and **Bulk Move / Bulk Delete** select mode on the Desk
- **Monthly Auto-Backup Reminder** banner on the Desk with one-click backup export
- **Compact Mini-Window Mode** toggle for focused side-by-side studying beside PDF notes
- **Round-End Shareable Summary Card** download (local SVG scorecard with score, accuracy, time, best streak, and lucky guesses)

### Changed
- Version bumped to v1.1.1
- All new optional tools live neatly behind Settings toggles so the core UI stays calm and uncluttered
- Kept total app & audio storage strictly bounded (15 MB ambient + 15 MB SFX IndexedDB pools, well under the 300 MB ceiling)

### Fixed
- Preserved full `v1.1.0`–`v1.0.0` data compatibility (`DB_VERSION` unchanged, safe defaults for all new Settings fields)
