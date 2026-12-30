import { getCurrentAccountId } from './account';

const ACTIVE_WINDOW = 2 * 60 * 60 * 1000;
const MAX_ACTIVE_SESSIONS = 50;

function readSessions() {
  const accountId = getCurrentAccountId();
  const key = accountId && `md_agent_drawer_sessions_${accountId}`;

  try {
    const stored = key ? JSON.parse(window.localStorage.getItem(key)) : null;
    return { key, sessions: stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {} };
  } catch {
    return { key, sessions: {} };
  }
}

export function getDrawerSession(scope) {
  const entry = readSessions().sessions[scope];
  return entry?.sessionId && Date.now() - entry.activeAt < ACTIVE_WINDOW ? entry.sessionId : '';
}

export function rememberDrawerSession(scope, sessionId) {
  const { key, sessions } = readSessions();
  if (!key) return;
  const now = Date.now();
  const active = Object.entries(sessions).filter(
    ([savedScope, entry]) => savedScope !== scope && entry?.sessionId && now - entry.activeAt < ACTIVE_WINDOW,
  );

  if (sessionId) active.push([scope, { sessionId, activeAt: now }]);

  const recent = active.sort(([, a], [, b]) => a.activeAt - b.activeAt).slice(-MAX_ACTIVE_SESSIONS);
  safeLocalStorageSetItem(key, JSON.stringify(Object.fromEntries(recent)));
}

export function forgetDrawerSession(sessionId) {
  const { key, sessions } = readSessions();
  if (!key || !sessionId) return;

  const remaining = Object.entries(sessions).filter(([, entry]) => entry?.sessionId !== sessionId);
  safeLocalStorageSetItem(key, JSON.stringify(Object.fromEntries(remaining)));
}
