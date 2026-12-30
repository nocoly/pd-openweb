// 后台卡片复用对话中的决策卡与步骤文案，不额外解析模型正文作为执行状态。
import { getDockedBlock } from '../blocks/registry';
import { BUILD_PARALLEL_STEP_IDS, BUILD_STEPS } from '../buildSteps';
import { stepText } from '../progress/labels';
import { CARD_CONFIRM_TYPE } from '../ui/embed/protocol';
import { getExecutionProgressText } from './executionProgress';
import { getAssistantPlainText, getUserPlainText } from './messages';

function currentStep(parts) {
  for (const part of [...parts].reverse()) {
    if (part.kind === 'work') {
      const nested = currentStep(part.children || []);
      if (nested) return nested;
    }

    if (part.kind !== 'step-group' || !Array.isArray(part.steps)) continue;
    const step = [...part.steps].reverse().find(item => item.status === 'running' && item.action !== 'thinking');
    if (step) return stepText(step, part.profile);
  }

  return '';
}

function currentBuildStep(progress) {
  if (!progress || progress.finishedAt || progress.aborted) return '';

  const steps = progress.steps || {};
  const stepId = [...(progress.startedStepIds || Object.keys(steps))]
    .reverse()
    .find(
      id =>
        steps[id]?.status === 'running' &&
        !BUILD_PARALLEL_STEP_IDS.has(id) &&
        id !== 'step-update-app-desc' &&
        Object.prototype.hasOwnProperty.call(BUILD_STEPS, id),
    );

  switch (stepId) {
    case 'step-build-relations':
    case 'step-build-worksheets':
      return _l('创建工作表');
    case 'step-build-views':
    case 'step-build-views-and-rules:step-build-views':
      return _l('创建视图与自定义动作');
    case 'step-create-pages-and-chatbots:create-dashboards':
    case 'step-config-and-design:custom-pages':
      return _l('创建自定义页面');
    case 'step-config-and-design:design-system-workflows':
      return _l('工作流准备中');
    case 'step-config-and-design:design-custom-action-workflows':
      return _l('自定义动作工作流准备中');
    case 'step-build-workflows:custom-action-workflows':
      return _l('创建自定义动作工作流');
    default:
      return stepId ? _l('创建%0', BUILD_STEPS[stepId].title) : '';
  }
}

export const TASK_STEP_MIN_MS = 2500;

export function updateTaskStepDisplay(previous, description, now) {
  const state = previous || { observed: '', shown: '', until: 0, queue: [] };
  const queue = [...state.queue];
  if (description && description !== state.observed && description !== (queue.at(-1) || state.shown))
    queue.push(description);

  if (now < state.until) return { ...state, observed: description, queue };
  if (queue.length) return { observed: description, shown: queue.shift(), until: now + TASK_STEP_MIN_MS, queue };
  return { observed: description, shown: description, until: 0, queue };
}

export function getTaskStepDescription(state) {
  const last = state.messages?.at(-1);
  const parts = last?.parts || [];
  return (
    currentBuildStep(parts.find(part => part.kind === 'build-progress')) ||
    (parts.some(part => part.kind === 'plan-card') ? _l('生成搭建计划') : '') ||
    currentStep(parts)
  );
}

export function describeTaskActivity(state) {
  const messages = state.messages || [];
  const last = messages[messages.length - 1];
  const parts = last?.parts || [];
  const plan = parts.find(part => part.kind === 'plan-card');
  const build = parts.find(part => part.kind === 'build-progress');

  if (state.submitting) {
    return {
      status: 'working',
      description: getTaskStepDescription(state) || getExecutionProgressText(last?.executionProgress) || _l('思考中…'),
    };
  }

  if (state.interceptError) return { status: 'failed', description: state.interceptError.message || _l('执行失败') };
  const decision = getDockedBlock(last, { submitting: false, stoppedKey: state.stoppedAskKey });

  if (decision && !decision.streaming) {
    return decision.type === CARD_CONFIRM_TYPE
      ? { status: 'confirm', description: decision.data.header || _l('等待你的确认') }
      : { status: 'answer', description: _l('%0 个问题', decision.data.questions?.length || 1) };
  }

  if (last?.agentName === 'app-build-summary' || (build?.finishedAt && !build.aborted)) {
    const summary = getAssistantPlainText(last).replace(/\s+/g, ' ');
    return { status: 'done', description: summary || _l('搭建已完成') };
  }

  if (plan?.status === 'committed') {
    return { status: 'done', description: plan.name ? _l('《%0》搭建计划', plan.name) : _l('搭建计划') };
  }

  const user = [...messages].reverse().find(message => message.role === 'user' && !message.turnReply);
  return { status: 'done', description: user ? getUserPlainText(user) : _l('任务已完成') };
}
