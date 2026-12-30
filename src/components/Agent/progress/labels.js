import { revisionGroupTitle, revisionIcons, revisionStepText } from './adapters/appRevision';
import { mergeAdjacentSteps } from './model';
import { standardGroupTitle, standardStepText } from './presentation';

// 展示策略在此装配；状态模型与组件不识别具体 Agent 或工具名。
export function stepText(step, profile) {
  if (step.standardExecution) return standardStepText(step);
  if (step.label) return step.objectName ? `${step.label} · ${step.objectName}` : step.label;
  if (profile === 'app-revision') return revisionStepText(step);
  const label = commonActionText(step.action);
  return step.objectName ? `${label} · ${step.objectName}` : label;
}

export function groupTitle(group) {
  if (group.standardExecution) return standardGroupTitle(group.steps);
  if (group.title) return group.title;
  if (group.profile === 'app-revision') return revisionGroupTitle(group.steps);
  const actions = new Set(group.steps.map(step => step.category));
  if (actions.has('query')) return _l('查询数据');
  if (actions.has('file')) return _l('处理文件');
  if (actions.has('fetch_info')) return _l('获取信息');
  return _l('执行过程');
}

// 通用动作词汇；新增 Agent 复用 action 即可，无需再写一个前端适配器。
function commonActionText(action) {
  switch (action) {
    case 'ask_user':
      return _l('提问 · 已回答');
    case 'thinking':
      return _l('思考');
    case 'load_skill':
      return _l('加载技能');
    case 'fetch_info':
      return _l('获取信息');
    case 'read_schema':
      return _l('读取工作表结构');
    case 'read_records':
      return _l('查询记录');
    case 'aggregate_records':
      return _l('汇总数据');
    case 'read_files':
      return _l('读取文件');
    case 'analyze_files':
      return _l('分析文件');
    case 'execute_command':
      return _l('执行命令');
    case 'write_files':
      return _l('修改文件');
    case 'search_files':
      return _l('检索文件');
    case 'search_web':
      return _l('搜索网页');
    case 'read_web':
      return _l('读取网页');
    case 'prepare':
      return _l('准备执行任务');
    case 'generate':
      return _l('生成内容');
    case 'finalize':
      return _l('整理结果');
    case 'stopping':
      return _l('正在停止');
    default:
      return _l('执行操作');
  }
}

export const iconsByProfile = { 'app-revision': revisionIcons };

const readOnlyProbes = new Set(['fetch_info', 'fetch_org_info', 'web_search']);

function isToolStep(step) {
  return step.action !== 'thinking' && step.action !== 'ask_user';
}

// 实时和历史只投影展示状态，保留服务端的原始状态和时间。
export function projectStepRows(group) {
  const rows = mergeAdjacentSteps(group.steps, step => stepText(step, group.profile));

  return rows.map((row, index) => {
    const last = row.steps.at(-1);
    let status = row.steps.some(step => step.status === 'running') ? 'running' : last.status;

    if (status === 'error' && group.standardExecution && isToolStep(last)) {
      // 同批并行或由同一条工具记录拆出的步骤，不能作为换工具的依据。
      const movedOn =
        group.closed ||
        (Number.isFinite(last.finishedAt) &&
          rows
            .slice(index + 1)
            .some(
              next =>
                next.text !== row.text &&
                next.steps.some(
                  step => isToolStep(step) && step.recordId !== last.recordId && step.startedAt >= last.finishedAt,
                ),
            ));
      const probe = readOnlyProbes.has(last.action) || last.category === 'load_skill';
      status = movedOn ? (probe ? 'completed' : 'error') : 'running';
    }

    return { ...row, status };
  });
}

export function stepStatus(row) {
  if (row.status === 'error') return _l('失败');
  if (row.status === 'cancelled') return _l('已停止');
  if (row.status === 'unknown')
    return row.steps.at(-1).action === 'create_app_backup' ? _l('结果待确认') : _l('结果未知');
  return '';
}
