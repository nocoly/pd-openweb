import React from 'react';
import { Icon, UpgradeIcon } from 'ming-ui';
import { Button, Flex } from 'ming-ui/antd-components';
import { MingoCreationInput as CreationInput } from 'src/components/Agent/host';
import { useBuriedUpgradeVersionDialog } from 'src/components/upgradeVersion';
import { VersionProductType } from 'src/utils/domain/shared/productFeatures';

export default function Header({ featureType, isFree, worksheetInfo, onOpenTrash, onAdd, btnList }) {
  const { open: buriedUpgradeVersionDialog, holder: buriedUpgradeVersionHolder } = useBuriedUpgradeVersionDialog();

  return (
    <Flex className="topBoxText" align="center" gap={16}>
      {buriedUpgradeVersionHolder}
      <div className="textCon flex">
        <h5 className="formName textPrimary Font17 Bold">{_l('自定义动作')}</h5>
        <p className="desc mTop8">
          <span className="Font13 textTertiary">{_l('自定义在查看记录详情时或批量选择记录时可执行的操作')}</span>
        </p>
      </div>
      {featureType && (
        <Button
          color="default"
          variant="text"
          icon={<Icon icon="knowledge-recycle" />}
          onClick={() => {
            // 免费版展示入口但升级拦截，避免用户进入不可用的回收站能力。
            if (isFree) {
              buriedUpgradeVersionDialog(worksheetInfo.projectId, VersionProductType.recycle);
              return;
            }

            onOpenTrash();
          }}
        >
          {_l('回收站')}
          {isFree && <UpgradeIcon />}
        </Button>
      )}
      <CreationInput
        appId={worksheetInfo.appId}
        projectId={worksheetInfo.projectId}
        worksheetId={worksheetInfo.worksheetId}
        worksheetName={worksheetInfo.name}
        objectType="custom_action"
        existingObjects={btnList}
      />
      <Button type="primary" shape="round" icon={<Icon icon="plus" />} onClick={onAdd}>
        {_l('添加按钮')}
      </Button>
    </Flex>
  );
}
