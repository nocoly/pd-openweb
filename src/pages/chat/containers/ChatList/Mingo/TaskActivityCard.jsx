import React, { useEffect, useRef, useState } from 'react';
import styled, { keyframes } from 'styled-components';
import { Icon } from 'ming-ui';
import { Flex, Tooltip } from 'ming-ui/antd-components';
import { clampTaskCardPosition, formatTaskDuration, TASK_CARD_HEIGHT, TASK_CARD_WIDTH } from './taskCardPosition';

const breatheDot = keyframes`
  0%, 100% { opacity: 0.6; transform: scale(0.88); }
  50% { opacity: 1; transform: scale(1); }
`;
const breatheHalo = keyframes`
  0%, 100% { opacity: 0; transform: scale(0.5); }
  15%, 85% { opacity: 0; transform: scale(0.55); }
  50% { opacity: var(--task-halo-opacity); transform: scale(1.15); }
`;
const travel = keyframes`
  from { stroke-dashoffset: var(--task-dash-offset); }
  to { stroke-dashoffset: calc(var(--task-dash-offset) - 100px); }
`;
const Card = styled(Flex)`
  position: fixed;
  z-index: 999;
  width: ${TASK_CARD_WIDTH}px;
  max-width: calc(100vw - 16px);
  height: ${TASK_CARD_HEIGHT}px;
  box-sizing: border-box;
  padding-inline: 20px;
  border: 1px solid var(--color-mingo-task-border);
  border-radius: ${TASK_CARD_HEIGHT / 2}px;
  background: var(--color-background-primary);
  box-shadow: var(--shadow-mingo-task);
  color: var(--color-mingo-task-text);
  cursor: pointer;
  touch-action: none;
  user-select: none;
  --task-dot-color: var(--color-mingo-task-running);
  --task-halo-opacity: 0.13;
  .taskIndicator {
    flex: 0 0 10px;
    width: 10px;
    height: 10px;
    position: relative;
    .taskDot,
    &::before {
      position: absolute;
      border-radius: 50%;
      background: var(--task-dot-color);
    }
    .taskDot {
      inset: 0;
      animation: ${breatheDot} 1.8s ease-in-out infinite;
    }
    &::before {
      content: '';
      inset: -4px;
      opacity: 0;
      animation: ${breatheHalo} 1.8s ease-in-out infinite;
    }
  }
  &[data-status='confirm'],
  &[data-status='answer'] {
    --task-dot-color: var(--color-mingo-task-waiting);
    --task-halo-opacity: 0.16;
  }
  &[data-status='done'] {
    --task-dot-color: var(--color-success);
  }
  &[data-status='failed'] {
    --task-dot-color: var(--color-mingo-task-failed);
  }
  &[data-status='done'],
  &[data-status='failed'] {
    .taskDot {
      animation: none;
    }
    .taskIndicator::before {
      display: none;
    }
  }
  .taskCopy {
    min-width: 0;
    flex: 1;
  }
  .taskTitle {
    font-size: 13px;
    font-weight: 500;
    line-height: 19.5px;
  }
  .taskDescription {
    font-size: 12px;
    line-height: 18px;
    color: var(--color-mingo-task-secondary);
  }
  .taskTitle,
  .taskDescription {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .taskTime {
    flex-shrink: 0;
    font-size: 11px;
    color: var(--color-mingo-task-secondary);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .taskAction {
    display: none;
    align-items: center;
    justify-content: center;
    flex: 0 0 18px;
    width: 18px;
    height: 18px;
    font-size: 18px;
    line-height: 18px;
    padding: 0;
    background: transparent;
    border: 0;
    color: var(--color-text-tertiary);
    cursor: pointer;
    .Icon {
      display: block;
      width: 18px;
      height: 18px;
      font-size: 18px;
      line-height: 18px;
    }
    &:hover {
      color: var(--color-mingo);
    }
  }
  &:hover,
  &:focus-within {
    .taskTime {
      display: none;
    }
    .taskAction {
      display: flex;
    }
  }
  .taskBorder {
    position: absolute;
    inset: -1px;
    width: calc(100% + 2px);
    height: calc(100% + 2px);
    overflow: visible;
    pointer-events: none;
    fill: none;
    stroke: var(--color-mingo-task-orbit);
    stroke-width: 1.5;
    stroke-linecap: round;
    rect {
      stroke-dashoffset: var(--task-dash-offset);
      animation: ${travel} 2.6s linear infinite;
    }
  }
  @media (hover: none) {
    .taskTime {
      display: none;
    }
    .taskAction {
      display: flex;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .taskIndicator .taskDot,
    .taskIndicator::before,
    .taskBorder rect {
      animation: none;
    }
  }
`;

const TRAIL_SEGMENTS = Array.from({ length: 40 }, (_, index) => ({
  '--task-dash-offset': `${index * 0.8}px`,
  opacity: 0.85 * (1 - index / 40) ** 1.25,
}));

const TaskBorder = React.memo(function TaskBorder() {
  const border = useRef(null);
  const [width, setWidth] = useState(TASK_CARD_WIDTH);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(border.current);
    return () => observer.disconnect();
  }, []);

  return (
    <svg ref={border} className="taskBorder" viewBox={`0 0 ${width} ${TASK_CARD_HEIGHT}`} aria-hidden="true">
      {TRAIL_SEGMENTS.map(style => (
        <rect
          key={style['--task-dash-offset']}
          x="1"
          y="1"
          width={Math.max(0, width - 2)}
          height={TASK_CARD_HEIGHT - 2}
          rx={(TASK_CARD_HEIGHT - 2) / 2}
          pathLength="100"
          strokeDasharray="1 99"
          style={style}
        />
      ))}
    </svg>
  );
});

function taskTitle(status) {
  switch (status) {
    case 'confirm':
      return _l('等待确认');
    case 'answer':
      return _l('等待回答');
    case 'done':
      return _l('已完成');
    case 'failed':
      return _l('执行失败');
    default:
      return _l('工作中...');
  }
}

const viewport = () => ({ width: window.innerWidth, height: window.innerHeight });

export default function TaskActivityCard({ task, onOpen, onDismiss }) {
  const storageKey = `mingoTaskCardPosition_${md.global.Account.accountId}`;
  const [position, setPosition] = useState(() =>
    clampTaskCardPosition(safeParse(localStorage.getItem(storageKey)), viewport()),
  );
  const [now, setNow] = useState(Date.now);
  const drag = useRef(null);
  const suppressClick = useRef(false);
  const working = task.status === 'working';
  const stoppable = ['working', 'confirm', 'answer'].includes(task.status);
  useEffect(() => {
    if (!working) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [working]);
  useEffect(() => {
    const resize = () => setPosition(previous => clampTaskCardPosition(previous, viewport()));
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);
  const duration = formatTaskDuration(
    (working ? Math.max(now, task.startedAt) : task.finishedAt || now) - task.startedAt,
  );
  return (
    <Card
      align="center"
      gap={13}
      role="button"
      tabIndex={0}
      aria-label={`${taskTitle(task.status)}，${task.description}`}
      data-status={task.status}
      style={position}
      onKeyDown={event => {
        if (event.target === event.currentTarget && ['Enter', ' '].includes(event.key)) {
          event.preventDefault();
          onOpen();
        }
      }}
      onPointerDown={event => {
        if (event.button !== 0 || event.target.closest('button')) return;
        suppressClick.current = false;
        drag.current = { x: event.clientX, y: event.clientY, ...position };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event => {
        const start = drag.current;
        if (!start) return;
        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        if (Math.hypot(dx, dy) > 4) suppressClick.current = true;
        if (suppressClick.current)
          setPosition(clampTaskCardPosition({ left: start.left + dx, top: start.top + dy }, viewport()));
      }}
      onPointerUp={() => {
        if (drag.current && suppressClick.current) safeLocalStorageSetItem(storageKey, JSON.stringify(position));
        drag.current = null;
      }}
      onPointerCancel={() => {
        drag.current = null;
        suppressClick.current = true;
      }}
      onClick={() => {
        if (suppressClick.current) {
          suppressClick.current = false;
          return;
        }

        onOpen();
      }}
    >
      {working && <TaskBorder />}
      <span className="taskIndicator" aria-hidden="true">
        <span className="taskDot" />
      </span>
      <div className="taskCopy">
        <div className="taskTitle">{taskTitle(task.status)}</div>
        <div
          className="taskDescription"
          title={working ? _l('Mingo 正在后台执行任务中，点击查看详情') : task.description}
        >
          {task.description}
        </div>
      </div>
      <span className="taskTime">{duration}</span>
      <Tooltip title={stoppable ? _l('停止工作') : _l('关闭')}>
        <button
          className="taskAction"
          aria-label={stoppable ? _l('停止工作') : _l('关闭')}
          onClick={event => {
            event.stopPropagation();
            onDismiss({ stop: stoppable });
          }}
        >
          <Icon icon={stoppable ? 'pause' : 'cancel'} />
        </button>
      </Tooltip>
    </Card>
  );
}
