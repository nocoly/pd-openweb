// Host Bridge：Agent 目录外的宿主（抽屉头部、落地页、入口角标、退出登录等）只经此使用会话能力。
import { createElement, lazy, Suspense, useSyncExternalStore } from 'react';
import { getExecutionGlow, subscribeExecution } from '../runtime/executionFollow';
import {
  dismissActivityResult,
  dismissTaskActivity,
  getActivity,
  getRunningController,
  getTaskActivity,
  setPanelVisible,
  stopRunningController,
  subscribeActivity,
} from '../runtime/registry';
import { confirmStopRunning } from '../surface/useRunGuard';
import '../ui/creationDialog.less';

export function useMingoExecutionGlow() {
  return useSyncExternalStore(subscribeExecution, getExecutionGlow, getExecutionGlow);
}

export function hasRunningSession() {
  return !!getRunningController();
}

// 终止运行中的会话（含后台运行）：退出登录等场景直接调用
export function stopRunningSession() {
  stopRunningController();
}

// 运行中先确认，确认后终止再执行 action；无运行中会话直接执行。modal 为调用方 Modal.useModal() 的实例
export function confirmLeaveRunningSession(modal, action, onCancel) {
  confirmStopRunning(modal, { running: hasRunningSession(), onOk: action, onCancel });
}

// 后台活动（入口动效与气泡）：{ running: 有任务在运行, result: 面板不可见期间有运行结束时为 'done'，否则 '' }
export function useMingoActivity() {
  return useSyncExternalStore(subscribeActivity, getActivity, getActivity);
}

// 入口告知 Mingo 面板是否可见：不可见期间结束的运行才提示结果，重新可见即视为已查看。
// 写成函数而非 `export { setPanelVisible as ... }`：先导入再改名转出在开发构建里会被当作重导出优化掉，引用方拿到 undefined
export function setMingoPanelVisible(visible) {
  setPanelVisible(visible);
}

// 用户关闭结果提示
export function dismissMingoActivityResult() {
  dismissActivityResult();
}

// 宿主会话：持有会话、读状态与卡片、引用对象、提供上下文、登记动作；<MingoPanel session> 挂面板
export { useMingoAction, useMingoBlocks, useMingoSession, useMingoSessionState } from './session';
export { forgetDrawerSession, getDrawerSession } from '../runtime/drawerSession';
export { default as MingoPanel } from './MingoPanel';
const LazyCreationInput = lazy(() => import('./CreationInput'));

export function MingoCreationInput(props) {
  return createElement(Suspense, { fallback: null }, createElement(LazyCreationInput, props));
}

// 登记一种新交互卡片（类型与渲染组件一次登记），返回移除函数，宿主卸载时调用：
// - type：代码块后缀（模型输出 ```mingo_embed_data_<type>）或事件 part.kind；不可与内置类型同名
// - component：渲染组件，统一入参 { id, data, status, respond }（代码块另有 isStreaming / docked / onStop）
// - validate(data)：结构校验，不通过（或抛错）时按普通代码块显示
// - interactive：可回传；respond(controller, block, result) 自带回传通道，缺省以 block_reply 作为用户消息回传
// - 其余可选项：skeleton、source（code-block | event | tool）、placement（inline | docked）、side、silent、stoppable
export { registerBlock as registerMingoBlock } from '../blocks/registry';

// 收起后的任务状态卡片：包含状态、描述、执行时间与恢复目标。
export function useMingoTaskActivity() {
  return useSyncExternalStore(subscribeActivity, getTaskActivity, getTaskActivity);
}

export function getMingoTaskActivity() {
  return getTaskActivity();
}

export function dismissMingoTaskActivity(sessionId, options) {
  dismissTaskActivity(sessionId, options);
}
