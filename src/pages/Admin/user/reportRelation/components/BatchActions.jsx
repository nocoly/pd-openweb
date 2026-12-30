import React, { useRef, useState } from 'react';
import { Button, Modal, Space } from 'ming-ui/antd-components';
import { useDialogSelectUser } from 'ming-ui/functions/dialogSelectUser';
import { moveStructure, removeStructures, setBatchMode } from '../actions';
import { selectMoveTarget } from '../common';

const ACTION_BUTTON_STYLE = { paddingInline: 4 };

export default function BatchActions({ batchMode, selectedIds, dispatch, disabled, movingIds }) {
  const { open: openDialogSelectUser, holder: selectUserHolder } = useDialogSelectUser();
  const [confirmModal, confirmHolder] = Modal.useModal();
  const [removeLoading, setRemoveLoading] = useState(false);
  const removePending = useRef(false);

  // 确认后提交，同步锁定以防连续点击重复移除。
  const removeSelected = async () => {
    if (removePending.current) return;
    removePending.current = true;
    setRemoveLoading(true);
    try {
      await dispatch(removeStructures({ accountIds: selectedIds }));
    } finally {
      removePending.current = false;
      setRemoveLoading(false);
    }
  };

  if (!batchMode) {
    return (
      <>
        {confirmHolder}
        {selectUserHolder}
        <Button shape="round" disabled={disabled} onClick={() => dispatch(setBatchMode(true))}>
          {_l('批量编辑')}
        </Button>
      </>
    );
  }

  return (
    <>
      {confirmHolder}
      {selectUserHolder}
      <span className="textSecondary reportRelationBatchCount">{_l('已选择 %0 个汇报分支', selectedIds.length)}</span>
      <Space size={8}>
        <Button
          color="primary"
          variant="link"
          style={ACTION_BUTTON_STYLE}
          disabled={!selectedIds.length}
          loading={selectedIds.some(id => movingIds.includes(id))}
          onClick={() =>
            selectMoveTarget(selectedIds, openDialogSelectUser, dispatch, targetParentId =>
              confirmModal.confirm({
                title: _l('确认移动所选人员及其下属？'),
                onOk: () => {
                  dispatch(moveStructure({ accountIds: selectedIds, targetParentId }));
                },
              }),
            )
          }
        >
          {_l('移动')}
        </Button>
        <Button
          color="danger"
          variant="link"
          style={ACTION_BUTTON_STYLE}
          disabled={!selectedIds.length}
          loading={removeLoading}
          onClick={() =>
            confirmModal.confirm({
              title: <span className="textError">{_l('确认移除所选人员及其下属？')}</span>,
              okButtonProps: { danger: true },
              onOk: () => {
                removeSelected();
              },
            })
          }
        >
          {_l('移除')}
        </Button>
        <Button color="default" variant="text" onClick={() => dispatch(setBatchMode(false))}>
          {_l('取消操作')}
        </Button>
      </Space>
    </>
  );
}
