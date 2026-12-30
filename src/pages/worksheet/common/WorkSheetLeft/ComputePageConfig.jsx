import React, { useEffect, useRef, useState } from 'react';
import { Checkbox, Flex, Modal, Radio } from 'ming-ui/antd-components';
import appManagementApi from 'src/api/appManagement';
import homeAppApi from 'src/api/homeApp';
import ComputeWebsiteSelect from 'src/components/ComputeWebsiteSelect';
import { updatePageInfo } from 'src/pages/customPage/redux/action';
import { getAppSectionRef } from 'src/pages/PageHeader/AppPkgHeader/LeftAppGroup';
import { updateSheetListAppItem } from 'src/pages/worksheet/redux/actions/sheetList';
import store from 'src/redux/configureStore';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';

export default function ComputePageConfig({
  configuration,
  projectId,
  computeId: initialComputeId = '',
  onChange,
  disabled = false,
}) {
  const [computeId, setComputeId] = useState(initialComputeId);
  const [openType, setOpenType] = useState(configuration?.openType || '1');
  const [hideHeaderBar, setHideHeaderBar] = useState(configuration?.hideHeaderBar !== '0');

  useEffect(() => {
    onChange?.({
      createType: 2,
      computeId,
      configuration: { customPageType: '2', openType, hideHeaderBar: hideHeaderBar ? '1' : '0' },
    });
  }, [computeId, openType, hideHeaderBar, onChange]);

  return (
    <Flex vertical gap={24}>
      <ComputeWebsiteSelect
        projectId={projectId}
        defaultValue={initialComputeId}
        onChange={setComputeId}
        disabled={disabled}
      />
      <Flex vertical gap={16}>
        <div className="Bold">{_l('打开方式')}</div>
        <Radio.Group disabled={disabled} value={openType} onChange={event => setOpenType(event.target.value)}>
          <Flex gap={28} wrap>
            <Radio value="1">{_l('嵌入页面')}</Radio>
            <Radio value="2">{_l('新窗口打开')}</Radio>
          </Flex>
        </Radio.Group>
      </Flex>
      {openType === '1' && (
        <Checkbox
          disabled={disabled}
          checked={hideHeaderBar}
          onChange={event => setHideHeaderBar(event.target.checked)}
        >
          {_l('隐藏标题栏')}
        </Checkbox>
      )}
    </Flex>
  );
}

export function ManageComputePageDialog({
  onCancel,
  projectId,
  appId,
  groupId,
  appItem,
  updateSheetListAppItem: updateItem,
  onSaved,
}) {
  const { configuration, externalLinkId: computeId, workSheetId, parentGroupId } = appItem;
  const [data, setData] = useState({ computeId: computeId || '', configuration });
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  const mounted = useRef(true);
  const appSectionId = parentGroupId || groupId;
  const selectedId = typeof data.computeId === 'string' ? data.computeId.trim() : '';
  const canSave = !!appId && !!appSectionId && !!workSheetId && !!selectedId;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const handleSave = async () => {
    if (!canSave || pending.current) return;
    pending.current = true;
    setSaving(true);
    const nextConfiguration = {
      openType: '1',
      hideHeaderBar: '1',
      ...configuration,
      ...data.configuration,
      customPageType: '2',
    };

    try {
      const result = await appManagementApi.editWorkSheetInfoForApp({
        type: 1,
        appId,
        appSectionId,
        workSheetId,
        computeId: selectedId,
        configuration: nextConfiguration,
      });
      if (!mounted.current) return;
      if (!result) {
        alert(_l('保存失败'), 2);
        return;
      }

      // 保存后刷新条目地址；不能把旧关联的地址沿用到新网站。
      let urlTemplate = '';

      try {
        const items = await homeAppApi.getItemDetailByAppId({ appId, itemIds: [workSheetId] }, { silent: true });
        urlTemplate = items?.[0]?.urlTemplate || '';
      } catch (error) {
        if (mounted.current) alertIfNotUnauthorized(error, _l('保存成功，无法获取网站应用地址'), 2);
      }

      if (!mounted.current) return;
      const nextData = { createType: 2, externalLinkId: selectedId, configuration: nextConfiguration, urlTemplate };
      const { currentPcNaviStyle } = store.getState().appPkg;

      if ([1, 3].includes(currentPcNaviStyle)) {
        getAppSectionRef(groupId).dispatch(updateSheetListAppItem(workSheetId, nextData));
        store.dispatch(updatePageInfo({ flag: Date.now() }));
      } else {
        updateItem(workSheetId, nextData);
      }

      onSaved?.(nextData);
      onCancel();
    } catch (error) {
      if (mounted.current) alertIfNotUnauthorized(error, _l('保存失败'), 2);
    } finally {
      pending.current = false;
      if (mounted.current) setSaving(false);
    }
  };

  return (
    <Modal
      open
      title={_l('编辑网站页面')}
      width={720}
      okText={_l('保存')}
      okButtonProps={{ disabled: !canSave || saving, loading: saving }}
      mask={{ closable: !saving }}
      keyboard={!saving}
      onOk={handleSave}
      onCancel={() => !pending.current && onCancel()}
    >
      <ComputePageConfig
        key={`${projectId || ''}:${computeId || ''}`}
        configuration={configuration}
        projectId={projectId}
        computeId={computeId}
        onChange={setData}
        disabled={saving}
      />
    </Modal>
  );
}
