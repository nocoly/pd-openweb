import { navigateTo } from 'src/router/navigation/navigateTo';
import { getCurrentAppId } from './buildContext';
import { queueInitialPrompt } from './promptAgents';

const APP_ID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export function navigateToSessionApp(session) {
  if (!getCurrentAppId() && APP_ID.test(session?.appId || '')) {
    navigateTo(`/app/${session.appId}`);
  }
}

export function openDrawerHistoryInSessionScope(session, currentScope) {
  if (!currentScope || !session?.sessionId) return false;
  const targetScope = APP_ID.test(session.appId || '') ? session.appId : 'global';
  if (targetScope === currentScope) return false;

  queueInitialPrompt({ sessionId: session.sessionId });
  navigateTo(targetScope === 'global' ? '/app/my' : `/app/${targetScope}`);
  return true;
}
