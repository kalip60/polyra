# Polyra

A lightweight, Jira-style issue tracker with **sprints**, a **board** and a **backlog** — styled with the Polygence brand.

This first iteration has no backend: everything is stored in your browser's `localStorage`. Use **Settings → Export JSON** to back up or move your data.

## Features

- **Teams** — create teams (e.g. Barack, Citrom); each gets its own board, backlog view and sprint reports, or view all teams together with swimlanes
- **Backlog** — plan sprints, drag issues between sprints and the backlog, reorder, quick-create inline
- **Board** — Kanban board for the active sprint with drag & drop between columns
- **Sprints** — start/complete sprints (open issues roll over), burndown and velocity charts
- **Issues** — stories, tasks and bugs with priority, assignee, story points, labels and comments
- **Settings** — multiple projects, custom board columns, JSON export/import
- Filters by text, assignee and type; keyboard shortcuts `C` (create) and `/` (search)

## Run locally

No build step. Serve the folder with any static server:

```bash
python3 -m http.server 5178
```

Then open http://localhost:5178.
