import React, { useContext, useState } from 'react';
import { Check, FileText, Maximize2, Minimize2 } from 'lucide-react';
import PropTypes from 'prop-types';
import styled from 'styled-components';
import { MarkdownText } from '../MarkdownText';
import { ConfirmPlanContext } from './confirmPlanContext';
import { BLOCK_STATUS } from './protocol';

const Plan = styled.div`
  display: flex;
  flex-direction: column;
  max-height: 500px;
  margin-block: 16px;
  border: 1px solid var(--color-border-primary);
  border-radius: 8px;
  overflow: hidden;
  background: var(--color-background-card);
`;

const Toggle = styled.button`
  display: flex;
  align-items: flex-start;
  flex-shrink: 0;
  gap: 8px;
  width: 100%;
  padding: 12px;
  border: 0;
  background: transparent;
  color: var(--color-text-tertiary);
  text-align: start;
  cursor: pointer;
  svg {
    flex: none;
    margin-block: 3px;
  }
  .planInfo {
    flex: 1;
    min-width: 0;
  }
  .planTitle {
    display: block;
    color: var(--color-text-primary);
    font-size: 14px;
    font-weight: bold;
  }
  .planSummary {
    display: block;
    font-size: 12px;
    line-height: 20px;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .planLabel {
    flex: 1;
    font-size: 13px;
    font-weight: bold;
    line-height: 20px;
  }
`;

const Content = styled(MarkdownText)`
  min-height: 0;
  overflow-y: auto;
  padding: 0 14px 14px;
  && {
    font-size: 13px;
    line-height: 22px;
    ul,
    ol,
    li {
      font-size: 13px;
      line-height: 22px;
    }
    h1 {
      font-size: 16px;
    }
    h2,
    h3,
    h4,
    h5,
    h6 {
      font-size: 13px;
    }
  }
`;

const Confirmed = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--color-text-secondary);
  font-size: 13px;
`;

function PlanContent({ data, confirmed, initiallyExpanded }) {
  const [expanded, setExpanded] = useState(initiallyExpanded);

  return (
    <>
      <Plan>
        <Toggle type="button" aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>
          <FileText size={14} />
          {expanded ? (
            <span className="planLabel">{_l('执行方案')}</span>
          ) : (
            <span className="planInfo">
              <span className="planTitle">{data.header || _l('执行方案')}</span>
              {!!data.summary && <span className="planSummary">{data.summary}</span>}
            </span>
          )}
          {expanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
        </Toggle>
        {expanded && <Content>{data.content}</Content>}
      </Plan>
      {confirmed && (
        <Confirmed>
          <Check size={16} />
          {_l('执行方案·已确认')}
        </Confirmed>
      )}
    </>
  );
}

PlanContent.propTypes = {
  data: PropTypes.object.isRequired,
  confirmed: PropTypes.bool,
  initiallyExpanded: PropTypes.bool,
};

export default function ConfirmPlan({ id, data, status }) {
  const confirmedIds = useContext(ConfirmPlanContext);
  if (typeof data?.content !== 'string' || !data.content.trim()) return null;
  const confirmed = !!confirmedIds?.has(id);

  const pending = status !== BLOCK_STATUS.DONE && !confirmed;
  // 待确认方案默认展开，确认或调整后重置为收起；用户仍可手动展开历史方案。
  return (
    <PlanContent key={pending ? 'pending' : 'done'} data={data} confirmed={confirmed} initiallyExpanded={pending} />
  );
}

ConfirmPlan.propTypes = { id: PropTypes.string, data: PropTypes.object, status: PropTypes.string };
