import { MINGO_TASK_TYPE } from 'src/components/Mingo/ChatBot/enum';
import {
  canBuildAppWithMingo,
  canQueryDataWithMingo,
  canUseMingoOtherAssistant,
} from 'src/components/Mingo/permission';
import { VersionProductType } from 'src/utils/domain/shared/productFeatures';
import { emitter } from 'src/utils/platform/browser/dom';
import { getFeatureStatus } from 'src/utils/services/project';
import { COMPUTE_AGENT_NAME } from './computeAgentDebug';

export { COMPUTE_AGENT_NAME, COMPUTE_AGENT_NAME as COMPUTE_ENTRY_AGENT_NAME };
// 卡片来源仍是真实需求叶子，不与统一能力入口混用。
export const WEBSITE_REQUIREMENTS_AGENT_NAME = 'website-requirements-agent';

export function canMentionCompute(projectId) {
  return (
    !md.global.Config?.IsAppSandbox &&
    !md.global.Account?.isPortal &&
    !window.isPublicApp &&
    !!projectId &&
    md.global.Account?.projects?.some(project => project.projectId === projectId) &&
    getFeatureStatus(projectId, VersionProductType.compute) === '1'
  );
}

export function getPromptAgents({
  appId,
  projectId,
  canReviseApp = false,
  canManageData = false,
  worksheet,
  workspaceEnv = {},
}) {
  const canUseAppAssistants = appId && canUseMingoOtherAssistant(projectId);

  return [
    ...(canQueryDataWithMingo(projectId)
      ? [
          {
            name: 'app-query-agent',
            label: _l('数据提问'),
            placeholder: _l('查询或分析数据，描述您的数据需求'),
            icon: 'chat-line',
          },
        ]
      : []),
    { name: 'help-agent', label: _l('使用帮助'), placeholder: _l('输入您的问题'), icon: 'help' },
    ...(!appId && canBuildAppWithMingo(projectId)
      ? [{ name: 'app-plan-builder', label: _l('创建应用'), placeholder: _l('描述您想要创建的应用'), icon: 'build' }]
      : []),
    ...(canUseAppAssistants
      ? [
          ...(canReviseApp
            ? [
                {
                  name: 'app-revision-agent',
                  label: _l('修改应用'),
                  placeholder: _l('输入你要继续搭建或调整内容'),
                  icon: 'build',
                },
              ]
            : []),
          // 暂时隐藏应用体检入口，保留配置便于恢复。
          // {
          //   name: 'app-diagnostics-agent',
          //   label: _l('应用体检'),
          //   placeholder: _l('立即全面体检，或输入需求进行专项诊断'),
          //   icon: 'fact_check_black',
          // },
        ]
      : []),
    ...(canMentionCompute(projectId)
      ? [
          {
            name: COMPUTE_AGENT_NAME,
            label: _l('Compute'),
            placeholder: _l('描述您想要开发的网站或服务'),
            icon: 'Compute',
          },
        ]
      : []),
    ...(canUseAppAssistants &&
    canManageData &&
    workspaceEnv.appId === appId &&
    workspaceEnv.itemType === 'worksheet' &&
    workspaceEnv.itemId &&
    worksheet?.worksheetId === workspaceEnv.itemId &&
    worksheet.projectId === projectId &&
    !md.global.Config?.IsAppSandbox &&
    !md.global.Account?.isPortal &&
    !window.isPublicApp
      ? [
          {
            name: 'worksheet-example-data-generator',
            label: _l('填充示例数据'),
            icon: 'ai_padding_data1',
            task: {
              type: MINGO_TASK_TYPE.CREATE_WORKSHEET_DATA_ASSIGNMENT,
              base: {
                appId,
                projectId,
                worksheetId: worksheet.worksheetId,
                viewId: workspaceEnv.viewId,
                worksheetInfo: worksheet,
              },
            },
          },
        ]
      : []),
  ];
}

// 旧版工具立即进入原有界面；普通 Agent 仍切换底部胶囊，等待用户发送。
export function selectPromptAgent(name, options, onAgentChange) {
  const task = options.find(option => option.name === name)?.task;

  if (task) {
    queuePendingMingoTask(task);
    emitter.emit('SET_MINGO_VISIBLE');
  } else {
    onAgentChange(name);
  }
}

// 与已有首条消息交接一起消费，固定/重挂面板时不丢失单次 Agent 选择。
let initialAgentName;

export function setInitialPromptAgent(name) {
  initialAgentName = name || undefined;
}

export function takeInitialPromptAgent() {
  const name = initialAgentName;
  initialAgentName = undefined;
  return name;
}

export function queueInitialPrompt({ message, attachments, mentions, agentName, sessionId, context, newConversation }) {
  window.mingoInitialMessage = message;
  window.mingoInitialAttachments = attachments;
  window.mingoInitialMentions = mentions;
  window.mingoInitialSessionId = sessionId;
  window.mingoInitialContext = context;
  window.mingoInitialNewConversation = newConversation;
  setInitialPromptAgent(agentName);
}

export function queuePendingMingoTask(task) {
  window.mingoPendingStartTask = task;
}
