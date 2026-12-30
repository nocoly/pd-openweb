import React, { useRef, useState } from 'react';
import _ from 'lodash';
import { Modal, Radio } from 'ming-ui/antd-components';
import { SelectGroupPopover } from 'ming-ui/functions/quickSelectGroup';
import useFunctionWrapComponent from 'ming-ui/hooks/useFunctionWrapComponent';
import ajaxRequest from 'src/api/taskCenter';
import './css/editFolder.less';

function EditFolder({
  visible,
  onClose,
  folderId,
  visibility,
  selectGroup,
  callback,
  projectId,
  projectName = '',
  groupInfo = [],
}) {
  const [isPublic, setIsPublic] = useState(visibility !== 0);
  const [scope, setScope] = useState(() => ({
    shareProjectIds: visibility === 2 ? [projectId] : [],
    shareGroupIds: visibility === 1 ? (selectGroup || '').split(',').filter(Boolean) : [],
  }));
  const [groups, setGroups] = useState(groupInfo);
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);

  const submit = async () => {
    if (pending.current) return;
    const everyone = scope.shareProjectIds.includes(projectId);

    if (isPublic && !everyone && !scope.shareGroupIds.length) {
      alert(_l('请选择公开的范围'), 3);
      return;
    }

    const folderObj = {
      visibility: !isPublic ? 0 : everyone ? 2 : 1,
      groupIds: !isPublic ? '' : everyone ? 'everyone' : scope.shareGroupIds.join(','),
      groupInfo: isPublic && !everyone ? groups : [],
    };
    pending.current = true;
    setSaving(true);
    try {
      const source = await ajaxRequest.updateFolderVisibility({
        folderID: folderId,
        projectId,
        visibility: folderObj.visibility,
        groupID: folderObj.groupIds,
      });

      if (source.status) {
        if (_.isFunction(callback)) callback(folderObj);
        onClose();
      } else {
        alert(_l('操作失败，请稍后再试'), 2);
      }
    } catch {
      // 请求层提示错误，保留当前选择以便重试。
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };

  return (
    <Modal
      open={visible}
      wrapClassName="editFolder AppTask"
      width={570}
      title={projectName === _l('个人') ? _l('编辑项目') : _l('在组织 “%0” 下编辑项目', projectName)}
      okText={_l('保存')}
      onOk={submit}
      onCancel={onClose}
      confirmLoading={saving}
      styles={{ body: { overflow: 'visible' } }}
    >
      <div id="privateFolder" className="folderAuth" onClick={() => setIsPublic(false)}>
        <div className="ckCircle">
          <Radio checked={!isPublic} />
        </div>
        <div className="descBox">
          <div>
            <i className="icon-folder-private folderIocn" /> <span className="text">{_l('仅项目成员可见')}</span>
          </div>
          <div className="descTip">{_l('只有添加为项目成员才可以查看项目')}</div>
        </div>
      </div>
      <div id="publicFolder" className="folderAuth" onClick={() => setIsPublic(true)}>
        <div className="ckCircle">
          <Radio checked={isPublic} />
        </div>
        <div className="descBox">
          <div>
            <i className="icon-folder-public folderIocn" /> <span className="text">{_l('公开给指定群组')}</span>
          </div>
          <div className="descTip">
            <span>{_l('所选范围内的所有人都可以查看项目')}</span>
            <span id="privateGroupRange">
              <SelectGroupPopover
                className="editFolderSelectGroup"
                defaultValue={scope}
                projectId={projectId}
                isMe={false}
                everyoneOnly
                onChange={(value, selectedGroups) => {
                  const shareGroupIds = value.shareGroupIds || [];
                  setScope({
                    shareGroupIds,
                    shareProjectIds: value.shareProjectIds || [],
                    radioProjectIds: value.radioProjectIds || [],
                  });
                  setGroups(
                    shareGroupIds.map(groupID => ({
                      groupID,
                      groupName:
                        _.get(_.find(selectedGroups, { id: groupID }), 'value') ||
                        _.get(_.find(groups, { groupID }), 'groupName') ||
                        '',
                    })),
                  );
                }}
              />
            </span>
          </div>
        </div>
      </div>
    </Modal>
  );
}

export function useEditFolderDialog() {
  return useFunctionWrapComponent(EditFolder);
}
