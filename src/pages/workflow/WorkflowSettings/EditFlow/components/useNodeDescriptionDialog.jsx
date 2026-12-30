import React, { Fragment, useRef, useState } from 'react';
import cx from 'classnames';
import { Input, Modal } from 'ming-ui/antd-components';
import useFunctionWrapComponent from 'ming-ui/hooks/useFunctionWrapComponent';
import flowNode from '../../../api/flowNode';

function NodeDescriptionDialog({ visible, onClose, processId, item, updateNodeDesc }) {
  const [alias, setAlias] = useState(item.alias || '');
  const [desc, setDesc] = useState(item.desc || '');
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  const invalidAlias = !!alias.trim() && !/^[a-zA-Z]\w*$/.test(alias.trim());

  const submit = async () => {
    if (pending.current) return;
    if (invalidAlias) {
      alert(_l('请输入正确的别名'), 2);
      return;
    }

    pending.current = true;
    setSaving(true);
    try {
      const result = await flowNode.nodeDesc({ processId, nodeId: item.id, alias: alias.trim(), desc: desc.trim() });

      if (result) {
        updateNodeDesc(processId, item.id, alias.trim(), desc.trim());
        onClose();
      } else {
        setAlias('');
        alert(_l('该别名已存在'), 2);
      }
    } catch {
      // 请求层负责错误提示；失败时保留弹窗，允许重试。
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };

  return (
    <Modal
      open={visible}
      className="processNodeBox"
      title={_l('节点别名和说明')}
      width={540}
      okText={_l('保存')}
      onOk={submit}
      onCancel={onClose}
      confirmLoading={saving}
    >
      <Fragment>
        <div className="textPrimary">{_l('别名')}</div>
        <div className="mTop5 textSecondary Font12">
          {_l(
            '用于在邮件节点中插入动态值时指代当前节点，比使用节点ID更有辨识度。节点别名仅允许使用字母（不区分大小写）、数字和下划线组合，且必须以字母开头，不可重复。',
          )}
        </div>
        <div className="relative">
          <div className={cx('processNodeErrorMessage', { Hidden: !invalidAlias })}>
            {_l('非法字符')}
            <i className="processNodeErrorArrow" />
          </div>
          <Input
            className="mTop10"
            placeholder={_l('请输入别名')}
            value={alias}
            maxLength={64}
            onChange={event => setAlias(event.target.value)}
          />
        </div>

        <div className="textPrimary mTop15">{_l('说明')}</div>
        <textarea
          id="workflowNodeNotes"
          className="boderRadAll_4 pAll10 textPrimary mTop10"
          placeholder={_l('请输入节点说明')}
          value={desc}
          onChange={event => setDesc(event.target.value)}
        />
      </Fragment>
    </Modal>
  );
}

export function useNodeDescriptionDialog() {
  return useFunctionWrapComponent(NodeDescriptionDialog);
}
