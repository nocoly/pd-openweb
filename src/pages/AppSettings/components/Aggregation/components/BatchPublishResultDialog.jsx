import React from 'react';
import _ from 'lodash';
import styled from 'styled-components';
import { Alert, Button, Flex, Modal } from 'ming-ui/antd-components';

const HIDDEN_CANCEL_BUTTON_PROPS = { style: { display: 'none' } };
const CLOSE_BUTTON_PROPS = { style: { minWidth: 96, height: 36 } };
const MODAL_STYLES = { footer: { marginTop: 24 } };
const RECONFIGURE_BUTTON_STYLE = { padding: 0, height: 'auto', alignSelf: 'flex-start' };
const ALERT_STYLES = {
  root: { minHeight: 76, padding: '14px 24px', borderRadius: 7, alignItems: 'center' },
  icon: { fontSize: 28, marginInlineEnd: 24 },
  title: { marginBottom: 2 },
};

const ResultContent = styled(Flex)`
  .failureHeader,
  .failureRow {
    display: grid;
    grid-template-columns: 96px minmax(0, 1fr) 72px;
    gap: 24px;
    padding: 10px 4px;
  }

  .failureTable {
    max-height: 360px;
    overflow-y: auto;
  }

  .failureHeader {
    position: sticky;
    top: 0;
    z-index: 1;
    border-bottom: 1px solid var(--color-border-primary);
  }
`;

export default function BatchPublishResultDialog({ result, onClose, onReconfigure }) {
  const { totalCount = 0, successCount = 0, failedCount = 0, failures = [] } = result || {};

  return (
    <Modal
      open
      width={572}
      title={_l('重新发布完成')}
      cancelButtonProps={HIDDEN_CANCEL_BUTTON_PROPS}
      okButtonProps={CLOSE_BUTTON_PROPS}
      okText={_l('关闭')}
      styles={MODAL_STYLES}
      onCancel={onClose}
      onOk={onClose}
    >
      <ResultContent vertical gap={28}>
        <Alert
          showIcon
          icon={<i className="icon icon-error" />}
          type="warning"
          styles={ALERT_STYLES}
          message={
            <span className="bold textPrimary">
              {successCount > 0 ? _l('部分聚合表未能重新发布') : _l('聚合表重新发布失败')}
            </span>
          }
          description={
            <span className="textPrimary">
              {_l('共处理 %0 个：', totalCount)}
              <span className="Green">{_l('成功 %0 个', successCount)}</span>
              {_l('，')}
              <span className="textError">{_l('失败 %0 个', failedCount)}</span>
              {_l('，请处理以下问题后重试。')}
            </span>
          }
        />
        <div className="failureTable">
          <div className="failureHeader bgPrimary textSecondary bold">
            <span>{_l('名称')}</span>
            <span>{_l('失败原因')}</span>
            <span>{_l('操作')}</span>
          </div>
          {_.map(failures, (failure, index) => {
            const reasons = _.isEmpty(failure.errorMsgList) ? [_l('发布失败，请稍后再试')] : failure.errorMsgList;

            return (
              <div className="failureRow textPrimary" key={failure.aggTableId || index}>
                <span className="minWidth0 WordBreak">{failure.name || _l('未命名聚合表')}</span>
                <Flex vertical gap={4}>
                  {_.map(reasons, (reason, reasonIndex) => (
                    <span className="minWidth0 WordBreak" key={`${failure.aggTableId || index}-${reasonIndex}`}>
                      {reason}
                    </span>
                  ))}
                </Flex>
                <Flex>
                  <Button
                    type="link"
                    size="small"
                    style={RECONFIGURE_BUTTON_STYLE}
                    onClick={() => onReconfigure(failure.aggTableId)}
                  >
                    {_l('重新配置')}
                  </Button>
                </Flex>
              </div>
            );
          })}
        </div>
      </ResultContent>
    </Modal>
  );
}
