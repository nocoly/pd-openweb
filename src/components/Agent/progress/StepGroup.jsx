import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, ChevronUp, ListChecks, Sparkles } from 'lucide-react';
import styled from 'styled-components';
import { Flex } from 'ming-ui/antd-components';
import { colors } from '../ui/tokens';
import { groupTitle, iconsByProfile, projectStepRows, stepStatus } from './labels';
import { stepIcons } from './presentation';
import { ProgressText } from './styles';

const Root = styled.section`
  padding-block: 8px;
  color: ${colors.textMuted};
  font-size: 13px;
  line-height: 22px;
  svg {
    flex-shrink: 0;
    color: ${colors.textSubtle};
  }
`;
const Header = styled.button`
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
`;
const DetailTrigger = styled.button`
  display: flex;
  align-items: center;
  gap: 10px;
  border: 0;
  background: transparent;
  padding: 0;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
  .stepIconSlot {
    position: relative;
    width: 17px;
    height: 17px;
    flex-shrink: 0;
    svg {
      position: absolute;
      inset: 0;
      transition: opacity 0.18s ease;
    }
    .stepArrow {
      opacity: 0;
    }
  }
  &[aria-expanded='true'],
  &:hover,
  &:focus-visible {
    .stepIcon {
      opacity: 0;
    }
    .stepArrow {
      opacity: 1;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .stepIconSlot svg {
      transition: none;
    }
  }
`;
const Detail = styled.div`
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  max-height: 240px;
  overflow-y: auto;
  padding-inline: 16px;
  border-inline-start: 1px solid ${colors.border};
`;
const Answer = styled.div`
  padding: 10px;
  border: 1px solid ${colors.border};
  border-radius: 6px;
`;

export function StepRow({ row, now, profile }) {
  const [expanded, setExpanded] = useState(false);
  const step = row.steps[0];
  const Icon = step.standardExecution
    ? stepIcons[row.category] || ListChecks
    : row.category === 'thinking'
      ? Sparkles
      : iconsByProfile[profile]?.[row.category] || ListChecks;
  const running = row.status === 'running';
  const seconds = Math.max(
    1,
    Math.floor(((step.finishedAt || (running ? now : step.startedAt)) - step.startedAt) / 1000),
  );
  const text = step.action === 'thinking' ? `${running ? _l('思考中') : _l('思考')} · ${seconds}s` : row.text;
  const status = stepStatus(row);
  const expandable = step.standardExecution && ['thinking', 'ask_user'].includes(step.action);
  const label = (
    <ProgressText data-running={running}>
      {text}
      {status ? ` · ${status}` : ''}
    </ProgressText>
  );

  return (
    <Flex vertical gap={8}>
      {expandable ? (
        <DetailTrigger type="button" aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>
          <span className="stepIconSlot" aria-hidden="true">
            <Icon className="stepIcon" size={17} />
            {expanded ? <ChevronUp className="stepArrow" size={17} /> : <ChevronDown className="stepArrow" size={17} />}
          </span>
          {label}
        </DetailTrigger>
      ) : (
        <Flex align="center" gap={10}>
          <Icon size={17} aria-hidden="true" />
          {label}
        </Flex>
      )}
      {expandable && expanded && (
        <Detail>
          {step.action === 'thinking' ? (
            step.content || _l('暂无思考内容')
          ) : (
            <Flex vertical gap={8}>
              {row.steps.flatMap(item =>
                (item.answers || []).map((answer, index) => (
                  <Answer key={`${item.id}:${answer.id || index}`}>
                    <Flex vertical gap={4}>
                      <span>{answer.question}</span>
                      <span>{answer.skipped ? _l('已跳过') : answer.answer || _l('未填写')}</span>
                    </Flex>
                  </Answer>
                )),
              )}
              {!row.steps.some(item => item.answers?.length) && _l('暂无回答明细')}
            </Flex>
          )}
        </Detail>
      )}
    </Flex>
  );
}

export default function StepGroup({ group }) {
  const [expanded, setExpanded] = useState(null);
  const [now, setNow] = useState(() => Date.now());
  const running = group.steps.some(step => step.status === 'running');
  const thinking = group.steps.some(step => step.action === 'thinking' && step.status === 'running');
  const settled = group.closed && (group.standardExecution || !running);
  const open = !settled || (expanded ?? false);
  const rows = projectStepRows(group);

  useEffect(() => {
    if (!thinking) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [thinking]);

  if (!group.steps.length) return null;

  return (
    <Root>
      <Flex vertical gap={12}>
        {settled && (
          <Header type="button" aria-expanded={open} onClick={() => setExpanded(!open)}>
            {groupTitle(group)}
            {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
          </Header>
        )}
        {open && (
          <Flex vertical gap={12}>
            {rows.map(row => (
              <StepRow key={row.id} row={row} now={now} profile={group.profile} />
            ))}
          </Flex>
        )}
      </Flex>
    </Root>
  );
}
