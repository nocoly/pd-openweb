import React, { useState } from 'react';
import { Icon } from 'ming-ui';
import { Drawer } from 'ming-ui/antd-components';

export default function CustomButtonDrawer({ ContentComponent, modalContextHolder, ...props }) {
  const [isEdit, setIsEdit] = useState(props.isEdit);
  const { zIndex, onClose, isClickAway, btnI = '' } = props;

  return (
    <Drawer
      size={640}
      rootClassName="createCustomBtnConDraw Absolute"
      onClose={onClose}
      zIndex={zIndex}
      mask={{ enabled: true, closable: !!isClickAway }}
      placement="right"
      getContainer={false}
      open
      closable={false}
      styles={{ body: { padding: 0 } }}
    >
      {modalContextHolder}
      <div className="createCustomBtnCon h100 bgCard">
        <div className="flexColumn h100">
          <div className="title textPrimary t-flex alignItemsCenter Font17">
            <span className="flex">{!isEdit ? _l('添加自定义动作') : _l('编辑自定义动作')}</span>
            <Icon icon="close" className="closeIcon textTertiary Font20 pointer hoverColorPrimary" onClick={onClose} />
          </div>
          <ContentComponent {...props} key={`${btnI}_btn`} onChangeEditStatus={setIsEdit} />
        </div>
      </div>
    </Drawer>
  );
}
