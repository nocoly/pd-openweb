import React, { Fragment, useState } from 'react';
import _ from 'lodash';
import { UpgradeIcon } from 'ming-ui';
import { Checkbox, Flex, Tooltip } from 'ming-ui/antd-components';
import { useBuriedUpgradeVersionDialog } from 'src/components/upgradeVersion';
import { getAdvanceSetting, handleAdvancedSettingChange } from 'src/utils/domain/control/advancedSetting';
import { VersionProductType } from 'src/utils/domain/shared/productFeatures';
import { getFeatureStatus } from 'src/utils/services/project';
import { getDocumentWatermarkConfig } from './documentWatermark';
import WaterMarkDialog from './WaterMarkDialog';

export default function AttachmentVerify(props) {
  const { open: buriedUpgradeVersionDialog, holder: buriedUpgradeVersionHolder } = useBuriedUpgradeVersionDialog();

  const { data, onChange, globalSheetInfo, capabilities, getCheckboxStatus, batchMode } = props;
  const { showwatermark, filetype, allowedit } = getAdvanceSetting(data);
  const [markVisible, setMarkVisible] = useState(false);
  const [docMarkVisible, setDocMarkVisible] = useState(false);
  const docWatermark = getAdvanceSetting(data, 'docwatermark') || {};

  const supportMark = !_.includes(['2', '3', '4'], safeParse(filetype || '{}').type);
  const featureType = getFeatureStatus(globalSheetInfo.projectId, VersionProductType.waterMark);
  const isLocalOrOverseas = window.platformENV.isOverseas || window.platformENV.isLocal;
  const watermarkFileSize = isLocalOrOverseas ? '10M' : '20M';
  const showDocEditSetting = md.global.Config.EnableDocEdit;

  const editFeatureType = getFeatureStatus(globalSheetInfo.projectId, VersionProductType.editAttachment);
  const has = capability => !capabilities || capabilities.includes(capability);
  const getState = (capability, isChecked) =>
    getCheckboxStatus ? getCheckboxStatus(capability, isChecked) : { checked: isChecked(data), indeterminate: false };
  const watermarkState = getState(
    'attachmentWatermark',
    control => _.get(control, 'advancedSetting.showwatermark') === '1',
  );
  const docWatermarkState = getState('attachmentDocWatermark', control => {
    const config = getAdvanceSetting(control, 'docwatermark');
    return config?.type === 1;
  });
  const onlineEditState = getState(
    'attachmentOnlineEdit',
    control => _.get(control, 'advancedSetting.allowedit') === '1',
  );
  const onlyEditSelfState = getState(
    'attachmentOnlyEditSelf',
    control => _.get(control, 'advancedSetting.onlyeditself') === '1',
  );
  const getChangeMeta = sourceData => (getCheckboxStatus ? { sourceData } : undefined);
  const showOnlineEditSetting = showDocEditSetting && has('attachmentOnlineEdit');

  return (
    <Fragment>
      {buriedUpgradeVersionHolder}
      <Flex vertical gap={24}>
        {supportMark && has('attachmentWatermark') && (
          <Flex vertical>
            <div className="Bold textTitle">{_l('图片')}</div>
            <div className="labelWrap labelBetween">
              <Checkbox
                checked={watermarkState.checked}
                indeterminate={watermarkState.indeterminate}
                onChange={event => {
                  if (featureType === '2') {
                    buriedUpgradeVersionDialog(globalSheetInfo.projectId, VersionProductType.waterMark);
                    return;
                  }

                  if (batchMode || !event.target.checked) {
                    const getData = checked =>
                      handleAdvancedSettingChange(data, {
                        watermarkstyle: '2',
                        watermarkinfo: checked ? '$user$$time$' : '',
                        showwatermark: String(+checked),
                        valuesize: '68',
                        valuestyle: '0',
                        valuecolor: '#bdbdbd',
                        watermarkdensity: '2',
                      });
                    onChange(
                      getData(event.target.checked),
                      'attachmentWatermark',
                      getChangeMeta(getData(!event.target.checked)),
                    );
                  } else {
                    setMarkVisible(true);
                  }
                }}
                size="small"
              >
                <span style={{ marginRight: '4px' }}>{_l('图片水印')}</span>
                <Tooltip
                  placement="bottom"
                  title={_l(
                    '在文件预览和下载时叠加水印。只支持文件大小%0以内图片水印。目前支持的图片的格式为：jpeg、png、tiff、bmp、heif',
                    watermarkFileSize,
                  )}
                >
                  <i className="icon-help textTertiary Font16 Hand"></i>
                </Tooltip>
                {featureType === '2' && <UpgradeIcon />}
              </Checkbox>
              {!batchMode && showwatermark === '1' && (
                <Tooltip placement="bottom" title={_l('水印设置')}>
                  <i
                    className="icon-settings textTertiary Font16 Hand Right hoverColorPrimary"
                    onClick={() => {
                      if (featureType === '2') {
                        buriedUpgradeVersionDialog(globalSheetInfo.projectId, VersionProductType.waterMark);
                        return;
                      }

                      setMarkVisible(true);
                    }}
                  ></i>
                </Tooltip>
              )}
            </div>
          </Flex>
        )}

        {(showOnlineEditSetting || has('attachmentDocWatermark')) && (
          <Flex vertical>
            <div className="Bold textTitle">{_l('文档')}</div>
            {showOnlineEditSetting && (
              <Fragment>
                <div className="labelWrap labelBetween">
                  <Checkbox
                    checked={onlineEditState.checked}
                    indeterminate={onlineEditState.indeterminate}
                    onChange={event => {
                      const checked = !event.target.checked;

                      if (editFeatureType === '2') {
                        buriedUpgradeVersionDialog(globalSheetInfo.projectId, VersionProductType.editAttachment);
                        return;
                      }

                      const getData = value =>
                        handleAdvancedSettingChange(data, {
                          allowedit: String(+value),
                          onlyeditself: String(+value),
                        });
                      onChange(getData(!checked), 'attachmentOnlineEdit', getChangeMeta(getData(checked)));
                    }}
                    size="small"
                  >
                    <span style={{ marginRight: '4px' }}>{_l('在线编辑')}</span>
                    <Tooltip
                      placement="bottom"
                      title={_l(
                        '基于WPS在线编辑能力，支持Office、WPS、PDF等主流文档格式编辑，最多10人在线协作编辑，最大文档尺寸100MB，具体可参考帮助文档说明。',
                      )}
                    >
                      <i className="icon-help textTertiary Font16 Hand"></i>
                    </Tooltip>

                    {editFeatureType === '2' && <UpgradeIcon />}
                  </Checkbox>
                </div>
                {(batchMode ? onlineEditState.checked : allowedit === '1') && has('attachmentOnlyEditSelf') && (
                  <div className="pLeft24">
                    <div className="labelWrap">
                      <Checkbox
                        checked={onlyEditSelfState.checked}
                        indeterminate={onlyEditSelfState.indeterminate}
                        onChange={event => {
                          const getData = checked =>
                            handleAdvancedSettingChange(data, { onlyeditself: String(+checked) });
                          onChange(
                            getData(event.target.checked),
                            'attachmentOnlyEditSelf',
                            getChangeMeta(getData(!event.target.checked)),
                          );
                        }}
                        size="small"
                      >
                        <span style={{ marginRight: '4px' }}>{_l('只能编辑自己上传的附件')}</span>
                        <Tooltip
                          placement="bottom"
                          title={_l('勾选后只可编辑自己上传的文档；若不勾选则有此字段编辑权限即可编辑。')}
                        >
                          <i className="icon-help textTertiary Font16 Hand"></i>
                        </Tooltip>
                      </Checkbox>
                    </div>
                  </div>
                )}
              </Fragment>
            )}
            {has('attachmentDocWatermark') && (
              <Flex className="labelWrap" align="center" justify="space-between" gap={8}>
                <Checkbox
                  checked={docWatermarkState.checked}
                  indeterminate={docWatermarkState.indeterminate}
                  onChange={event => {
                    if (featureType === '2') {
                      buriedUpgradeVersionDialog(globalSheetInfo.projectId, VersionProductType.waterMark);
                      return;
                    }

                    if (batchMode) {
                      onChange(
                        handleAdvancedSettingChange(data, {
                          docwatermark: event.target.checked
                            ? JSON.stringify(getDocumentWatermarkConfig(docWatermark, '$user$$time$'))
                            : '',
                        }),
                        'attachmentDocWatermark',
                        {
                          sourceData: data,
                          batchPatch: {
                            type: 'attachmentDocWatermark',
                            key: 'docwatermark',
                            path: ['advancedSetting', 'docwatermark'],
                            checked: event.target.checked,
                            defaults: {
                              value: '$user$$time$',
                            },
                          },
                        },
                      );
                    } else if (event.target.checked) {
                      setDocMarkVisible(true);
                    } else {
                      onChange(
                        handleAdvancedSettingChange(data, {
                          docwatermark: '',
                        }),
                      );
                    }
                  }}
                  size="small"
                >
                  <span>{_l('文档水印')}</span>
                  <Tooltip
                    placement="bottom"
                    title={_l('开启后，支持在线预览或编辑的 Word、Excel、PPT、PDF 等文档将显示水印。')}
                  >
                    <i className="icon-help textTertiary Font16 Hand" />
                  </Tooltip>
                  {featureType === '2' && <UpgradeIcon />}
                </Checkbox>
                {!batchMode && docWatermarkState.checked && (
                  <Tooltip placement="bottom" title={_l('文档水印')}>
                    <i
                      className="icon-settings textTertiary Font16 Hand hoverColorPrimary"
                      onClick={() => {
                        if (featureType === '2') {
                          buriedUpgradeVersionDialog(globalSheetInfo.projectId, VersionProductType.waterMark);
                          return;
                        }

                        setDocMarkVisible(true);
                      }}
                    />
                  </Tooltip>
                )}
              </Flex>
            )}
          </Flex>
        )}
      </Flex>
      {!batchMode && markVisible && <WaterMarkDialog {...props} onClose={() => setMarkVisible(false)} />}
      {!batchMode && docMarkVisible && (
        <WaterMarkDialog {...props} isDocument onClose={() => setDocMarkVisible(false)} />
      )}
    </Fragment>
  );
}
