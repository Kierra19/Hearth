### Added
- Folder-first Reading view: Read now opens on a Folders overview showing your folders and deck counts — pick a folder to browse its topics, then open a topic to read
- Add-to-Folder popup modal whenever you add, import, create, or merge a deck/topic — quickly assign it to an existing folder or create a new folder inline
- Searchable Topic & Folder dropdown in Quiz setup replacing horizontal topic chips — type to live-filter folders and topics (up to 5 matches shown, plus an expandable `...` "Show more" row for additional matches)
- Nested AI Instruction & Template download configurator in Settings with 4 primary choices (Full, MCQ, True / False, Identification) and exact ratio presets so downloaded JSON templates and instructions match your chosen split
- Repo-level `RELEASE_NOTES.md` wired directly into the GitHub Release workflow so releases automatically display full curated notes without manual pasting

### Changed
- Removed the Due system completely (due queues, due counts, due badges, and "Most due" sort) across Startup, Desk, Reader, Quiz, and Scores for a simpler study & quiz experience
- Replaced the Quiz "Due" pool with a clean "Missed" pool alongside Whole set and Flagged
- Bumped Update Log cache limit from 2 MB to 3 MB while continuing to prune the oldest entries only when over the cap
- Desk summary strip now tracks Decks, Folders, Questions, and Last score
- Version bumped to v1.1.0

### Fixed
- Fixed `isPlaceholderReleaseNotes()` so standalone GitHub auto-generated `**Full Changelog**: https://...` lines without `### Added` / `### Changed` / `### Fixed` headings are treated as placeholders and auto-heal from built-in notes (fixes cached `v1.0.9` and `v1.0.10` entries)
