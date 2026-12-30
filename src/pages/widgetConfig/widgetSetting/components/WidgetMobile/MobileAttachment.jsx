import React, { Fragment, useEffect, useRef, useState } from 'react';
import _ from 'lodash';
import { Checkbox, Modal, Tooltip } from 'ming-ui/antd-components';
import { getAdvanceSetting, handleAdvancedSettingChange } from 'src/utils/domain/control/advancedSetting';
import { updateConfig } from 'src/utils/domain/control/editorSetting';
import { transferValue } from 'src/utils/domain/control/value';
import { SettingItem } from '../../../styled';
import { getBatchCheckboxStatus } from '../../batch';
import DynamicDefaultValue from '../DynamicDefaultValue';
import SheetDealDataType from '../SheetDealDataType';

const getWaterMarkValue = data => {
  const { h5watermark = '', watermark } = getAdvanceSetting(data);
  const oldWatermark = _.reduce(
    safeParse(watermark || '[]'),
    (result, cur) => {
      result += '\n' + `$${cur}$`;
      return result;
    },
    '',
  );
  return h5watermark || oldWatermark.replace(/^\s+/, '') || '';
};

export default ({ from, data, onChange, globalSheetInfo, allControls = [], batchActive = [], batchMode }) => {
  let { strDefault, enumDefault2, advancedSetting = {} } = data;
  const [disableAlbum, onlyAllowMobileInput] = (strDefault || '00').split('');
  const { webcompress = '1' } = getAdvanceSetting(data);
  const { type = '' } = JSON.parse(advancedSetting.filetype || '{}');
  const [visible, setVisible] = useState(false);
  const [watermark, setWatermark] = useState('');
  const currentWaterMark = getWaterMarkValue(data);
  const getStatus = isChecked => getBatchCheckboxStatus({ data, batchActive, batchMode, isChecked });
  const captureStatus = getStatus(control => _.includes([1, 2, 3], control.enumDefault2));
  const photoStatus = getStatus(control => _.includes([1, 3], control.enumDefault2));
  const videoStatus = getStatus(control => _.includes([2, 3], control.enumDefault2));
  const desktopStatus = getStatus(control => (control.strDefault || '00')[1] === '1');
  const albumStatus = getStatus(control => (control.strDefault || '00')[0] === '1');
  const watermarkStatus = getStatus(control => Boolean(getWaterMarkValue(control)));
  const appCompressStatus = getStatus(control => _.get(control, 'advancedSetting.compress') === '1');
  const webCompressStatus = getStatus(control => _.get(control, 'advancedSetting.webcompress', '1') === '1');
  const getPhotoValue = checked => (checked ? (enumDefault2 === 2 ? 3 : 1) : enumDefault2 === 3 ? 2 : 0);
  const getVideoValue = checked => (checked ? (enumDefault2 === 1 ? 3 : 2) : enumDefault2 === 3 ? 1 : 0);
  const normalizedEnumDefault2 = useRef();
  const hasNormalizedEnumDefault2 = useRef(false);

  useEffect(() => {
    if (batchMode) return;
    if (hasNormalizedEnumDefault2.current && normalizedEnumDefault2.current === enumDefault2) return;

    hasNormalizedEnumDefault2.current = true;
    normalizedEnumDefault2.current = enumDefault2;

    if (!_.includes([1, 2, 3], enumDefault2)) {
      onChange({
        ...handleAdvancedSettingChange(data, {
          watermark: '',
          h5watermark: '',
          getsave: '0',
          getinput: '0',
        }),
        strDefault: '',
      });
    }
  }, [batchMode, data, enumDefault2, onChange]);

  return (
    <Fragment>
      {from !== 'subList' && (_.includes(['0', '1', '4'], type) || !type) && (
        <Fragment>
          <SettingItem>
            <div className="settingItemTitle">{_l('移动端输入')}</div>
            <div className="labelWrap">
              <Checkbox
                checked={batchMode ? photoStatus.checked : _.includes([1, 3], enumDefault2)}
                indeterminate={photoStatus.indeterminate}
                onChange={event => {
                  onChange(
                    { enumDefault2: getPhotoValue(event.target.checked) },
                    {
                      sourceData: { ...data, enumDefault2: getPhotoValue(!event.target.checked) },
                      batchPatch: {
                        type: 'enumFlags',
                        key: 'attachmentInput:photo',
                        path: ['enumDefault2'],
                        flag: 'first',
                        values: { none: 0, first: 1, second: 2, both: 3 },
                        checked: event.target.checked,
                      },
                    },
                  );
                }}
                size="small"
              >
                {_l('拍摄照片')}
              </Checkbox>
            </div>
            {type !== '1' && (
              <div className="labelWrap">
                <Checkbox
                  checked={batchMode ? videoStatus.checked : _.includes([2, 3], enumDefault2)}
                  indeterminate={videoStatus.indeterminate}
                  onChange={event => {
                    onChange(
                      { enumDefault2: getVideoValue(event.target.checked) },
                      {
                        sourceData: { ...data, enumDefault2: getVideoValue(!event.target.checked) },
                        batchPatch: {
                          type: 'enumFlags',
                          key: 'attachmentInput:video',
                          path: ['enumDefault2'],
                          flag: 'second',
                          values: { none: 0, first: 1, second: 2, both: 3 },
                          checked: event.target.checked,
                        },
                      },
                    );
                  }}
                  size="small"
                >
                  {_l('拍摄视频')}
                </Checkbox>
              </div>
            )}
            {captureStatus.checked && (
              <SettingItem>
                <div className="settingItemTitle Normal">{_l('选项')}</div>
                <div className="labelWrap">
                  <Checkbox
                    checked={batchMode ? desktopStatus.checked : onlyAllowMobileInput === '1'}
                    indeterminate={desktopStatus.indeterminate}
                    onChange={event =>
                      onChange(
                        {
                          strDefault: updateConfig({
                            config: strDefault || '00',
                            value: +event.target.checked,
                            index: 1,
                          }),
                        },
                        {
                          sourceData: {
                            ...data,
                            strDefault: updateConfig({
                              config: strDefault || '00',
                              value: +!event.target.checked,
                              index: 1,
                            }),
                          },
                        },
                      )
                    }
                    size="small"
                  >
                    {_l('禁止从桌面端输入')}
                  </Checkbox>
                </div>
                <div className="labelWrap">
                  <Checkbox
                    checked={batchMode ? albumStatus.checked : disableAlbum === '1'}
                    indeterminate={albumStatus.indeterminate}
                    onChange={event =>
                      onChange(
                        {
                          strDefault: updateConfig({
                            config: strDefault || '00',
                            value: +event.target.checked,
                            index: 0,
                          }),
                        },
                        {
                          sourceData: {
                            ...data,
                            strDefault: updateConfig({
                              config: strDefault || '00',
                              value: +!event.target.checked,
                              index: 0,
                            }),
                          },
                        },
                      )
                    }
                    size="small"
                  >
                    {_l('禁用相册')}
                  </Checkbox>
                </div>
                <Fragment>
                  <div className="labelWrap labelBetween">
                    <Checkbox
                      checked={batchMode ? watermarkStatus.checked : Boolean(currentWaterMark)}
                      indeterminate={watermarkStatus.indeterminate}
                      onChange={event => {
                        if (!event.target.checked) {
                          setVisible(false);
                          setWatermark('');
                          onChange(
                            {
                              ...handleAdvancedSettingChange(data, {
                                watermark: '',
                                h5watermark: '',
                              }),
                            },
                            {
                              sourceData: handleAdvancedSettingChange(data, {
                                watermark: '',
                                h5watermark: '$user$$time$',
                              }),
                            },
                          );
                        } else {
                          setVisible(true);
                          setWatermark('$user$$time$');
                        }
                      }}
                      size="small"
                    >
                      <span style={{ marginRight: '4px' }}>{_l('添加照片水印')}</span>
                      <Tooltip
                        placement="bottom"
                        title={_l('在上传照片时添加水印，可显示上传者、上传时间、地点、经纬度信息')}
                      >
                        <i className="icon-help textTertiary Font16 Hand"></i>
                      </Tooltip>
                    </Checkbox>
                    {currentWaterMark && (
                      <Tooltip placement="bottom" title={_l('设置水印内容')}>
                        <i
                          className="icon-settings textTertiary Font16 Hand Right hoverColorPrimary"
                          onClick={() => {
                            setVisible(true);
                            setWatermark(currentWaterMark);
                          }}
                        ></i>
                      </Tooltip>
                    )}
                  </div>
                </Fragment>
                <SheetDealDataType data={data} batchActive={batchActive} batchMode={batchMode} onChange={onChange} />
              </SettingItem>
            )}
          </SettingItem>
          <SettingItem>
            <div className="settingItemTitle">{_l('自动压缩图片')}</div>
            <div className="flexRow flexCenter justifyContentBetween">
              <Checkbox
                checked={batchMode ? appCompressStatus.checked : advancedSetting.compress === '1'}
                indeterminate={appCompressStatus.indeterminate}
                onChange={event =>
                  onChange(
                    handleAdvancedSettingChange(data, {
                      compress: !event.target.checked ? '0' : '1',
                    }),
                    {
                      sourceData: handleAdvancedSettingChange(data, {
                        compress: !event.target.checked ? '1' : '0',
                      }),
                    },
                  )
                }
                size="small"
              >
                <span style={{ marginRight: '4px' }}>{_l('手机App')}</span>
                <Tooltip
                  placement="bottom"
                  title={
                    <span className="WordBreak">
                      {_l('勾选后，将对图片压缩后再进行上传。未勾选时，用户可自行选择是否上传原图。')}
                    </span>
                  }
                >
                  <i className="icon-help textTertiary Font16 Hand"></i>
                </Tooltip>
              </Checkbox>
              <Checkbox
                checked={batchMode ? webCompressStatus.checked : webcompress === '1'}
                indeterminate={webCompressStatus.indeterminate}
                onChange={event =>
                  onChange(
                    handleAdvancedSettingChange(data, {
                      webcompress: !event.target.checked ? '0' : '1',
                    }),
                    {
                      sourceData: handleAdvancedSettingChange(data, {
                        webcompress: !event.target.checked ? '1' : '0',
                      }),
                    },
                  )
                }
                size="small"
              >
                <span style={{ marginRight: '4px' }}>{_l('Web移动端（H5）')}</span>
                <Tooltip
                  placement="bottom"
                  title={
                    <span className="WordBreak">
                      {_l(
                        '开启后，上传图片时将尝试压缩图片以减少文件体积。JPG/JPEG、静态 WebP 支持质量和尺寸压缩；PNG 仅支持尺寸压缩，部分其他格式可能无法压缩。未勾选时按原图上传。此配置影响：原生 H5、公开表单、外部门户及第三方平台的移动 App）',
                      )}
                    </span>
                  }
                >
                  <i className="icon-help textTertiary Font16 Hand"></i>
                </Tooltip>
              </Checkbox>
            </div>
          </SettingItem>
        </Fragment>
      )}
      <Modal
        open={visible}
        mask={{ closable: true }}
        keyboard
        title={_l('水印内容')}
        okText={_l('保存')}
        cancelText={_l('取消')}
        onCancel={() => {
          setVisible(false);
          setWatermark(currentWaterMark);
        }}
        className="SearchWorksheetDialog"
        onOk={() => {
          onChange(
            handleAdvancedSettingChange(data, {
              watermark: '',
              h5watermark: watermark,
            }),
            {
              sourceData: handleAdvancedSettingChange(data, {
                watermark: '',
                h5watermark: '',
              }),
            },
          );
          setVisible(false);
        }}
      >
        <SettingItem className="mTop10">
          <div className="settingItemTitle">
            {_l('文字')}
            <Tooltip placement="bottom" title={_l('限制显示字数为200个字符，超出部分以省略号显示')}>
              <i className="icon-help textTertiary Font16 Hand mLeft4"></i>
            </Tooltip>
          </div>
          <DynamicDefaultValue
            from={11}
            hideTitle={true}
            hideSearchAndFun={true}
            globalSheetInfo={globalSheetInfo}
            data={{
              ...handleAdvancedSettingChange(data, {
                defsource: JSON.stringify(transferValue(watermark)) || '',
                defaulttype: '',
              }),
              type: 2,
            }}
            allControls={allControls.filter(i => _.includes([2, 3, 4, 5, 6, 8, 15, 16, 46], i.type))}
            onChange={newData => {
              const { defsource } = getAdvanceSetting(newData);
              let fields = '';
              safeParse(defsource || '[]').forEach(item => {
                const { cid, rcid, staticValue } = item;

                if (cid) {
                  fields += rcid ? `$${cid}~${rcid}$` : `$${cid}$`;
                } else {
                  fields += staticValue;
                }
              });
              setWatermark(fields);
            }}
          />
        </SettingItem>
      </Modal>
    </Fragment>
  );
};
