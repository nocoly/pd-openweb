import React, { useLayoutEffect, useRef, useState } from 'react';
import _ from 'lodash';
import styled from 'styled-components';

const GAP = 4;
const LINE_HEIGHT = 21;
const SELECTIONS = '.cellUsers > .cellUser, .cellDepartments > .cellDepartment, .cellOptions > .cellOption';

const Wrap = styled.div`
  position: relative;
  overflow: hidden;
  max-height: ${({ $rows }) => $rows * LINE_HEIGHT + ($rows - 1) * GAP}px;
  ${({ $visible }) =>
    $visible !== undefined &&
    `
      .cellUsers > .cellUser:nth-child(n + ${$visible + 1}),
      .cellDepartments > .cellDepartment:nth-child(n + ${$visible + 1}),
      .cellOptions > .cellOption:nth-child(n + ${$visible + 1}) {
        visibility: hidden;
        pointer-events: none;
      }
    `}
  .selectionRemaining {
    position: absolute;
    box-sizing: border-box;
    height: ${LINE_HEIGHT}px;
    line-height: ${LINE_HEIGHT}px;
    padding: 0 8px;
    border-radius: 13px;
    background: var(--color-background-tertiary);
    color: var(--color-text-secondary);
    white-space: nowrap;
  }
  .selectionMeasure {
    top: 0;
    left: 0;
    visibility: hidden;
    pointer-events: none;
  }
`;

// 保留原标签的换行位置，并为最后一行的剩余数量预留空间。
export function getSelectionOverflow(widths, width, rows, remainingWidth) {
  let row = 1;
  let right = 0;
  let result = { visible: 0, left: 0, top: 0 };

  for (let index = 0; index < widths.length; index++) {
    const itemWidth = Math.min(widths[index], width);

    if (right && right + GAP + itemWidth > width) {
      row++;
      right = 0;
    }

    if (row > rows) break;

    right += (right ? GAP : 0) + itemWidth;
    if (index === widths.length - 1) return { visible: widths.length, left: 0, top: 0 };

    if (right + GAP + remainingWidth <= width) {
      result = { visible: index + 1, left: right + GAP, top: (row - 1) * (LINE_HEIGHT + GAP) };
    } else if (row < rows) {
      result = { visible: index + 1, left: 0, top: row * (LINE_HEIGHT + GAP) };
    }
  }

  return result;
}

export default function TableSelectionOverflow({ children, rows }) {
  const ref = useRef();
  const measureRef = useRef();
  const [layout, setLayout] = useState();
  const total = layout?.total || 0;

  useLayoutEffect(() => {
    const element = ref.current;

    const measure = () => {
      const items = Array.from(element.querySelectorAll(SELECTIONS));

      if (!items.length) {
        setLayout(undefined);
        return;
      }

      if (!element.clientWidth) return;

      const container = items[0].parentElement.getBoundingClientRect();
      const bounds = element.getBoundingClientRect();
      const remainingWidth = measureRef.current.getBoundingClientRect().width;
      const next = {
        ...getSelectionOverflow(
          items.map(item => item.getBoundingClientRect().width),
          container.width,
          rows,
          remainingWidth,
        ),
        total: items.length,
        remainingWidth,
        offsetLeft: container.left - bounds.left,
        offsetTop: container.top - bounds.top,
      };
      setLayout(previous => (_.isEqual(previous, next) ? previous : next));
    };

    measure();
    const observer = window.ResizeObserver ? new window.ResizeObserver(measure) : null;
    observer?.observe(element);
    const selections = element.querySelector('.cellUsers, .cellDepartments, .cellOptions');
    if (selections) observer?.observe(selections);
    const mutations = new MutationObserver(measure);
    mutations.observe(element, { childList: true, subtree: true, characterData: true });
    if (!observer) window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      mutations.disconnect();
      if (!observer) window.removeEventListener('resize', measure);
    };
  }, [children, rows, total, layout?.remainingWidth]);

  return (
    <Wrap
      ref={ref}
      $rows={rows}
      $visible={layout?.visible}
      style={{
        '--mobile-selection-max-width': total > 1 ? `calc(100% - ${layout.remainingWidth + GAP}px)` : undefined,
      }}
    >
      {children}
      <span ref={measureRef} className="selectionRemaining selectionMeasure" aria-hidden="true">
        +{total}
      </span>
      {layout && layout.visible < total && (
        <span
          className="selectionRemaining"
          style={{ left: layout.left + layout.offsetLeft, top: layout.top + layout.offsetTop }}
        >
          +{total - layout.visible}
        </span>
      )}
    </Wrap>
  );
}
