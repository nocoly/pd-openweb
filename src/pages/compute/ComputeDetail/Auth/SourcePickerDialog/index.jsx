import React from 'react';
import styled from 'styled-components';
import { Icon } from 'ming-ui';
import { Col, Flex, Modal, Row, Tooltip } from 'ming-ui/antd-components';

const SourceChoice = styled.div`
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  width: 100%;
  height: 100%;
  padding: 20px 16px;
  box-sizing: border-box;
  border: 1px solid var(--color-border-primary);
  border-radius: 6px;
  font-family: inherit;
  text-align: start;
  color: var(--color-text-primary);
  background: var(--color-background-tertiary);

  &:is(button) {
    background: var(--color-background-card);
    cursor: pointer;
  }
  &:is(button):hover,
  &:is(button):focus-visible {
    background: var(--color-primary-transparent-light);
    border-color: var(--color-primary);
  }
  .upcoming {
    position: absolute;
    inset-block-start: 10px;
    inset-inline-end: 10px;
    cursor: help;
    color: var(--color-text-secondary);
  }
`;

const SourcePickerDialog = ({ providers, onSelect, onCancel }) => (
  <Modal
    open
    title={<strong className="Font18">{_l('添加身份源')}</strong>}
    width={760}
    footer={null}
    styles={{ header: { marginBottom: 20 } }}
    onCancel={onCancel}
  >
    <Row gutter={[16, 16]} style={{ paddingBlock: '12px 8px' }}>
      {Object.entries(providers)
        .filter(([id]) => id !== 'mingdao')
        .map(([id, item]) => (
          <Col key={id} xs={24} sm={8}>
            <SourceChoice
              as={item.canAdd ? 'button' : 'div'}
              type={item.canAdd ? 'button' : undefined}
              onClick={item.canAdd ? () => onSelect(id) : undefined}
            >
              <Icon icon={item.icon} style={{ color: item.color, fontSize: 24, lineHeight: 1 }} aria-hidden="true" />
              <Flex vertical gap={8} style={{ lineHeight: '20px' }}>
                <strong className="Font14">{item.name}</strong>
                <span className="Font13 textSecondary">{item.description}</span>
              </Flex>
              {!item.canAdd && (
                <Tooltip title={_l('拼命开发中')} trigger={['hover', 'focus', 'click']}>
                  <span className="upcoming" role="img" aria-label={_l('拼命开发中')} tabIndex={0}>
                    <Icon icon="build" className="Font14" />
                  </span>
                </Tooltip>
              )}
            </SourceChoice>
          </Col>
        ))}
    </Row>
  </Modal>
);

export default SourcePickerDialog;
