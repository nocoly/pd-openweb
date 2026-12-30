import { get, identity } from 'lodash';
import agentApi from 'src/api/agent';

export async function createWorksheetSuggestionSSE({ message, agentParams, context, sessionId, abortController }) {
  const response = await agentApi.agentExecuteStream(
    {
      agentName: 'worksheet-requirement-agent',
      ...agentParams,
      sessionId,
      message,
      context,
    },
    { abortController },
  );
  return response;
}

export async function generateWorksheetWidgetsSSE({ agentParams, appId, context, sessionId, abortController }) {
  const response = await agentApi.agentExecuteStream(
    {
      agentName: 'worksheet-generator-agent',
      forceReroute: false,
      context,
      sessionId,
      // appId 为该 agent 的必传参数（缺失服务端直接拒绝），同时决定扣费流水归属哪个应用
      appId,
      ...agentParams,
    },
    { abortController },
  );
  return response;
}

/** worksheet-name-icon-recommender：POST /api/agent/execute（非流式） */
export async function fetchWorksheetNameIconRecommend({ message, context, projectId, sessionId, abortController }) {
  try {
    const result = await agentApi.agentExecute(
      {
        agentName: 'worksheet-name-icon-recommender',
        message,
        sessionId,
        context,
        ...(projectId ? { projectId: String(projectId) } : {}),
      },
      { abortController, silent: true },
    );

    return {
      worksheetName: get(result, 'data.worksheetName', ''),
      icons: get(result, 'data.icons', []),
    };
  } catch (err) {
    identity(err);
    return { worksheetName: '', icons: [] };
  }
}
