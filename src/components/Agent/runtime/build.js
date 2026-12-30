// 「生成应用」：预检（创建应用权限、工作表上限）通过后发起搭建（由 ChatPanel 迁出）。
import projectAjax from 'src/api/project';
import { FEATURE_PERMISSION, hasFeaturePermission } from 'src/utils/services/security/permission';
import { getContextProjectId } from './context';
import { submitPrompt } from './conversation';

// 本方案计划搭建的工作表数量：worksheets.json 流式产物，按 type=worksheet 统计（与 composeAppContext 同源）。
export function getPlannedWorksheetCount(ctx) {
  const { run } = ctx;

  const file = run.files && run.files['/jsons/worksheets.json'];
  const parsed = file && file.parsed;

  return Array.isArray(parsed) ? parsed.filter(i => i && i.type === 'worksheet').length : 0;
}

// 点「生成应用」前的预检：组织无创建应用权限、或「已用 + 本次计划」工作表数会超组织上限时拦截，
// 不发起搭建，避免跑到一半被后端 UsageOverflow 拦下浪费信用点。两道检查均通过才返回 true。
export async function runBuildPrecheck(ctx) {
  const projectId = getContextProjectId(ctx);

  // 预检①：组织创建应用权限。global 已下发当前账号的最终功能权限。
  if (!hasFeaturePermission(projectId, FEATURE_PERMISSION.CREATE_APP)) {
    alert(_l('您当前所在的组织没有创建应用的权限，请联系组织管理员。'), 3);
    return false;
  }

  // 预检②：组织工作表总数上限。limitWorksheetCount 为 int.MaxValue(2147483647) 视为不限制；
  // 否则按「当前已用 + 本次方案计划新建数 > 上限」判定会超限——这样「现在没满但建完会超」也能提前拦住。
  try {
    const info = await projectAjax.getProjectLimitationInfo({ projectId }, { silent: true });
    const UNLIMITED = 2147483647;
    const isUnlimited = !info || info.limitWorksheetCount >= UNLIMITED;
    const willOverflow =
      !isUnlimited && (info.effectiveWorksheetCount || 0) + getPlannedWorksheetCount(ctx) > info.limitWorksheetCount;

    if (willOverflow) {
      alert(_l('工作表数量已达到最大值'), 3);
      return false;
    }
  } catch {
    // 预检接口异常不阻塞搭建：交给后端实际创建时兜底拦截，避免误伤正常搭建
  }

  return true;
}

export function requestBuild(ctx, { files, source } = {}) {
  const { anonymous, onRequestBuild, requireMobileOverviewBuildConfirm, isSingleMingoPlan } = ctx.config;
  const { run, bus } = ctx;

  if (files) run.files = files;
  // 匿名态不能真正搭建：点「生成应用」交给外部环境处理（官网单页会按 isSingleMingoPlan 分流链接）
  if (anonymous) {
    onRequestBuild && onRequestBuild({ isSingleMingoPlan });
    return;
  }

  if (requireMobileOverviewBuildConfirm && source !== 'mobile-overview') return;

  // 防重复点击：预检/发起在途时忽略后续点击
  if (run.buildKickoff) return;
  run.buildKickoff = true;

  // 预检通过（有创建应用权限 + 工作表不超上限）才真正发起搭建；被拦截时通知 AppBuilder
  // 撤销发起态，让「生成应用」按钮恢复可点以便修复后重试。
  runBuildPrecheck(ctx)
    .then(ok => {
      if (ok) {
        // 预检通过、即将发送「开始搭建应用」：此刻视为真实触发搭建，通知 AppBuilder 切「已使用 v* 搭建」
        bus.emit('builder:generate-accepted');
        submitPrompt(ctx, _l('开始搭建应用'), undefined, undefined, { agentName: 'build-app-agent' });
      } else {
        bus.emit('builder:generate-rejected');
      }
    })
    .finally(() => {
      // 发起完成放开闸：提交成功后由 submitting/chatSubmitting 接力禁用按钮，被拒则恢复可点
      run.buildKickoff = false;
    });
}
