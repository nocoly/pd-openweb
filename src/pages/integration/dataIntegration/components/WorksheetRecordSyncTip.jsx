import React from 'react';
import { Icon } from 'ming-ui';
import { Tooltip } from 'ming-ui/antd-components';

const TOOLTIP_TRIGGER = ['hover', 'focus'];

export function getWorksheetRecordSyncDescription(type) {
  return type === 'source'
    ? _l('源记录的新增、修改和删除按任务配置同步，普通删除无需清空回收站。仅恢复源记录不会自动补回目的地，请核对数据。')
    : _l(
        '手动删除的记录不会随源数据更新自动恢复或重建。从回收站恢复后可继续接收更新，但恢复操作不会自动补齐删除期间的变更，请核对数据。',
      );
}

export default function WorksheetRecordSyncTip({ type }) {
  return (
    <Tooltip title={getWorksheetRecordSyncDescription(type)} placement="top" trigger={TOOLTIP_TRIGGER}>
      <Icon icon="info" className="Font14 textTertiary" role="img" tabIndex={0} aria-label={_l('记录同步')} />
    </Tooltip>
  );
}
