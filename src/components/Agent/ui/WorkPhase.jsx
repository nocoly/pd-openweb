import React, { useState } from 'react';
import styled from 'styled-components';
import { formatElapsedDuration } from 'src/utils/domain/shared/time';
import StepGroup from '../progress/StepGroup';
import { IconChevronDown, IconChevronRight } from './icons';
import { MarkdownText } from './MarkdownText';
import { Reasoning } from './Reasoning';
import { colors, spacing } from './tokens';

const Root = styled.section`
  margin: ${p => (p.$open ? '8px 0' : '8px 0 0')};
`;

const Trigger = styled.button`
  display: inline-flex;
  align-items: center;
  gap: ${spacing.sm};
  border: 0;
  background: transparent;
  padding: 0;
  color: ${colors.textMuted};
  font-size: 13px;
  line-height: 20px;
  cursor: pointer;

  svg.chev {
    width: 16px;
    height: 16px;
    color: ${colors.textSubtle};
  }
`;

const Label = styled.span`
  font-weight: 600;
  color: ${colors.textMuted};
`;

const Duration = styled.span`
  color: ${colors.textSubtle};
`;

// 展开内容：左竖线 + 一层缩进，与「已思考」交互保持一致
const Content = styled.div`
  margin-top: 8px;
  padding-left: 20px;
  border-left: 1px solid ${p => (p.$inline ? 'transparent' : colors.border)};
  color: ${colors.text};
`;

// 工作阶段：<workEnd /> 之前的所有部件折叠成「已工作」，点击展开。items 为有序子部件，
// reasoning 嵌成可再次展开的「已思考」折叠块（限高、用切分时算好的真实时长），text 为正文叙述，
// 一并缩进收纳在「已工作」里。时长由流式层捕获的 startedAt / finishedAt 计算（组件出现时该阶段已结束）。
// lead：折进本段之前的内容（如同一轮里卡片作答前的回复与作答回顾），展开时排在子部件之前。
export function WorkPhase({
  items = [],
  lead = null,
  startedAt,
  finishedAt,
  summary,
  progress,
  defaultOpen = false,
  durationMs,
  inline = false,
  className,
}) {
  const [open, setOpen] = useState(defaultOpen);
  const milliseconds =
    durationMs !== undefined
      ? durationMs
      : summary
        ? summary.durationSeconds == null
          ? null
          : summary.durationSeconds * 1000
        : startedAt != null && finishedAt != null
          ? finishedAt - startedAt
          : null;
  const duration = milliseconds == null ? '' : milliseconds === 0 ? _l('%0秒', 0) : formatElapsedDuration(milliseconds);
  const pending = progress && progress.status !== 'loaded';

  return (
    <Root className={className} $open={open || inline}>
      {!inline && (
        <Trigger
          type="button"
          aria-expanded={open}
          onClick={() => {
            if (!open && progress && progress.status === 'idle') progress.load();
            setOpen(v => !v);
          }}
        >
          {open ? <IconChevronDown className="chev" /> : <IconChevronRight className="chev" />}
          <Label>{_l('已工作')}</Label>
          {duration && <Duration>{duration}</Duration>}
        </Trigger>
      )}
      {(open || inline) && (
        <Content $inline={inline}>
          {lead}
          {pending && (
            <div role="status">
              {progress.status === 'loading' || progress.status === 'idle'
                ? _l('加载中…')
                : progress.status === 'empty'
                  ? _l('暂无过程记录')
                  : progress.status === 'unsupported'
                    ? _l('暂不支持查看执行过程')
                    : progress.status === 'missing'
                      ? _l('消息已变更，请刷新会话')
                      : _l('加载执行过程失败')}
              {progress.status === 'error' && progress.retry && (
                <Trigger type="button" onClick={progress.load}>
                  {_l('重试')}
                </Trigger>
              )}
            </div>
          )}
          {!pending &&
            items.map((child, idx) =>
              child.kind === 'step-group' ? (
                <StepGroup key={child.id} group={child} />
              ) : child.kind === 'reasoning' ? (
                <Reasoning key={`wr-${idx}`} startedAt={child.ts} finishedAt={child.finishedAt}>
                  {child.text}
                </Reasoning>
              ) : (
                <MarkdownText key={`wt-${idx}`}>{child.text || ''}</MarkdownText>
              ),
            )}
        </Content>
      )}
    </Root>
  );
}

export default WorkPhase;
