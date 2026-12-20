import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'circuitcraft-store.json');

interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
  preferences: {
    theme: 'dark' | 'light';
    reducedMotion: boolean;
    gridSnap: boolean;
    wireStyle: 'orthogonal' | 'bezier';
    showCurrentFlow: boolean;
  };
}

interface StoredProject {
  id: string;
  userId: string;
  name: string;
  description: string;
  category: string;
  circuit: {
    components: unknown[];
    wires: unknown[];
  };
  arduinoCode: string;
  webCode: {
    html: string;
    css: string;
    js: string;
  };
  updatedAt: string;
  createdAt: string;
}

interface StoreShape {
  users: StoredUser[];
  sessions: Record<string, { userId: string; createdAt: number }>;
  projects: StoredProject[];
}

function ensureStore(): StoreShape {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_PATH)) {
      const initial: StoreShape = { users: [], sessions: {}, projects: [] };
      fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
      return initial;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreShape>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      sessions: parsed.sessions && typeof parsed.sessions === 'object' ? parsed.sessions : {},
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
    };
  } catch {
    return { users: [], sessions: {}, projects: [] };
  }
}

let store: StoreShape = ensureStore();

function saveStore(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to persist store:', err);
  }
}

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, hash };
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const computed = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

function sanitizeUser(user: StoredUser) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
    preferences: user.preferences,
  };
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  const result: Record<string, string> = {};
  if (!header) return result;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    result[key] = val;
  }
  return result;
}

function getSessionToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookies = parseCookies(req);
  return cookies.cc_session || null;
}

function getAuthenticatedUser(req: Request): StoredUser | null {
  const token = getSessionToken(req);
  if (!token) return null;
  const session = store.sessions[token];
  if (!session) return null;
  const maxAgeMs = 1000 * 60 * 60 * 24 * 30;
  if (Date.now() - session.createdAt > maxAgeMs) {
    delete store.sessions[token];
    saveStore();
    return null;
  }
  return store.users.find((u) => u.id === session.userId) || null;
}

function setSessionCookie(res: Response, token: string): void {
  const isSecure = process.env.NODE_ENV === 'production' || Boolean(process.env.APP_URL?.startsWith('https://'));
  const attrs = [
    `cc_session=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    `Max-Age=${60 * 60 * 24 * 30}`,
    isSecure ? 'SameSite=None' : 'SameSite=Lax',
    ...(isSecure ? ['Secure'] : []),
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(res: Response): void {
  const isSecure = process.env.NODE_ENV === 'production' || Boolean(process.env.APP_URL?.startsWith('https://'));
  const attrs = [
    'cc_session=',
    'HttpOnly',
    'Path=/',
    'Max-Age=0',
    isSecure ? 'SameSite=None' : 'SameSite=Lax',
    ...(isSecure ? ['Secure'] : []),
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const user = getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  (req as Request & { ccUser: StoredUser }).ccUser = user;
  next();
}

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '5mb' }));

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, service: 'CircuitCraft API', persistence: 'server-json-store' });
});

// Auth endpoints
app.get('/api/auth/me', (req: Request, res: Response) => {
  const user = getAuthenticatedUser(req);
  if (!user) {
    res.json({ user: null });
    return;
  }
  res.json({ user: sanitizeUser(user) });
});

app.post('/api/auth/register', (req: Request, res: Response) => {
  const body = req.body as { name?: string; email?: string; password?: string };
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (name.length < 2 || name.length > 60) {
    res.status(400).json({ error: 'Please enter a display name (2–60 characters).' });
    return;
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    return;
  }
  if (store.users.some((u) => u.email === email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const { salt, hash } = hashPassword(password);
  const newUser: StoredUser = {
    id: crypto.randomUUID(),
    name,
    email,
    passwordSalt: salt,
    passwordHash: hash,
    createdAt: new Date().toISOString(),
    preferences: {
      theme: 'dark',
      reducedMotion: false,
      gridSnap: true,
      wireStyle: 'orthogonal',
      showCurrentFlow: true,
    },
  };

  store.users.push(newUser);
  const token = crypto.randomBytes(32).toString('hex');
  store.sessions[token] = { userId: newUser.id, createdAt: Date.now() };
  saveStore();
  setSessionCookie(res, token);
  res.status(201).json({ user: sanitizeUser(newUser), token });
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const body = req.body as { email?: string; password?: string };
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  const user = store.users.find((u) => u.email === email);
  if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const token = crypto.randomBytes(32).toString('hex');
  store.sessions[token] = { userId: user.id, createdAt: Date.now() };
  saveStore();
  setSessionCookie(res, token);
  res.json({ user: sanitizeUser(user), token });
});

app.post('/api/auth/logout', (req: Request, res: Response) => {
  const token = getSessionToken(req);
  if (token && store.sessions[token]) {
    delete store.sessions[token];
    saveStore();
  }
  clearSessionCookie(res);
  res.json({ ok: true });
});

// User preferences
app.put('/api/preferences', requireAuth, (req: Request, res: Response) => {
  const user = (req as Request & { ccUser: StoredUser }).ccUser;
  const patch = req.body as Partial<StoredUser['preferences']>;
  if (patch.theme === 'dark' || patch.theme === 'light') {
    user.preferences.theme = patch.theme;
  }
  if (typeof patch.reducedMotion === 'boolean') {
    user.preferences.reducedMotion = patch.reducedMotion;
  }
  if (typeof patch.gridSnap === 'boolean') {
    user.preferences.gridSnap = patch.gridSnap;
  }
  if (patch.wireStyle === 'orthogonal' || patch.wireStyle === 'bezier') {
    user.preferences.wireStyle = patch.wireStyle;
  }
  if (typeof patch.showCurrentFlow === 'boolean') {
    user.preferences.showCurrentFlow = patch.showCurrentFlow;
  }
  saveStore();
  res.json({ preferences: user.preferences });
});

// Projects CRUD (scoped strictly to authenticated user)
app.get('/api/projects', requireAuth, (req: Request, res: Response) => {
  const user = (req as Request & { ccUser: StoredUser }).ccUser;
  const projects = store.projects
    .filter((p) => p.userId === user.id)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  res.json({ projects });
});

app.post('/api/projects', requireAuth, (req: Request, res: Response) => {
  const user = (req as Request & { ccUser: StoredUser }).ccUser;
  const body = req.body as Partial<StoredProject>;
  const name = typeof body.name === 'string' && body.name.trim() ? body.name.trim().slice(0, 80) : 'Untitled Circuit';
  const now = new Date().toISOString();

  const project: StoredProject = {
    id: crypto.randomUUID(),
    userId: user.id,
    name,
    description: typeof body.description === 'string' ? body.description.slice(0, 400) : '',
    category: typeof body.category === 'string' ? body.category.slice(0, 40) : 'Arduino',
    circuit:
      body.circuit && Array.isArray(body.circuit.components) && Array.isArray(body.circuit.wires)
        ? body.circuit
        : { components: [], wires: [] },
    arduinoCode: typeof body.arduinoCode === 'string' ? body.arduinoCode : '',
    webCode:
      body.webCode && typeof body.webCode.html === 'string'
        ? {
            html: body.webCode.html,
            css: typeof body.webCode.css === 'string' ? body.webCode.css : '',
            js: typeof body.webCode.js === 'string' ? body.webCode.js : '',
          }
        : { html: '', css: '', js: '' },
    createdAt: now,
    updatedAt: now,
  };

  store.projects.push(project);
  saveStore();
  res.status(201).json({ project });
});

app.get('/api/projects/:id', requireAuth, (req: Request, res: Response) => {
  const user = (req as Request & { ccUser: StoredUser }).ccUser;
  const project = store.projects.find((p) => p.id === req.params.id && p.userId === user.id);
  if (!project) {
    res.status(404).json({ error: 'Project not found' });
    return;
  }
  res.json({ project });
});

app.put('/api/projects/:id', requireAuth, (req: Request, res: Response) => {
  const user = (req as Request & { ccUser: StoredUser }).ccUser;
  const project = store.projects.find((p) => p.id === req.params.id && p.userId === user.id);
  if (!project) {
    res.status(404).json({ error: 'Project not found' });
    return;
  }
  const body = req.body as Partial<StoredProject>;
  if (typeof body.name === 'string' && body.name.trim()) project.name = body.name.trim().slice(0, 80);
  if (typeof body.description === 'string') project.description = body.description.slice(0, 400);
  if (typeof body.category === 'string') project.category = body.category.slice(0, 40);
  if (body.circuit && Array.isArray(body.circuit.components) && Array.isArray(body.circuit.wires)) {
    project.circuit = body.circuit;
  }
  if (typeof body.arduinoCode === 'string') project.arduinoCode = body.arduinoCode;
  if (body.webCode && typeof body.webCode.html === 'string') {
    project.webCode = {
      html: body.webCode.html,
      css: typeof body.webCode.css === 'string' ? body.webCode.css : '',
      js: typeof body.webCode.js === 'string' ? body.webCode.js : '',
    };
  }
  project.updatedAt = new Date().toISOString();
  saveStore();
  res.json({ project });
});

app.delete('/api/projects/:id', requireAuth, (req: Request, res: Response) => {
  const user = (req as Request & { ccUser: StoredUser }).ccUser;
  const index = store.projects.findIndex((p) => p.id === req.params.id && p.userId === user.id);
  if (index === -1) {
    res.status(404).json({ error: 'Project not found' });
    return;
  }
  store.projects.splice(index, 1);
  saveStore();
  res.json({ ok: true });
});

async function start() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CircuitCraft server listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start CircuitCraft server:', err);
  process.exit(1);
});
