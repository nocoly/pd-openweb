import React, { useCallback, useRef } from 'react';
import styled from 'styled-components';
import { Button, Checkbox, Modal } from 'ming-ui/antd-components';
import { isHaveCharge } from 'src/utils/domain/permission/app';

const DEFAULT_BATCH_OPERATE_LIMIT = 1000;
const PERMANENT_DELETE_THRESHOLD = 1000;
const ADMIN_BATCH_DELETE_LIMIT = 100000;

const NoticeList = styled.ul`
  li {
    list-style: disc;
  }
`;

// 批量删除按角色和数量分流，两种确认共用当前业务树的 Modal 上下文。
export function useBatchDeleteConfirm() {
  const [modal, holder] = Modal.useModal();
  const pending = useRef(false);
  const open = useCallback(
    ({ selectedLength, entityName, permissionType, onDelete }) => {
      if (pending.current) return;

      const isAdmin = isHaveCharge(permissionType);
      const batchOperateLimit =
        md.global.SysSettings.worktableBatchOperateDataLimitCount || DEFAULT_BATCH_OPERATE_LIMIT;
      const recycleDays = md.global.SysSettings.worksheetRowRecycleDays || 60;
      const count = selectedLength.toLocaleString('en-US');

      // 同步拦截重复确认，并将请求返回给 Modal，以显示在途状态。
      function handleConfirm(thoroughDelete) {
        if (pending.current) return false;

        pending.current = true;
        return Promise.resolve()
          .then(() => onDelete(thoroughDelete))
          .finally(() => {
            pending.current = false;
          });
      }

      // 每次切入彻底删除都重新确认注意事项。
      function openPermanentDelete() {
        if (!isAdmin) return;

        let confirmed = false;
        const dialog = modal.confirm({
          width: 560,
          title: (
            <span className="textError flexRow alignItemsCenter">
              <i className="icon-error Font24 mRight8" aria-hidden="true" />
              {selectedLength === -1
                ? _l('确认彻底删除所选%0?', entityName)
                : _l('确认彻底删除 %0 条%1?', count, entityName)}
            </span>
          ),
          content: (
            <div>
              <div className="Bold textPrimary">
                {_l('你正在彻底删除所选记录。记录不会进入回收站，删除后无法恢复。此操作仅应用管理员可执行。')}
              </div>
              <div className="Bold textPrimary mTop16">{_l('注意：')}</div>
              <NoticeList className="mTop8 mBottom16 pLeft20">
                <li>{_l('将直接物理删除，永远无法恢复')}</li>
                <li>{_l('所选记录中锁定或无删除权限的记录将被跳过')}</li>
              </NoticeList>
              <Checkbox
                onChange={event => {
                  confirmed = event.target.checked;
                  dialog.update(previousConfig => ({
                    ...previousConfig,
                    okButtonProps: { ...previousConfig.okButtonProps, disabled: !confirmed },
                  }));
                }}
              >
                {_l('我已了解注意事项，并确认彻底删除数据')}
              </Checkbox>
            </div>
          ),
          styles: { body: { lineHeight: 1.6 } },
          okText: _l('删除'),
          cancelText: _l('取消'),
          okButtonProps: { danger: true, disabled: true },
          footerLeftElement: (
            <Button
              color="var(--color-text-secondary)"
              variant="link"
              className="pLeft0 Bold"
              disabled={selectedLength > ADMIN_BATCH_DELETE_LIMIT}
              onClick={() => {
                if (pending.current || selectedLength > ADMIN_BATCH_DELETE_LIMIT) return;

                dialog.destroy();
                openNormalDelete();
              }}
            >
              {_l('删除到回收站')}
            </Button>
          ),
          onOk: () => (confirmed ? handleConfirm(true) : false),
        });
      }

      // 普通删除保留回收站提示，管理员可切换至彻底删除。
      function openNormalDelete() {
        const dialog = modal.confirm({
          width: 480,
          title: (
            <span className="textError">
              {selectedLength === -1 ? _l('确认删除所选%0?', entityName) : _l('确认删除 %0 条%1?', count, entityName)}
            </span>
          ),
          content: isAdmin
            ? _l('删除后%0天内可在回收站找回，已锁定、无删除权限的记录将会跳过，不执行删除。', recycleDays)
            : _l(
                '批量操作单次最大支持%0行记录。点击“确认”将删除前%0行未锁定且有删除权限的记录，删除后%1天内可在回收站找回。',
                batchOperateLimit,
                recycleDays,
              ),
          okText: _l('确认'),
          cancelText: _l('取消'),
          okButtonProps: { danger: true },
          footerLeftElement:
            isAdmin && selectedLength > PERMANENT_DELETE_THRESHOLD ? (
              <Button
                type="link"
                danger
                className="pLeft0"
                onClick={() => {
                  if (pending.current) return;

                  dialog.destroy();
                  openPermanentDelete();
                }}
              >
                {_l('彻底删除')}
              </Button>
            ) : undefined,
          onOk: () => handleConfirm(false),
        });
      }

      if (isAdmin && selectedLength > PERMANENT_DELETE_THRESHOLD) {
        openPermanentDelete();
      } else {
        openNormalDelete();
      }
    },
    [modal],
  );

  return { open, holder };
}
