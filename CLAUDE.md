# CLAUDE.md

This file provides guidance for AI assistants working on this repository.

## Repository Overview

**Git_Start** is a beginner Git practice repository owned by **ballasarr**. It serves as a learning environment for basic Git workflows — committing files, creating branches, and managing simple text-based data.

## Repository Structure

```
Git_Start/
├── README          # Repository identifier (owner and name, commented-out style)
├── employees.txt   # List of employees with placeholder dates (name xx/xx/xxxx format)
├── vendors.txt     # List of vendor/company names
├── Image.png       # Binary image asset
└── .DS_Store       # macOS metadata file (should be gitignored)
```

### File Descriptions

- **`README`**: Contains commented-out lines with the GitHub username (`#ballasarr`) and repo name (`#Git_Start`). Not a standard Markdown README.
- **`employees.txt`**: Plain-text employee roster. Each line follows the pattern `First Last xx/xx/xxxx` where the date is a placeholder.
- **`vendors.txt`**: Plain-text vendor/business list. One entry per line.
- **`Image.png`**: Binary image; treat carefully in diffs.

## Git History

| Commit | Message |
|--------|---------|
| `c2df43c` | first commit |
| `a8ef751` | first commit |
| `a35fe54` | add new employees and vendors |
| `98a4d2c` | new branch |

## Branch Structure

- **`master`** — primary branch; contains the stable, committed state of all files.
- **`claude/*`** — AI-assistant working branches (e.g., `claude/claude-md-mm6998gn5g1e49y1-8M8Xc`). All AI-driven changes must target these branches.

## Development Workflow

1. **Never push directly to `master`** without explicit permission.
2. Create or switch to the designated `claude/` branch before making any changes.
3. Edit plain-text files (`employees.txt`, `vendors.txt`, `README`) with a text editor — no build step required.
4. Commit with a short, descriptive message (e.g., `add employee: Jane Doe`).
5. Push with: `git push -u origin <branch-name>`

## Conventions

### employees.txt
- One employee per line.
- Format: `Firstname Lastname mm/dd/yyyy` (replace placeholder `xx`/`yy` with real dates when known).

### vendors.txt
- One vendor name per line.
- Use the official/legal business name.

### Commit Messages
- Use imperative mood: `add`, `update`, `remove`.
- Be specific: name the file or entity changed.
- Example: `add vendor: Acme Corp`

## Files to Ignore

`.DS_Store` is a macOS artifact and should not be tracked. Add a `.gitignore` if not present:

```
.DS_Store
```

## Notes for AI Assistants

- This repo has **no build system, no tests, no package manager, and no CI/CD pipeline**. Do not assume or add any of these without explicit instruction.
- All meaningful data lives in plain-text files — edits are straightforward.
- Keep changes minimal and scoped to what is explicitly requested.
- Always work on the designated `claude/` branch and push there.
