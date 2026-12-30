import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import { useSetState } from 'react-use';
import { Icon, LoadDiv } from 'ming-ui';
import { Button, Flex } from 'ming-ui/antd-components';
import { useVerifyPasswordConfirm } from 'ming-ui/components/VerifyPasswordConfirm';
import openAuthorAjax from 'src/api/openAuthor';

// 组织、平台和旧版自建列表共用组织的 OAuth 集成开关。
const IntegrationGate = forwardRef(({ projectId, updateIsEnabled, onSavingChange, children }, ref) => {
  const [{ enabled, patEnabled, loading, saving, failed }, setState] = useSetState({
    enabled: false,
    patEnabled: false,
    loading: true,
    saving: false,
    failed: false,
  });
  const mountedRef = useRef(false);
  const loadingRef = useRef(false);
  const savingRef = useRef(false);
  const { open: openVerifyPasswordConfirm, holder: verifyPasswordConfirmHolder } = useVerifyPasswordConfirm();

  const loadSetting = useCallback(() => {
    if (loadingRef.current) return;
    loadingRef.current = true;

    return openAuthorAjax
      .getSetting({ projectId })
      .then(({ enabled, patEnabled }) => {
        if (!mountedRef.current) return;
        setState({ enabled, patEnabled, loading: false, failed: false });
        updateIsEnabled(enabled);
      })
      .catch(() => {
        if (!mountedRef.current) return;
        setState({ loading: false, failed: true });
        updateIsEnabled(null);
      })
      .finally(() => {
        loadingRef.current = false;
      });
  }, [projectId, setState, updateIsEnabled]);

  useEffect(() => {
    mountedRef.current = true;
    loadSetting();

    return () => {
      mountedRef.current = false;
    };
  }, [loadSetting]);

  // 开关写入同一个 enabled 字段，保留 PAT 设置，成功后才更新两类应用入口。
  const editSetting = useCallback(
    nextEnabled => {
      if (loadingRef.current || savingRef.current) return;

      openVerifyPasswordConfirm({
        onOk: () => {
          if (!mountedRef.current || loadingRef.current || savingRef.current) return;
          savingRef.current = true;
          setState({ saving: true });
          onSavingChange(true);

          return openAuthorAjax
            .editSetting({ projectId, enabled: nextEnabled, patEnabled })
            .then(res => {
              if (!mountedRef.current) return;
              if (res) {
                setState({ enabled: nextEnabled });
                updateIsEnabled(nextEnabled);
              } else {
                alert(_l('操作失败'), 2);
              }
            })
            .catch(() => {
              if (mountedRef.current) alert(_l('操作失败'), 2);
            })
            .finally(() => {
              savingRef.current = false;
              if (mountedRef.current) {
                setState({ saving: false });
                onSavingChange(false);
              }
            });
        },
      });
    },
    [openVerifyPasswordConfirm, projectId, patEnabled, setState, onSavingChange, updateIsEnabled],
  );

  useImperativeHandle(ref, () => ({ isEnabled: enabled, saving, handleClose: () => editSetting(false) }), [
    enabled,
    saving,
    editSetting,
  ]);

  return (
    <>
      {verifyPasswordConfirmHolder}
      {loading ? (
        <Flex className="orgManagementContent" align="center" justify="center">
          <LoadDiv />
        </Flex>
      ) : failed ? (
        <Flex className="orgManagementContent" vertical align="center" justify="center" gap={20}>
          <div>{_l('加载失败')}</div>
          <Button
            onClick={() => {
              setState({ loading: true, failed: false });
              loadSetting();
            }}
          >
            {_l('重试')}
          </Button>
        </Flex>
      ) : enabled ? (
        children
      ) : (
        <Flex className="orgManagementContent" vertical align="center" justify="center" gap={20}>
          <Icon icon="oauth" className="Font64 textTertiary" />
          <div className="Font22">{_l('OAuth 应用')}</div>
          <div>{_l('开启后，允许用户通过 OAuth 应用访问当前组织数据。')}</div>
          <Button type="primary" shape="round" loading={saving} onClick={() => editSetting(true)}>
            {_l('立即开通')}
          </Button>
        </Flex>
      )}
    </>
  );
});

export default IntegrationGate;
