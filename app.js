/* Polyra — a lightweight issue tracker. All data lives in localStorage. */
(() => {
  'use strict';

  const STORAGE_KEY = 'polyra:data:v1';
  const VERSION = 1;

  // ---------- Utilities ----------
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toISODate = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const today = () => toISODate(new Date());
  const parseISO = (iso) => new Date(iso + 'T00:00:00');
  const addDays = (iso, n) => { const d = parseISO(iso); d.setDate(d.getDate() + n); return toISODate(d); };
  const daysBetween = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 86400000);
  const fmtDate = (iso) => (iso ? parseISO(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '');
  const fmtDateTime = (ts) => (ts ? new Date(ts).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—');
  const byRank = (a, b) => a.rank - b.rank;
  const pts = (list) => list.reduce((s, i) => s + (Number(i.points) || 0), 0);
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

  // ---------- Constants ----------
  const TYPES = {
    story: { label: 'Story', color: '#10b981', glyph: '<path d="M5.5 3.5h5v9l-2.5-1.8-2.5 1.8z" fill="#fff"/>' },
    task: { label: 'Task', color: '#3366ff', glyph: '<path d="M4.6 8.3l2.2 2.2 4.6-4.8" stroke="#fff" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' },
    bug: { label: 'Bug', color: '#f43f5e', glyph: '<circle cx="8" cy="8" r="3.1" fill="#fff"/>' },
  };
  const PRIORITIES = {
    highest: { label: 'Highest', color: '#be123c', path: 'M3 9l5-5 5 5M3 13l5-5 5 5' },
    high: { label: 'High', color: '#f43f5e', path: 'M3 11l5-5 5 5' },
    medium: { label: 'Medium', color: '#eab308', path: 'M3 6h10M3 10h10' },
    low: { label: 'Low', color: '#3366ff', path: 'M3 5l5 5 5-5' },
    lowest: { label: 'Lowest', color: '#1d4ed8', path: 'M3 3l5 5 5-5M3 7l5 5 5-5' },
  };
  const ICONS = {
    backlog: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
    board: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="11" rx="1.5"/><rect x="17" y="4" width="4" height="7" rx="1.5"/></svg>',
    sprints: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20h18"/><path d="M6 16v-5M11 16V7M16 16v-8M21 16v-3"/></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    caret: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4l4 4-4 4"/></svg>',
    edit: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M11 2.5l2.5 2.5L6 12.5H3.5V10z"/></svg>',
    trash: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5"/></svg>',
    close: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg>',
    up: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10l4-4 4 4"/></svg>',
    down: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6l4 4 4-4"/></svg>',
    search: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14"/></svg>',
    check: '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8.5l3 3 6-7"/></svg>',
    logo: '<svg width="30" height="30" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#02e0c0"/><path d="M9 23V9h7.5a4.5 4.5 0 0 1 0 9H13" fill="none" stroke="#005050" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="21.5" cy="22.5" r="2.5" fill="#005050"/></svg>',
  };
  const DEFAULT_COLUMNS = ['To Do', 'In Progress', 'In Review', 'Done'];

  // ---------- Seed data ----------
  function newProject(name, key) {
    return { id: uid(), key, name, nextNum: 1, columns: DEFAULT_COLUMNS.map((n) => ({ id: uid(), name: n })), createdAt: Date.now() };
  }

  function seed() {
    const p = newProject('Polyra Launch', 'POL');
    const t = today();
    const s = {
      version: VERSION,
      me: 'Ada Lovelace',
      currentProjectId: p.id,
      projects: [p],
      sprints: [],
      issues: [],
    };
    const mk = (props) => ({ id: uid(), projectId: p.id, createdAt: Date.now(), goal: '', report: null, committedPoints: 0, ...props });
    const s1 = mk({ name: 'POL Sprint 1', goal: 'Lay the foundations', status: 'completed', startDate: addDays(t, -20), endDate: addDays(t, -7), completedAt: addDays(t, -7), createdAt: 1 });
    const s2 = mk({ name: 'POL Sprint 2', goal: 'A board people love to drag cards on', status: 'active', startDate: addDays(t, -6), endDate: addDays(t, 7), createdAt: 2 });
    const s3 = mk({ name: 'POL Sprint 3', goal: 'Portability & polish', status: 'planned', startDate: null, endDate: null, createdAt: 3 });
    s.sprints.push(s1, s2, s3);

    const [todo, prog, review, done] = p.columns.map((c) => c.id);
    const dayTs = (iso, h = 15) => parseISO(iso).getTime() + h * 3600000;
    let rank = 1;
    const add = (title, type, priority, points, assignee, sprint, status, extra = {}) => {
      s.issues.push({
        id: uid(), projectId: p.id, num: p.nextNum++, title, description: extra.description || '',
        type, priority, points, assignee, sprintId: sprint ? sprint.id : null, status,
        labels: extra.labels || [], rank: rank++, comments: extra.comments || [],
        createdAt: Date.now() - 86400000 * 25, updatedAt: Date.now() - 86400000, resolvedAt: extra.resolvedAt || null,
      });
    };

    add('Set up project repository', 'task', 'high', 2, 'Linus Park', s1, done, { resolvedAt: dayTs(addDays(t, -18)) });
    add('Design the issue data model', 'story', 'high', 5, 'Ada Lovelace', s1, done, { resolvedAt: dayTs(addDays(t, -15)), labels: ['data'] });
    add('Issue detail modal', 'story', 'medium', 5, 'Maya Chen', s1, done, { resolvedAt: dayTs(addDays(t, -10)), labels: ['ui'] });
    add('Persist everything to localStorage', 'story', 'high', 3, 'Sam Rivera', s1, done, { resolvedAt: dayTs(addDays(t, -8)), labels: ['data'] });

    add('Drag and drop cards between columns', 'story', 'highest', 8, 'Maya Chen', s2, prog, {
      labels: ['ui', 'board'],
      description: 'Cards should be draggable between columns and reorderable within a column.\n\nAcceptance criteria:\n- Drop indicator shows where the card lands\n- Order persists after reload',
      comments: [{ id: uid(), author: 'Ada Lovelace', body: 'Let’s use native HTML drag & drop — no dependencies.', at: Date.now() - 86400000 * 3 }],
    });
    add('Sprint burndown chart', 'story', 'medium', 5, 'Ada Lovelace', s2, review, { labels: ['reports'] });
    add('Filter the backlog by assignee', 'story', 'medium', 3, 'Linus Park', s2, todo, { labels: ['backlog'] });
    add('Long titles overflow on board cards', 'bug', 'high', 1, 'Sam Rivera', s2, done, { resolvedAt: dayTs(addDays(t, -4)), labels: ['board'] });
    add('Keyboard shortcut “C” to create an issue', 'task', 'low', 2, 'Linus Park', s2, done, { resolvedAt: dayTs(addDays(t, -2)) });
    add('Complete sprint flow', 'story', 'high', 5, 'Sam Rivera', s2, prog);
    add('Configurable board columns', 'story', 'medium', 3, '', s2, todo, { labels: ['settings'] });

    add('Export and import data as JSON', 'story', 'medium', 3, 'Sam Rivera', s3, todo, { labels: ['data'] });
    add('Mobile layout for the board', 'story', 'low', 5, 'Maya Chen', s3, todo, { labels: ['ui'] });
    add('Sprint dates off by one in some timezones', 'bug', 'high', 2, '', s3, todo);

    add('Group issues with labels', 'story', 'medium', 5, '', null, todo);
    add('Notify people when they are mentioned', 'story', 'low', 8, '', null, todo);
    add('Attachments on issues', 'story', 'lowest', 8, '', null, todo);
    add('Search across all projects', 'task', 'low', 3, 'Ada Lovelace', null, todo);

    const issuesOf = (sp) => s.issues.filter((i) => i.sprintId === sp.id);
    s1.committedPoints = pts(issuesOf(s1));
    s1.report = { doneCount: 4, donePoints: s1.committedPoints, openCount: 0, openPoints: 0 };
    s2.committedPoints = pts(issuesOf(s2));
    return s;
  }

  // ---------- Store ----------
  let state = load();

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (isValidState(parsed)) return parsed;
      }
    } catch (e) {
      console.warn('Polyra: could not read saved data', e);
    }
    const s = seed();
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); } catch (e) { /* storage unavailable */ }
    return s;
  }
  function isValidState(s) {
    return s && s.version === VERSION && Array.isArray(s.projects) && s.projects.length > 0 && Array.isArray(s.sprints) && Array.isArray(s.issues);
  }
  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      toast('Could not save — browser storage is full or disabled');
    }
  }
  function commit() { persist(); render(); }

  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) { state = load(); render(); if (ui.openIssue) renderIssueModal(); }
  });

  // ---------- Selectors ----------
  const project = () => state.projects.find((p) => p.id === state.currentProjectId) || state.projects[0];
  const projectOf = (i) => state.projects.find((p) => p.id === i.projectId) || project();
  const projIssues = () => state.issues.filter((i) => i.projectId === project().id);
  const projSprints = () => state.sprints.filter((s) => s.projectId === project().id);
  const activeSprint = () => projSprints().find((s) => s.status === 'active');
  const plannedSprints = () => projSprints().filter((s) => s.status === 'planned').sort((a, b) => a.createdAt - b.createdAt);
  const getIssue = (id) => state.issues.find((i) => i.id === id);
  const getSprint = (id) => state.sprints.find((s) => s.id === id);
  const issueKey = (i) => `${projectOf(i).key}-${i.num}`;
  const doneColId = (p) => p.columns[p.columns.length - 1].id;
  const isDone = (i) => i.status === doneColId(projectOf(i));
  const colIndex = (p, id) => p.columns.findIndex((c) => c.id === id);
  const colName = (p, id) => (p.columns.find((c) => c.id === id) || {}).name || '—';
  const statusCat = (i) => {
    const p = projectOf(i);
    const idx = colIndex(p, i.status);
    return idx === p.columns.length - 1 ? 'done' : idx <= 0 ? 'todo' : 'progress';
  };
  const people = () => {
    const set = new Set(projIssues().map((i) => i.assignee).filter(Boolean));
    if (state.me) set.add(state.me);
    return [...set].sort((a, b) => a.localeCompare(b));
  };
  const nextRank = () => state.issues.reduce((m, i) => Math.max(m, i.rank), 0) + 1;

  // ---------- Mutations ----------
  function setStatus(issue, colId) {
    issue.status = colId;
    if (isDone(issue)) issue.resolvedAt = issue.resolvedAt || Date.now();
    else issue.resolvedAt = null;
  }
  function normalizeProject(p) {
    const ids = new Set(p.columns.map((c) => c.id));
    state.issues.filter((i) => i.projectId === p.id).forEach((i) => {
      if (!ids.has(i.status)) i.status = p.columns[0].id;
      setStatus(i, i.status);
    });
  }
  function createIssue(data) {
    const p = project();
    const issue = {
      id: uid(), projectId: p.id, num: p.nextNum++, title: '', description: '', type: 'task', priority: 'medium',
      points: null, assignee: '', sprintId: null, status: p.columns[0].id, labels: [], rank: nextRank(), comments: [],
      createdAt: Date.now(), updatedAt: Date.now(), resolvedAt: null,
      ...data,
    };
    state.issues.push(issue);
    setStatus(issue, issue.status);
    return issue;
  }
  function createSprint() {
    const p = project();
    const n = projSprints().length + 1;
    const s = { id: uid(), projectId: p.id, name: `${p.key} Sprint ${n}`, goal: '', status: 'planned', startDate: null, endDate: null, createdAt: Date.now(), committedPoints: 0, report: null };
    state.sprints.push(s);
    return s;
  }
  function reorder(issue, inZone, beforeId) {
    const list = state.issues.filter((x) => x.id !== issue.id && inZone(x)).sort(byRank);
    const slots = [...list.map((x) => x.rank), issue.rank].sort((a, b) => a - b);
    let idx = beforeId ? list.findIndex((x) => x.id === beforeId) : -1;
    if (idx < 0) idx = list.length;
    list.splice(idx, 0, issue);
    list.forEach((x, k) => { x.rank = slots[k]; });
  }

  // ---------- UI state (not persisted) ----------
  const ui = { search: '', assignees: new Set(), type: '', collapsed: new Set(), openIssue: null };
  const filtersActive = () => ui.search || ui.assignees.size || ui.type;
  function matches(i) {
    if (ui.search) {
      const q = ui.search.toLowerCase();
      const hay = `${i.title} ${issueKey(i)} ${i.description} ${(i.labels || []).join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (ui.assignees.size && !ui.assignees.has(i.assignee || '')) return false;
    if (ui.type && i.type !== ui.type) return false;
    return true;
  }

  // ---------- Small renderers ----------
  const typeIcon = (t) => {
    const T = TYPES[t] || TYPES.task;
    return `<svg class="ticon" viewBox="0 0 16 16" width="16" height="16" role="img" aria-label="${T.label}"><title>${T.label}</title><rect width="16" height="16" rx="3.5" fill="${T.color}"/>${T.glyph}</svg>`;
  };
  const prioIcon = (p) => {
    const P = PRIORITIES[p] || PRIORITIES.medium;
    return `<svg class="picon" viewBox="0 0 16 16" width="16" height="16" role="img" aria-label="${P.label} priority"><title>${P.label} priority</title><path d="${P.path}" stroke="${P.color}" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  };
  function avatar(name, size = 24) {
    if (!name) return `<span class="avatar empty" style="--s:${size}px" title="Unassigned"></span>`;
    const hue = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
    const initials = name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
    return `<span class="avatar" style="--s:${size}px;background:hsl(${hue} 45% 42%)" title="${esc(name)}">${esc(initials)}</span>`;
  }
  const pointsBadge = (i) => (i.points == null || i.points === '' ? `<span class="points none" title="No estimate">–</span>` : `<span class="points" title="Story points">${esc(i.points)}</span>`);
  const labelsHtml = (i) => (i.labels && i.labels.length ? `<span class="labels">${i.labels.slice(0, 3).map((l) => `<span class="label">${esc(l)}</span>`).join('')}</span>` : '');
  const statusPill = (i) => `<span class="status-pill ${statusCat(i)}">${esc(colName(projectOf(i), i.status))}</span>`;
  const opts = (map, sel) => Object.entries(map).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${esc(v.label)}</option>`).join('');

  function pointPills(issues) {
    const by = { todo: 0, progress: 0, done: 0 };
    issues.forEach((i) => { by[statusCat(i)] += Number(i.points) || 0; });
    return `<span class="pt-pills" title="Story points: to do / in progress / done"><span class="todo">${by.todo}</span><span class="prog">${by.progress}</span><span class="done">${by.done}</span></span>`;
  }

  function pageHeader(title, actions = '') {
    return `<header class="page-head">
      <div><div class="crumbs">Projects / ${esc(project().name)}</div><h1>${title}</h1></div>
      <div class="head-actions">${actions}<button class="btn primary" data-action="createIssue" title="Create issue (C)">+ Create issue</button></div>
    </header>`;
  }

  function filterBar(issues) {
    const names = [...new Set(issues.map((i) => i.assignee).filter(Boolean))].sort();
    const hasUnassigned = issues.some((i) => !i.assignee);
    const btn = (n) => `<button class="af ${ui.assignees.has(n) ? 'on' : ''}" data-action="toggleAssignee" data-name="${esc(n)}" title="${esc(n || 'Unassigned')}">${avatar(n, 30)}</button>`;
    return `<div class="filters">
      <div class="search">${ICONS.search}<input id="search" class="input" type="search" placeholder="Search issues" value="${esc(ui.search)}" data-input="search" autocomplete="off"></div>
      <div class="avatar-filter">${names.map(btn).join('')}${hasUnassigned ? btn('') : ''}</div>
      <select class="input" data-change="typeFilter" aria-label="Filter by type"><option value="">All types</option>${opts(TYPES, ui.type)}</select>
      ${filtersActive() ? '<button class="btn subtle" data-action="clearFilters">Clear filters</button>' : ''}
    </div>`;
  }

  function emptyState(title, text, action = '') {
    return `<div class="empty-state"><div class="art">${ICONS.board.replace('<svg', '<svg width="30" height="30"')}</div><h2>${esc(title)}</h2><p>${esc(text)}</p>${action}</div>`;
  }

  // ---------- Sidebar ----------
  function renderSidebar() {
    const p = project();
    const r = route();
    const nav = [['backlog', 'Backlog'], ['board', 'Board'], ['sprints', 'Sprints'], ['settings', 'Settings']];
    return `<a class="brand" href="#/backlog">${ICONS.logo}<span>Polyra</span></a>
      <div class="project-switch">
        <label for="project-select">Project</label>
        <select id="project-select" data-change="switchProject">
          ${state.projects.map((x) => `<option value="${x.id}" ${x.id === p.id ? 'selected' : ''}>${esc(x.name)} (${esc(x.key)})</option>`).join('')}
          <option value="__new">+ New project…</option>
        </select>
      </div>
      <nav class="nav">${nav.map(([k, l]) => `<a href="#/${k}" class="${r === k ? 'active' : ''}">${ICONS[k]}<span>${l}</span></a>`).join('')}</nav>
      <div class="sidebar-foot"><span class="dot"></span>Saved in this browser</div>`;
  }

  // ---------- Backlog ----------
  function renderBacklog() {
    const all = projIssues();
    const active = activeSprint();
    const sprints = [...(active ? [active] : []), ...plannedSprints()];
    return pageHeader('Backlog') + filterBar(all) + `<div class="backlog">
      ${sprints.map((s) => sprintSection(s, all.filter((i) => i.sprintId === s.id))).join('')}
      ${backlogSection(all.filter((i) => !i.sprintId))}
    </div>`;
  }

  function issueRow(i) {
    return `<div class="issue-row ${isDone(i) ? 'done' : ''}" draggable="true" data-issue-id="${i.id}" data-action="openIssue" data-id="${i.id}">
      ${typeIcon(i.type)}<span class="ikey">${esc(issueKey(i))}</span><span class="ititle">${esc(i.title)}</span>
      ${labelsHtml(i)}${statusPill(i)}${prioIcon(i.priority)}${pointsBadge(i)}${avatar(i.assignee)}
    </div>`;
  }

  function listBody(issues, sprintId) {
    const vis = issues.filter(matches).sort(byRank);
    const empty = issues.length
      ? `<div class="empty-list">No issues match your filters</div>`
      : `<div class="empty-list">${sprintId ? 'Plan this sprint by dragging issues here from the backlog' : 'Your backlog is empty'}</div>`;
    const key = sprintId || 'backlog';
    return `<div class="bl-body">
      <div class="issue-list">${vis.map(issueRow).join('') || empty}</div>
      <form class="inline-create" data-submit="inlineCreate" data-sprint="${sprintId || ''}">
        <select class="input" name="type" aria-label="Issue type">${opts(TYPES, 'story')}</select>
        <input id="ic-${key}" class="input" name="title" placeholder="+ Create issue — what needs to be done?" autocomplete="off">
      </form>
    </div>`;
  }

  function sprintSection(s, issues) {
    const isActive = s.status === 'active';
    const hasActive = !!activeSprint();
    const dates = s.startDate ? `${fmtDate(s.startDate)} – ${fmtDate(s.endDate)}` : '';
    let primary;
    if (isActive) primary = `<button class="btn dark sm" data-action="completeSprint" data-id="${s.id}">Complete sprint</button>`;
    else {
      const why = hasActive ? 'Complete the active sprint first' : !issues.length ? 'Add issues to this sprint first' : 'Start sprint';
      primary = `<button class="btn primary sm" data-action="startSprint" data-id="${s.id}" ${hasActive || !issues.length ? 'disabled' : ''} title="${why}">Start sprint</button>`;
    }
    return `<section class="bl-section ${isActive ? 'is-active' : ''} ${ui.collapsed.has(s.id) ? 'collapsed' : ''}" data-dropzone="list" data-sprint="${s.id}">
      <div class="bl-head">
        <button class="icon-btn caret" data-action="toggleCollapse" data-id="${s.id}" aria-label="Collapse">${ICONS.caret}</button>
        <div class="bl-title">
          <div class="row"><strong>${esc(s.name)}</strong>${isActive ? '<span class="badge active">Active</span>' : ''}<span class="muted small">${dates ? dates + ' · ' : ''}${plural(issues.length, 'issue')}</span></div>
          ${s.goal ? `<div class="goal">${esc(s.goal)}</div>` : ''}
        </div>
        ${pointPills(issues)}
        <div class="bl-actions">
          ${primary}
          <button class="icon-btn" data-action="editSprint" data-id="${s.id}" title="Edit sprint" aria-label="Edit sprint">${ICONS.edit}</button>
          ${isActive ? '' : `<button class="icon-btn danger" data-action="deleteSprint" data-id="${s.id}" title="Delete sprint" aria-label="Delete sprint">${ICONS.trash}</button>`}
        </div>
      </div>
      ${listBody(issues, s.id)}
    </section>`;
  }

  function backlogSection(issues) {
    return `<section class="bl-section ${ui.collapsed.has('backlog') ? 'collapsed' : ''}" data-dropzone="list" data-sprint="">
      <div class="bl-head">
        <button class="icon-btn caret" data-action="toggleCollapse" data-id="backlog" aria-label="Collapse">${ICONS.caret}</button>
        <div class="bl-title"><div class="row"><strong>Backlog</strong><span class="muted small">${plural(issues.length, 'issue')}</span></div></div>
        ${pointPills(issues)}
        <div class="bl-actions"><button class="btn sm" data-action="newSprint">Create sprint</button></div>
      </div>
      ${listBody(issues, null)}
    </section>`;
  }

  // ---------- Board ----------
  function card(i) {
    return `<div class="card ${isDone(i) ? 'done' : ''}" draggable="true" data-issue-id="${i.id}" data-action="openIssue" data-id="${i.id}">
      <div class="card-title">${esc(i.title)}</div>
      ${labelsHtml(i)}
      <div class="card-foot">${typeIcon(i.type)}${prioIcon(i.priority)}<span class="ikey">${esc(issueKey(i))}</span><span class="spacer"></span>${pointsBadge(i)}${avatar(i.assignee)}</div>
    </div>`;
  }

  function renderBoard() {
    const s = activeSprint();
    const p = project();
    if (!s) {
      return pageHeader('Board') + emptyState('No active sprint', 'Plan a sprint in the backlog and start it — its issues will show up here as a board.', '<a class="btn primary" href="#/backlog">Go to backlog</a>');
    }
    const issues = projIssues().filter((i) => i.sprintId === s.id);
    const vis = issues.filter(matches);
    const left = daysBetween(today(), s.endDate);
    const total = pts(issues) || 1;
    const donePts = pts(issues.filter((i) => statusCat(i) === 'done'));
    const progPts = pts(issues.filter((i) => statusCat(i) === 'progress'));
    const leftText = left > 0 ? `${plural(left, 'day')} left` : left === 0 ? 'Ends today' : `${plural(-left, 'day')} overdue`;
    const last = p.columns.length - 1;
    const cols = p.columns.map((c, idx) => {
      const list = vis.filter((i) => i.status === c.id).sort(byRank);
      return `<div class="col">
        <div class="col-head"><span>${esc(c.name)}</span><span class="count">${list.length}</span>${idx === last ? `<span class="done-mark" title="Done column">${ICONS.check}</span>` : ''}</div>
        <div class="col-body" data-dropzone="column" data-col="${c.id}">${list.map(card).join('')}</div>
      </div>`;
    }).join('');
    return pageHeader(esc(s.name), `<span class="muted small">${leftText}</span><button class="btn dark" data-action="completeSprint" data-id="${s.id}">Complete sprint</button>`) +
      `<div class="sprint-bar">
        ${s.goal ? `<div class="goal"><b>Goal:</b> ${esc(s.goal)}</div>` : ''}
        <div class="progress" title="${pts(issues) ? Math.round((donePts / total) * 100) : 0}% of points done"><div class="seg-done" style="width:${(donePts / total) * 100}%"></div><div class="seg-prog" style="width:${(progPts / total) * 100}%"></div></div>
        <span class="muted small">${fmtDate(s.startDate)} – ${fmtDate(s.endDate)}</span>
      </div>` +
      filterBar(issues) + `<div class="board">${cols}</div>`;
  }

  // ---------- Sprints & reports ----------
  function burndownSvg(s, issues) {
    const W = 600, H = 230, pl = 34, pr = 14, pt = 12, pb = 26;
    const days = Math.max(1, daysBetween(s.startDate, s.endDate));
    const total = pts(issues);
    const maxY = Math.max(total, 1);
    const x = (d) => pl + ((W - pl - pr) * d) / days;
    const y = (v) => pt + (H - pt - pb) * (1 - v / maxY);
    const elapsed = Math.min(days, Math.max(0, daysBetween(s.startDate, today())));
    const actual = [];
    for (let d = 0; d <= elapsed; d++) {
      const dayEnd = parseISO(addDays(s.startDate, d)).getTime() + 86400000 - 1;
      actual.push([d, total - pts(issues.filter((i) => isDone(i) && i.resolvedAt && i.resolvedAt <= dayEnd))]);
    }
    let path = `M${x(0)},${y(actual[0][1])}`;
    for (let k = 1; k < actual.length; k++) path += ` H${x(actual[k][0])} V${y(actual[k][1])}`;
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(maxY * f));
    const grid = [...new Set(ticks)].map((v) => `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" stroke="#e4e4e7"/><text x="${pl - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('');
    const xl = [0, Math.round(days / 2), days].map((d, k) => `<text x="${x(d)}" y="${H - 6}" text-anchor="${['start', 'middle', 'end'][k]}">${fmtDate(addDays(s.startDate, d))}</text>`).join('');
    const todayLine = elapsed > 0 && elapsed < days ? `<line x1="${x(elapsed)}" x2="${x(elapsed)}" y1="${pt}" y2="${H - pb}" stroke="#a1a1aa" stroke-dasharray="3 3"/>` : '';
    const last = actual[actual.length - 1];
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Burndown chart">
      ${grid}${xl}${todayLine}
      <line x1="${x(0)}" y1="${y(total)}" x2="${x(days)}" y2="${y(0)}" stroke="#a1a1aa" stroke-width="1.5" stroke-dasharray="5 4"/>
      <path d="${path}" fill="none" stroke="#005050" stroke-width="2.5" stroke-linejoin="round"/>
      <circle cx="${x(last[0])}" cy="${y(last[1])}" r="4" fill="#02e0c0" stroke="#005050" stroke-width="2"/>
    </svg>`;
  }

  function velocitySvg(sprints) {
    const W = 600, H = 230, pl = 34, pr = 14, pt = 12, pb = 26;
    const max = Math.max(1, ...sprints.map((s) => Math.max(s.committedPoints || 0, s.report.donePoints)));
    const y = (v) => pt + (H - pt - pb) * (1 - v / max);
    const band = (W - pl - pr) / sprints.length;
    const bw = Math.min(28, band / 3);
    const ticks = [...new Set([0, 0.5, 1].map((f) => Math.round(max * f)))];
    const grid = ticks.map((v) => `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" stroke="#e4e4e7"/><text x="${pl - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('');
    const bars = sprints.map((s, k) => {
      const cx = pl + band * k + band / 2;
      const c = s.committedPoints || 0, d = s.report.donePoints;
      return `<g><title>${esc(s.name)}: ${d} of ${c} points</title>
        <rect x="${cx - bw - 2}" y="${y(c)}" width="${bw}" height="${y(0) - y(c)}" rx="3" fill="#d4d4d8"/>
        <rect x="${cx + 2}" y="${y(d)}" width="${bw}" height="${y(0) - y(d)}" rx="3" fill="#02e0c0"/>
        <text x="${cx}" y="${H - 6}" text-anchor="middle">${esc(s.name.length > 16 ? s.name.slice(-12) : s.name)}</text></g>`;
    }).join('');
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Velocity chart">${grid}${bars}</svg>`;
  }

  function renderSprints() {
    const all = projSprints();
    const s = activeSprint();
    const completed = all.filter((x) => x.status === 'completed').sort((a, b) => (a.completedAt || '').localeCompare(b.completedAt || '') || a.createdAt - b.createdAt);
    let active = '';
    if (s) {
      const issues = projIssues().filter((i) => i.sprintId === s.id);
      const done = issues.filter(isDone);
      active = `<div class="panel">
        <h2>Burndown · ${esc(s.name)}</h2><div class="sub">Remaining story points vs. the ideal line</div>
        <div class="stats">
          <div class="stat"><b>${pts(issues)}</b><span>Points in sprint</span></div>
          <div class="stat"><b>${pts(done)}</b><span>Points done</span></div>
          <div class="stat"><b>${done.length}/${issues.length}</b><span>Issues done</span></div>
          <div class="stat"><b>${Math.max(0, daysBetween(today(), s.endDate))}</b><span>Days left</span></div>
        </div>
        ${pts(issues) ? burndownSvg(s, issues) : '<p class="muted">Estimate issues with story points to see a burndown.</p>'}
        <div class="legend"><span><i style="background:#005050"></i>Remaining</span><span><i style="background:#a1a1aa"></i>Ideal</span></div>
      </div>`;
    }
    const velocity = completed.length
      ? `<div class="panel"><h2>Velocity</h2><div class="sub">Committed vs. completed points for the last ${plural(Math.min(8, completed.length), 'sprint')}</div>
          ${velocitySvg(completed.slice(-8))}
          <div class="legend"><span><i style="background:#d4d4d8"></i>Committed</span><span><i style="background:#02e0c0"></i>Completed</span><span class="muted">Average: ${Math.round(completed.reduce((a, x) => a + x.report.donePoints, 0) / completed.length)} pts</span></div></div>`
      : `<div class="panel"><h2>Velocity</h2><div class="sub">Complete a sprint to start tracking velocity.</div></div>`;

    const order = { active: 0, planned: 1, completed: 2 };
    const rows = [...all].sort((a, b) => order[a.status] - order[b.status] || b.createdAt - a.createdAt).map((x) => {
      const issues = state.issues.filter((i) => i.sprintId === x.id);
      let doneP, totalP, doneN, totalN;
      if (x.status === 'completed' && x.report) {
        doneP = x.report.donePoints; totalP = x.report.donePoints + x.report.openPoints; doneN = x.report.doneCount; totalN = x.report.doneCount + x.report.openCount;
      } else {
        doneP = pts(issues.filter(isDone)); totalP = pts(issues); doneN = issues.filter(isDone).length; totalN = issues.length;
      }
      const pct = totalP ? Math.round((doneP / totalP) * 100) : 0;
      return `<tr>
        <td><strong>${esc(x.name)}</strong>${x.goal ? `<div class="muted small">${esc(x.goal)}</div>` : ''}</td>
        <td><span class="badge ${x.status}">${x.status}</span></td>
        <td class="small">${x.startDate ? `${fmtDate(x.startDate)} – ${fmtDate(x.endDate)}` : '<span class="muted">Not started</span>'}</td>
        <td class="small">${doneN}/${totalN}</td>
        <td class="small"><span class="mini-progress"><i style="width:${pct}%"></i></span>${doneP}/${totalP} pts</td>
        <td>${x.status === 'completed' ? '' : `<button class="icon-btn" data-action="editSprint" data-id="${x.id}" aria-label="Edit sprint">${ICONS.edit}</button>`}</td>
      </tr>`;
    }).join('');

    return pageHeader('Sprints', '<button class="btn" data-action="newSprint">Create sprint</button>') +
      `<div class="reports">${active}${velocity}</div>
      <div class="panel"><h2>All sprints</h2><div class="sub">${plural(all.length, 'sprint')} in ${esc(project().name)}</div>
        ${all.length ? `<table class="tbl"><thead><tr><th>Sprint</th><th>Status</th><th>Dates</th><th>Issues done</th><th>Points</th><th></th></tr></thead><tbody>${rows}</tbody></table>` : '<p class="muted">No sprints yet.</p>'}
      </div>`;
  }

  // ---------- Settings ----------
  function renderSettings() {
    const p = project();
    const n = p.columns.length;
    const colRows = p.columns.map((c, k) => `<div class="col-row">
      <span class="idx">${k + 1}</span>
      <input class="input" value="${esc(c.name)}" data-col-rename="${c.id}" aria-label="Column name">
      <button class="icon-btn" data-action="moveCol" data-id="${c.id}" data-dir="-1" ${k === 0 ? 'disabled' : ''} aria-label="Move up">${ICONS.up}</button>
      <button class="icon-btn" data-action="moveCol" data-id="${c.id}" data-dir="1" ${k === n - 1 ? 'disabled' : ''} aria-label="Move down">${ICONS.down}</button>
      <button class="icon-btn danger" data-action="deleteCol" data-id="${c.id}" ${n <= 2 ? 'disabled' : ''} aria-label="Delete column">${ICONS.trash}</button>
    </div>`).join('');
    return pageHeader('Settings') + `<div class="settings">
      <form class="panel" data-submit="saveProject">
        <div><h2>Project</h2><div class="sub">Issue keys are built from the project key, e.g. ${esc(p.key)}-12.</div></div>
        <div class="form-row">
          <label class="field"><span>Name</span><input class="input" name="name" value="${esc(p.name)}" required maxlength="60"></label>
          <label class="field"><span>Key</span><input class="input" name="key" value="${esc(p.key)}" required pattern="[A-Za-z][A-Za-z0-9]{1,9}" title="2–10 letters or digits, starting with a letter" style="text-transform:uppercase"></label>
        </div>
        <div><button class="btn primary">Save project</button></div>
      </form>
      <div class="panel">
        <div><h2>Board columns</h2><div class="sub">Work flows left to right. The last column counts as <b>Done</b>.</div></div>
        ${colRows}
        <form class="col-row" data-submit="addCol"><span class="idx">+</span><input class="input" name="name" placeholder="New column name" required maxlength="40"><button class="btn">Add column</button></form>
      </div>
      <form class="panel" data-submit="saveMe">
        <div><h2>You</h2><div class="sub">Used as the author of your comments.</div></div>
        <div class="col-row"><input class="input" name="me" value="${esc(state.me || '')}" placeholder="Your name" maxlength="60"><button class="btn">Save</button></div>
      </form>
      <div class="panel">
        <div><h2>Data</h2><div class="sub">Everything is stored in this browser’s localStorage. Export a backup to move it to another browser.</div></div>
        <div class="btn-row">
          <button class="btn" data-action="exportData">Export JSON</button>
          <button class="btn" data-action="importData">Import JSON</button>
          <input type="file" id="import-file" accept="application/json,.json" hidden>
          <button class="btn" data-action="resetDemo">Reset to demo data</button>
        </div>
      </div>
      <div class="panel danger-zone">
        <div><h2>Danger zone</h2><div class="sub">Deleting a project removes its sprints and issues.</div></div>
        <div class="btn-row"><button class="btn danger" data-action="deleteProject" ${state.projects.length <= 1 ? 'disabled title="You need at least one project"' : ''}>Delete project</button></div>
      </div>
    </div>`;
  }

  // ---------- Routing & render ----------
  const ROUTES = { backlog: renderBacklog, board: renderBoard, sprints: renderSprints, settings: renderSettings };
  function route() {
    const r = location.hash.replace(/^#\/?/, '').split(/[/?]/)[0];
    return ROUTES[r] ? r : 'backlog';
  }

  function render() {
    const main = $('#main');
    const ae = document.activeElement;
    const focusId = ae && ae.id && main.contains(ae) ? ae.id : null;
    let sel = null;
    try { if (focusId && ae.selectionStart != null) sel = [ae.selectionStart, ae.selectionEnd]; } catch (e) { /* not a text input */ }
    const scroll = main.scrollTop;

    $('#sidebar').innerHTML = renderSidebar();
    const r = route();
    main.innerHTML = ROUTES[r]();
    document.title = `${r[0].toUpperCase() + r.slice(1)} · ${project().name} · Polyra`;

    main.scrollTop = scroll;
    if (focusId) {
      const el = document.getElementById(focusId);
      if (el) { el.focus(); if (sel) try { el.setSelectionRange(sel[0], sel[1]); } catch (e) { /* ignore */ } }
    }
  }

  // ---------- Modals ----------
  function openModal(html, { wide = false, onClose } = {}) {
    $('#modal-root').innerHTML = `<div class="overlay" data-overlay><div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">${html}</div></div>`;
    modalOnClose = onClose || null;
    const first = $('#modal-root [autofocus]') || $('#modal-root input:not([type=hidden]), #modal-root textarea, #modal-root select');
    if (first) first.focus();
  }
  let modalOnClose = null;
  function closeModal() {
    if (!$('#modal-root').innerHTML) return;
    // Commit any pending edit in the focused field before closing.
    const ae = document.activeElement;
    if (ae && $('#modal-root').contains(ae) && ae.dataset.field) ae.dispatchEvent(new Event('change', { bubbles: true }));
    $('#modal-root').innerHTML = '';
    ui.openIssue = null;
    const cb = modalOnClose; modalOnClose = null;
    if (cb) cb();
  }
  const modalHead = (title) => `<div class="modal-head"><h2>${title}</h2><button class="icon-btn" data-action="closeModal" aria-label="Close">${ICONS.close}</button></div>`;

  function confirmDialog({ title, message, ok = 'Confirm', danger = false, onOk }) {
    openModal(`${modalHead(esc(title))}<div class="modal-body"><p style="margin:0">${message}</p></div>
      <div class="modal-foot"><button class="btn subtle" data-action="closeModal">Cancel</button><button class="btn ${danger ? 'danger' : 'primary'}" data-action="confirmOk" autofocus>${esc(ok)}</button></div>`);
    confirmCb = onOk;
  }
  let confirmCb = null;

  function sprintOptions(selected, { includeBacklog = true } = {}) {
    const list = [activeSprint(), ...plannedSprints()].filter(Boolean);
    return (includeBacklog ? `<option value="" ${!selected ? 'selected' : ''}>Backlog</option>` : '') +
      list.map((s) => `<option value="${s.id}" ${s.id === selected ? 'selected' : ''}>${esc(s.name)}${s.status === 'active' ? ' (active)' : ''}</option>`).join('');
  }

  function openCreateIssue(defaults = {}) {
    const p = project();
    const sprintId = defaults.sprintId !== undefined ? defaults.sprintId : route() === 'board' && activeSprint() ? activeSprint().id : '';
    openModal(`${modalHead('Create issue')}
      <form data-submit="createIssue">
        <div class="modal-body form-grid">
          <div class="form-row">
            <label class="field"><span>Type</span><select class="input" name="type">${opts(TYPES, defaults.type || 'story')}</select></label>
            <label class="field"><span>Priority</span><select class="input" name="priority">${opts(PRIORITIES, 'medium')}</select></label>
          </div>
          <label class="field"><span>Summary *</span><input class="input" name="title" required maxlength="200" autofocus placeholder="What needs to be done?"></label>
          <label class="field"><span>Description</span><textarea class="input" name="description" rows="4" placeholder="Add more detail…"></textarea></label>
          <div class="form-row">
            <label class="field"><span>Assignee</span><input class="input" name="assignee" list="people-list" placeholder="Unassigned"></label>
            <label class="field"><span>Story points</span><input class="input" name="points" type="number" min="0" step="0.5" placeholder="–"></label>
          </div>
          <div class="form-row">
            <label class="field"><span>Sprint</span><select class="input" name="sprintId">${sprintOptions(sprintId)}</select></label>
            <label class="field"><span>Status</span><select class="input" name="status">${p.columns.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label>
          </div>
          <label class="field"><span>Labels</span><input class="input" name="labels" placeholder="Comma separated, e.g. ui, backend"></label>
          <datalist id="people-list">${people().map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
        </div>
        <div class="modal-foot"><span class="muted small" style="margin-right:auto">Tip: press <kbd>C</kbd> anywhere to create</span><button type="button" class="btn subtle" data-action="closeModal">Cancel</button><button class="btn primary">Create</button></div>
      </form>`);
  }

  function openIssue(id) {
    ui.openIssue = id;
    renderIssueModal(true);
  }

  function renderIssueModal(fresh = false) {
    const i = getIssue(ui.openIssue);
    if (!i) { closeModal(); return; }
    const p = projectOf(i);
    const sprint = i.sprintId ? getSprint(i.sprintId) : null;
    const sprintSel = sprint && sprint.status === 'completed'
      ? `<option value="${sprint.id}" selected disabled>${esc(sprint.name)} (completed)</option>${sprintOptions(null)}`
      : sprintOptions(i.sprintId);
    const comments = (i.comments || []).map((c) => `<div class="comment">${avatar(c.author, 30)}<div class="bubble"><div class="who"><b>${esc(c.author || 'Someone')}</b>${fmtDateTime(c.at)}<button class="btn subtle sm" data-action="deleteComment" data-id="${c.id}" style="margin-left:6px">Delete</button></div><div class="text">${esc(c.body)}</div></div></div>`).join('');
    const html = `<div class="modal-head">${typeIcon(i.type)}<span class="ikey">${esc(issueKey(i))}</span>${sprint ? `<span class="muted small">· ${esc(sprint.name)}</span>` : ''}<span class="spacer"></span>
        <button class="icon-btn danger" data-action="deleteIssue" data-id="${i.id}" title="Delete issue" aria-label="Delete issue">${ICONS.trash}</button>
        <button class="icon-btn" data-action="closeModal" aria-label="Close">${ICONS.close}</button></div>
      <div class="issue-detail">
        <div class="main-col">
          <input class="input title-input" data-field="title" value="${esc(i.title)}" aria-label="Summary" maxlength="200">
          <label class="field" style="margin-top:12px"><span>Description</span><textarea class="input" data-field="description" rows="7" placeholder="Add a description…">${esc(i.description)}</textarea></label>
          <div class="comments">
            <h3>Comments ${i.comments && i.comments.length ? `<span class="muted">(${i.comments.length})</span>` : ''}</h3>
            ${comments}
            <form class="comment-form" data-submit="addComment"><textarea class="input" name="body" placeholder="Add a comment…" required></textarea><button class="btn primary sm">Comment</button></form>
          </div>
        </div>
        <aside class="side-col">
          <label class="field"><span>Status</span><select class="input" data-field="status">${p.columns.map((c) => `<option value="${c.id}" ${c.id === i.status ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
          <label class="field"><span>Assignee</span><input class="input" data-field="assignee" list="people-list" value="${esc(i.assignee)}" placeholder="Unassigned"></label>
          <label class="field"><span>Type</span><select class="input" data-field="type">${opts(TYPES, i.type)}</select></label>
          <label class="field"><span>Priority</span><select class="input" data-field="priority">${opts(PRIORITIES, i.priority)}</select></label>
          <label class="field"><span>Story points</span><input class="input" type="number" min="0" step="0.5" data-field="points" value="${i.points ?? ''}" placeholder="–"></label>
          <label class="field"><span>Sprint</span><select class="input" data-field="sprintId">${sprintSel}</select></label>
          <label class="field"><span>Labels</span><input class="input" data-field="labels" value="${esc((i.labels || []).join(', '))}" placeholder="Comma separated"></label>
          <datalist id="people-list">${people().map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
          <div class="meta"><span>Created ${fmtDateTime(i.createdAt)}</span><span>Updated ${fmtDateTime(i.updatedAt)}</span>${i.resolvedAt ? `<span>Resolved ${fmtDateTime(i.resolvedAt)}</span>` : ''}</div>
        </aside>
      </div>`;
    if (fresh || !$('#modal-root .modal')) {
      openModal(html, { wide: true });
      ui.openIssue = i.id;
      const t = $('#modal-root .title-input'); if (t) t.blur();
    } else {
      $('#modal-root .modal').innerHTML = html;
    }
  }

  function updateIssueField(id, field, value) {
    const i = getIssue(id);
    if (!i) return;
    switch (field) {
      case 'title': {
        const v = value.trim();
        if (!v) { toast('Summary can’t be empty'); renderIssueModal(); return; }
        i.title = v; break;
      }
      case 'points': i.points = value === '' ? null : Math.max(0, Number(value)); break;
      case 'labels': i.labels = parseLabels(value); break;
      case 'status': setStatus(i, value); break;
      case 'sprintId': i.sprintId = value || null; break;
      case 'assignee': i.assignee = value.trim(); break;
      default: i[field] = value;
    }
    i.updatedAt = Date.now();
    commit();
    if (['status', 'type', 'sprintId'].includes(field)) renderIssueModal();
  }
  const parseLabels = (v) => [...new Set(String(v).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean))].slice(0, 10);

  function openSprintForm(s, mode) {
    // mode: 'edit' | 'start'
    const start = s.startDate || today();
    const end = s.endDate || addDays(start, 14);
    const issues = state.issues.filter((i) => i.sprintId === s.id);
    const durations = [[7, '1 week'], [14, '2 weeks'], [21, '3 weeks'], [28, '4 weeks']];
    const curDur = daysBetween(start, end);
    const showDates = mode === 'start' || s.status === 'active';
    openModal(`${modalHead(mode === 'start' ? `Start ${esc(s.name)}` : `Edit ${esc(s.name)}`)}
      <form data-submit="saveSprint" data-id="${s.id}" data-mode="${mode}">
        <div class="modal-body form-grid">
          ${mode === 'start' ? `<p class="muted" style="margin:0">${plural(issues.length, 'issue')} · ${pts(issues)} story points will be included in this sprint.</p>` : ''}
          <label class="field"><span>Sprint name *</span><input class="input" name="name" value="${esc(s.name)}" required maxlength="60"></label>
          ${showDates ? `<div class="form-row">
            <label class="field"><span>Duration</span><select class="input" name="duration" data-change="sprintDuration">${durations.map(([d, l]) => `<option value="${d}" ${d === curDur ? 'selected' : ''}>${l}</option>`).join('')}<option value="custom" ${durations.some(([d]) => d === curDur) ? '' : 'selected'}>Custom</option></select></label>
            <span></span>
            <label class="field"><span>Start date</span><input class="input" type="date" name="startDate" value="${start}" required data-change="sprintDuration"></label>
            <label class="field"><span>End date</span><input class="input" type="date" name="endDate" value="${end}" required></label>
          </div>` : ''}
          <label class="field"><span>Sprint goal</span><textarea class="input" name="goal" rows="3" placeholder="What should this sprint achieve?">${esc(s.goal)}</textarea></label>
        </div>
        <div class="modal-foot"><button type="button" class="btn subtle" data-action="closeModal">Cancel</button><button class="btn primary">${mode === 'start' ? 'Start sprint' : 'Save'}</button></div>
      </form>`);
  }

  function openCompleteSprint(s) {
    const issues = state.issues.filter((i) => i.sprintId === s.id);
    const done = issues.filter(isDone);
    const open = issues.filter((i) => !isDone(i));
    const planned = plannedSprints();
    openModal(`${modalHead(`Complete ${esc(s.name)}`)}
      <form data-submit="completeSprint" data-id="${s.id}">
        <div class="modal-body form-grid">
          <div class="stats" style="grid-template-columns:repeat(2,1fr);margin:0">
            <div class="stat"><b>${done.length}</b><span>Completed issues · ${pts(done)} pts</span></div>
            <div class="stat"><b>${open.length}</b><span>Open issues · ${pts(open)} pts</span></div>
          </div>
          ${open.length ? `<label class="field"><span>Move open issues to</span>
            <select class="input" name="dest">
              <option value="">Backlog</option>
              ${planned.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}
              <option value="__new">New sprint</option>
            </select></label>` : '<p style="margin:0">All issues are done — nice work! 🎉</p>'}
        </div>
        <div class="modal-foot"><button type="button" class="btn subtle" data-action="closeModal">Cancel</button><button class="btn dark">Complete sprint</button></div>
      </form>`);
  }

  function openNewProject() {
    openModal(`${modalHead('New project')}
      <form data-submit="newProject"><div class="modal-body form-grid">
        <label class="field"><span>Name *</span><input class="input" name="name" required maxlength="60" autofocus placeholder="e.g. Mobile App"></label>
        <label class="field"><span>Key *</span><input class="input" name="key" required pattern="[A-Za-z][A-Za-z0-9]{1,9}" title="2–10 letters or digits, starting with a letter" placeholder="e.g. MOB" style="text-transform:uppercase"></label>
      </div>
      <div class="modal-foot"><button type="button" class="btn subtle" data-action="closeModal">Cancel</button><button class="btn primary">Create project</button></div></form>`,
    { onClose: render });
  }

  // ---------- Toast ----------
  function toast(msg) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    $('#toast-root').appendChild(el);
    setTimeout(() => el.remove(), 2800);
  }

  // ---------- Actions ----------
  const actions = {
    createIssue: () => openCreateIssue(),
    openIssue: (el) => openIssue(el.dataset.id),
    closeModal: () => closeModal(),
    confirmOk: () => { const cb = confirmCb; confirmCb = null; closeModal(); if (cb) cb(); },
    toggleAssignee: (el) => { const n = el.dataset.name; ui.assignees.has(n) ? ui.assignees.delete(n) : ui.assignees.add(n); render(); },
    clearFilters: () => { ui.search = ''; ui.assignees.clear(); ui.type = ''; render(); },
    toggleCollapse: (el) => { const id = el.dataset.id; ui.collapsed.has(id) ? ui.collapsed.delete(id) : ui.collapsed.add(id); render(); },
    newSprint: () => { const s = createSprint(); commit(); toast(`${s.name} created`); },
    editSprint: (el) => openSprintForm(getSprint(el.dataset.id), 'edit'),
    startSprint: (el) => {
      if (activeSprint()) { toast('Complete the active sprint first'); return; }
      openSprintForm(getSprint(el.dataset.id), 'start');
    },
    completeSprint: (el) => openCompleteSprint(getSprint(el.dataset.id)),
    deleteSprint: (el) => {
      const s = getSprint(el.dataset.id);
      const n = state.issues.filter((i) => i.sprintId === s.id).length;
      confirmDialog({
        title: `Delete ${s.name}?`, ok: 'Delete sprint', danger: true,
        message: n ? `Its ${plural(n, 'issue')} will move to the backlog.` : 'This sprint has no issues.',
        onOk: () => {
          state.issues.forEach((i) => { if (i.sprintId === s.id) i.sprintId = null; });
          state.sprints = state.sprints.filter((x) => x.id !== s.id);
          commit(); toast('Sprint deleted');
        },
      });
    },
    deleteIssue: (el) => {
      const i = getIssue(el.dataset.id);
      confirmDialog({
        title: `Delete ${issueKey(i)}?`, ok: 'Delete', danger: true,
        message: `“${esc(i.title)}” will be permanently deleted. This can’t be undone.`,
        onOk: () => { state.issues = state.issues.filter((x) => x.id !== i.id); commit(); toast(`${issueKey(i)} deleted`); },
      });
    },
    deleteComment: (el) => {
      const i = getIssue(ui.openIssue);
      i.comments = i.comments.filter((c) => c.id !== el.dataset.id);
      commit(); renderIssueModal();
    },
    moveCol: (el) => {
      const p = project();
      const k = p.columns.findIndex((c) => c.id === el.dataset.id);
      const j = k + Number(el.dataset.dir);
      if (j < 0 || j >= p.columns.length) return;
      [p.columns[k], p.columns[j]] = [p.columns[j], p.columns[k]];
      normalizeProject(p); commit();
    },
    deleteCol: (el) => {
      const p = project();
      const c = p.columns.find((x) => x.id === el.dataset.id);
      const n = state.issues.filter((i) => i.projectId === p.id && i.status === c.id).length;
      const rest = p.columns.filter((x) => x.id !== c.id);
      confirmDialog({
        title: `Delete column “${c.name}”?`, ok: 'Delete column', danger: true,
        message: n ? `${plural(n, 'issue')} in this column will move to “${esc(rest[0].name)}”.` : 'No issues are in this column.',
        onOk: () => { p.columns = rest; normalizeProject(p); commit(); toast('Column deleted'); },
      });
    },
    exportData: () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `polyra-backup-${today()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
    importData: () => $('#import-file').click(),
    resetDemo: () => confirmDialog({
      title: 'Reset to demo data?', ok: 'Reset', danger: true,
      message: 'All projects, sprints and issues in this browser will be replaced with the demo project.',
      onOk: () => { state = seed(); commit(); toast('Demo data restored'); },
    }),
    deleteProject: () => {
      const p = project();
      if (state.projects.length <= 1) return;
      confirmDialog({
        title: `Delete ${p.name}?`, ok: 'Delete project', danger: true,
        message: 'All of its sprints and issues will be permanently deleted.',
        onOk: () => {
          state.issues = state.issues.filter((i) => i.projectId !== p.id);
          state.sprints = state.sprints.filter((s) => s.projectId !== p.id);
          state.projects = state.projects.filter((x) => x.id !== p.id);
          state.currentProjectId = state.projects[0].id;
          commit(); toast('Project deleted');
        },
      });
    },
  };

  const submits = {
    createIssue: (form, fd) => {
      const title = String(fd.get('title')).trim();
      if (!title) return;
      const pointsRaw = String(fd.get('points'));
      const i = createIssue({
        title, type: fd.get('type'), priority: fd.get('priority'), description: String(fd.get('description')),
        assignee: String(fd.get('assignee')).trim(), points: pointsRaw === '' ? null : Number(pointsRaw),
        sprintId: fd.get('sprintId') || null, status: fd.get('status'), labels: parseLabels(fd.get('labels')),
      });
      closeModal(); commit(); toast(`${issueKey(i)} created`);
    },
    inlineCreate: (form, fd) => {
      const title = String(fd.get('title')).trim();
      if (!title) return;
      const i = createIssue({ title, type: fd.get('type'), sprintId: form.dataset.sprint || null });
      commit(); toast(`${issueKey(i)} created`);
    },
    addComment: (form, fd) => {
      const body = String(fd.get('body')).trim();
      if (!body) return;
      const i = getIssue(ui.openIssue);
      i.comments = i.comments || [];
      i.comments.push({ id: uid(), author: state.me || 'You', body, at: Date.now() });
      i.updatedAt = Date.now();
      commit(); renderIssueModal();
    },
    saveSprint: (form, fd) => {
      const s = getSprint(form.dataset.id);
      s.name = String(fd.get('name')).trim() || s.name;
      s.goal = String(fd.get('goal')).trim();
      if (fd.has('startDate')) {
        const start = fd.get('startDate'), end = fd.get('endDate');
        if (end < start) { toast('End date must be after the start date'); return; }
        s.startDate = start; s.endDate = end;
      }
      if (form.dataset.mode === 'start') {
        if (activeSprint()) { toast('Another sprint is already active'); return; }
        s.status = 'active';
        s.committedPoints = pts(state.issues.filter((i) => i.sprintId === s.id));
        closeModal(); commit(); toast(`${s.name} started`);
        location.hash = '#/board';
        return;
      }
      closeModal(); commit(); toast('Sprint saved');
    },
    completeSprint: (form, fd) => {
      const s = getSprint(form.dataset.id);
      const issues = state.issues.filter((i) => i.sprintId === s.id);
      const done = issues.filter(isDone);
      const open = issues.filter((i) => !isDone(i));
      let dest = fd.get('dest') || null;
      if (dest === '__new') dest = createSprint().id;
      open.forEach((i) => { i.sprintId = dest; });
      s.status = 'completed';
      s.completedAt = today();
      s.report = { doneCount: done.length, donePoints: pts(done), openCount: open.length, openPoints: pts(open) };
      closeModal(); commit(); toast(`${s.name} completed`);
      location.hash = '#/sprints';
    },
    saveProject: (form, fd) => {
      const p = project();
      const key = String(fd.get('key')).trim().toUpperCase();
      if (state.projects.some((x) => x.id !== p.id && x.key === key)) { toast(`Key ${key} is already used`); return; }
      p.name = String(fd.get('name')).trim() || p.name;
      p.key = key;
      commit(); toast('Project saved');
    },
    addCol: (form, fd) => {
      const p = project();
      const name = String(fd.get('name')).trim();
      if (!name) return;
      // Insert before the Done column so "last column = done" still holds.
      p.columns.splice(Math.max(1, p.columns.length - 1), 0, { id: uid(), name });
      normalizeProject(p); commit(); toast(`Column “${name}” added`);
    },
    saveMe: (form, fd) => { state.me = String(fd.get('me')).trim(); commit(); toast('Saved'); },
    newProject: (form, fd) => {
      const key = String(fd.get('key')).trim().toUpperCase();
      if (state.projects.some((x) => x.key === key)) { toast(`Key ${key} is already used`); return; }
      const p = newProject(String(fd.get('name')).trim(), key);
      state.projects.push(p);
      state.currentProjectId = p.id;
      ui.assignees.clear();
      modalOnClose = null;
      closeModal(); commit(); toast(`Project ${p.name} created`);
      location.hash = '#/backlog';
    },
  };

  const changes = {
    switchProject: (el) => {
      if (el.value === '__new') { openNewProject(); return; }
      state.currentProjectId = el.value;
      ui.assignees.clear();
      commit();
    },
    typeFilter: (el) => { ui.type = el.value; render(); },
    sprintDuration: (el) => {
      const form = el.form;
      const d = form.elements.duration.value;
      if (d !== 'custom' && form.elements.startDate.value) form.elements.endDate.value = addDays(form.elements.startDate.value, Number(d));
    },
  };

  // ---------- Event wiring ----------
  document.addEventListener('click', (e) => {
    if (e.target.matches('[data-overlay]')) { closeModal(); return; }
    const el = e.target.closest('[data-action]');
    if (!el || el.disabled) return;
    const fn = actions[el.dataset.action];
    if (!fn) return;
    e.preventDefault();
    fn(el, e);
  });

  document.addEventListener('submit', (e) => {
    const form = e.target;
    const fn = submits[form.dataset.submit];
    if (!fn) return;
    e.preventDefault();
    fn(form, new FormData(form));
  });

  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset.change && changes[el.dataset.change]) changes[el.dataset.change](el);
    else if (el.dataset.field && ui.openIssue) updateIssueField(ui.openIssue, el.dataset.field, el.value);
    else if (el.dataset.colRename) {
      const p = project();
      const c = p.columns.find((x) => x.id === el.dataset.colRename);
      const v = el.value.trim();
      if (c && v) { c.name = v; commit(); } else render();
    } else if (el.id === 'import-file' && el.files[0]) {
      el.files[0].text().then((txt) => {
        const data = JSON.parse(txt);
        if (!isValidState(data)) throw new Error('invalid');
        state = data;
        if (!state.projects.some((p) => p.id === state.currentProjectId)) state.currentProjectId = state.projects[0].id;
        commit(); toast('Data imported');
      }).catch(() => toast('That file isn’t a valid Polyra backup'));
    }
  });

  document.addEventListener('input', (e) => {
    if (e.target.dataset.input === 'search') { ui.search = e.target.value; render(); }
  });

  document.addEventListener('keydown', (e) => {
    const modalOpen = !!$('#modal-root').innerHTML;
    if (e.key === 'Escape' && modalOpen) {
      e.preventDefault();
      closeModal();
      return;
    }
    const typing = e.target.closest && e.target.closest('input, textarea, select, [contenteditable]');
    if (!typing && !modalOpen && !e.metaKey && !e.ctrlKey && !e.altKey) {
      if (e.key === 'c' || e.key === 'C') { e.preventDefault(); openCreateIssue(); }
      if (e.key === '/') { const s = $('#search'); if (s) { e.preventDefault(); s.focus(); } }
    }
    // Ctrl/Cmd+Enter submits comment / create forms.
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && e.target.form) e.target.form.requestSubmit();
    // Enter in the issue title commits it.
    if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('title-input')) e.target.blur();
  });

  // ---------- Drag and drop ----------
  let dragId = null;
  const clearDropMarks = () => $$('.drop-target, .drop-end, .drop-before').forEach((el) => el.classList.remove('drop-target', 'drop-end', 'drop-before'));
  const beforeEl = (zone, y) => $$('[data-issue-id]:not(.dragging)', zone).find((el) => { const r = el.getBoundingClientRect(); return y < r.top + r.height / 2; }) || null;

  document.addEventListener('dragstart', (e) => {
    const el = e.target.closest && e.target.closest('[data-issue-id]');
    if (!el) return;
    dragId = el.dataset.issueId;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', dragId);
    requestAnimationFrame(() => el.classList.add('dragging'));
  });
  document.addEventListener('dragend', () => {
    dragId = null;
    clearDropMarks();
    $$('.dragging').forEach((el) => el.classList.remove('dragging'));
  });
  document.addEventListener('dragover', (e) => {
    if (!dragId) return;
    const zone = e.target.closest && e.target.closest('[data-dropzone]');
    if (!zone) { clearDropMarks(); return; }
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const before = beforeEl(zone, e.clientY);
    clearDropMarks();
    zone.classList.add('drop-target');
    if (before) before.classList.add('drop-before'); else zone.classList.add('drop-end');
  });
  document.addEventListener('drop', (e) => {
    if (!dragId) return;
    const zone = e.target.closest && e.target.closest('[data-dropzone]');
    if (!zone) return;
    e.preventDefault();
    const before = beforeEl(zone, e.clientY);
    const id = dragId;
    dragId = null;
    clearDropMarks();
    dropIssue(id, zone, before ? before.dataset.issueId : null);
  });

  function dropIssue(id, zone, beforeId) {
    const issue = getIssue(id);
    if (!issue) return;
    let inZone;
    if (zone.dataset.dropzone === 'list') {
      const sid = zone.dataset.sprint || null;
      const moved = (issue.sprintId || null) !== sid;
      issue.sprintId = sid;
      inZone = (x) => x.projectId === issue.projectId && (x.sprintId || null) === sid;
      if (moved) toast(`${issueKey(issue)} moved to ${sid ? getSprint(sid).name : 'Backlog'}`);
    } else {
      const col = zone.dataset.col;
      if (issue.status !== col) setStatus(issue, col);
      const sid = issue.sprintId;
      inZone = (x) => x.projectId === issue.projectId && x.sprintId === sid && x.status === col;
    }
    reorder(issue, inZone, beforeId);
    issue.updatedAt = Date.now();
    commit();
  }

  // ---------- Boot ----------
  window.addEventListener('hashchange', () => { closeModal(); render(); $('#main').scrollTop = 0; });
  render();
})();
