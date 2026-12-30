// 搭建进度事件。
import { extractAppCreatedIds } from '../../streamEvents';
import { readField, stringValue } from '../../valueUtils';
import { revealAppBuilder } from '../panel';

// 搭建进度：应用创建、步骤 / 迭代 / 并行分支进度透传给搭建面板
export function applyBuildProgressEvent(ctx, assistantId, event) {
  const { disableAppBuilder } = ctx.config;
  const { sessionId } = ctx.getState();
  const { run, bus } = ctx;

  // build 流：拿到 appId 即开始 iframe 预览；sectionIdByName 后到（workflow-step-completed）也要透传
  const created = extractAppCreatedIds(event);

  if (created && created.appId) {
    // 用「appId 是否变化」判断新一轮搭建，而非仅判 appMetaRef 为空：重新/继续搭建会创建新 appId，
    // 若沿用 firstTime（appMetaRef 已有上轮 appId 时恒为 false），就不会再发 build:phase=building、
    // 也不会重新打开 AppBuilder，导致预览组件不弹出。
    const isNewApp = created.appId !== run.appMeta.appId;
    const hasSections = created.sectionIdByName && Object.keys(created.sectionIdByName).length > 0;

    run.appMeta.appId = created.appId;
    if (hasSections) run.appMeta.sectionIdByName = created.sectionIdByName;

    if (isNewApp || hasSections) {
      bus.emit('app:meta', {
        appId: run.appMeta.appId,
        sectionIdByName: run.appMeta.sectionIdByName,
        sessionId,
      });
    }

    if (isNewApp) {
      // 重新/继续搭建无 plan 文件流（不经 artifact-file-writing 自动打开），需主动让 AppBuilder 可见
      if (!disableAppBuilder) revealAppBuilder(ctx);
      bus.emit('build:phase', 'building');
    }
  }

  // 把 build 阶段进度透传给 AppBuilder（驱动 iframe 自动跟随）
  if (
    event.eventName === 'workflow-step-start' ||
    event.eventName === 'workflow-step-completed' ||
    event.eventName === 'workflow-loop-start' ||
    event.eventName === 'workflow-loop-completed'
  ) {
    const stepId = stringValue(readField(event.payload.data, 'stepId'));

    if (stepId) {
      const status =
        event.eventName === 'workflow-step-completed' || event.eventName === 'workflow-loop-completed'
          ? 'completed'
          : 'running';

      console.log('[preview-trace] 1.emit sse:step-progress', { stepId, status });
      bus.emit('sse:step-progress', { stepId, status });
    }
  }

  // 建表 / 建视图迭代完成：后端已在 loop 事件顶层透出 worksheetId / worksheetName
  // （见 build-app-agent.yaml emitFields），前端直接取顶层字段刷新对应的表，无需再挖 result / 缓存 item。
  if (event.eventName === 'workflow-loop-iteration-completed') {
    const d = event.payload.data;
    const stepId = stringValue(readField(d, 'stepId'));
    const worksheetId = stringValue(readField(d, 'worksheetId'));
    const name = stringValue(readField(d, 'worksheetName'));

    // 单个 worksheet 建好：拿真实 worksheetId 跳到该表
    if (stepId === 'step-build-worksheets' && worksheetId) {
      bus.emit('sse:worksheet-built', { worksheetId, name });
    }

    // 该 worksheet 视图/动作配完：worksheetId 直接来自事件，跳回对应工作表重新拉取，呈现新视图。
    // V5.x：视图步并入并行容器后 stepId 为复合形式，旧顶层 id 保留兼容历史会话回放。
    if ((stepId === 'step-build-views' || stepId === 'step-build-views-and-rules:step-build-views') && worksheetId) {
      bus.emit('sse:worksheet-views-built', { worksheetId, name });
    }

    // 单个自定义页面真实配置完成（仪表盘/工作台填入组件）：该并行 loop 分支只发 iteration 事件、
    // 不发 loop-completed，故无法走 sse:step-progress 的容器级刷新；这里逐页透出，让预览即时刷新，
    // 不必憋到整个 step-config-and-design 容器（含最慢的工作流设计分支）跑完。
    if (stepId === 'step-config-and-design:custom-pages') {
      const index = readField(d, 'index');

      console.log('[preview-trace] 9.custom-page-built emit', { stepId, index });
      bus.emit('sse:custom-page-built', { index: typeof index === 'number' ? index : 0 });
    }
  }

  // 自定义页面空壳批量建好（step-create-pages-and-chatbots 的 create-dashboards 分支）：
  // 结果里带 customPageContext = [{ name, pageId }]，是后续配置写入的真实页面 id。
  // 预览默认跳应用根会被 HAP 重定向到默认空首页（非这些 dashboard），故在此把页面 id 列表透出，
  // 让 AppBuilder 能把预览精确导航到被配置的页面，而不是停在空白首页。
  if (event.eventName === 'workflow-parallel-branch-completed') {
    const d = event.payload.data;

    if (stringValue(readField(d, 'branchId')) === 'create-dashboards') {
      let result = readField(d, 'result');

      if (typeof result === 'string') {
        try {
          result = JSON.parse(result);
        } catch {
          result = null;
        }
      }

      const pages = result ? readField(result, 'customPageContext') : null;

      console.log('[preview-trace] 0.custom-pages-created', { count: Array.isArray(pages) ? pages.length : 0 });
      if (Array.isArray(pages) && pages.length) bus.emit('sse:custom-pages-created', { pages });
    }
  }
}
