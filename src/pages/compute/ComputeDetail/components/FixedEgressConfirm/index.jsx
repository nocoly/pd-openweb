import React from 'react';
import ExclamationCircleFilled from '@ant-design/icons/es/icons/ExclamationCircleFilled';
import { Flex, Modal } from 'ming-ui/antd-components';

const FixedEgressConfirm = ({ onOk, onCancel, zIndex, confirmLoading }) => (
  <Modal
    open
    width={416}
    zIndex={zIndex}
    closable={false}
    confirmLoading={confirmLoading}
    title={_l('固定出口 IP')}
    okText={_l('确认开启')}
    cancelText={_l('取消')}
    onCancel={onCancel}
    onOk={onOk}
  >
    <Flex align="start" gap={12} className="bgSecondary textSecondary" style={{ padding: 16, borderRadius: 6 }}>
      <ExclamationCircleFilled aria-hidden="true" className="Font16 textWarning" />
      <Flex vertical gap={8}>
        <span>{_l('开启后，每天额外消耗')}</span>
        <strong className="Font18 textPrimary">{_l('%0 信用点 / 天', 2)}</strong>
        <span>{_l('关闭当天仍计费，次日起不再扣费。')}</span>
      </Flex>
    </Flex>
  </Modal>
);

export default FixedEgressConfirm;
