// 运行中确认：同一时间只有一个运行中会话，运行中新建 / 切换会话、发起新任务前先确认，确认后终止再执行。
// PC 用调用方 Modal.useModal() 的实例（holder 由调用方渲染）；移动端用移动端原生确认弹层（holder 随返回值渲染）。
import { useMemo } from 'react';
import { useMobileConfirmPopup } from 'ming-ui/antd-mobile-components';
import { browserIsMobile } from 'src/utils/platform/browser/device';
import { getRunningController, stopRunningController } from '../runtime/registry';

// 文案在调用时生成（不在模块顶层固化翻译）。
// switch：新建 / 切换会话、回首页等离开当前会话的操作；other：另一个会话运行中时在本会话发起新一轮
export function getRunGuardTexts(kind = 'switch') {
  if (kind === 'other') {
    return {
      title: _l('另一个会话有任务正在执行中'),
      content: _l('继续将终止该任务，是否确认终止并继续？'),
      okText: _l('终止并继续'),
    };
  }

  return {
    title: _l('是否终止当前任务？'),
    content: _l('当前会话有任务正在后台执行中，切换将终止当前任务。是否确认终止并切换？'),
    okText: _l('确认终止'),
  };
}

// PC：运行中弹确认，确认后终止全部运行中会话再执行；无运行中会话直接执行
export function confirmStopRunning(
  modal,
  { running, onOk, onCancel, stopRunning = () => stopRunningController(), kind = 'switch' },
) {
  if (!running) {
    onOk();
    return;
  }

  const { title, content, okText } = getRunGuardTexts(kind);

  modal.confirm({
    title,
    content,
    okText,
    okButtonProps: { danger: true },
    onOk: () => {
      stopRunning();
      onOk();
    },
    onCancel,
  });
}

export function useRunGuard(controller, modal) {
  const { open: openMobileConfirm, holder } = useMobileConfirmPopup();

  const guards = useMemo(() => {
    const confirm = (running, onOk, onCancel, stopRunning, kind) => {
      if (!running || !browserIsMobile()) {
        confirmStopRunning(modal, { running, onOk, onCancel, stopRunning, kind });
        return;
      }

      const { title, content, okText } = getRunGuardTexts(kind);

      openMobileConfirm({
        title,
        subDesc: content,
        confirmText: okText,
        confirmType: 'delete',
        closeFnName: 'onConfirm',
        onConfirm: () => {
          (stopRunning || (() => stopRunningController()))();
          onOk();
        },
        onCancel,
      });
    };

    return {
      // 本会话运行中（新建 / 切换本面板的会话）
      guardOwnRun: (onOk, onCancel) => confirm(controller.isRunning(), onOk, onCancel, () => controller.stop()),
      // 其它会话运行中（本面板发起新一轮前）
      guardOtherRun: (onOk, onCancel) =>
        confirm(!!getRunningController(controller), onOk, onCancel, () => stopRunningController(controller), 'other'),
      // 本会话或其它会话运行中（如带着首页交接的新任务接上一个后台会话）
      guardAnyRun: (onOk, onCancel) =>
        confirm(controller.isRunning() || !!getRunningController(controller), onOk, onCancel),
    };
  }, [controller, modal, openMobileConfirm]);

  return { holder, ...guards };
}
