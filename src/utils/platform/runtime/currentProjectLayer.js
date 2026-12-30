import _ from 'lodash';
import { emitter } from 'src/utils/platform/browser/dom';
import { provideWorkspaceEnv } from './workspaceEnv';

/**
 * 工作空间环境的组织基础层：把「用户当前选中的组织」常驻贡献进 workspaceEnv。
 *
 * 组织是独立维度，不依附应用——工作台、应用列表、管理后台、待办等位置都没有应用，
 * 但组织始终存在。本层保证这些位置的 projectId 也有值。
 *
 * 与应用层的关系：应用归属组织，所以进入应用时应用层会一并贡献该应用所属组织，
 * 覆盖本层的选中组织；离开应用、应用层释放后自动落回本层。
 */

// 当前选中组织：首页切换组织时写入的 currentProjectId，失效或缺省时回退第一个组织。
function resolveCurrentProject() {
  const projects = _.get(window, 'md.global.Account.projects') || [];

  if (!projects.length) return {};

  let cached = '';

  try {
    cached = localStorage.getItem('currentProjectId') || '';
  } catch {
    // 隐私模式等场景下 localStorage 不可用，按未选中处理
  }

  const project = (cached && _.find(projects, { projectId: cached })) || projects[0];

  return { projectId: project.projectId, projectName: project.companyName };
}

let handle = null;

function syncCurrentProject() {
  if (handle) handle.update(resolveCurrentProject());
}

/**
 * 启动组织基础层：建立该层并跟随组织切换更新。应用级常驻，正常情况下不需要停止。
 * 重复调用是幂等的。
 */
export function startCurrentProjectLayer() {
  if (handle) return;

  handle = provideWorkspaceEnv(resolveCurrentProject());
  emitter.on('CHANGE_CURRENT_PROJECT', syncCurrentProject);
}

/** 停止组织基础层并释放该层。供测试与需要完全重置运行环境的场景使用。 */
export function stopCurrentProjectLayer() {
  if (!handle) return;

  emitter.off('CHANGE_CURRENT_PROJECT', syncCurrentProject);
  handle.release();
  handle = null;
}
