import React, { useState } from 'react';
import { Support } from 'ming-ui';
import { Modal } from 'ming-ui/antd-components';
import useFunctionWrapComponent from 'ming-ui/hooks/useFunctionWrapComponent';
import SelectSheetFromApp from '../SelectSheetFromApp';

function SelectRelateSheetDialog({ visible, onClose, globalSheetInfo, onSelect }) {
  const [selection, setSelection] = useState({});
  return (
    <Modal
      open={visible}
      width={416}
      title={_l('选择工作表')}
      okText={_l('确定')}
      onCancel={onClose}
      onOk={() => {
        onSelect(selection);
        onClose();
      }}
    >
      <div className="intro textTertiary">
        {_l('在表单中显示关联的记录。如：订单关联客户')}
        <Support type={3} text={_l('帮助')} href="https://help.mingdao.com/worksheet/control-relationship" />
      </div>
      <SelectSheetFromApp globalSheetInfo={globalSheetInfo} onChange={setSelection} />
    </Modal>
  );
}

export function useSelectRelateSheetDialog() {
  return useFunctionWrapComponent(SelectRelateSheetDialog);
}
