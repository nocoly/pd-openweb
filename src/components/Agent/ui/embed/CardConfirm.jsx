import React, { useRef, useState } from 'react';
import { Info } from 'lucide-react';
import PropTypes from 'prop-types';
import styled from 'styled-components';
import { Checkbox, Flex, Tooltip } from 'ming-ui/antd-components';
import { Skel } from './Ask';
import ConfirmPlan from './ConfirmPlan';
import { BLOCK_STATUS } from './protocol';

// data = { header?, summary?, content?, backupOption? }；content 为可展开的 Markdown 方案，操作始终固定在输入区。
// 与提问卡一样固定在输入区（docked），待确认时替代输入框展示。
// 「同意执行」回传确认（respond('agree')）；「调整方案」收起卡片并聚焦输入框，由用户自行输入调整意见（respond('adjust')）。
// 所在回复不再是最后一条消息（已确认或已输入调整意见）后卡片转为已完成，按钮不可再点。

// 卡片外层：docked 时随固定层一起收缩，方案过长时由正文内部滚动
const CardWrap = styled.div`
  display: flex;
  flex-direction: column;
  min-height: 0;
`;

const Card = styled.div`
  display: flex;
  flex-direction: column;
  min-height: 0;
  border: 1px solid var(--color-border-tertiary);
  border-radius: 16px;
  background: var(--color-background-secondary);
  overflow: hidden;
  ${({ $docked }) => !$docked && 'margin: 16px 0;'}
`;

const CardHeader = styled.div`
  flex-shrink: 0;
  padding: 8px 16px;
  font-size: 13px;
  font-weight: bold;
  line-height: 20px;
  overflow-wrap: anywhere;
  color: var(--color-mingo);
  background: var(--color-mingo-transparent-light);
`;

const Summary = styled.div`
  padding: 16px 16px 0;
  font-size: 14px;
  font-weight: normal;
  line-height: 22px;
  color: var(--color-text-title);
  white-space: pre-wrap;
  word-break: break-word;
  ${({ $docked }) => $docked && 'flex: 1 1 auto; min-height: 0; overflow-y: auto;'}
`;

const Description = styled.div`
  font-size: 12px;
  line-height: 20px;
  color: var(--color-text-tertiary);
`;

const BackupRow = styled(Flex)`
  flex-shrink: 0;
  padding: 16px 16px 0;
  font-size: 13px;
`;

const InfoButton = styled.button`
  display: inline-flex;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--color-text-tertiary);
  cursor: pointer;
`;

const Actions = styled.div`
  flex-shrink: 0;
  display: flex;
  flex-direction: row;
  gap: 8px;
  padding: 16px;
`;

const ActionButton = styled.button`
  flex: 1;
  min-width: 0;
  height: 40px;
  border: 1px solid var(--color-border-secondary);
  border-radius: 5px;
  background: ${({ $primary }) => ($primary ? 'var(--color-mingo)' : 'var(--color-background-card)')};
  color: ${({ $primary }) => ($primary ? 'var(--color-white)' : 'var(--color-text-primary)')};
  font-size: 14px;
  font-weight: ${({ $primary }) => ($primary ? 'bold' : 'normal')};
  cursor: pointer;
  transition: border-color 0.18s ease;
  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      border-color: var(--color-mingo);
    }
  }
  &:disabled {
    color: var(--color-text-disabled);
    cursor: not-allowed;
  }
`;

export default function CardConfirm({ id, data, status, docked = false, respond }) {
  const agreedRef = useRef(false);
  const [selection, setSelection] = useState(null);
  const summary = (data && data.summary) || '';
  const backupOption = data?.backupOption;
  const hasBackupOption = !!backupOption && typeof backupOption === 'object' && !Array.isArray(backupOption);
  const backup = selection && selection.id === id ? selection.checked : backupOption?.defaultChecked === true;
  const hasContent = typeof data?.content === 'string' && !!data.content.trim();

  if (!summary && !hasContent && !hasBackupOption) return null;

  const interactive = !!respond && status !== BLOCK_STATUS.DONE;

  if (!docked && hasContent) {
    return <ConfirmPlan id={id} data={data} status={status} />;
  }

  function handleAgree() {
    if (!interactive || agreedRef.current) return;
    agreedRef.current = true;
    respond(hasBackupOption ? { action: 'agree', backup } : 'agree');
  }

  return (
    <CardWrap>
      <Card $docked={docked}>
        {!!data.header && <CardHeader>{data.header}</CardHeader>}
        {!!summary && (
          <Summary $docked={docked}>
            <Description>{summary}</Description>
          </Summary>
        )}
        {hasBackupOption && (
          <BackupRow align="center" gap={6}>
            <Checkbox
              checked={backup}
              disabled={!interactive}
              onChange={event => setSelection({ id, checked: event.target.checked })}
            >
              {backupOption.label}
            </Checkbox>
            {!!backupOption.description && (
              <Tooltip title={backupOption.description} trigger={['hover', 'click']}>
                <InfoButton type="button" aria-label={_l('备份说明')}>
                  <Info size={14} aria-hidden="true" />
                </InfoButton>
              </Tooltip>
            )}
          </BackupRow>
        )}
        <Actions>
          <ActionButton type="button" disabled={!interactive} onClick={() => interactive && respond('adjust')}>
            {_l('调整方案')}
          </ActionButton>
          <ActionButton type="button" $primary disabled={!interactive} onClick={handleAgree}>
            {_l('确认执行')}
          </ActionButton>
        </Actions>
      </Card>
    </CardWrap>
  );
}

CardConfirm.propTypes = {
  id: PropTypes.string,
  data: PropTypes.object,
  status: PropTypes.string,
  docked: PropTypes.bool,
  respond: PropTypes.func,
};

// 流式骨架：围栏已出现、JSON 未流完时在输入区先占位，避免裸 JSON 闪现
export function CardConfirmSkeleton({ docked = true }) {
  return (
    <Card $docked={docked}>
      <Summary $docked={docked}>
        <Skel $h={22} $w="80%" $r={6} />
      </Summary>
      <Actions>
        <Skel $h={40} $w="50%" $delay={120} $r={5} />
        <Skel $h={40} $w="50%" $delay={240} $r={5} />
      </Actions>
    </Card>
  );
}

CardConfirmSkeleton.propTypes = {
  docked: PropTypes.bool,
};
