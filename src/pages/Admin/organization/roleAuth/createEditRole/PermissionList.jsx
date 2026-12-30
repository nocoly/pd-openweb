import React, { useMemo, useState } from 'react';
import cx from 'classnames';
import _ from 'lodash';
import styled from 'styled-components';
import { Icon } from 'ming-ui';
import { Checkbox, Tooltip } from 'ming-ui/antd-components';
import { useBuriedUpgradeVersionDialog } from 'src/components/upgradeVersion';
import { PERMISSION_ENUM } from 'src/utils/domain/security/permission';
import { VersionProductType } from 'src/utils/domain/shared/productFeatures';
import { getFeatureStatus } from 'src/utils/services/project';
import { filterVisiblePermissions, PARENT_PERMISSION_IDS } from '../utils';

const PermissionListWrapper = styled.div`
  .marginLeft22 {
    margin-left: 22px;
  }
  .needLefMove {
    margin-left: -22px;
  }
  .divider {
    height: 1px;
    background: var(--color-border-secondary);
    margin: 16px 0;
  }
`;

export default function PermissionList(props) {
  const { open: buriedUpgradeVersionDialog, holder: buriedUpgradeVersionHolder } = useBuriedUpgradeVersionDialog();

  const { permissions, selectedIds = [], onChangePermission, canEdit = true, projectId } = props;
  const [foldedId, setFoldedId] = useState([]);
  const featureType = getFeatureStatus(projectId, VersionProductType.PAY);
  const computeFeatureType = getFeatureStatus(projectId, VersionProductType.compute);
  const visiblePermissions = useMemo(
    () => filterVisiblePermissions(permissions, featureType, computeFeatureType),
    [computeFeatureType, featureType, permissions],
  );

  const getAllChildIds = permission => {
    const subPermissions = permission.subPermission || [];

    if (!subPermissions.length) {
      return [];
    }

    const childIds = subPermissions.map(sub => sub.permissionId);

    return childIds.concat(subPermissions.map(sub => getAllChildIds(sub)).flat());
  };

  const findParentsByPermissionId = (permissions, targetPermissionId, parents = []) => {
    for (let item of permissions) {
      if (item.permissionId === targetPermissionId) {
        return parents; // 找到目标节点，返回当前父节点列表
      } else if ((item.subPermission || []).length > 0) {
        // 复制当前父节点列表，添加当前节点的 permissionId
        const newParents = [...parents, item];
        // 递归搜索子节点
        const found = findParentsByPermissionId(item.subPermission, targetPermissionId, newParents);

        if (found) {
          return found; // 找到目标节点的父节点列表，返回
        }
      }
    }

    return null; // 未找到目标节点
  };

  const renderPermissions = (list, deep = 1) => {
    return list.map((item, index) => {
      const isFolded = foldedId.includes(item.permissionId);
      const hasChildren = !!(item.subPermission || []).length;
      const checked = selectedIds.includes(item.permissionId);
      const permissionName = item.permissionId === PERMISSION_ENUM.OAUTH_APP ? _l('OAuth 应用') : item.permissionName;

      const onCheck = () => {
        const parents = findParentsByPermissionId(visiblePermissions, item.permissionId);
        const parentIds = parents.map(item => item.permissionId);
        const childIds = hasChildren ? getAllChildIds(item) : [];

        if (featureType === '2' && item.permissionId === PARENT_PERMISSION_IDS.PAYMENT_AND_INVOICE) {
          buriedUpgradeVersionDialog(projectId, VersionProductType.PAY);
          return;
        }

        let newIds = selectedIds;

        if (checked) {
          newIds = selectedIds.filter(
            id =>
              ![...parentIds, ...childIds, item.permissionId]
                .concat(item.permissionId === PERMISSION_ENUM.MEMBER ? PERMISSION_ENUM.DEPARTMENT : [])
                .includes(id),
          );
        } else {
          newIds = selectedIds
            .concat(childIds.concat(item.permissionId))
            .concat(
              item.permissionId === PERMISSION_ENUM.DEPARTMENT && !selectedIds.includes(PERMISSION_ENUM.MEMBER)
                ? [PERMISSION_ENUM.MEMBER]
                : [],
            );

          _.reverse(parents).forEach(parentPermission => {
            const parentChildIds = getAllChildIds(parentPermission);
            const selectCount = parentChildIds.filter(subId => newIds.includes(subId)).length;

            if (parentChildIds.length === selectCount) {
              newIds.push(parentPermission.permissionId);
            }
          });
        }

        onChangePermission(newIds);
      };

      return (
        <React.Fragment key={index}>
          <div
            className={cx('flexRow alignItemsCenter mBottom12', {
              needLefMove: hasChildren && deep !== 1,
              marginLeft22: deep === 1 && !hasChildren,
            })}
          >
            {hasChildren && (
              <Icon
                icon={isFolded ? 'arrow-right-tip' : 'arrow-down'}
                className="Font14 mRight8 pointer textTertiary hoverColorPrimary"
                onClick={() => {
                  setFoldedId(
                    isFolded ? foldedId.filter(id => id !== item.permissionId) : foldedId.concat(item.permissionId),
                  );
                }}
              />
            )}
            {canEdit ? (
              <Checkbox
                className={cx({ rootCheckbox: deep === 1 })}
                checked={checked}
                onChange={event => onCheck(!event.target.checked, undefined, event)}
              >
                {permissionName}
              </Checkbox>
            ) : (
              <span className={cx({ 'Font15 bold': deep === 1 })}>{permissionName}</span>
            )}

            {item.description && (
              <Tooltip title={item.description}>
                <Icon icon="info_outline" className="pointer textDisabled mLeft4" />
              </Tooltip>
            )}
          </div>

          {hasChildren && !isFolded && (
            <div className={deep === 1 ? 'mLeft48' : 'mLeft24'}>{renderPermissions(item.subPermission, deep + 1)}</div>
          )}

          {deep === 1 && index !== list.length - 1 && <div className="divider" />}
        </React.Fragment>
      );
    });
  };

  return (
    <PermissionListWrapper>
      {buriedUpgradeVersionHolder}
      {renderPermissions(visiblePermissions)}
    </PermissionListWrapper>
  );
}
