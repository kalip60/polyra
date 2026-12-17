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
  const relTime = (ts) => {
    const s = Math.round((Date.now() - ts) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.floor(s / 60)}m ago`;
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
    if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
    return fmtDateTime(ts);
  };
  const byRank = (a, b) => a.rank - b.rank;
  const pts = (list) => list.reduce((s, i) => s + (Number(i.points) || 0), 0);
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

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
    plus: '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 3v10M3 8h10"/></svg>',
    user: '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="8" cy="5.5" r="2.7"/><path d="M2.8 14c.6-2.7 2.7-4.2 5.2-4.2s4.6 1.5 5.2 4.2"/></svg>',
    keyboard: '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><rect x="1.5" y="4" width="13" height="8.5" rx="1.5"/><path d="M4 7h.01M6.5 7h.01M9 7h.01M11.5 7h.01M5 10h6"/></svg>',
    flag: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>',
    logo: '<svg width="30" height="30" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#02e0c0"/><path d="M9 23V9h7.5a4.5 4.5 0 0 1 0 9H13" fill="none" stroke="#005050" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="21.5" cy="22.5" r="2.5" fill="#005050"/></svg>',
  };
  const DEFAULT_COLUMNS = ['To Do', 'In Progress', 'In Review', 'Done'];
  const TEAM_COLORS = ['#fb923c', '#eab308', '#02e0c0', '#3366ff', '#8b5cf6', '#f43f5e', '#10b981', '#0ea5e9', '#ec4899', '#64748b'];
  const PREFS_KEY = 'polyra:prefs:v1';

  // ---------- Seed data ----------
  function newProject(name, key) {
    return { id: uid(), key, name, nextNum: 1, columns: DEFAULT_COLUMNS.map((n) => ({ id: uid(), name: n })), createdAt: Date.now() };
  }

  function seed() {
    const p = newProject('Polyra Launch', 'POL');
    const t = today();
    const barack = { id: uid(), name: 'Barack', color: '#fb923c', createdAt: 1 };
    const citrom = { id: uid(), name: 'Citrom', color: '#eab308', createdAt: 2 };
    const s = { version: VERSION, me: 'Ada Lovelace', currentProjectId: p.id, projects: [p], teams: [barack, citrom], sprints: [], issues: [] };
    const mk = (props) => ({ id: uid(), projectId: p.id, goal: '', report: null, committedPoints: 0, ...props });
    const s1 = mk({ name: 'POL Sprint 1', goal: 'Lay the foundations', status: 'completed', startDate: addDays(t, -34), endDate: addDays(t, -21), completedAt: addDays(t, -21), createdAt: 1 });
    const s2 = mk({ name: 'POL Sprint 2', goal: 'Core issue tracking', status: 'completed', startDate: addDays(t, -20), endDate: addDays(t, -7), completedAt: addDays(t, -7), createdAt: 2 });
    const s3 = mk({ name: 'POL Sprint 3', goal: 'A board people love to drag cards on', status: 'active', startDate: addDays(t, -6), endDate: addDays(t, 7), createdAt: 3 });
    const s4 = mk({ name: 'POL Sprint 4', goal: 'Portability & polish', status: 'planned', startDate: null, endDate: null, createdAt: 4 });
    s.sprints.push(s1, s2, s3, s4);

    const [todo, prog, review, done] = p.columns.map((c) => c.id);
    const dayTs = (iso, h = 15) => parseISO(iso).getTime() + h * 3600000;
    let rank = 1;
    const add = (title, type, priority, points, assignee, sprint, status, extra = {}) => {
      s.issues.push({
        id: uid(), projectId: p.id, num: p.nextNum++, title, description: extra.description || '',
        type, priority, points, assignee, sprintId: sprint ? sprint.id : null, status,
        labels: extra.labels || [], rank: rank++, comments: extra.comments || [],
        createdAt: Date.now() - 86400000 * 36, updatedAt: Date.now() - 86400000, resolvedAt: extra.resolvedAt || null,
      });
    };

    add('Set up project repository', 'task', 'high', 2, 'Linus Park', s1, done, { resolvedAt: dayTs(addDays(t, -32)) });
    add('Design the issue data model', 'story', 'high', 5, 'Ada Lovelace', s1, done, { resolvedAt: dayTs(addDays(t, -28)), labels: ['data'] });
    add('Brand the app with Polygence colors', 'task', 'medium', 3, 'Maya Chen', s1, done, { resolvedAt: dayTs(addDays(t, -24)), labels: ['ui'] });
    add('Issue detail modal', 'story', 'medium', 5, 'Maya Chen', s2, done, { resolvedAt: dayTs(addDays(t, -14)), labels: ['ui'] });
    add('Persist everything to localStorage', 'story', 'high', 3, 'Sam Rivera', s2, done, { resolvedAt: dayTs(addDays(t, -12)), labels: ['data'] });
    add('Comments on issues', 'story', 'medium', 3, 'Linus Park', s2, done, { resolvedAt: dayTs(addDays(t, -9)) });

    add('Drag and drop cards between columns', 'story', 'highest', 8, 'Maya Chen', s3, prog, {
      labels: ['ui', 'board'],
      description: 'Cards should be draggable between columns and reorderable within a column.\n\nAcceptance criteria:\n- Drop indicator shows where the card lands\n- Works with touch on phones and tablets\n- Order persists after reload',
      comments: [{ id: uid(), author: 'Ada Lovelace', body: 'Let’s use pointer events so it works on touch screens too — no dependencies.', at: Date.now() - 86400000 * 3 }],
    });
    add('Sprint burndown chart', 'story', 'medium', 5, 'Ada Lovelace', s3, review, { labels: ['reports'] });
    add('Filter the backlog by assignee', 'story', 'medium', 3, 'Linus Park', s3, todo, { labels: ['backlog'] });
    add('Long titles overflow on board cards', 'bug', 'high', 1, 'Sam Rivera', s3, done, { resolvedAt: dayTs(addDays(t, -4)), labels: ['board'] });
    add('Keyboard shortcut “C” to create an issue', 'task', 'low', 2, 'Linus Park', s3, done, { resolvedAt: dayTs(addDays(t, -2)) });
    add('Complete sprint flow', 'story', 'high', 5, 'Sam Rivera', s3, prog);
    add('Configurable board columns', 'story', 'medium', 3, '', s3, todo, { labels: ['settings'] });

    add('Export and import data as JSON', 'story', 'medium', 3, 'Sam Rivera', s4, todo, { labels: ['data'] });
    add('Mobile layout for the board', 'story', 'low', 5, 'Maya Chen', s4, todo, { labels: ['ui'] });
    add('Sprint dates off by one in some timezones', 'bug', 'high', 2, '', s4, todo);

    add('Group issues with labels', 'story', 'medium', 5, '', null, todo);
    add('Notify people when they are mentioned', 'story', 'low', 8, '', null, todo);
    add('Attachments on issues', 'story', 'lowest', 8, '', null, todo);
    add('Search across all projects', 'task', 'low', 3, 'Ada Lovelace', null, todo);

    // Teams, the way the barack / citrom labels are used in Jira.
    const teamByPerson = { 'Ada Lovelace': barack.id, 'Maya Chen': barack.id, 'Linus Park': citrom.id, 'Sam Rivera': citrom.id };
    s.issues.forEach((i, k) => { i.teamId = teamByPerson[i.assignee] || (k % 3 === 0 ? null : k % 2 ? barack.id : citrom.id); });

    const issuesOf = (sp) => s.issues.filter((i) => i.sprintId === sp.id);
    const byTeam = (list, open = []) => {
      const out = {};
      const slot = (i) => (out[i.teamId || 'none'] = out[i.teamId || 'none'] || { doneCount: 0, donePoints: 0, openCount: 0, openPoints: 0, committed: 0 });
      list.forEach((i) => { const b = slot(i); b.doneCount++; b.donePoints += Number(i.points) || 0; b.committed += Number(i.points) || 0; });
      open.forEach(([teamId, p]) => { const b = slot({ teamId }); b.openCount++; b.openPoints += p; b.committed += p; });
      return out;
    };
    s1.report = { doneCount: 3, donePoints: 10, openCount: 0, openPoints: 0, byTeam: byTeam(issuesOf(s1)) };
    s1.committedPoints = 13;
    s1.report.byTeam[barack.id].committed += 3; // a story that was descoped mid-sprint
    s2.report = { doneCount: 3, donePoints: 11, openCount: 1, openPoints: 3, byTeam: byTeam(issuesOf(s2), [[citrom.id, 3]]) };
    s2.committedPoints = 14;
    s3.committedPoints = pts(issuesOf(s3));
    s3.committedByTeam = teamPoints(issuesOf(s3));
    return s;
  }

  // ---------- Store ----------
  let state = load();

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (isValidState(parsed)) return migrate(parsed);
      }
    } catch (e) {
      console.warn('Polyra: could not read saved data', e);
    }
    const s = seed();
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); } catch (e) { /* storage unavailable */ }
    return s;
  }
  function isValidState(s) {
    return !!s && s.version === VERSION && Array.isArray(s.projects) && s.projects.length > 0 &&
      s.projects.every((p) => p && p.id && p.key && Array.isArray(p.columns) && p.columns.length > 0) &&
      Array.isArray(s.sprints) && Array.isArray(s.issues);
  }
  // Bring older saved data up to date (e.g. data saved before teams existed).
  function migrate(s) {
    if (!Array.isArray(s.teams)) s.teams = [];
    const ids = new Set(s.teams.map((t) => t.id));
    s.issues.forEach((i) => { if (i.teamId === undefined || (i.teamId && !ids.has(i.teamId))) i.teamId = null; });
    return s;
  }
  function teamPoints(list) {
    const o = {};
    list.forEach((i) => { const k = i.teamId || 'none'; o[k] = (o[k] || 0) + (Number(i.points) || 0); });
    return o;
  }
  function loadPrefs() {
    try { return JSON.parse(localStorage.getItem(PREFS_KEY)) || {}; } catch (e) { return {}; }
  }
  function savePrefs() {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify({ team: ui.team, swimlanes: ui.swimlanes })); } catch (e) { /* ignore */ }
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
    if (e.key !== STORAGE_KEY) return;
    state = load();
    if (!validTeam(ui.team)) ui.team = 'all';
    render();
    if (ui.openIssue && $('#modal-root .issue-detail')) renderIssueModal();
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
  const colCat = (p, idx) => (idx === p.columns.length - 1 ? 'done' : idx <= 0 ? 'todo' : 'inprog');
  const statusCat = (i) => { const p = projectOf(i); return colCat(p, colIndex(p, i.status)); };
  const people = () => {
    const set = new Set(projIssues().map((i) => i.assignee).filter(Boolean));
    if (state.me) set.add(state.me);
    return [...set].sort((a, b) => a.localeCompare(b));
  };
  const getTeam = (id) => (id ? state.teams.find((t) => t.id === id) : null);
  const teamOf = (i) => getTeam(i.teamId);
  const currentTeam = () => getTeam(ui.team);
  const matchesTeam = (i) => ui.team === 'all' || (ui.team === 'none' ? !teamOf(i) : i.teamId === ui.team);
  const teamLabel = () => (ui.team === 'all' ? 'All teams' : ui.team === 'none' ? 'No team' : currentTeam().name);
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
      setStatus(i, ids.has(i.status) ? i.status : p.columns[0].id);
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
    const names = new Set(projSprints().map((s) => s.name));
    let n = projSprints().length + 1;
    while (names.has(`${p.key} Sprint ${n}`)) n++;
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
  const prefs = loadPrefs();
  const ui = { search: '', assignees: new Set(), type: '', mine: false, collapsed: new Set(), openIssue: null, creating: null, team: prefs.team || 'all', swimlanes: prefs.swimlanes !== false };
  // 'all' | 'none' | team id
  const validTeam = (t) => t === 'all' || t === 'none' || state.teams.some((x) => x.id === t);
  if (!validTeam(ui.team)) ui.team = 'all';
  const filtersActive = () => !!(ui.search || ui.assignees.size || ui.type || ui.mine);
  function matches(i) {
    if (ui.search) {
      const q = ui.search.toLowerCase();
      const hay = `${i.title} ${issueKey(i)} ${i.description} ${(i.labels || []).join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (ui.mine && (i.assignee || '') !== (state.me || '')) return false;
    if (ui.assignees.size && !ui.assignees.has(i.assignee || '')) return false;
    if (ui.type && i.type !== ui.type) return false;
    return matchesTeam(i);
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
    if (!name) return `<span class="avatar empty" style="--s:${size}px" title="Unassigned">${ICONS.user}</span>`;
    const hue = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
    const initials = name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
    return `<span class="avatar" style="--s:${size}px;background:hsl(${hue} 45% 40%)" title="${esc(name)}">${esc(initials)}</span>`;
  }
  const pointsBadge = (i) => (i.points == null || i.points === '' ? `<span class="points none" title="Not estimated">–</span>` : `<span class="points" title="${esc(i.points)} story points">${esc(i.points)}</span>`);
  const labelsHtml = (i) => (i.labels && i.labels.length ? `<span class="labels">${i.labels.slice(0, 3).map((l) => `<span class="label">${esc(l)}</span>`).join('')}</span>` : '');
  const opts = (map, sel) => Object.entries(map).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${esc(v.label)}</option>`).join('');
  const statusSelect = (i) => {
    const p = projectOf(i);
    return `<select class="status-select ${statusCat(i)}" data-change="rowStatus" data-id="${i.id}" aria-label="Status of ${esc(issueKey(i))}">
      ${p.columns.map((c) => `<option value="${c.id}" ${c.id === i.status ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>`;
  };

  const teamStyle = (t) => (t ? `style="--tc:${esc(t.color)}"` : '');
  const teamChip = (t) => (t ? `<span class="team-chip" ${teamStyle(t)} title="Team ${esc(t.name)}"><i></i>${esc(t.name)}</span>` : '');

  function teamBar(issues, { board = false } = {}) {
    if (!state.teams.length) {
      return `<div class="team-bar"><button class="chip dashed" data-action="newTeam">${ICONS.plus}Create a team</button><span class="muted small">Give each team (e.g. Barack, Citrom) its own board.</span></div>`;
    }
    const count = (fn) => issues.filter(fn).length;
    const tab = (key, label, n, team) => `<button class="team-tab ${ui.team === key ? 'on' : ''} ${team ? 'colored' : ''}" data-action="selectTeam" data-team="${key}" ${teamStyle(team)} role="tab" aria-selected="${ui.team === key}">${team ? '<i></i>' : key === 'all' ? '<i class="all"></i>' : '<i class="none"></i>'}${esc(label)}<span class="n">${n}</span></button>`;
    const noneN = count((i) => !teamOf(i));
    const lanesToggle = board && ui.team === 'all'
      ? `<label class="toggle"><input type="checkbox" data-change="swimlanes" ${ui.swimlanes ? 'checked' : ''}><span class="track"></span>Swimlanes by team</label>` : '';
    return `<div class="team-bar"><div class="team-tabs" role="tablist" aria-label="Team">
        ${tab('all', 'All teams', issues.length, null)}
        ${state.teams.map((t) => tab(t.id, t.name, count((i) => i.teamId === t.id), t)).join('')}
        ${noneN || ui.team === 'none' ? tab('none', 'No team', noneN, null) : ''}
        <button class="team-tab add" data-action="newTeam" title="Create team" aria-label="Create team">${ICONS.plus}</button>
      </div>${lanesToggle}</div>`;
  }

  function pointPills(issues) {
    const by = { todo: 0, inprog: 0, done: 0 };
    issues.forEach((i) => { by[statusCat(i)] += Number(i.points) || 0; });
    return `<span class="pt-pills"><span class="todo" title="${by.todo} points to do">${by.todo}</span><span class="inprog" title="${by.inprog} points in progress">${by.inprog}</span><span class="done" title="${by.done} points done">${by.done}</span></span>`;
  }

  function pageHeader(title, { actions = '', sub = '' } = {}) {
    return `<header class="page-head">
      <div class="page-title"><div class="crumbs"><span class="proj-chip sm">${esc(project().key.slice(0, 2))}</span>${esc(project().name)}${currentTeam() ? `<span class="crumb-sep">/</span>${teamChip(currentTeam())}` : ''}</div><h1>${title}</h1>${sub ? `<div class="page-sub">${sub}</div>` : ''}</div>
      <div class="head-actions">${actions}<button class="btn primary" data-action="createIssue" title="Create issue (C)">${ICONS.plus}Create issue</button></div>
    </header>`;
  }

  function filterBar(issues) {
    const names = [...new Set(issues.map((i) => i.assignee).filter(Boolean))].sort();
    const hasUnassigned = issues.some((i) => !i.assignee);
    const btn = (n) => `<button class="af ${ui.assignees.has(n) ? 'on' : ''}" data-action="toggleAssignee" data-name="${esc(n)}" title="${esc(n || 'Unassigned')}" aria-pressed="${ui.assignees.has(n)}">${avatar(n, 32)}</button>`;
    return `<div class="filters">
      <div class="search">${ICONS.search}<input id="search" class="input" type="search" placeholder="Search issues" value="${esc(ui.search)}" data-input="search" autocomplete="off" aria-label="Search issues"><kbd>/</kbd></div>
      <div class="avatar-filter" role="group" aria-label="Filter by assignee">${names.map(btn).join('')}${hasUnassigned ? btn('') : ''}</div>
      ${state.me ? `<button class="chip ${ui.mine ? 'on' : ''}" data-action="toggleMine" aria-pressed="${ui.mine}">Only my issues</button>` : ''}
      <select class="input chip-select ${ui.type ? 'on' : ''}" data-change="typeFilter" aria-label="Filter by type"><option value="">All types</option>${opts(TYPES, ui.type)}</select>
      ${filtersActive() ? '<button class="btn subtle sm" data-action="clearFilters">Clear filters</button>' : ''}
    </div>`;
  }

  function emptyState(title, text, action = '') {
    return `<div class="empty-state"><div class="art">${ICONS.flag}</div><h2>${esc(title)}</h2><p>${esc(text)}</p>${action}</div>`;
  }

  // ---------- Sidebar ----------
  function renderSidebar() {
    const p = project();
    const r = route();
    const a = activeSprint();
    const backlogCount = projIssues().filter((i) => !i.sprintId).length;
    const nav = [
      ['backlog', 'Backlog', backlogCount ? `<em>${backlogCount}</em>` : ''],
      ['board', 'Board', a ? '<em class="live" title="Sprint in progress"></em>' : ''],
      ['sprints', 'Sprints', ''],
      ['settings', 'Settings', ''],
    ];
    return `<a class="brand" href="#/backlog">${ICONS.logo}<span>Polyra</span></a>
      <div class="project-switch">
        <label for="project-select">Project</label>
        <div class="proj-select"><span class="proj-chip">${esc(p.key.slice(0, 2))}</span>
        <select id="project-select" data-change="switchProject" aria-label="Switch project">
          ${state.projects.map((x) => `<option value="${x.id}" ${x.id === p.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}
          <option value="__new">+ New project…</option>
        </select></div>
      </div>
      <nav class="nav">${nav.map(([k, l, extra]) => `<a href="#/${k}" class="${r === k ? 'active' : ''}" ${r === k ? 'aria-current="page"' : ''}>${ICONS[k]}<span>${l}</span>${extra}</a>`).join('')}</nav>
      <div class="side-section">
        <div class="side-label"><span>Team boards</span><button class="side-add" data-action="newTeam" title="Create team" aria-label="Create team">${ICONS.plus}</button></div>
        ${state.teams.length ? `<a href="#/board?team=all" class="team-link ${r === 'board' && ui.team === 'all' ? 'active' : ''}"><i class="all"></i><span>All teams</span></a>` : '<p class="side-empty">No teams yet</p>'}
        ${state.teams.map((t) => {
          const n = a ? projIssues().filter((i) => i.sprintId === a.id && i.teamId === t.id && !isDone(i)).length : 0;
          return `<a href="#/board?team=${t.id}" class="team-link ${r === 'board' && ui.team === t.id ? 'active' : ''}" ${teamStyle(t)}><i></i><span>${esc(t.name)}</span>${n ? `<em title="${n} open in active sprint">${n}</em>` : ''}</a>`;
        }).join('')}
      </div>
      <div class="sidebar-foot">
        <button class="foot-btn" data-action="showShortcuts">${ICONS.keyboard}<span>Keyboard shortcuts</span><kbd>?</kbd></button>
        <div class="saved"><span class="dot"></span>Saved in this browser</div>
      </div>`;
  }

  // ---------- Backlog ----------
  function renderBacklog() {
    const all = projIssues();
    const active = activeSprint();
    const sprints = [...(active ? [active] : []), ...plannedSprints()];
    return pageHeader(currentTeam() ? `${esc(currentTeam().name)} backlog` : 'Backlog', { actions: '<button class="btn" data-action="newSprint">Create sprint</button>' }) +
      teamBar(all) + filterBar(all.filter(matchesTeam)) + `<div class="backlog">
      ${sprints.map((s) => sprintSection(s, all.filter((i) => i.sprintId === s.id))).join('')}
      ${backlogSection(all.filter((i) => !i.sprintId))}
    </div>`;
  }

  function issueRow(i) {
    return `<div class="issue-row ${isDone(i) ? 'done' : ''}" data-issue-id="${i.id}" data-action="openIssue" data-id="${i.id}" tabindex="0" role="button" aria-label="${esc(issueKey(i))} ${esc(i.title)}">
      ${typeIcon(i.type)}<span class="ikey">${esc(issueKey(i))}</span><span class="ititle">${esc(i.title)}</span>
      ${labelsHtml(i)}${ui.team === 'all' ? teamChip(teamOf(i)) : ''}${statusSelect(i)}${prioIcon(i.priority)}${pointsBadge(i)}${avatar(i.assignee)}
    </div>`;
  }

  function listBody(issues, sprintId) {
    const vis = issues.filter(matches).sort(byRank);
    const key = sprintId || 'backlog';
    const teamIssues = issues.filter(matchesTeam);
    const empty = teamIssues.length
      ? `<div class="empty-list">No issues match your filters</div>`
      : issues.length && ui.team !== 'all'
      ? `<div class="empty-list">No ${esc(teamLabel())} issues here${sprintId ? ' — drag some in from the backlog' : ''}</div>`
      : `<div class="empty-list">${sprintId ? 'Drag issues here from the backlog to plan this sprint' : 'Your backlog is empty — create an issue below'}</div>`;
    const create = ui.creating === key
      ? `<form class="inline-create" data-submit="inlineCreate" data-sprint="${sprintId || ''}">
          <select class="input" name="type" aria-label="Issue type">${opts(TYPES, 'story')}</select>
          <input id="ic-${key}" class="input" name="title" placeholder="What needs to be done?" autocomplete="off" maxlength="200" aria-label="New issue summary">
          <button class="btn primary sm">Add</button>
          <button type="button" class="icon-btn" data-action="cancelInline" aria-label="Cancel">${ICONS.close}</button>
        </form>`
      : `<button class="add-row" data-action="startInline" data-key="${key}">${ICONS.plus}Create issue</button>`;
    return `<div class="bl-body"><div class="issue-list">${vis.map(issueRow).join('') || empty}</div>${create}</div>`;
  }

  function sprintSection(s, allIssues) {
    const issues = allIssues.filter(matchesTeam);
    const isActive = s.status === 'active';
    const hasActive = !!activeSprint();
    const dates = s.startDate ? `${fmtDate(s.startDate)} – ${fmtDate(s.endDate)}` : '';
    let primary;
    if (isActive) primary = `<button class="btn dark sm" data-action="completeSprint" data-id="${s.id}">Complete sprint</button>`;
    else {
      const why = hasActive ? 'Complete the active sprint first' : !allIssues.length ? 'Add issues to this sprint first' : 'Start this sprint';
      primary = `<span title="${why}"><button class="btn primary sm" data-action="startSprint" data-id="${s.id}" ${hasActive || !allIssues.length ? 'disabled' : ''}>Start sprint</button></span>`;
    }
    const collapsed = ui.collapsed.has(s.id);
    return `<section class="bl-section ${isActive ? 'is-active' : ''} ${collapsed ? 'collapsed' : ''}" data-dropzone="list" data-sprint="${s.id}">
      <div class="bl-head">
        <button class="icon-btn caret" data-action="toggleCollapse" data-id="${s.id}" aria-label="${collapsed ? 'Expand' : 'Collapse'} ${esc(s.name)}" aria-expanded="${!collapsed}">${ICONS.caret}</button>
        <div class="bl-title">
          <div class="row"><strong>${esc(s.name)}</strong>${isActive ? '<span class="badge active">Active</span>' : ''}<span class="muted small">${dates ? dates + ' · ' : ''}${plural(issues.length, 'issue')}</span></div>
          ${s.goal ? `<div class="goal">${esc(s.goal)}</div>` : ''}
        </div>
        ${pointPills(issues)}
        <div class="bl-actions">
          ${primary}
          <button class="icon-btn" data-action="editSprint" data-id="${s.id}" title="Edit sprint" aria-label="Edit ${esc(s.name)}">${ICONS.edit}</button>
          ${isActive ? '' : `<button class="icon-btn danger" data-action="deleteSprint" data-id="${s.id}" title="Delete sprint" aria-label="Delete ${esc(s.name)}">${ICONS.trash}</button>`}
        </div>
      </div>
      ${listBody(allIssues, s.id)}
    </section>`;
  }

  function backlogSection(allIssues) {
    const issues = allIssues.filter(matchesTeam);
    const collapsed = ui.collapsed.has('backlog');
    return `<section class="bl-section ${collapsed ? 'collapsed' : ''}" data-dropzone="list" data-sprint="">
      <div class="bl-head">
        <button class="icon-btn caret" data-action="toggleCollapse" data-id="backlog" aria-label="${collapsed ? 'Expand' : 'Collapse'} backlog" aria-expanded="${!collapsed}">${ICONS.caret}</button>
        <div class="bl-title"><div class="row"><strong>Backlog</strong><span class="muted small">${plural(issues.length, 'issue')}</span></div></div>
        ${pointPills(issues)}
        <div class="bl-actions"><button class="btn sm" data-action="newSprint">Create sprint</button></div>
      </div>
      ${listBody(allIssues, null)}
    </section>`;
  }

  // ---------- Board ----------
  function card(i) {
    const t = teamOf(i);
    return `<div class="card ${isDone(i) ? 'done' : ''} ${t ? 'has-team' : ''}" ${teamStyle(t)} data-issue-id="${i.id}" data-action="openIssue" data-id="${i.id}" tabindex="0" role="button" aria-label="${esc(issueKey(i))} ${esc(i.title)}">
      <div class="card-title">${esc(i.title)}</div>
      ${labelsHtml(i)}
      <div class="card-foot">${typeIcon(i.type)}${prioIcon(i.priority)}<span class="ikey">${isDone(i) ? `<span class="done-tick">${ICONS.check}</span>` : ''}${esc(issueKey(i))}</span><span class="spacer"></span>${ui.team === 'all' && !lanesOn() && t ? `<span class="team-dot" title="Team ${esc(t.name)}"></span>` : ''}${pointsBadge(i)}${avatar(i.assignee)}</div>
    </div>`;
  }
  const lanesOn = () => ui.team === 'all' && ui.swimlanes && state.teams.length > 0;

  function renderBoard() {
    const s = activeSprint();
    const p = project();
    const team = currentTeam();
    const title = team ? `${esc(team.name)} board` : ui.team === 'none' ? 'No-team board' : 'Board';
    if (!s) {
      const planned = plannedSprints().find((x) => state.issues.some((i) => i.sprintId === x.id));
      return pageHeader(title) + teamBar([]) + emptyState('No active sprint', 'Plan a sprint in the backlog and start it — its issues will show up here as a board.',
        `<div class="btn-row">${planned ? `<button class="btn primary" data-action="startSprint" data-id="${planned.id}">Start ${esc(planned.name)}</button>` : ''}<a class="btn" href="#/backlog">Go to backlog</a></div>`);
    }
    const sprintIssues = projIssues().filter((i) => i.sprintId === s.id);
    const issues = sprintIssues.filter(matchesTeam);
    const vis = issues.filter(matches);
    const left = daysBetween(today(), s.endDate);
    const total = pts(issues);
    const donePts = pts(issues.filter((i) => statusCat(i) === 'done'));
    const progPts = pts(issues.filter((i) => statusCat(i) === 'inprog'));
    const pct = total ? Math.round((donePts / total) * 100) : 0;
    const leftText = left > 0 ? `${plural(left, 'day')} left` : left === 0 ? 'Ends today' : `${plural(-left, 'day')} overdue`;
    const last = p.columns.length - 1;
    const colHead = (c, idx, n) => `<div class="col-head"><span class="col-dot"></span><span class="col-name">${esc(c.name)}</span><span class="count">${n}</span>${idx === last ? `<span class="done-mark" title="Done column">${ICONS.check}</span>` : ''}</div>`;

    let boardHtml;
    if (lanesOn()) {
      const lanes = [...state.teams.map((t) => ({ key: t.id, team: t })), { key: 'none', team: null }]
        .map((l) => ({ ...l, list: vis.filter((i) => (l.team ? i.teamId === l.team.id : !teamOf(i))) }))
        .filter((l) => l.team || l.list.length);
      const heads = p.columns.map((c, idx) => `<div class="lane-colhead ${colCat(p, idx)}">${colHead(c, idx, vis.filter((i) => i.status === c.id).length)}</div>`).join('');
      const rows = lanes.map((l) => {
        const collapsed = ui.collapsed.has(`lane-${l.key}`);
        const lanePts = pts(l.list);
        const laneDone = pts(l.list.filter(isDone));
        return `<div class="lane-title ${collapsed ? 'collapsed' : ''}" ${teamStyle(l.team)}>
            <button class="icon-btn caret" data-action="toggleCollapse" data-id="lane-${l.key}" aria-label="${collapsed ? 'Expand' : 'Collapse'} lane" aria-expanded="${!collapsed}">${ICONS.caret}</button>
            ${l.team ? teamChip(l.team) : '<span class="team-chip none"><i></i>No team</span>'}
            <span class="muted small">${plural(l.list.length, 'issue')} · ${laneDone}/${lanePts} pts done</span>
            ${l.team ? `<a class="link-btn lane-open" href="#/board?team=${l.team.id}">Open ${esc(l.team.name)} board →</a>` : ''}
          </div>` +
          (collapsed ? '' : p.columns.map((c, idx) => {
            const list = l.list.filter((i) => i.status === c.id).sort(byRank);
            return `<div class="lane-cell col-body ${colCat(p, idx)}" data-dropzone="column" data-col="${c.id}" data-team="${l.key}">${list.map(card).join('')}</div>`;
          }).join(''));
      }).join('');
      boardHtml = `<div class="board lanes" style="--cols:${p.columns.length}">${heads}${rows}</div>`;
    } else {
      boardHtml = `<div class="board" style="--cols:${p.columns.length}">${p.columns.map((c, idx) => {
        const list = vis.filter((i) => i.status === c.id).sort(byRank);
        return `<div class="col ${colCat(p, idx)}">${colHead(c, idx, list.length)}
          <div class="col-body" data-dropzone="column" data-col="${c.id}">${list.map(card).join('') || '<div class="col-empty">Drop issues here</div>'}</div></div>`;
      }).join('')}</div>`;
    }

    return pageHeader(title, {
      sub: `${esc(s.name)} · ${fmtDate(s.startDate)} – ${fmtDate(s.endDate)} · <span class="${left < 0 ? 'overdue' : ''}">${leftText}</span>`,
      actions: `<button class="btn" data-action="editSprint" data-id="${s.id}" aria-label="Edit sprint">${ICONS.edit}<span class="lbl">Edit sprint</span></button><button class="btn dark" data-action="completeSprint" data-id="${s.id}">Complete sprint</button>`,
    }) +
      teamBar(sprintIssues, { board: true }) +
      `<div class="sprint-bar">
        ${s.goal ? `<div class="goal-chip"><b>Goal</b>${esc(s.goal)}</div>` : ''}
        <div class="progress-wrap" title="${donePts} of ${total} points done${team ? ` for ${esc(team.name)}` : ''}">
          <div class="progress-bar"><div class="seg-done" style="width:${total ? (donePts / total) * 100 : 0}%"></div><div class="seg-prog" style="width:${total ? (progPts / total) * 100 : 0}%"></div></div>
          <span class="small"><b>${pct}%</b> done · ${donePts}/${total} pts</span>
        </div>
      </div>` +
      filterBar(issues) + boardHtml;
  }

  // ---------- Sprints & reports ----------
  function burndownSvg(s, issues) {
    const W = 600, H = 240, pl = 34, pr = 14, pt = 14, pb = 28;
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
    const area = `${path} V${y(0)} H${x(0)} Z`;
    const ticks = [...new Set([0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(maxY * f)))];
    const grid = ticks.map((v) => `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" stroke="#e4e4e7"/><text x="${pl - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('');
    const xl = [0, Math.round(days / 2), days].map((d, k) => `<text x="${x(d)}" y="${H - 8}" text-anchor="${['start', 'middle', 'end'][k]}">${fmtDate(addDays(s.startDate, d))}</text>`).join('');
    const todayLine = elapsed > 0 && elapsed < days ? `<line x1="${x(elapsed)}" x2="${x(elapsed)}" y1="${pt}" y2="${H - pb}" stroke="#a1a1aa" stroke-dasharray="3 3"/><text x="${x(elapsed) + 4}" y="${pt + 10}" text-anchor="start">Today</text>` : '';
    const last = actual[actual.length - 1];
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Burndown chart: ${last[1]} of ${total} points remaining">
      <defs><linearGradient id="bd-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#02e0c0" stop-opacity=".28"/><stop offset="1" stop-color="#02e0c0" stop-opacity="0"/></linearGradient></defs>
      ${grid}${xl}${todayLine}
      <line x1="${x(0)}" y1="${y(total)}" x2="${x(days)}" y2="${y(0)}" stroke="#a1a1aa" stroke-width="1.5" stroke-dasharray="5 4"/>
      <path d="${area}" fill="url(#bd-fill)"/>
      <path d="${path}" fill="none" stroke="#005050" stroke-width="2.5" stroke-linejoin="round"/>
      <circle cx="${x(last[0])}" cy="${y(last[1])}" r="4.5" fill="#02e0c0" stroke="#005050" stroke-width="2"/>
    </svg>`;
  }

  function velocitySvg(sprints) {
    const W = 600, H = 240, pl = 34, pr = 14, pt = 14, pb = 28;
    const max = Math.max(1, ...sprints.map((s) => Math.max(s.committed, s.done)));
    const y = (v) => pt + (H - pt - pb) * (1 - v / max);
    const band = Math.min(110, (W - pl - pr) / sprints.length);
    const x0 = pl + ((W - pl - pr) - band * sprints.length) / 2;
    const bw = Math.min(26, band / 3);
    const ticks = [...new Set([0, 0.5, 1].map((f) => Math.round(max * f)))];
    const grid = ticks.map((v) => `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" stroke="#e4e4e7"/><text x="${pl - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('');
    const short = (name) => { const m = name.match(/(\d+)\s*$/); return m ? `Sprint ${m[1]}` : name.slice(0, 12); };
    const bars = sprints.map((s, k) => {
      const cx = x0 + band * k + band / 2;
      const c = s.committed, d = s.done;
      return `<g><title>${esc(s.name)}: ${d} of ${c} committed points completed</title>
        <rect x="${cx - bw - 2}" y="${y(c)}" width="${bw}" height="${y(0) - y(c)}" rx="4" fill="#d4d4d8"/>
        <rect x="${cx + 2}" y="${y(d)}" width="${bw}" height="${y(0) - y(d)}" rx="4" fill="#02e0c0"/>
        <text x="${cx}" y="${H - 8}" text-anchor="middle">${esc(short(s.name))}</text></g>`;
    }).join('');
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Velocity chart">${grid}${bars}</svg>`;
  }

  // Points/issue counts for a sprint, scoped to the selected team.
  function sprintStats(x) {
    if (x.status === 'completed' && x.report) {
      if (ui.team === 'all') {
        const r = x.report;
        return { committed: x.committedPoints || r.donePoints + r.openPoints, done: r.donePoints, total: r.donePoints + r.openPoints, doneN: r.doneCount, totalN: r.doneCount + r.openCount, known: true };
      }
      const b = x.report.byTeam && x.report.byTeam[ui.team];
      if (!x.report.byTeam) return { known: false };
      if (!b) return { committed: 0, done: 0, total: 0, doneN: 0, totalN: 0, known: true };
      return { committed: b.committed != null ? b.committed : b.donePoints + b.openPoints, done: b.donePoints, total: b.donePoints + b.openPoints, doneN: b.doneCount, totalN: b.doneCount + b.openCount, known: true };
    }
    const issues = state.issues.filter((i) => i.sprintId === x.id && matchesTeam(i));
    const done = issues.filter(isDone);
    return { done: pts(done), total: pts(issues), doneN: done.length, totalN: issues.length, known: true };
  }

  function renderSprints() {
    const all = projSprints();
    const s = activeSprint();
    const completedAll = all.filter((x) => x.status === 'completed' && x.report).sort((a, b) => (a.completedAt || '').localeCompare(b.completedAt || '') || a.createdAt - b.createdAt);
    const completed = completedAll.map((x) => ({ name: x.name, ...sprintStats(x) })).filter((x) => x.known);
    let active;
    if (s) {
      const issues = projIssues().filter((i) => i.sprintId === s.id && matchesTeam(i));
      const done = issues.filter(isDone);
      active = `<div class="panel">
        <div class="panel-head"><div><h2>Burndown</h2><div class="sub">${esc(s.name)}${ui.team !== 'all' ? ` · ${esc(teamLabel())}` : ''} · remaining story points vs. the ideal line</div></div></div>
        <div class="stats">
          <div class="stat"><b>${pts(issues)}</b><span>Points in sprint</span></div>
          <div class="stat"><b>${pts(done)}</b><span>Points done</span></div>
          <div class="stat"><b>${done.length}/${issues.length}</b><span>Issues done</span></div>
          <div class="stat"><b>${Math.max(0, daysBetween(today(), s.endDate))}</b><span>Days left</span></div>
        </div>
        ${pts(issues) ? burndownSvg(s, issues) : '<p class="muted">Estimate issues with story points to see a burndown.</p>'}
        <div class="legend"><span><i style="background:#005050"></i>Remaining</span><span><i class="dash"></i>Ideal</span></div>
      </div>`;
    } else {
      active = `<div class="panel"><div class="panel-head"><div><h2>Burndown</h2><div class="sub">Start a sprint to see its burndown.</div></div></div>${emptyState('No active sprint', 'Pick a planned sprint in the backlog and start it.', '<a class="btn primary" href="#/backlog">Go to backlog</a>')}</div>`;
    }
    const avg = completed.length ? Math.round(completed.reduce((a, x) => a + x.done, 0) / completed.length) : 0;
    const velocity = completed.length
      ? `<div class="panel"><div class="panel-head"><div><h2>Velocity</h2><div class="sub">${ui.team !== 'all' ? `${esc(teamLabel())} · ` : ''}committed vs. completed points, last ${plural(Math.min(8, completed.length), 'sprint')}</div></div><div class="kpi"><b>${avg}</b><span>avg pts / sprint</span></div></div>
          ${velocitySvg(completed.slice(-8))}
          <div class="legend"><span><i style="background:#d4d4d8"></i>Committed</span><span><i style="background:#02e0c0"></i>Completed</span></div></div>`
      : `<div class="panel"><div class="panel-head"><div><h2>Velocity</h2><div class="sub">${completedAll.length ? 'No per-team history yet — it’s recorded from the next sprint you complete.' : 'Complete a sprint to start tracking velocity.'}</div></div></div></div>`;

    const order = { active: 0, planned: 1, completed: 2 };
    const rows = [...all].sort((a, b) => order[a.status] - order[b.status] || b.createdAt - a.createdAt).map((x) => {
      const st = sprintStats(x);
      const doneP = st.known ? st.done : '–', totalP = st.known ? st.total : '–', doneN = st.known ? st.doneN : '–', totalN = st.known ? st.totalN : '–';
      const pct = st.known && st.total ? Math.round((st.done / st.total) * 100) : 0;
      return `<tr>
        <td><strong>${esc(x.name)}</strong>${x.goal ? `<div class="muted small">${esc(x.goal)}</div>` : ''}</td>
        <td><span class="badge ${x.status}">${x.status}</span></td>
        <td class="small nowrap">${x.startDate ? `${fmtDate(x.startDate)} – ${fmtDate(x.endDate)}` : '<span class="muted">Not started</span>'}</td>
        <td class="small">${doneN}/${totalN}</td>
        <td class="small nowrap"><span class="mini-progress"><i style="width:${pct}%"></i></span>${doneP}/${totalP} pts</td>
        <td class="right">${x.status === 'completed' ? '' : `<button class="icon-btn" data-action="editSprint" data-id="${x.id}" aria-label="Edit ${esc(x.name)}">${ICONS.edit}</button>`}</td>
      </tr>`;
    }).join('');

    return pageHeader(currentTeam() ? `${esc(currentTeam().name)} sprints` : 'Sprints', { actions: '<button class="btn" data-action="newSprint">Create sprint</button>' }) +
      teamBar(projIssues().filter((i) => i.sprintId && (getSprint(i.sprintId) || {}).status === 'active')) +
      `<div class="reports">${active}${velocity}</div>
      <div class="panel"><div class="panel-head"><div><h2>All sprints</h2><div class="sub">${plural(all.length, 'sprint')} in ${esc(project().name)}</div></div></div>
        ${all.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Sprint</th><th>Status</th><th>Dates</th><th>Issues done</th><th>Points</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="muted">No sprints yet.</p>'}
      </div>`;
  }

  // ---------- Settings ----------
  function renderSettings() {
    const p = project();
    const n = p.columns.length;
    const colRows = p.columns.map((c, k) => `<div class="col-row">
      <span class="col-dot ${colCat(p, k)}"></span>
      <input class="input" value="${esc(c.name)}" data-col-rename="${c.id}" aria-label="Column ${k + 1} name" maxlength="40">
      ${k === n - 1 ? '<span class="badge completed">Done</span>' : ''}
      <button class="icon-btn" data-action="moveCol" data-id="${c.id}" data-dir="-1" ${k === 0 ? 'disabled' : ''} aria-label="Move ${esc(c.name)} left">${ICONS.up}</button>
      <button class="icon-btn" data-action="moveCol" data-id="${c.id}" data-dir="1" ${k === n - 1 ? 'disabled' : ''} aria-label="Move ${esc(c.name)} right">${ICONS.down}</button>
      <button class="icon-btn danger" data-action="deleteCol" data-id="${c.id}" ${n <= 2 ? 'disabled' : ''} aria-label="Delete ${esc(c.name)}">${ICONS.trash}</button>
    </div>`).join('');
    return pageHeader('Settings') + `<div class="settings">
      <form class="panel" data-submit="saveProject">
        <div><h2>Project</h2><div class="sub">Issue keys are built from the project key, e.g. ${esc(p.key)}-12.</div></div>
        <div class="form-row">
          <label class="field"><span>Name</span><input class="input" name="name" value="${esc(p.name)}" required maxlength="60"></label>
          <label class="field"><span>Key</span><input class="input upper" name="key" value="${esc(p.key)}" required pattern="[A-Za-z][A-Za-z0-9]{1,9}" title="2–10 letters or digits, starting with a letter"></label>
        </div>
        <div><button class="btn primary">Save project</button></div>
      </form>
      <div class="panel">
        <div><h2>Board columns</h2><div class="sub">Work flows top to bottom here, left to right on the board. The last column counts as <b>Done</b>.</div></div>
        <div class="col-list">${colRows}</div>
        <form class="col-row" data-submit="addCol"><span class="col-dot"></span><input class="input" name="name" placeholder="New column name" required maxlength="40" aria-label="New column name"><button class="btn">Add column</button></form>
      </div>
      <div class="panel">
        <div class="panel-head"><div><h2>Teams</h2><div class="sub">Each team gets its own board — like the <b>barack</b> / <b>citrom</b> labels in Jira. Teams are shared by all projects.</div></div><button class="btn primary sm" data-action="newTeam">${ICONS.plus}New team</button></div>
        ${state.teams.length ? `<div class="team-list">${state.teams.map((t, k) => {
          const n = state.issues.filter((i) => i.teamId === t.id).length;
          return `<div class="team-row" ${teamStyle(t)}>
            <span class="team-swatch"></span>
            <div class="team-row-main"><strong>${esc(t.name)}</strong><span class="muted small">${plural(n, 'issue')}</span></div>
            <a class="btn sm" href="#/board?team=${t.id}">Open board</a>
            <button class="icon-btn" data-action="moveTeam" data-id="${t.id}" data-dir="-1" ${k === 0 ? 'disabled' : ''} aria-label="Move ${esc(t.name)} up">${ICONS.up}</button>
            <button class="icon-btn" data-action="moveTeam" data-id="${t.id}" data-dir="1" ${k === state.teams.length - 1 ? 'disabled' : ''} aria-label="Move ${esc(t.name)} down">${ICONS.down}</button>
            <button class="icon-btn" data-action="editTeam" data-id="${t.id}" aria-label="Edit ${esc(t.name)}">${ICONS.edit}</button>
            <button class="icon-btn danger" data-action="deleteTeam" data-id="${t.id}" aria-label="Delete ${esc(t.name)}">${ICONS.trash}</button>
          </div>`;
        }).join('')}</div>` : '<p class="muted" style="margin:0">No teams yet. Create one to get a board per team.</p>'}
      </div>
      <form class="panel" data-submit="saveMe">
        <div><h2>You</h2><div class="sub">Used for “Only my issues” and as the author of your comments.</div></div>
        <div class="col-row"><input class="input" name="me" value="${esc(state.me || '')}" placeholder="Your name" maxlength="60" list="people-list-settings" aria-label="Your name"><button class="btn">Save</button></div>
        <datalist id="people-list-settings">${people().map((x) => `<option value="${esc(x)}">`).join('')}</datalist>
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
        <div class="btn-row"><span title="${state.projects.length <= 1 ? 'You need at least one project' : ''}"><button class="btn danger" data-action="deleteProject" ${state.projects.length <= 1 ? 'disabled' : ''}>Delete project</button></span></div>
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
    const boardScroll = $('.board') ? $('.board').scrollLeft : 0;

    $('#sidebar').innerHTML = renderSidebar();
    const r = route();
    main.innerHTML = ROUTES[r]();
    document.title = `${r[0].toUpperCase() + r.slice(1)} · ${project().name} · Polyra`;

    main.scrollTop = scroll;
    if ($('.board')) $('.board').scrollLeft = boardScroll;
    if (focusId) {
      const el = document.getElementById(focusId);
      if (el) { el.focus({ preventScroll: true }); if (sel) try { el.setSelectionRange(sel[0], sel[1]); } catch (e) { /* ignore */ } }
    }
  }

  // ---------- Modals ----------
  let modalOnClose = null;
  let confirmCb = null;
  let confirmCancelCb = null;
  let lastFocus = null;

  function openModal(html, { wide = false, onClose } = {}) {
    if (!$('#modal-root').innerHTML) lastFocus = document.activeElement;
    $('#modal-root').innerHTML = `<div class="overlay" data-overlay><div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">${html}</div></div>`;
    modalOnClose = onClose || null;
    const first = $('#modal-root [autofocus]') || $('#modal-root input:not([type=hidden]), #modal-root textarea, #modal-root select');
    if (first) first.focus();
  }
  function closeModal({ silent = false } = {}) {
    if (!$('#modal-root').innerHTML) return;
    // Commit any pending edit in the focused field before closing.
    const ae = document.activeElement;
    if (ae && $('#modal-root').contains(ae) && ae.dataset.field) ae.dispatchEvent(new Event('change', { bubbles: true }));
    $('#modal-root').innerHTML = '';
    ui.openIssue = null;
    confirmCb = null;
    const cb = modalOnClose; modalOnClose = null;
    const prevFocus = lastFocus; lastFocus = null;
    if (cb && !silent) cb();
    // Only restore focus if the callback didn't open another dialog.
    if (!$('#modal-root').innerHTML && prevFocus && document.contains(prevFocus)) prevFocus.focus({ preventScroll: true });
    else if ($("#modal-root").innerHTML) lastFocus = prevFocus || lastFocus;
  }
  const modalHead = (title) => `<div class="modal-head"><h2>${title}</h2><button class="icon-btn" data-action="closeModal" aria-label="Close">${ICONS.close}</button></div>`;

  function confirmDialog({ title, message, ok = 'Confirm', danger = false, onOk, onCancel }) {
    openModal(`${modalHead(esc(title))}<div class="modal-body"><p class="confirm-text">${message}</p></div>
      <div class="modal-foot"><button class="btn subtle" data-action="closeModal">Cancel</button><button class="btn ${danger ? 'danger' : 'primary'}" data-action="confirmOk" autofocus>${esc(ok)}</button></div>`,
    { onClose: onCancel });
    confirmCb = onOk;
  }

  function sprintOptions(selected) {
    const list = [activeSprint(), ...plannedSprints()].filter(Boolean);
    return `<option value="" ${!selected ? 'selected' : ''}>Backlog</option>` +
      list.map((s) => `<option value="${s.id}" ${s.id === selected ? 'selected' : ''}>${esc(s.name)}${s.status === 'active' ? ' (active)' : ''}</option>`).join('');
  }

  const teamOptions = (sel) => `<option value="" ${!sel ? 'selected' : ''}>No team</option>` + state.teams.map((t) => `<option value="${t.id}" ${t.id === sel ? 'selected' : ''}>${esc(t.name)}</option>`).join('');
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
          <label class="field"><span>Summary <i class="req">*</i></span><input class="input" name="title" required maxlength="200" autofocus placeholder="What needs to be done?"></label>
          <label class="field"><span>Description</span><textarea class="input autogrow" name="description" rows="3" placeholder="Add more detail…"></textarea></label>
          <div class="form-row">
            <label class="field"><span>Assignee</span><input class="input" name="assignee" list="people-list" placeholder="Unassigned" autocomplete="off"></label>
            <label class="field"><span>Story points</span><input class="input" name="points" type="number" min="0" max="999" step="0.5" placeholder="–"></label>
          </div>
          <div class="form-row">
            <label class="field"><span>Sprint</span><select class="input" name="sprintId">${sprintOptions(sprintId)}</select></label>
            <label class="field"><span>Status</span><select class="input" name="status">${p.columns.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label>
          </div>
          <div class="form-row">
            <label class="field"><span>Team</span><select class="input" name="teamId">${teamOptions(currentTeam() ? currentTeam().id : '')}</select></label>
            <label class="field"><span>Labels</span><input class="input" name="labels" placeholder="Comma separated" autocomplete="off"></label>
          </div>
          <datalist id="people-list">${people().map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
        </div>
        <div class="modal-foot"><span class="muted small foot-hint"><kbd>${isMac ? '⌘' : 'Ctrl'}</kbd> <kbd>Enter</kbd> to create</span><button type="button" class="btn subtle" data-action="closeModal">Cancel</button><button class="btn primary">Create</button></div>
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
      ? `<option value="${sprint.id}" selected disabled>${esc(sprint.name)} (completed)</option>${sprintOptions(null).replace(' selected', '')}`
      : sprintOptions(i.sprintId);
    const comments = (i.comments || []).map((c) => `<div class="comment">${avatar(c.author, 32)}<div class="bubble"><div class="who"><b>${esc(c.author || 'Someone')}</b><span title="${esc(fmtDateTime(c.at))}">${relTime(c.at)}</span><button class="link-btn" data-action="deleteComment" data-id="${c.id}">Delete</button></div><div class="text">${esc(c.body)}</div></div></div>`).join('');
    const html = `<div class="modal-head issue-head">${typeIcon(i.type)}<span class="ikey">${esc(issueKey(i))}</span>${sprint ? `<span class="muted small">· ${esc(sprint.name)}</span>` : '<span class="muted small">· Backlog</span>'}${teamChip(teamOf(i))}<span class="spacer"></span>
        <button class="icon-btn danger" data-action="deleteIssue" data-id="${i.id}" title="Delete issue" aria-label="Delete issue">${ICONS.trash}</button>
        <button class="icon-btn" data-action="closeModal" aria-label="Close">${ICONS.close}</button></div>
      <div class="issue-detail">
        <div class="main-col">
          <textarea class="title-input autogrow" data-field="title" rows="1" aria-label="Summary" maxlength="200">${esc(i.title)}</textarea>
          <label class="field desc"><span>Description</span><textarea class="input autogrow" data-field="description" rows="4" placeholder="Add a description…">${esc(i.description)}</textarea></label>
          <div class="comments">
            <h3>Comments ${i.comments && i.comments.length ? `<span class="count-pill">${i.comments.length}</span>` : ''}</h3>
            <form class="comment-form" data-submit="addComment">${avatar(state.me || 'You', 32)}<div class="comment-input"><textarea class="input autogrow" name="body" rows="2" placeholder="Add a comment…" required></textarea><div class="comment-actions"><span class="muted small"><kbd>${isMac ? '⌘' : 'Ctrl'}</kbd> <kbd>Enter</kbd> to send</span><button class="btn primary sm">Comment</button></div></div></form>
            ${comments}
          </div>
        </div>
        <aside class="side-col">
          <label class="field"><span>Team</span><select class="input team-field" data-field="teamId" ${teamStyle(teamOf(i))}>${teamOptions(i.teamId)}<option value="__new">+ New team…</option></select></label>
          <label class="field"><span>Status</span><select class="input status-field ${statusCat(i)}" data-field="status">${p.columns.map((c) => `<option value="${c.id}" ${c.id === i.status ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
          <label class="field"><span>Assignee</span><div class="with-avatar">${avatar(i.assignee, 22)}<input class="input" data-field="assignee" list="people-list" value="${esc(i.assignee)}" placeholder="Unassigned" autocomplete="off"></div></label>
          ${state.me && i.assignee !== state.me ? `<button class="link-btn assign-me" data-action="assignMe">Assign to me</button>` : ''}
          <div class="form-row tight">
            <label class="field"><span>Type</span><select class="input" data-field="type">${opts(TYPES, i.type)}</select></label>
            <label class="field"><span>Priority</span><select class="input" data-field="priority">${opts(PRIORITIES, i.priority)}</select></label>
          </div>
          <div class="form-row tight">
            <label class="field"><span>Story points</span><input class="input" type="number" min="0" max="999" step="0.5" data-field="points" value="${i.points ?? ''}" placeholder="–"></label>
            <label class="field"><span>Sprint</span><select class="input" data-field="sprintId">${sprintSel}</select></label>
          </div>
          <label class="field"><span>Labels</span><input class="input" data-field="labels" value="${esc((i.labels || []).join(', '))}" placeholder="Comma separated" autocomplete="off"></label>
          <datalist id="people-list">${people().map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
          <div class="meta"><span>Created ${fmtDateTime(i.createdAt)}</span><span>Updated ${relTime(i.updatedAt)}</span>${i.resolvedAt ? `<span>Resolved ${fmtDateTime(i.resolvedAt)}</span>` : ''}</div>
        </aside>
      </div>`;
    if (fresh || !$('#modal-root .issue-detail')) {
      openModal(html, { wide: true });
      ui.openIssue = i.id;
      const t = $('#modal-root .title-input'); if (t) t.blur();
      const close = $('#modal-root [data-action=closeModal]'); if (close) close.focus();
    } else {
      $('#modal-root .modal').innerHTML = html;
    }
    $$('#modal-root .autogrow').forEach(autogrow);
  }
  function autogrow(el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px`; }

  function updateIssueField(id, field, value) {
    const i = getIssue(id);
    if (!i) return;
    switch (field) {
      case 'title': {
        const v = value.replace(/\s+/g, ' ').trim();
        if (!v) { toast('Summary can’t be empty'); renderIssueModal(); return; }
        if (v === i.title) return;
        i.title = v; break;
      }
      case 'points': {
        const n = value === '' ? null : Number(value);
        i.points = n == null || Number.isNaN(n) ? null : Math.min(999, Math.max(0, n));
        break;
      }
      case 'labels': i.labels = parseLabels(value); break;
      case 'status': setStatus(i, value); break;
      case 'sprintId': i.sprintId = value || null; break;
      case 'teamId':
        if (value === '__new') { openTeamForm(null, { assignTo: i.id }); return; }
        i.teamId = value || null; break;
      case 'assignee': i.assignee = value.trim(); break;
      default:
        if (i[field] === value) return;
        i[field] = value;
    }
    i.updatedAt = Date.now();
    commit();
    if (['status', 'type', 'sprintId', 'assignee', 'points', 'teamId'].includes(field)) renderIssueModal();
  }
  const parseLabels = (v) => [...new Set(String(v).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean))].slice(0, 10);

  function openSprintForm(s, mode) {
    const start = s.startDate || today();
    const end = s.endDate || addDays(start, 14);
    const issues = state.issues.filter((i) => i.sprintId === s.id);
    const durations = [[7, '1 week'], [14, '2 weeks'], [21, '3 weeks'], [28, '4 weeks']];
    const curDur = daysBetween(start, end);
    const showDates = mode === 'start' || s.status === 'active';
    openModal(`${modalHead(mode === 'start' ? `Start ${esc(s.name)}` : `Edit ${esc(s.name)}`)}
      <form data-submit="saveSprint" data-id="${s.id}" data-mode="${mode}">
        <div class="modal-body form-grid">
          ${mode === 'start' ? `<div class="callout">${plural(issues.length, 'issue')} · <b>${pts(issues)} story points</b> will be committed to this sprint.</div>` : ''}
          <label class="field"><span>Sprint name <i class="req">*</i></span><input class="input" name="name" value="${esc(s.name)}" required maxlength="60"></label>
          ${showDates ? `<label class="field"><span>Duration</span><select class="input" name="duration" data-change="sprintDuration">${durations.map(([d, l]) => `<option value="${d}" ${d === curDur ? 'selected' : ''}>${l}</option>`).join('')}<option value="custom" ${durations.some(([d]) => d === curDur) ? '' : 'selected'}>Custom</option></select></label>
          <div class="form-row">
            <label class="field"><span>Start date</span><input class="input" type="date" name="startDate" value="${start}" required data-change="sprintDuration"></label>
            <label class="field"><span>End date</span><input class="input" type="date" name="endDate" value="${end}" required data-change="sprintEnd"></label>
          </div>` : ''}
          <label class="field"><span>Sprint goal</span><textarea class="input autogrow" name="goal" rows="2" placeholder="What should this sprint achieve?">${esc(s.goal)}</textarea></label>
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
          <div class="stats two">
            <div class="stat good"><b>${done.length}</b><span>Completed · ${pts(done)} pts</span></div>
            <div class="stat"><b>${open.length}</b><span>Open · ${pts(open)} pts</span></div>
          </div>
          ${open.length ? `<label class="field"><span>Move ${plural(open.length, 'open issue')} to</span>
            <select class="input" name="dest">
              ${planned.map((p, k) => `<option value="${p.id}" ${k === 0 ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
              <option value="__new">New sprint</option>
              <option value="">Backlog</option>
            </select></label>` : '<div class="callout good">All issues are done — nice work! 🎉</div>'}
        </div>
        <div class="modal-foot"><button type="button" class="btn subtle" data-action="closeModal">Cancel</button><button class="btn dark">Complete sprint</button></div>
      </form>`);
  }

  function openTeamForm(team, { assignTo = null } = {}) {
    const used = new Set(state.teams.map((t) => t.color));
    const color = team ? team.color : TEAM_COLORS.find((c) => !used.has(c)) || TEAM_COLORS[state.teams.length % TEAM_COLORS.length];
    openModal(`${modalHead(team ? `Edit team ${esc(team.name)}` : 'Create team')}
      <form data-submit="saveTeam" data-id="${team ? team.id : ''}" data-assign="${assignTo || ''}"><div class="modal-body form-grid">
        <label class="field"><span>Team name <i class="req">*</i></span><input class="input" name="name" required maxlength="30" autofocus value="${team ? esc(team.name) : ''}" placeholder="e.g. Barack"></label>
        <div class="field"><span>Color</span><div class="swatches" role="radiogroup" aria-label="Team color">
          ${TEAM_COLORS.map((c) => `<label class="swatch" style="--c:${c}"><input type="radio" name="color" value="${c}" ${c === color ? 'checked' : ''} aria-label="${c}"><span></span></label>`).join('')}
        </div></div>
        ${team ? '' : '<p class="muted small" style="margin:0">Each team gets its own board. Assign issues to a team from the issue, or drag cards between swimlanes on the all-teams board.</p>'}
      </div>
      <div class="modal-foot"><button type="button" class="btn subtle" data-action="closeModal">Cancel</button><button class="btn primary">${team ? 'Save' : 'Create team'}</button></div></form>`,
    { onClose: assignTo ? () => openIssue(assignTo) : null });
  }

  function openNewProject() {
    openModal(`${modalHead('New project')}
      <form data-submit="newProject"><div class="modal-body form-grid">
        <label class="field"><span>Name <i class="req">*</i></span><input class="input" name="name" required maxlength="60" autofocus placeholder="e.g. Mobile App" data-input="suggestKey"></label>
        <label class="field"><span>Key <i class="req">*</i></span><input class="input upper" name="key" required pattern="[A-Za-z][A-Za-z0-9]{1,9}" title="2–10 letters or digits, starting with a letter" placeholder="e.g. MOB"><small class="muted">Used as the prefix for issue keys, like MOB-1.</small></label>
      </div>
      <div class="modal-foot"><button type="button" class="btn subtle" data-action="closeModal">Cancel</button><button class="btn primary">Create project</button></div></form>`,
    { onClose: render });
  }

  function openShortcuts() {
    const k = (...keys) => keys.map((x) => `<kbd>${x}</kbd>`).join(' ');
    const rows = [
      [k('C'), 'Create an issue'],
      [k('/'), 'Search issues'],
      [k('G', 'B'), 'Go to backlog'],
      [k('G', 'A'), 'Go to board'],
      [k('G', 'S'), 'Go to sprints'],
      [k(isMac ? '⌘' : 'Ctrl', 'Enter'), 'Submit a form or comment'],
      [k('Esc'), 'Close dialog'],
      [k('?'), 'Show this help'],
    ];
    openModal(`${modalHead('Keyboard shortcuts')}<div class="modal-body"><table class="shortcuts">${rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>
      <p class="muted small" style="margin:14px 0 0">Tip: on touch screens, press and hold a card to drag it.</p></div>`);
  }

  // ---------- Toast ----------
  function toast(msg, { action, onAction } = {}) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    el.innerHTML = `<span>${esc(msg)}</span>${action ? `<button class="toast-btn">${esc(action)}</button>` : ''}`;
    if (action) el.querySelector('button').addEventListener('click', () => { el.remove(); onAction(); });
    const root = $('#toast-root');
    while (root.children.length >= 3) root.firstChild.remove();
    root.appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 200); }, action ? 6000 : 2600);
  }

  // ---------- Actions ----------
  const actions = {
    selectTeam: (el) => selectTeam(el.dataset.team),
    newTeam: () => openTeamForm(null),
    editTeam: (el) => openTeamForm(getTeam(el.dataset.id)),
    deleteTeam: (el) => {
      const t = getTeam(el.dataset.id);
      const n = state.issues.filter((i) => i.teamId === t.id).length;
      confirmDialog({
        title: `Delete team ${t.name}?`, ok: 'Delete team', danger: true,
        message: n ? `${plural(n, 'issue')} will no longer belong to a team. The issues themselves are kept.` : 'No issues belong to this team.',
        onOk: () => {
          state.issues.forEach((i) => { if (i.teamId === t.id) i.teamId = null; });
          state.teams = state.teams.filter((x) => x.id !== t.id);
          if (ui.team === t.id) { ui.team = 'all'; savePrefs(); }
          commit(); toast(`Team ${t.name} deleted`);
        },
      });
    },
    moveTeam: (el) => {
      const k = state.teams.findIndex((t) => t.id === el.dataset.id);
      const j = k + Number(el.dataset.dir);
      if (j < 0 || j >= state.teams.length) return;
      [state.teams[k], state.teams[j]] = [state.teams[j], state.teams[k]];
      commit();
    },
    createIssue: () => openCreateIssue(),
    openIssue: (el) => openIssue(el.dataset.id),
    closeModal: () => closeModal(),
    showShortcuts: () => openShortcuts(),
    confirmOk: () => { const cb = confirmCb; confirmCb = null; closeModal({ silent: true }); if (cb) cb(); },
    toggleAssignee: (el) => { const n = el.dataset.name; ui.assignees.has(n) ? ui.assignees.delete(n) : ui.assignees.add(n); render(); },
    toggleMine: () => { ui.mine = !ui.mine; render(); },
    clearFilters: () => { ui.search = ''; ui.assignees.clear(); ui.type = ''; ui.mine = false; render(); },
    toggleCollapse: (el) => { const id = el.dataset.id; ui.collapsed.has(id) ? ui.collapsed.delete(id) : ui.collapsed.add(id); render(); },
    startInline: (el) => {
      ui.creating = el.dataset.key;
      render();
      const input = document.getElementById(`ic-${ui.creating}`);
      if (input) input.focus();
    },
    cancelInline: () => { ui.creating = null; render(); },
    assignMe: () => updateIssueField(ui.openIssue, 'assignee', state.me),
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
        title: `Delete ${issueKey(i)}?`, ok: 'Delete issue', danger: true,
        message: `“${esc(i.title)}” will be deleted along with its comments.`,
        onOk: () => {
          const idx = state.issues.indexOf(i);
          state.issues.splice(idx, 1);
          commit();
          toast(`${issueKey(i)} deleted`, {
            action: 'Undo',
            onAction: () => { state.issues.splice(Math.min(idx, state.issues.length), 0, i); commit(); toast(`${issueKey(i)} restored`); },
          });
        },
        onCancel: () => openIssue(i.id),
      });
    },
    deleteComment: (el) => {
      const i = getIssue(ui.openIssue);
      const idx = i.comments.findIndex((c) => c.id === el.dataset.id);
      const [removed] = i.comments.splice(idx, 1);
      commit(); renderIssueModal();
      toast('Comment deleted', {
        action: 'Undo',
        onAction: () => { const cur = getIssue(i.id); if (!cur) return; cur.comments.splice(idx, 0, removed); commit(); if (ui.openIssue === i.id) renderIssueModal(); },
      });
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
      toast('Backup downloaded');
    },
    importData: () => $('#import-file').click(),
    resetDemo: () => confirmDialog({
      title: 'Reset to demo data?', ok: 'Reset', danger: true,
      message: 'All projects, sprints and issues in this browser will be replaced with the demo project. Export a backup first if you want to keep them.',
      onOk: () => { state = seed(); Object.assign(ui, { search: '', type: '', mine: false, creating: null, team: 'all' }); savePrefs(); ui.assignees.clear(); commit(); toast('Demo data restored'); },
    }),
    deleteProject: () => {
      const p = project();
      if (state.projects.length <= 1) return;
      confirmDialog({
        title: `Delete ${p.name}?`, ok: 'Delete project', danger: true,
        message: 'All of its sprints and issues will be permanently deleted. This can’t be undone.',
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
    saveTeam: (form, fd) => {
      const name = String(fd.get('name')).trim().replace(/\s+/g, ' ');
      if (!name) return;
      const id = form.dataset.id;
      if (state.teams.some((t) => t.id !== id && t.name.toLowerCase() === name.toLowerCase())) { toast(`There’s already a team called ${name}`); return; }
      const color = fd.get('color') || TEAM_COLORS[0];
      const assignTo = form.dataset.assign;
      let team = getTeam(id);
      if (team) { team.name = name; team.color = color; }
      else {
        team = { id: uid(), name, color, createdAt: Date.now() };
        state.teams.push(team);
        if (!assignTo) { ui.team = team.id; savePrefs(); }
      }
      if (assignTo && getIssue(assignTo)) { getIssue(assignTo).teamId = team.id; getIssue(assignTo).updatedAt = Date.now(); }
      closeModal({ silent: true }); commit();
      toast(id ? 'Team saved' : `Team ${name} created`);
      if (assignTo) openIssue(assignTo);
    },
    createIssue: (form, fd) => {
      const title = String(fd.get('title')).trim();
      if (!title) return;
      const pointsRaw = String(fd.get('points'));
      const i = createIssue({
        title, type: fd.get('type'), priority: fd.get('priority'), description: String(fd.get('description')),
        assignee: String(fd.get('assignee')).trim(), points: pointsRaw === '' ? null : Math.max(0, Number(pointsRaw)),
        sprintId: fd.get('sprintId') || null, status: fd.get('status'), labels: parseLabels(fd.get('labels')),
        teamId: fd.get('teamId') || null,
      });
      closeModal({ silent: true }); commit();
      toast(`${issueKey(i)} created`, { action: 'View', onAction: () => openIssue(i.id) });
    },
    inlineCreate: (form, fd) => {
      const title = String(fd.get('title')).trim();
      if (!title) return;
      const i = createIssue({ title, type: fd.get('type'), sprintId: form.dataset.sprint || null, teamId: currentTeam() ? currentTeam().id : null });
      commit(); toast(`${issueKey(i)} created`);
      const input = document.getElementById(`ic-${ui.creating}`);
      if (input) { input.value = ''; input.focus(); }
    },
    addComment: (form, fd) => {
      const body = String(fd.get('body')).trim();
      if (!body) return;
      const i = getIssue(ui.openIssue);
      i.comments = i.comments || [];
      i.comments.unshift({ id: uid(), author: state.me || 'You', body, at: Date.now() });
      i.updatedAt = Date.now();
      commit(); renderIssueModal();
    },
    saveSprint: (form, fd) => {
      const s = getSprint(form.dataset.id);
      if (fd.has('startDate')) {
        const start = fd.get('startDate'), end = fd.get('endDate');
        if (!start || !end || end <= start) { toast('End date must be after the start date'); return; }
        s.startDate = start; s.endDate = end;
      }
      s.name = String(fd.get('name')).trim() || s.name;
      s.goal = String(fd.get('goal')).trim();
      if (form.dataset.mode === 'start') {
        if (activeSprint()) { toast('Another sprint is already active'); return; }
        s.status = 'active';
        s.committedPoints = pts(state.issues.filter((i) => i.sprintId === s.id));
        s.committedByTeam = teamPoints(state.issues.filter((i) => i.sprintId === s.id));
        closeModal({ silent: true }); persist(); toast(`${s.name} started`);
        if (route() === 'board') render(); else location.hash = '#/board';
        return;
      }
      closeModal({ silent: true }); commit(); toast('Sprint saved');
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
      const byTeam = {};
      const slot = (i) => { const k = i.teamId || 'none'; return (byTeam[k] = byTeam[k] || { doneCount: 0, donePoints: 0, openCount: 0, openPoints: 0, committed: s.committedByTeam ? (s.committedByTeam[k] || 0) : null }); };
      done.forEach((i) => { const b = slot(i); b.doneCount++; b.donePoints += Number(i.points) || 0; });
      open.forEach((i) => { const b = slot(i); b.openCount++; b.openPoints += Number(i.points) || 0; });
      Object.keys(s.committedByTeam || {}).forEach((k) => { if (!byTeam[k]) byTeam[k] = { doneCount: 0, donePoints: 0, openCount: 0, openPoints: 0, committed: s.committedByTeam[k] }; });
      s.report = { doneCount: done.length, donePoints: pts(done), openCount: open.length, openPoints: pts(open), byTeam };
      closeModal({ silent: true }); persist(); toast(`${s.name} completed`);
      if (route() === 'sprints') render(); else location.hash = '#/sprints';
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
    saveMe: (form, fd) => { state.me = String(fd.get('me')).trim(); if (!state.me) ui.mine = false; commit(); toast('Saved'); },
    newProject: (form, fd) => {
      const key = String(fd.get('key')).trim().toUpperCase();
      if (state.projects.some((x) => x.key === key)) { toast(`Key ${key} is already used`); return; }
      const p = newProject(String(fd.get('name')).trim(), key);
      state.projects.push(p);
      state.currentProjectId = p.id;
      ui.assignees.clear(); ui.creating = null;
      closeModal({ silent: true }); persist(); toast(`Project ${p.name} created`);
      if (route() === 'backlog') render(); else location.hash = '#/backlog';
    },
  };

  function selectTeam(key) {
    if (!validTeam(key)) key = 'all';
    ui.team = key;
    ui.assignees.clear();
    savePrefs();
    const r = route();
    history.replaceState(null, '', `#/${r}${key !== 'all' ? `?team=${key}` : ''}`);
    render();
  }
  // Support links like #/board?team=<id>
  function applyHashTeam() {
    const m = location.hash.match(/[?&]team=([^&]+)/);
    if (m && validTeam(decodeURIComponent(m[1]))) { ui.team = decodeURIComponent(m[1]); savePrefs(); }
  }

  const changes = {
    swimlanes: (el) => { ui.swimlanes = el.checked; savePrefs(); render(); },
    switchProject: (el) => {
      if (el.value === '__new') { openNewProject(); return; }
      state.currentProjectId = el.value;
      ui.assignees.clear(); ui.creating = null;
      commit();
    },
    typeFilter: (el) => { ui.type = el.value; render(); },
    rowStatus: (el) => {
      const i = getIssue(el.dataset.id);
      if (!i) return;
      setStatus(i, el.value);
      i.updatedAt = Date.now();
      commit();
    },
    sprintDuration: (el) => {
      const form = el.form;
      const d = form.elements.duration.value;
      if (d !== 'custom' && form.elements.startDate.value) form.elements.endDate.value = addDays(form.elements.startDate.value, Number(d));
    },
    sprintEnd: (el) => {
      const form = el.form;
      const d = daysBetween(form.elements.startDate.value, el.value);
      const sel = form.elements.duration;
      sel.value = [...sel.options].some((o) => o.value === String(d)) ? String(d) : 'custom';
    },
  };

  // ---------- Event wiring ----------
  let overlayDown = false;
  document.addEventListener('mousedown', (e) => { overlayDown = !!(e.target.matches && e.target.matches('[data-overlay]')); });

  document.addEventListener('click', (e) => {
    if (suppressClick) { suppressClick = false; e.preventDefault(); e.stopPropagation(); return; }
    if (e.target.matches('[data-overlay]')) { if (overlayDown) closeModal(); return; }
    const el = e.target.closest('[data-action]');
    if (!el || el.disabled) return;
    // Let native form controls inside clickable rows work without opening the issue.
    if (e.target !== el && e.target.closest('select, input, textarea') && el.contains(e.target.closest('select, input, textarea'))) return;
    const fn = actions[el.dataset.action];
    if (!fn) return;
    e.preventDefault();
    fn(el, e);
  }, true);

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
      if (c && v && v !== c.name) { c.name = v; commit(); toast('Column renamed'); } else render();
    } else if (el.id === 'import-file' && el.files[0]) {
      el.files[0].text().then((txt) => {
        const data = JSON.parse(txt);
        if (!isValidState(data)) throw new Error('invalid');
        state = migrate(data);
        if (!validTeam(ui.team)) ui.team = 'all';
        if (!state.projects.some((p) => p.id === state.currentProjectId)) state.currentProjectId = state.projects[0].id;
        commit(); toast('Data imported');
      }).catch(() => toast('That file isn’t a valid Polyra backup')).finally(() => { el.value = ''; });
    }
  });

  document.addEventListener('input', (e) => {
    const el = e.target;
    if (el.classList.contains('autogrow')) autogrow(el);
    if (el.dataset.input === 'search') { ui.search = el.value; render(); }
    if (el.dataset.input === 'suggestKey') {
      const keyEl = el.form.elements.key;
      if (!keyEl.dataset.touched) {
        const words = el.value.trim().split(/\s+/).filter(Boolean);
        let key = words.length > 1 ? words.map((w) => w[0]).join('') : (words[0] || '').slice(0, 3);
        key = key.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 6);
        keyEl.value = /^[A-Z]/.test(key) ? key : '';
      }
    }
    if (el.name === 'key' && el.form && el.form.dataset.submit === 'newProject') el.dataset.touched = '1';
  });

  let gPending = 0;
  document.addEventListener('keydown', (e) => {
    const modalOpen = !!$('#modal-root').innerHTML;
    if (e.key === 'Escape') {
      if (drag && drag.active) { cancelDrag(); return; }
      if (modalOpen) { e.preventDefault(); closeModal(); return; }
      if (e.target.closest && e.target.closest('.inline-create')) { ui.creating = null; render(); return; }
      if (e.target.id === 'search' && ui.search) { ui.search = ''; render(); return; }
    }
    // Cmd/Ctrl+Enter submits the current form.
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && e.target.form) { e.preventDefault(); e.target.form.requestSubmit(); return; }
    // Enter in the issue title commits it.
    if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('title-input')) { e.preventDefault(); e.target.blur(); return; }
    // Enter / Space on a focused row or card opens it.
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-issue-id]')) { e.preventDefault(); openIssue(e.target.dataset.issueId); return; }

    const typing = e.target.closest && e.target.closest('input, textarea, select, [contenteditable]');
    if (typing || modalOpen || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (gPending && Date.now() - gPending < 1200) {
      gPending = 0;
      const dest = { b: 'backlog', a: 'board', s: 'sprints', t: 'settings' }[k];
      if (dest) { e.preventDefault(); location.hash = `#/${dest}`; }
      return;
    }
    if (k === 'g') { gPending = Date.now(); return; }
    if (k === 'c') { e.preventDefault(); openCreateIssue(); }
    else if (e.key === '/') { const s = $('#search'); if (s) { e.preventDefault(); s.focus(); s.select(); } }
    else if (e.key === '?') { e.preventDefault(); openShortcuts(); }
  });

  // ---------- Drag and drop (pointer events: works with mouse, pen and touch) ----------
  let drag = null;
  let suppressClick = false;
  const clearDropMarks = () => $$('.drop-target, .drop-end, .drop-before').forEach((el) => el.classList.remove('drop-target', 'drop-end', 'drop-before'));
  const beforeEl = (zone, y) => $$('[data-issue-id]:not(.dragging)', zone).find((el) => { const r = el.getBoundingClientRect(); return r.height && y < r.top + r.height / 2; }) || null;

  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || drag) return;
    const el = e.target.closest('[data-issue-id]');
    if (!el || $('#modal-root').innerHTML || e.target.closest('select, input, textarea, button, a')) return;
    drag = { id: el.dataset.issueId, el, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse', active: false, zone: null, before: null };
    if (drag.touch) {
      drag.timer = setTimeout(() => { if (drag && !drag.active) { startDrag(); if (navigator.vibrate) navigator.vibrate(12); } }, 320);
      el.classList.add('press');
    }
  });

  document.addEventListener('pointermove', (e) => {
    if (!drag) return;
    drag.x = e.clientX; drag.y = e.clientY;
    if (!drag.active) {
      const dist = Math.hypot(drag.x - drag.x0, drag.y - drag.y0);
      if (drag.touch) { if (dist > 10) resetDrag(); return; }
      if (dist < 5) return;
      startDrag();
    }
    e.preventDefault();
    updateDrag();
  });
  document.addEventListener('touchmove', (e) => { if (drag && drag.active) e.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', (e) => { if (drag) e.preventDefault(); });
  document.addEventListener('pointerup', () => {
    if (!drag) return;
    if (!drag.active) { resetDrag(); return; }
    const { id, zone, before } = drag;
    suppressClick = true;
    setTimeout(() => { suppressClick = false; }, 0);
    resetDrag();
    if (zone) dropIssue(id, zone, before);
  });
  document.addEventListener('pointercancel', () => { if (drag) resetDrag(); });
  window.addEventListener('blur', () => { if (drag) resetDrag(); });

  function startDrag() {
    const { el } = drag;
    const r = el.getBoundingClientRect();
    drag.active = true;
    drag.offX = drag.x0 - r.left;
    drag.offY = drag.y0 - r.top;
    const ghost = el.cloneNode(true);
    ghost.classList.add('drag-ghost');
    ghost.classList.remove('press');
    ghost.removeAttribute('data-issue-id');
    ghost.style.width = `${r.width}px`;
    ghost.style.height = `${r.height}px`;
    document.body.appendChild(ghost);
    drag.ghost = ghost;
    el.classList.remove('press');
    el.classList.add('dragging');
    document.body.classList.add('is-dragging');
    const sel = window.getSelection(); if (sel) sel.removeAllRanges();
    updateDrag();
    autoScroll();
  }

  function updateDrag() {
    const d = drag;
    d.ghost.style.transform = `translate(${d.x - d.offX}px, ${d.y - d.offY}px) rotate(${d.el.classList.contains('card') ? 2 : 0.6}deg)`;
    const under = document.elementFromPoint(d.x, d.y);
    const zone = under && under.closest('[data-dropzone]');
    clearDropMarks();
    d.zone = zone || null;
    d.before = null;
    if (!zone) return;
    const before = beforeEl(zone, d.y);
    d.before = before ? before.dataset.issueId : null;
    zone.classList.add('drop-target');
    if (before) before.classList.add('drop-before'); else zone.classList.add('drop-end');
  }

  function autoScroll() {
    if (!drag || !drag.active) return;
    const edge = 60, speed = 14;
    const main = $('#main');
    const vScroller = main.scrollHeight > main.clientHeight + 1 ? main : document.scrollingElement;
    const vr = vScroller === main ? main.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
    let moved = false;
    if (drag.y < vr.top + edge) { vScroller.scrollTop -= speed; moved = true; }
    else if (drag.y > vr.bottom - edge) { vScroller.scrollTop += speed; moved = true; }
    const board = $('.board');
    if (board) {
      const br = board.getBoundingClientRect();
      if (drag.x < br.left + edge && board.scrollLeft > 0) { board.scrollLeft -= speed; moved = true; }
      else if (drag.x > br.right - edge) { board.scrollLeft += speed; moved = true; }
    }
    if (moved) updateDrag();
    drag.raf = requestAnimationFrame(autoScroll);
  }

  function resetDrag() {
    if (!drag) return;
    clearTimeout(drag.timer);
    cancelAnimationFrame(drag.raf);
    if (drag.ghost) drag.ghost.remove();
    drag.el.classList.remove('dragging', 'press');
    document.body.classList.remove('is-dragging');
    clearDropMarks();
    drag = null;
  }
  function cancelDrag() { suppressClick = true; setTimeout(() => { suppressClick = false; }, 0); resetDrag(); }

  function dropIssue(id, zone, beforeId) {
    const issue = getIssue(id);
    if (!issue || !document.contains(zone)) return;
    let inZone;
    let msg = '';
    if (zone.dataset.dropzone === 'list') {
      const sid = zone.dataset.sprint || null;
      if ((issue.sprintId || null) !== sid) msg = `${issueKey(issue)} moved to ${sid ? getSprint(sid).name : 'Backlog'}`;
      issue.sprintId = sid;
      inZone = (x) => x.projectId === issue.projectId && (x.sprintId || null) === sid;
    } else {
      const col = zone.dataset.col;
      if (issue.status !== col) setStatus(issue, col);
      const sid = issue.sprintId;
      if (zone.dataset.team !== undefined) {
        const tid = zone.dataset.team === 'none' ? null : zone.dataset.team;
        if ((issue.teamId || null) !== tid) { issue.teamId = tid; msg = `${issueKey(issue)} moved to ${tid ? getTeam(tid).name : 'No team'}`; }
      }
      inZone = (x) => x.projectId === issue.projectId && x.sprintId === sid && x.status === col;
    }
    reorder(issue, inZone, beforeId);
    issue.updatedAt = Date.now();
    commit();
    if (msg) toast(msg);
    const moved = $(`[data-issue-id="${id}"]`);
    if (moved) { moved.classList.add('just-dropped'); setTimeout(() => moved.classList.remove('just-dropped'), 700); }
  }

  // ---------- Boot ----------
  window.addEventListener('hashchange', () => { closeModal({ silent: true }); ui.creating = null; applyHashTeam(); render(); $('#main').scrollTop = 0; });
  applyHashTeam();
  render();
})();
