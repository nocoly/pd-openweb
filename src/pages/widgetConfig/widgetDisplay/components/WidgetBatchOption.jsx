import React, { lazy, Suspense, useMemo, useState } from 'react';
import { CaretRightOutlined } from '@ant-design/icons';
import _, { find, flatten } from 'lodash';
import styled from 'styled-components';
import { Icon, LoadDiv } from 'ming-ui';
import { Button, Dropdown, Modal, Tabs, Tooltip } from 'ming-ui/antd-components';
import { batchCopyWidgets, handleMoveWidgets } from 'src/pages/widgetConfig/internal/editorData';
import { notInsetSectionTab, supportSettingCollapse } from 'src/utils/domain/control/capabilities';
import { NOT_NEED_SET_READONLY_CONTROL, UN_REQUIRED_WIDGET } from 'src/utils/domain/control/config';
import { fixedBottomWidgets, putControlByOrder } from 'src/utils/domain/control/editorLayout';
import { updateConfig } from 'src/utils/domain/control/editorSetting';
import { isCustomWidget } from 'src/utils/domain/control/metadata';
import {
  canSetWidgetCardStyle,
  canSetWidgetStyle,
  canSetWidgetTitleStyle,
  isSheetDisplay,
} from 'src/utils/domain/control/style';
import { batchRemoveItems } from '../../util/drag';
import {
  getBatchDefaultControl,
  getBatchSettingCapabilitySection,
  getCommonBatchSettingCapabilities,
} from '../../widgetSetting/batch';
import { getDocumentWatermarkConfig } from '../../widgetSetting/components/WidgetHighSetting/ControlSetting/AttachmentConfig/documentWatermark';
import { SettingCollapseWrap } from '../../widgetSetting/content/styled';

const BatchControlSettings = lazy(() => import('../../widgetSetting/components/BatchControlSettings'));
const StyleContent = lazy(() => import('../../widgetSetting/components/StyleContent'));
const WidgetMobile = lazy(() => import('../../widgetSetting/components/WidgetMobile'));
const WidgetPermission = lazy(() => import('../../widgetSetting/components/WidgetPermission'));
const WidgetVerify = lazy(() => import('../../widgetSetting/components/WidgetVerify'));

const WidgetBatchWrap = styled.div`
  position: absolute;
  background: var(--color-background-primary);
  top: 0;
  left: 0;
  width: 100%;
  bottom: 0;
  z-index: 9;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  .titleBox {
    flex-shrink: 0;
    height: 48px;
    padding: 8px 16px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    color: var(--color-text-primary);
    background: var(--color-border-secondary);
    .titleBtn {
      width: 32px;
      height: 32px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 3px;
      margin-right: 6px;
      font-size: 20px;
      color: var(--color-text-secondary);
      cursor: pointer;
      &:hover {
        color: var(--color-primary);
        background: var(--color-border-primary);
      }
    }
  }
  .batchTabs {
    flex: 1;
    min-height: 0;
    overflow: auto;
    overflow-x: hidden;
    .hap-tabs-nav {
      margin: 0;
      padding: 0 20px;
    }
    .hap-tabs-nav-list {
      width: 100%;
    }
    .hap-tabs-tab {
      flex: 1;
      justify-content: center;
      margin: 0 !important;
      padding: 14px 0 10px;
      color: var(--color-text-secondary);
      &:hover {
        color: var(--color-primary);
      }
      &.hap-tabs-tab-active .hap-tabs-tab-btn {
        color: var(--color-primary);
      }
    }
    .batchTabContent {
      padding: 0 20px 24px;
    }
  }
  .batchFooter {
    flex-shrink: 0;
    display: flex;
    gap: 12px;
    padding: 12px 20px;
    border-top: 1px solid var(--color-border-secondary);
    background: var(--color-background-primary);
    .batchFooterButton {
      flex: 1;
    }
  }
`;

const BATCH_IMMUTABLE_KEYS = ['controlId', 'attribute', 'row', 'col', 'sectionId', 'relationControls'];

const getJsonObject = value => {
  if (_.isPlainObject(value)) return value;
  if (typeof value !== 'string') return;

  const normalizedValue = value.trim();
  if (!normalizedValue.startsWith('{') || !normalizedValue.endsWith('}')) return;

  const result = safeParse(normalizedValue, 'object');
  return _.isPlainObject(result) ? result : undefined;
};

const createValuePatch = (previousValue, nextValue, path = []) => {
  if (_.isEqual(previousValue, nextValue)) return;

  const previousObject = getJsonObject(previousValue);
  const nextObject = getJsonObject(nextValue);

  if (nextObject && (previousObject || typeof nextValue === 'string')) {
    const changes = {};
    _.union(Object.keys(previousObject || {}), Object.keys(nextObject)).forEach(key => {
      const patch = createValuePatch(previousObject?.[key], nextObject[key], path.concat(key));
      if (patch) changes[key] = patch;
    });
    if (_.isEmpty(changes)) return;
    return { type: typeof nextValue === 'string' ? 'jsonObject' : 'object', changes };
  }

  const normalizedPreviousValue =
    _.last(path) === 'fieldPermission' && !previousValue
      ? '111'
      : !previousValue && typeof nextValue === 'string' && /^[01]+$/.test(nextValue)
        ? '0'.repeat(nextValue.length)
        : previousValue;

  if (
    typeof normalizedPreviousValue === 'string' &&
    typeof nextValue === 'string' &&
    normalizedPreviousValue.length === nextValue.length &&
    /^[01]+$/.test(normalizedPreviousValue) &&
    /^[01]+$/.test(nextValue)
  ) {
    const values = {};
    nextValue.split('').forEach((value, index) => {
      if (normalizedPreviousValue[index] !== value) values[index] = value;
    });
    if (_.isEmpty(values)) return;
    return { type: 'bits', values, fallback: normalizedPreviousValue };
  }

  return { type: 'replace', value: nextValue };
};

const mergeValuePatch = (previousPatch, nextPatch) => {
  if (!previousPatch || previousPatch.type !== nextPatch.type) return nextPatch;

  if (nextPatch.type === 'bits') {
    return { ...nextPatch, values: { ...previousPatch.values, ...nextPatch.values } };
  }

  if (_.includes(['object', 'jsonObject'], nextPatch.type)) {
    const changes = { ...previousPatch.changes };
    Object.keys(nextPatch.changes).forEach(key => {
      changes[key] = mergeValuePatch(changes[key], nextPatch.changes[key]);
    });
    return { ...nextPatch, changes };
  }

  return nextPatch;
};

const applyValuePatch = (value, patch) => {
  if (patch.type === 'replace') return patch.value;

  if (patch.type === 'bits') {
    const nextValue =
      typeof value === 'string' && value.length === patch.fallback.length ? value.split('') : patch.fallback.split('');
    Object.keys(patch.values).forEach(index => {
      nextValue[index] = patch.values[index];
    });
    return nextValue.join('');
  }

  const isJsonObject = patch.type === 'jsonObject';
  const nextValue = { ...(isJsonObject ? getJsonObject(value) : value) };
  Object.keys(patch.changes).forEach(key => {
    nextValue[key] = applyValuePatch(nextValue[key], patch.changes[key]);
  });
  return isJsonObject ? JSON.stringify(nextValue) : nextValue;
};

const supportsRequired = data => !_.includes(UN_REQUIRED_WIDGET, data.type) && !isSheetDisplay(data);

export const getBatchSettingVisibility = (batchActive = [], props = {}) => {
  const firstControl = batchActive[0];
  if (!firstControl) return {};

  const isSameType = batchActive.every(item => item.type === firstControl.type);
  const supportsAll = key => batchActive.every(data => supportSettingCollapse({ ...props, data, batchActive }, key));

  return {
    required: batchActive.every(supportsRequired),
    baseSetting: getCommonBatchSettingCapabilities(batchActive, 'base').length > 0,
    option: getCommonBatchSettingCapabilities(batchActive, 'option').length > 0 && supportsAll('option'),
    highSetting: getCommonBatchSettingCapabilities(batchActive, 'highsetting').length > 0 && supportsAll('highsetting'),
    permission: true,
    table: isSameType && getCommonBatchSettingCapabilities(batchActive, 'table').length > 0 && supportsAll('style'),
    mobile: isSameType && supportsAll('mobile'),
  };
};

const supportsReadonly = item => {
  const editable = (item.fieldPermission || '111')[1];
  return (item.type === 43 && editable === '0') || !_.includes(NOT_NEED_SET_READONLY_CONTROL, item.type);
};

const getStyleCapabilities = controls => {
  const settingControls = controls.length > 1 ? controls.map(getBatchDefaultControl) : controls;
  const title = controls.every(canSetWidgetTitleStyle);

  return {
    title,
    titleSize: title && controls.every(item => !fixedBottomWidgets(item)),
    value: settingControls.every(item => !isCustomWidget(item) && canSetWidgetStyle(item)),
    textHeight: settingControls.every(
      item => (item.type === 2 && _.includes([1, 3], item.enumDefault)) || item.type === 41,
    ),
    button: false,
    card: settingControls.every(canSetWidgetCardStyle),
  };
};

const getStyleScope = (path, controls) => {
  const key = _.last(path);
  if (_.includes(['titlecolor', 'titlestyle'], key)) return 'style:title';
  if (key === 'titlesize') return 'style:titleSize';
  if (_.includes(['valuecolor', 'valuestyle', 'valuesize'], key)) return 'style:value';
  if (_.includes(['minheight', 'maxheight'], key)) return 'style:textHeight';
  if (_.includes(['rowtitlestyle', 'cardtitlestyle', 'cardvaluestyle'], key)) return 'style:card';
  if (key === 'cardstyle') return getStyleCapabilities(controls).card ? 'style:card' : 'style:button';
  return 'style:unsupported';
};

const getBatchOperationScope = (scope, path, controls) => {
  if (scope.startsWith('setting:')) return scope;
  if (scope === 'mobile') return `mobile:${controls[0].type}`;
  if (scope === 'style') return getStyleScope(path, controls);
  return scope;
};

const isBatchOperationApplicable = (operation, controls, props = {}) => {
  if (!controls.length) return false;

  const visibility = getBatchSettingVisibility(controls, props);

  if (operation.scope === 'verify') return visibility.required;
  if (operation.scope.startsWith('setting:')) {
    const capability = operation.scope.slice('setting:'.length);
    const section = getBatchSettingCapabilitySection(capability);
    const sectionVisible = {
      base: visibility.baseSetting,
      option: visibility.option,
      highsetting: visibility.highSetting,
      table: visibility.table,
    }[section];
    return sectionVisible && getCommonBatchSettingCapabilities(controls, section).includes(capability);
  }

  if (operation.scope.startsWith('mobile:')) {
    if (
      operation.scope === 'mobile:29' &&
      controls.length > 1 &&
      operation.path[0] === 'advancedSetting' &&
      ['scancontrol', 'scancontrolid'].includes(operation.path[1])
    ) {
      return false;
    }

    return visibility.mobile && operation.scope === `mobile:${controls[0].type}`;
  }

  if (operation.scope.startsWith('permission:')) {
    const index = Number(operation.scope.split(':')[1]);
    return (
      visibility.permission &&
      (index !== 1 || controls.every(supportsReadonly)) &&
      (index !== 2 || props.from !== 'subList')
    );
  }

  if (operation.scope.startsWith('style:')) {
    return getStyleCapabilities(controls)[operation.scope.split(':')[1]];
  }

  return false;
};

export const getBatchDraftOperations = (data = {}, nextData = {}, scope, controls = [data]) => {
  if (scope === 'setting:optionShowType') {
    const value =
      data.type === 10
        ? _.get(nextData, 'advancedSetting.checktype', '0') === '1'
          ? '0'
          : '1'
        : _.get(nextData, 'advancedSetting.showtype', nextData.type === 9 ? '1' : '0');

    return [
      {
        // 不同显示方式会联动清理其他配置，按切换值保留最近一次操作顺序，不能只覆盖为最终主值。
        id: `${scope}:value:${value}`,
        scope,
        path: [],
        patch: { type: 'optionShowType', value },
      },
    ];
  }

  const operations = [];

  const addOperation = (path, previousValue, nextValue) => {
    const patch = createValuePatch(previousValue, nextValue, path);
    if (!patch) return;
    const operationScope = getBatchOperationScope(scope, path, controls);
    operations.push({ id: `${operationScope}:${path.join('.')}`, scope: operationScope, path, patch });
  };

  Object.keys(nextData).forEach(key => {
    if (key === 'advancedSetting' || _.includes(BATCH_IMMUTABLE_KEYS, key)) return;
    addOperation([key], data[key], nextData[key]);
  });
  Object.keys(nextData.advancedSetting || {}).forEach(key => {
    addOperation(['advancedSetting', key], _.get(data, ['advancedSetting', key]), nextData.advancedSetting[key]);
  });

  return operations;
};

export const getBatchChangeOperations = ({ sourceData = {}, nextData = {}, scope, controls = [], batchPatch }) => {
  const targetControls = controls.length ? controls : [sourceData];
  const operationScope = getBatchOperationScope(scope, [], targetControls);
  const customPatchOperation = batchPatch
    ? {
        id: `${operationScope}:${batchPatch.key}`,
        scope: operationScope,
        path: batchPatch.path || [],
        patch: batchPatch,
      }
    : null;
  const linkedOperations = getBatchDraftOperations(sourceData, nextData, scope, targetControls).filter(
    operation => !customPatchOperation || !_.isEqual(operation.path, customPatchOperation.path),
  );

  // 特殊半选补丁只替换它负责的字段；组件同一次 onChange 中联动清理或修改的其他字段仍完整进入草稿集合。
  return customPatchOperation ? [customPatchOperation, ...linkedOperations] : linkedOperations;
};

export const mergeBatchDraft = (draft = {}, operations = []) => {
  const nextDraft = { ...draft };
  operations.forEach(operation => {
    const previousOperation = nextDraft[operation.id];

    // 重复编辑同一路径时将最新操作移到集合末尾，保证跨能力联动按真实编辑顺序覆盖。
    if (previousOperation) delete nextDraft[operation.id];
    nextDraft[operation.id] = {
      ...operation,
      patch: mergeValuePatch(previousOperation?.patch, operation.patch),
    };
  });
  return nextDraft;
};

export const getApplicableBatchDraft = (draft = {}, controls = [], props = {}) => {
  let applicableDraft = {};

  for (let index = 0; index <= Object.keys(draft).length; index += 1) {
    const previewControls = controls.map(control => applyBatchDraftToControl(control, applicableDraft));
    const nextApplicableDraft = _.pickBy(draft, operation =>
      isBatchOperationApplicable(operation, previewControls, props),
    );

    if (_.isEqual(nextApplicableDraft, applicableDraft)) return applicableDraft;
    applicableDraft = nextApplicableDraft;
  }

  return applicableDraft;
};

export const applyBatchDraftToControl = (data = {}, draft = {}) => {
  let nextData = { ...data };
  Object.values(draft).forEach(({ path, patch }) => {
    if (patch.type === 'optionShowType') {
      if (nextData.type === 10) {
        nextData = {
          ...nextData,
          advancedSetting: {
            ...(nextData.advancedSetting || {}),
            checktype: patch.value === '0' ? '1' : '0',
            allowadd: '0',
            ...(patch.value === '0' ? { readonlyshowall: '' } : {}),
          },
        };
      } else if (nextData.type === 9) {
        nextData = {
          ...nextData,
          type: patch.value === '1' ? 9 : 11,
          ...(patch.value === '2' ? { options: (nextData.options || []).filter(item => item.key !== 'other') } : {}),
          advancedSetting: {
            ...(nextData.advancedSetting || {}),
            showtype: patch.value,
            allowadd: '0',
            ...(patch.value === '1' ? {} : { readonlyshowall: '' }),
            ...(patch.value === '2' ? { otherrequired: '0' } : {}),
          },
        };
      } else if (nextData.type === 11) {
        const { direction } = nextData.advancedSetting || {};
        nextData = {
          ...nextData,
          type: patch.value === '1' ? 9 : 11,
          ...(patch.value === '1' && _.isUndefined(direction) ? { size: 12 } : {}),
          ...(patch.value === '2' ? { options: (nextData.options || []).filter(item => item.key !== 'other') } : {}),
          advancedSetting: {
            ...(nextData.advancedSetting || {}),
            showtype: patch.value,
            ...(patch.value === '1' ? {} : { readonlyshowall: '' }),
            ...(patch.value === '2' ? { otherrequired: '0' } : {}),
          },
        };
      }

      return;
    }

    if (patch.type === 'enumFlags') {
      const currentValue = _.get(nextData, patch.path);
      const firstEnabled = _.includes([patch.values.first, patch.values.both], currentValue);
      const secondEnabled = _.includes([patch.values.second, patch.values.both], currentValue);
      const flags = {
        first: patch.flag === 'first' ? patch.checked : firstEnabled,
        second: patch.flag === 'second' ? patch.checked : secondEnabled,
      };
      const value = flags.first
        ? flags.second
          ? patch.values.both
          : patch.values.first
        : flags.second
          ? patch.values.second
          : patch.values.none;

      if (patch.path[0] === 'advancedSetting') {
        nextData.advancedSetting = { ...(nextData.advancedSetting || {}), [patch.path[1]]: value };
      } else {
        nextData[patch.path[0]] = value;
      }

      return;
    }

    if (patch.type === 'relationAction') {
      const value = nextData.enumDefault2 ?? 1;
      const nextValue =
        patch.action === 'select'
          ? patch.checked
            ? value === 10
              ? 0
              : 1
            : value === 0
              ? 10
              : 11
          : patch.checked
            ? value === 1
              ? 0
              : 10
            : value === 0
              ? 1
              : 11;
      nextData.enumDefault2 = nextValue;
      return;
    }

    if (patch.type === 'attachmentDocWatermark') {
      // 批量启用保留每个字段已有的内容和字体配置并补齐默认值，关闭时清空配置。
      nextData.advancedSetting = {
        ...(nextData.advancedSetting || {}),
        docwatermark: patch.checked
          ? JSON.stringify(getDocumentWatermarkConfig(getJsonObject(_.get(nextData, path)), patch.defaults.value))
          : '',
      };
      return;
    }

    if (path[0] === 'advancedSetting') {
      nextData.advancedSetting = {
        ...(nextData.advancedSetting || {}),
        [path[1]]: applyValuePatch(_.get(nextData, path), patch),
      };
      return;
    }

    nextData[path[0]] = applyValuePatch(nextData[path[0]], patch);
  });
  return nextData;
};

export const applyBatchDraftToWidgets = (widgets = [], controlIds = [], draft = {}, props = {}) => {
  const controlIdSet = new Set(controlIds);
  const controls = flatten(widgets).filter(item => controlIdSet.has(item.controlId));
  const applicableDraft = getApplicableBatchDraft(draft, controls, props);
  if (_.isEmpty(applicableDraft)) return widgets;

  return widgets.map(row =>
    row.map(item => {
      if (!controlIdSet.has(item.controlId)) return item;
      const nextItem = applyBatchDraftToControl(item, applicableDraft);
      return _.isEqual(item, nextItem) ? item : nextItem;
    }),
  );
};

function BatchBaseContent(props) {
  const { batchActive, batchSettingData, handleChange, handleDataChange } = props;
  const data = batchActive[0];
  const isMixedType = batchActive.some(item => item.type !== data.type);
  const visibility = getBatchSettingVisibility(batchActive, props);
  const getComponentProps = (scope, useDefaultData = false) => ({
    ...props,
    data: useDefaultData ? batchSettingData : data,
    batchMode: true,
    onChange: (nextData, changeMeta) =>
      handleDataChange(scope, nextData, {
        ...changeMeta,
        sourceData: changeMeta?.sourceData || (useDefaultData ? batchSettingData : data),
      }),
    onBatchChange: handleChange,
  });
  const renderBatchControlSettings = section => (
    <Suspense fallback={<LoadDiv className="mTop10" />}>
      <BatchControlSettings
        {...getComponentProps('setting', true)}
        section={section}
        onChange={(nextData, capability, changeMeta) =>
          handleDataChange(`setting:${capability}`, nextData, {
            ...changeMeta,
            sourceData: changeMeta?.sourceData || batchSettingData,
          })
        }
      />
    </Suspense>
  );
  const items = [
    (visibility.required || visibility.baseSetting) && {
      key: 'base',
      label: _l('基础设置'),
      children: (
        <>
          {visibility.baseSetting && renderBatchControlSettings('base')}
          {visibility.required && (
            <Suspense fallback={<LoadDiv className="mTop10" />}>
              <WidgetVerify {...getComponentProps('verify')} />
            </Suspense>
          )}
        </>
      ),
    },
    visibility.option && {
      key: 'option',
      label: _l('操作设置'),
      children: renderBatchControlSettings('option'),
    },
    visibility.highSetting && {
      key: 'highsetting',
      label: _l('高级设置'),
      children: renderBatchControlSettings('highsetting'),
    },
    visibility.permission && {
      key: 'permission',
      label: _l('字段属性'),
      children: (
        <Suspense fallback={<LoadDiv className="mTop10" />}>
          <WidgetPermission {...getComponentProps('permission')} />
        </Suspense>
      ),
    },
    visibility.mobile && {
      key: 'mobile',
      label: _l('移动端设置'),
      children: (
        <Suspense fallback={<LoadDiv className="mTop10" />}>
          <WidgetMobile {...getComponentProps('mobile', true)} />
        </Suspense>
      ),
    },
  ].filter(Boolean);

  return (
    <>
      <div className="batchCommonSettingTip Font12 textTertiary mTop12">
        {isMixedType
          ? _l('当前显示已选中的字段共同支持的配置。仅修改过的配置会应用到所选字段中。')
          : _l('仅修改过的配置会应用到所选字段中。')}
      </div>
      <SettingCollapseWrap
        key={items.map(item => item.key).join('-')}
        bordered={false}
        defaultActiveKey={items.map(item => item.key)}
        expandIcon={({ isActive }) => <CaretRightOutlined rotate={isActive ? 90 : 0} />}
        items={items}
      />
    </>
  );
}

function WidgetBatch(props) {
  const {
    allControls = [],
    batchActive,
    hasChanges,
    handleChange,
    handleConfirm,
    handleDataChange,
    handleOperate,
    handleCancel,
    batchSettingData,
  } = props;
  const sectionData = allControls.filter(i => i.type === 52);
  const isMixedType = batchActive.some(item => item.type !== batchActive[0].type);
  const visibility = getBatchSettingVisibility(batchActive, props);
  const hasStyleSettings =
    batchActive.every(canSetWidgetTitleStyle) || batchActive.every(canSetWidgetCardStyle) || visibility.table;

  return (
    <WidgetBatchWrap>
      <div className="titleBox">
        <span className="Font17 Bold">{_l('已选择 %0', batchActive.length)}</span>
        <div className="flexCenter">
          {sectionData.length > 0 && (
            <Dropdown
              trigger={['click']}
              placement="bottom"
              menu={{
                style: { minWidth: 250 },
                items: sectionData.length
                  ? sectionData.map(item => ({
                      key: item.controlId,
                      label: <div className="text overflow_ellipsis">{item.controlName}</div>,
                      onClick: () => handleOperate('move', item.controlId),
                    }))
                  : [
                      {
                        key: 'empty',
                        disabled: true,
                        label: _l('暂无分段字段'),
                      },
                    ],
              }}
            >
              <Tooltip placement="bottom" title={_l('移动到标签页')}>
                <Icon className="titleBtn" icon="drive_file_move" />
              </Tooltip>
            </Dropdown>
          )}
          <Tooltip placement="bottom" title={_l('创建字段模板')}>
            <Icon className="titleBtn" icon="borg" onClick={() => handleOperate('template')} />
          </Tooltip>
          <Tooltip placement="bottom" title={_l('复制')}>
            <Icon className="titleBtn" icon="copy" onClick={() => handleOperate('copy')} />
          </Tooltip>
          <Tooltip placement="bottom" title={_l('删除')}>
            <Icon className="titleBtn mRight0" icon="trash" onClick={() => handleOperate('delete')} />
          </Tooltip>
        </div>
      </div>

      <Tabs
        key={hasStyleSettings ? 'with-style' : 'setting-only'}
        className="batchTabs"
        centered
        defaultActiveKey="setting"
        renderTabBar={hasStyleSettings ? undefined : () => null}
        items={[
          {
            key: 'setting',
            label: (
              <Tooltip title={_l('基础配置')} placement="bottom">
                <span aria-label={_l('基础配置')}>
                  <Icon icon="settings" className="Font20" />
                </span>
              </Tooltip>
            ),
            children: (
              <div className="batchTabContent">
                <BatchBaseContent {...props} handleChange={handleChange} handleDataChange={handleDataChange} />
              </div>
            ),
          },
          {
            key: 'style',
            label: (
              <Tooltip title={_l('样式')} placement="bottom">
                <span aria-label={_l('样式')}>
                  <Icon icon="color_lens" className="Font20" />
                </span>
              </Tooltip>
            ),
            children: (
              <div className="batchTabContent">
                <div className="batchCommonSettingTip Font12 textTertiary mTop12">
                  {isMixedType
                    ? _l('当前显示已选中的字段共同支持的配置。仅修改过的配置会应用到所选字段中。')
                    : _l('仅修改过的配置会应用到所选字段中。')}
                </div>
                <Suspense fallback={<LoadDiv className="mTop10" />}>
                  <StyleContent
                    {...props}
                    data={batchSettingData}
                    batchActive={batchActive}
                    batchSourceControls={batchActive}
                    batchMode
                    batchTableContent={
                      visibility.table ? (
                        <Suspense fallback={<LoadDiv className="mTop10" />}>
                          <BatchControlSettings
                            {...props}
                            data={batchSettingData}
                            batchActive={batchActive}
                            section="table"
                            onChange={(nextData, capability, changeMeta) =>
                              handleDataChange(`setting:${capability}`, nextData, {
                                ...changeMeta,
                                sourceData: changeMeta?.sourceData || batchSettingData,
                              })
                            }
                          />
                        </Suspense>
                      ) : null
                    }
                    onChange={(nextData, changeMeta) =>
                      handleDataChange('style', nextData, {
                        ...changeMeta,
                        sourceData: changeMeta?.sourceData || batchSettingData,
                      })
                    }
                  />
                </Suspense>
              </div>
            ),
          },
        ].filter(item => item.key !== 'style' || hasStyleSettings)}
      />
      <div className="batchFooter">
        <Button className="batchFooterButton" type="primary" disabled={!hasChanges} onClick={handleConfirm}>
          {_l('确定')}
        </Button>
        <Button className="batchFooterButton" color="primary" variant="outlined" onClick={handleCancel}>
          {_l('取消')}
        </Button>
      </div>
    </WidgetBatchWrap>
  );
}

export default function WidgetBatchOption(props) {
  const [modal, contextHolder] = Modal.useModal();
  const [batchDraft, setBatchDraft] = useState({});
  const { allControls = [], widgets = [], globalSheetInfo = {}, batchActive, setBatchActive, setWidgets } = props;
  const { worksheetId } = globalSheetInfo;
  const currentBatchActive = useMemo(() => {
    const controlMap = new Map(allControls.map(item => [item.controlId, item]));
    return batchActive.map(item => controlMap.get(item.controlId) || item);
  }, [allControls, batchActive]);
  const applicableBatchDraft = useMemo(
    () => getApplicableBatchDraft(batchDraft, currentBatchActive, props),
    [batchDraft, currentBatchActive, props],
  );
  const previewBatchActive = useMemo(
    () => currentBatchActive.map(item => applyBatchDraftToControl(item, applicableBatchDraft)),
    [applicableBatchDraft, currentBatchActive],
  );
  const batchSettingControls = useMemo(
    () =>
      currentBatchActive.length > 1 ? currentBatchActive.map(item => getBatchDefaultControl(item)) : currentBatchActive,
    [currentBatchActive],
  );
  const previewBatchSettingControls = useMemo(
    () => batchSettingControls.map(item => applyBatchDraftToControl(item, applicableBatchDraft)),
    [applicableBatchDraft, batchSettingControls],
  );

  const handleDraftDataChange = (scope, nextData, changeMeta = {}) => {
    const sourceData = changeMeta.sourceData || previewBatchActive[0];
    const operations = getBatchChangeOperations({
      sourceData,
      nextData,
      scope,
      controls: currentBatchActive,
      batchPatch: changeMeta.batchPatch,
    });
    if (!operations.length) return;
    setBatchDraft(draft => mergeBatchDraft(draft, operations));
  };

  const handleConfirm = () => {
    const controlIds = currentBatchActive.map(item => item.controlId);
    setWidgets(currentWidgets => applyBatchDraftToWidgets(currentWidgets, controlIds, batchDraft, props));
    setBatchActive([]);
  };

  const handleOperate = (mode, id) => {
    const selectWidgets = currentBatchActive.map(i => {
      return { ...i, ...(id ? { sectionId: id } : {}) };
    });

    if (mode === 'move') {
      const filterSelectWidgets = selectWidgets.filter(i => !notInsetSectionTab(i));
      // 按原有展示顺序添加，不按批量选中顺序
      const orderWidgets = flatten(putControlByOrder(filterSelectWidgets));
      // 先删除原有控件
      const deleteMoveItems = batchRemoveItems(widgets, filterSelectWidgets);
      // 再批量添加
      handleMoveWidgets(
        // 根据原有排序按顺序移动
        orderWidgets,
        { ...props, activeWidget: find(allControls, a => a.controlId === id), widgets: deleteMoveItems },
      );
      setBatchActive([]);
      return;
    }

    if (mode === 'template') {
      props.openCreateTemplateDialog({ ...props, templateControls: selectWidgets });
      return;
    }

    if (mode === 'copy') {
      batchCopyWidgets(props, selectWidgets);
      setBatchActive([]);
      return;
    }

    if (mode === 'delete') {
      modal.confirm({
        title: <span className="textError">{_l('确定要删除%0字段？', batchActive.length)}</span>,
        content: _l('删除后可在字段回收站保留60天（免费版删除后无法恢复）'),
        okText: _l('删除'),
        cancelText: _l('取消'),
        okButtonProps: {
          danger: true,
        },
        onOk: () => {
          const deleteWidgets = [];
          selectWidgets.map(i => {
            deleteWidgets.push(i);
            // 如果是关联本表 则要删除对应的控件
            if (i.type === 29 && i.dataSource === worksheetId) {
              const currentRelate = find(allControls, a => a.controlId === i.sourceControlId);
              if (currentRelate) deleteWidgets.push(currentRelate);
            }
          });
          setWidgets(batchRemoveItems(widgets, deleteWidgets));
          setBatchActive([]);
        },
      });
    }
  };

  return (
    <>
      {contextHolder}
      <WidgetBatch
        {...props}
        allControls={allControls}
        batchActive={previewBatchActive}
        batchSettingData={previewBatchSettingControls[0]}
        hasChanges={!_.isEmpty(applicableBatchDraft)}
        handleChange={(value, key) => {
          if (key !== 'fieldPermission') return;

          const getFieldPermission = bitValue =>
            updateConfig({
              config: previewBatchActive[0].fieldPermission || '111',
              ...value,
              value: bitValue,
            });

          handleDraftDataChange(
            `permission:${value.index}`,
            { fieldPermission: getFieldPermission(value.value) },
            {
              sourceData: { ...previewBatchActive[0], fieldPermission: getFieldPermission(+!value.value) },
            },
          );
        }}
        handleConfirm={handleConfirm}
        handleDataChange={handleDraftDataChange}
        handleCancel={() => setBatchActive([])}
        handleOperate={handleOperate}
      />
    </>
  );
}
