import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import styled from 'styled-components';
import { Tooltip } from 'ming-ui/antd-components';
import { useEventCallback } from '../../core/renderHooks';

const SectionExpansionContext = createContext(null);

// 详情、新建弹窗可能将标签内容通过 Portal 放在 formContainer 外，优先按记录容器归属。
const getFormScope = element =>
  element?.closest('.recordInfoCon, .workSheetNewRecord') || element?.closest('.formContainer');

const Action = styled.button`
  align-self: center;
  flex-shrink: 0;
  border: 0;
  background: transparent;
  padding: 0 8px;
  color: var(--color-text-tertiary);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
  visibility: hidden;
  .pcSectionItemWrap:hover & {
    visibility: visible;
  }
  &:hover {
    color: var(--color-primary);
  }
`;

export function toggleSections(sections) {
  const visibleSections = sections.filter(section => section.element?.getClientRects().length);
  const expand = visibleSections.some(section => !section.visible);
  visibleSections.forEach(section => section.handleExpand(expand));
  return visibleSections.length > 0;
}

export function isSectionShortcut(event) {
  return (
    !event.defaultPrevented &&
    !event.repeat &&
    !event.isComposing &&
    event.altKey &&
    event.shiftKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    event.code === 'KeyG' &&
    !event.target?.closest?.(
      'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], .cell.focus',
    )
  );
}

export function SectionExpansionProvider({ enabled, instanceId, children }) {
  const [sections, setSections] = useState({});
  const register = useCallback((id, section) => {
    setSections(previous => {
      const next = { ...previous };
      if (section) next[id] = section;
      else delete next[id];
      return next;
    });
  }, []);
  const toggle = useEventCallback(() => toggleSections(Object.values(sections)));
  const onKeyDown = useEventCallback(event => {
    if (!isSectionShortcut(event)) return;
    const target = event.target;
    const focusedItem =
      target?.closest?.('[data-instance-id]') ||
      target?.closest?.('.formContainer')?.querySelector('[data-instance-id]');
    const focusedInstanceId = focusedItem?.getAttribute('data-instance-id')?.split('~')[0];
    const activeInstances = window.FormActiveTabId || [];
    if ((focusedInstanceId || activeInstances[activeInstances.length - 1]) !== instanceId) return;

    const visibleSection = Object.values(sections).find(section => section.element?.getClientRects().length);
    const activeRecord = getFormScope(visibleSection?.element);
    if (!activeRecord) return;
    // 弹窗覆盖页面或另一条记录时，底层表单不能响应快捷键。
    const dialogs = Array.from(document.querySelectorAll('[role="dialog"]')).filter(
      element => element.getClientRects().length,
    );
    const activeDialog = dialogs[dialogs.length - 1];
    if (activeDialog && activeRecord.closest('[role="dialog"]') !== activeDialog) return;
    // 弹窗打开时可能聚焦面板或关闭按钮；允许当前 dialog 内的非编辑区域。
    const recordDialog = activeRecord.closest('[role="dialog"]');
    const inRecordDialog = recordDialog && event.target?.closest?.('[role="dialog"]') === recordDialog;
    if (
      activeRecord.querySelector('.cell.focus') ||
      (event.target !== document.body &&
        event.target !== recordDialog &&
        !inRecordDialog &&
        !activeRecord.contains(event.target))
    )
      return;
    if (toggle()) event.preventDefault();
  });
  useEffect(() => {
    if (!enabled) return;
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled, onKeyDown]);
  const value = useMemo(() => (enabled ? { register, sections, toggle } : null), [enabled, register, sections, toggle]);
  return <SectionExpansionContext.Provider value={value}>{children}</SectionExpansionContext.Provider>;
}

export function useSectionExpansion(controlId) {
  const context = useContext(SectionExpansionContext);
  const register = context?.register;
  const onSectionState = useCallback(section => register?.(controlId, section), [register, controlId]);
  if (!context) return {};
  const sections = Object.values(context.sections);
  const title = sections.some(section => !section.visible) ? _l('展开全部') : _l('收起全部');
  return {
    onSectionState,
    bulkAction: sections.length > 0 && (
      <Tooltip title={window.isMacOs ? '⌥⇧G' : 'Alt+Shift+G'}>
        <Action
          type="button"
          onClick={event => {
            event.stopPropagation();
            context.toggle();
          }}
        >
          {title}
        </Action>
      </Tooltip>
    ),
  };
}
