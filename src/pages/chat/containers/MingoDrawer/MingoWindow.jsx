// Mingo 窗口模式：浮在页面上的可拖拽移动、可按边 / 角调整大小的窗口，位置与尺寸记在本地。
// 拖动头部移动（Mingo 头部即把手）；移动超过阈值才算拖拽，拖拽结束后拦掉紧随的一次点击，避免误触头部按钮。
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import PropTypes from 'prop-types';
import styled from 'styled-components';
import { moveRect, parseSavedRect, resizeRect } from './windowRect';

const STORAGE_KEY = 'mingoWindowRect';
// 拖拽把手：Mingo 头部；输入类元素不触发拖拽
const HANDLE_SELECTOR = '.mingoWrap > .header';
const NOT_DRAGGABLE_SELECTOR = 'input, textarea, select, [contenteditable="true"]';
const DRAG_THRESHOLD = 3;
const RESIZE_EDGES = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
const EDGE_CURSOR = {
  n: 'ns-resize',
  s: 'ns-resize',
  e: 'ew-resize',
  w: 'ew-resize',
  ne: 'nesw-resize',
  sw: 'nesw-resize',
  nw: 'nwse-resize',
  se: 'nwse-resize',
};
// 高于搭建面板遮罩（21 / 30），低于弹层（1000）
const WINDOW_Z_INDEX = 40;

const getViewport = () => ({ width: window.innerWidth, height: window.innerHeight });

function readSavedRect() {
  return parseSavedRect(safeParse(localStorage.getItem(STORAGE_KEY) || '', 'object'), getViewport());
}

const Root = styled.div`
  position: fixed;
  z-index: ${WINDOW_Z_INDEX};
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--color-border-secondary);
  border-radius: 8px;
  background: var(--color-background-primary);
  box-shadow: var(--shadow-lg);
  & > .mingoWrap {
    flex: 1;
    min-height: 0;
  }
  & > .mingoWrap > .header {
    cursor: move;
    user-select: none;
  }
`;

const ResizeHandle = styled.div`
  position: absolute;
  z-index: 2;
  &.n,
  &.s {
    left: 8px;
    right: 8px;
    height: 6px;
  }
  &.e,
  &.w {
    top: 8px;
    bottom: 8px;
    width: 6px;
  }
  &.ne,
  &.nw,
  &.se,
  &.sw {
    width: 12px;
    height: 12px;
  }
  &.n,
  &.ne,
  &.nw {
    top: 0;
  }
  &.s,
  &.se,
  &.sw {
    bottom: 0;
  }
  &.e,
  &.ne,
  &.se {
    right: 0;
  }
  &.w,
  &.nw,
  &.sw {
    left: 0;
  }
`;

// 交互期间盖住整个视口：指针经过 iframe 等元素时事件不丢、光标保持一致、不误选中文字
const InteractionMask = styled.div`
  position: fixed;
  inset: 0;
  z-index: ${WINDOW_Z_INDEX + 1};
`;

function suppressClick(event) {
  event.stopPropagation();
  event.preventDefault();
}

export default function MingoWindow({ visible, children }) {
  const [rect, setRect] = useState(readSavedRect);
  // 当前交互：null | 'move' | 调整大小的边（n / se 等），用于渲染遮罩与光标
  const [interaction, setInteraction] = useState(null);
  // 进行中的拖拽：起点、起始位置尺寸、最新结果与解除监听函数（只在事件回调与清理中读写）
  const dragRef = useRef(null);

  // 视口变化时把窗口收回视口内
  useEffect(() => {
    const handleResize = () => setRect(prev => parseSavedRect(prev, getViewport()));

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // 卸载时解除仍在进行的拖拽监听
  useEffect(
    () => () => {
      if (dragRef.current) dragRef.current.stop();
    },
    [],
  );

  function startDrag(event, type) {
    const start = { x: event.clientX, y: event.clientY, rect };
    const drag = { type, start, active: type !== 'move', last: rect, stop: () => {} };

    const handleMove = moveEvent => {
      const dx = moveEvent.clientX - start.x;
      const dy = moveEvent.clientY - start.y;

      if (!drag.active) {
        if (Math.abs(dx) < DRAG_THRESHOLD && Math.abs(dy) < DRAG_THRESHOLD) return;
        drag.active = true;
        setInteraction(type);
      }

      const viewport = getViewport();

      drag.last =
        type === 'move' ? moveRect(start.rect, dx, dy, viewport) : resizeRect(start.rect, type, dx, dy, viewport);
      setRect(drag.last);
    };

    const handleUp = () => {
      drag.stop();
      if (!drag.active) return;
      safeLocalStorageSetItem(STORAGE_KEY, JSON.stringify(drag.last));
      // 拖拽松手时指针仍在头部按钮上，会紧跟一次 click：拦掉这一次，下一轮事件循环后恢复
      if (type === 'move') {
        window.addEventListener('click', suppressClick, true);
        setTimeout(() => window.removeEventListener('click', suppressClick, true), 0);
      }
    };

    drag.stop = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
      dragRef.current = null;
      setInteraction(null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    dragRef.current = drag;
    if (drag.active) setInteraction(type);
  }

  function handlePointerDown(event) {
    if (event.button !== 0 || dragRef.current) return;
    const handle = event.target.closest(HANDLE_SELECTOR);

    if (!handle || !event.currentTarget.contains(handle) || event.target.closest(NOT_DRAGGABLE_SELECTOR)) return;
    startDrag(event, 'move');
  }

  function handleResizeStart(event, edge) {
    if (event.button !== 0 || dragRef.current) return;
    event.preventDefault();
    event.stopPropagation();
    startDrag(event, edge);
  }

  if (!visible) return null;

  return createPortal(
    <>
      <Root
        className="mingoWindow"
        style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height }}
        onPointerDown={handlePointerDown}
      >
        {children}
        {RESIZE_EDGES.map(edge => (
          <ResizeHandle
            key={edge}
            className={edge}
            style={{ cursor: EDGE_CURSOR[edge] }}
            onPointerDown={event => handleResizeStart(event, edge)}
          />
        ))}
      </Root>
      {interaction && <InteractionMask style={{ cursor: EDGE_CURSOR[interaction] || 'move' }} />}
    </>,
    document.body,
  );
}

MingoWindow.propTypes = {
  visible: PropTypes.bool,
  children: PropTypes.node,
};
