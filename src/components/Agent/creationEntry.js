import { MINGO_TASK_TYPE } from 'src/components/Mingo/ChatBot/enum';
import { emitter } from 'src/utils/platform/browser/dom';
import { buildCreationRecommendation, getCreationLabel } from './creationRecommendation';
import { queueInitialPrompt, queuePendingMingoTask } from './promptAgents';

export function openCreationInMingo({
  appId,
  projectId,
  groupId,
  worksheetId,
  worksheetName,
  objectType,
  roleScope,
  message,
  attachments,
  recommend = false,
  existingObjects,
  constraints,
}) {
  if (!appId || !projectId || (!recommend && !message?.trim()) || !getCreationLabel(objectType)) return false;
  const context = {
    projectId,
    groupId,
    currentApp: {
      appId,
      ...(objectType === 'role' && roleScope ? { roleScope } : {}),
      ...(worksheetId ? { currentItem: { type: 'worksheet', id: worksheetId, name: worksheetName } } : {}),
    },
  };
  queueInitialPrompt({
    message: recommend
      ? buildCreationRecommendation({ objectType, roleScope, existingObjects, constraints })
      : _l(
          '新增%0：%1',
          objectType === 'role' && roleScope === 'externalPortal' ? _l('外部门户角色') : getCreationLabel(objectType),
          message.trim(),
        ),
    attachments,
    agentName: 'app-revision-agent',
    context,
    newConversation: true,
  });
  queuePendingMingoTask({ type: MINGO_TASK_TYPE.CREATE_APP_ASSIGNMENT, newConversation: true });
  emitter.emit('SET_MINGO_VISIBLE');
  return true;
}
