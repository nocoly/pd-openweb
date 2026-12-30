import React, { useEffect, useState } from 'react';
import { useSetState } from 'react-use';
import cx from 'classnames';
import _ from 'lodash';
import styled from 'styled-components';
import { ColorPicker, Icon, LoadDiv } from 'ming-ui';
import { Button, Flex, InputNumber, Modal, Radio, Segmented, Select, Slider, Tooltip } from 'ming-ui/antd-components';
import attachmentAjax from 'src/api/attachment.js';
import { SettingItem } from 'src/pages/widgetConfig/styled';
import 'src/pages/widgetConfig/styled/style.less';
import { getAdvanceSetting, handleAdvancedSettingChange } from 'src/utils/domain/control/advancedSetting';
import { transferValue } from 'src/utils/domain/control/value';
import DynamicDefaultValue from '../../../DynamicDefaultValue';
import { SectionItem } from '../../../SplitLineConfig/style';
import {
  DOCUMENT_WATERMARK_FONTS,
  getDocumentWatermarkColor,
  getDocumentWatermarkConfig,
  parseDocumentWatermarkFont,
} from './documentWatermark';

const defaultImg = `https://fp1.mingdaoyun.cn/resources/preview_background.png`;

const WaterMarkSettingWrap = styled.div`
  display: flex;
  .settingContent {
    flex: 1;
    min-width: 0;
    padding-right: ${props => (props.$isDocument ? 0 : '24px')};
    .label {
      width: 130px;
    }
    .colorWrap {
      width: 140px;
      height: 36px;
      display: flex;
      align-items: center;
      background: var(--color-background-primary);
      border: 1px solid var(--color-border-primary);
      border-radius: 3px;
      padding: 4px;
      .colorCon {
        flex: 1;
        min-width: 0;
        height: 28px;
        border: 1px solid var(--color-text-placeholder);
        border-radius: 3px;
      }
      i {
        margin: 0 10px;
      }
    }
    .positionBox {
      border-right: 1px solid var(--color-background-secondary);
      border-bottom: 1px solid var(--color-background-secondary);
      border-radius: 3px;
      tr {
        display: flex;
      }
      td {
        font-size: 12px;
        min-width: 80px;
        height: 44px;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 1px solid var(--color-background-secondary);
        border-right: none;
        border-bottom: none;
        cursor: pointer;
        &.active,
        &:hover {
          color: var(--color-primary);
        }
        &.active {
          font-weight: bold;
        }
      }
    }
  }
  .previewContent {
    width: 280px;
    padding-left: 24px;
    display: flex;
    flex-direction: column;
    align-items: center;
    .previewWrap {
      width: 100%;
      height: 210px;
      border-radius: 3px;
      border: 1px solid var(--color-border-primary);
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 14px;
    }
    .imageBox {
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      background-image: url(${props => props.$previewUrl || defaultImg});
      background-repeat: no-repeat;
      background-position: center;
      background-size: 100% 100%;
      .defaultText {
        font-size: 33px;
        color: rgba(0, 0, 0, 0.2);
      }
    }
  }
  .markStyleContent {
    flex: 1;
    min-width: 0;
    display: flex;
    .markStyleItem {
      width: 120px;
      margin-right: 56px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      .itemExample {
        width: 120px;
        height: 92px;
        overflow: hidden;
        background: var(--color-background-primary);
        border: 1px solid var(--color-border-primary);
        border-radius: 3px;
        margin-bottom: 6px;
        cursor: pointer;
        &:hover {
          box-shadow: rgba(0, 0, 0, 0.1) 0px 2px 6px;
        }
      }
      .ant-radio-wrapper {
        margin: 0 !important;
      }
      .singleWatermarkExample,
      .denseWatermarkExample {
        width: 100%;
        height: 100%;
        color: var(--color-text-disabled);
        font-size: 24px;
        line-height: 1;
        white-space: nowrap;
      }
      .denseWatermarkExample {
        font-size: 13px;
        span {
          transform: rotate(-45deg);
        }
      }
    }
  }
  .colorBox {
    width: 32px;
    height: 32px;
    border-radius: 3px;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-right: 20px;
    cursor: pointer;
    border: 1px solid var(--color-border-primary);
    box-sizing: border-box;
    &.active {
      border: 1px solid var(--color-primary);
    }
  }
`;

const COLORS = ['#F5F5F5', '#E0E0E0', '#BDBDBD', '#9E9E9E', '#757575'];

const getMarkStyleOptions = () => [
  {
    text: _l('水平'),
    value: '2',
  },
  { text: _l('密集'), value: '3' },
];

const getMaskFontOptions = isDocument => [
  { label: _l('仿宋'), value: isDocument ? DOCUMENT_WATERMARK_FONTS[0] : '0' },
  { label: isDocument ? _l('小标宋') : _l('书宋'), value: isDocument ? DOCUMENT_WATERMARK_FONTS[2] : '2' },
  { label: _l('黑体'), value: isDocument ? DOCUMENT_WATERMARK_FONTS[1] : '1' },
  { label: _l('楷体'), value: isDocument ? DOCUMENT_WATERMARK_FONTS[3] : '3' },
  ...(!isDocument
    ? [
        { label: _l('正黑'), value: '4' },
        { label: _l('米黑'), value: '5' },
      ]
    : [{ label: _l('衬线字体'), value: 'Serif' }]),
];

const MASK_SIZE_OPTIONS = {
  0: '18',
  1: '28',
  2: '68',
  3: '98',
  4: '180',
};

const getMaskDensityOptions = () => [
  { label: _l('疏'), value: '1' },
  { label: _l('标准'), value: '2' },
  { label: _l('密'), value: '3' },
];

const getMaskPosition = () => [
  { text: _l('左上'), value: '1' },
  { text: _l('中上'), value: '2' },
  { text: _l('右上'), value: '3' },
  { text: _l('左中'), value: '4' },
  { text: _l('中'), value: '5' },
  { text: _l('右中'), value: '6' },
  { text: _l('左下'), value: '7' },
  { text: _l('中下'), value: '8' },
  { text: _l('右下'), value: '9' },
];

const getWatermarkConfig = (info, isDocument) =>
  isDocument
    ? getDocumentWatermarkConfig({
        value: info.watermarkinfo,
        fillstyle: info.valuecolor,
        font: `${info.fontPrefix}${info.valuesize}px ${info.valuestyle}`,
      })
    : _.omit({ ...info, showwatermark: '1' }, info.watermarkstyle === '3' ? ['position'] : ['watermarkdensity']);

const loadWatermarkPreview = info =>
  attachmentAjax.getAttachmentViewUrlForWaterMark({
    advancedSetting: {
      ...getWatermarkConfig(info, false),
      watermarkinfo: _l('水印示例'),
    },
    picUrl: defaultImg,
  });

export default function WaterMarkDialog(props) {
  const { data, onChange, allControls = [], globalSheetInfo = {}, onClose, isDocument = false } = props;
  const watermarkSetting = (isDocument ? getAdvanceSetting(data, 'docwatermark') : getAdvanceSetting(data)) || {};
  const {
    watermarkstyle = '2',
    watermarkinfo,
    valuesize = '68',
    valuestyle = '0',
    valuecolor = '#bdbdbd',
    position = '5',
    watermarkdensity = '2',
    showwatermark,
  } = watermarkSetting;
  const documentConfig = isDocument ? getDocumentWatermarkConfig(watermarkSetting) : null;
  const documentFont = isDocument ? parseDocumentWatermarkFont(documentConfig.font) : null;
  const [info, setInfo] = useSetState(
    isDocument
      ? {
          watermarkinfo: documentConfig.value,
          valuesize: documentFont.size,
          valuestyle: documentFont.family,
          valuecolor: documentConfig.fillstyle,
          fontPrefix: documentFont.prefix,
        }
      : {
          watermarkinfo,
          valuesize: MASK_SIZE_OPTIONS[valuesize] || valuesize,
          valuestyle,
          valuecolor,
          watermarkstyle,
          position,
          watermarkdensity,
        },
  );
  const [initialPreviewConfig] = useState(() => (!isDocument && showwatermark === '1' ? info : null));
  const [loading, setLoading] = useState(Boolean(initialPreviewConfig));
  const [previewUrl, setUrl] = useState(null);

  const fontSize = info.valuesize;
  const minFontSize = isDocument ? 12 : 18;

  const handleFontSizeChange = value => {
    setInfo({ valuesize: value == null ? '' : value.toString() });
  };

  const handleFontSizeBlur = () => {
    const value = Number(fontSize);
    const normalizedValue = Number.isFinite(value) ? Math.min(180, Math.max(minFontSize, value)) : minFontSize;
    setInfo({ valuesize: normalizedValue.toString() });
  };

  const previewImage = () => {
    if (loading) return;
    setLoading(true);
    return loadWatermarkPreview(info).then(
      res => {
        setUrl(res);
        setLoading(false);
      },
      () => setLoading(false),
    );
  };

  useEffect(() => {
    if (!initialPreviewConfig) return;

    let active = true;
    loadWatermarkPreview(initialPreviewConfig).then(
      res => {
        if (!active) return;
        setUrl(res);
        setLoading(false);
      },
      () => {
        if (active) setLoading(false);
      },
    );
    return () => {
      active = false;
    };
  }, [initialPreviewConfig]);

  return (
    <Modal
      width={isDocument ? 720 : 900}
      open={true}
      mask={{ closable: true }}
      keyboard
      title={isDocument ? _l('文档水印') : _l('水印设置')}
      okText={_l('保存')}
      cancelText={_l('取消')}
      onCancel={onClose}
      className="attachmentConfigDialog"
      styles={{
        header: { marginBottom: 8 },
        ...(isDocument ? { footer: { marginRight: 0, textAlign: 'right' } } : {}),
      }}
      onOk={() => {
        if (!info.watermarkinfo) {
          alert(_l('水印内容不允许为空'), 3);
          return;
        }

        const saveConfig = getWatermarkConfig(info, isDocument);

        onChange(
          handleAdvancedSettingChange(data, isDocument ? { docwatermark: JSON.stringify(saveConfig) } : saveConfig),
        );
        onClose();
      }}
    >
      <WaterMarkSettingWrap $previewUrl={previewUrl} $isDocument={isDocument}>
        <div className="settingContent">
          <SettingItem className="mTop10">
            <div className="settingItemTitle">
              {_l('文字')}
              <Tooltip placement="bottom" title={_l('限制显示字数为100个字')}>
                <i className="icon-help textTertiary Font16 Hand mLeft4"></i>
              </Tooltip>
            </div>
            <DynamicDefaultValue
              from={4}
              hideTitle={true}
              hideSearchAndFun={true}
              globalSheetInfo={globalSheetInfo}
              data={{
                ...handleAdvancedSettingChange(data, {
                  defsource: JSON.stringify(transferValue(info.watermarkinfo)) || '',
                  defaulttype: '',
                }),
                type: 2,
              }}
              allControls={allControls.filter(i => _.includes([2, 3, 4, 5], i.type))}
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
                setInfo({ watermarkinfo: fields });
              }}
            />
          </SettingItem>
          {!isDocument && (
            <SettingItem>
              <div className="settingItemTitle">{_l('样式')}</div>
              <div className="markStyleContent">
                {getMarkStyleOptions().map(item => {
                  return (
                    <div
                      key={item.value}
                      className="markStyleItem"
                      onClick={() => {
                        setInfo({
                          watermarkstyle: item.value,
                          ...(item.value === '3'
                            ? { valuesize: '20', watermarkdensity: '2', position: '' }
                            : { valuesize: '68', watermarkdensity: '', position: '5' }),
                        });
                      }}
                    >
                      <div className="itemExample">
                        {item.value === '3' ? (
                          <Flex vertical align="center" justify="center" gap={16} className="denseWatermarkExample">
                            <Flex gap={8}>
                              <span>{_l('水印示例')}</span>
                              <span>{_l('水印示例')}</span>
                            </Flex>
                            <Flex gap={8}>
                              <span>{_l('水印示例')}</span>
                              <span>{_l('水印示例')}</span>
                            </Flex>
                          </Flex>
                        ) : (
                          <Flex align="center" justify="center" className="singleWatermarkExample">
                            <span>{_l('水印示例')}</span>
                          </Flex>
                        )}
                      </div>
                      <Radio value={item.value} size="small" checked={item.value === info.watermarkstyle}>
                        {item.text}
                      </Radio>
                    </div>
                  );
                })}
              </div>
            </SettingItem>
          )}
          <SectionItem className="mTop24">
            <div className="label">{_l('字体样式')}</div>
            <Select
              className="flex mTop0"
              value={info.valuestyle}
              options={getMaskFontOptions(isDocument)}
              onChange={value => setInfo({ valuestyle: value })}
            />
            <ColorPicker
              isPopupBody
              value={info.valuecolor}
              sysColor={!isDocument}
              defaultColors={COLORS}
              popupAlign={{ offset: [10, 5] }}
              onChange={value => setInfo({ valuecolor: isDocument ? getDocumentWatermarkColor(value) : value })}
            >
              <div className="colorWrap mLeft10">
                <div className="colorCon" style={{ backgroundColor: info.valuecolor }}></div>
                <Icon type="expand_more" className="textTertiary Font18" />
              </div>
            </ColorPicker>
          </SectionItem>
          <SectionItem className="mTop24 flexCenter">
            <div className="label">{_l('字体大小')}</div>
            <Slider
              className="flex"
              min={minFontSize}
              max={180}
              value={fontSize === '' ? minFontSize : Number(fontSize)}
              onChange={handleFontSizeChange}
            />
            <InputNumber
              min={minFontSize}
              max={180}
              style={{ marginLeft: '10px' }}
              value={fontSize === '' ? null : Number(fontSize)}
              onChange={handleFontSizeChange}
              onBlur={handleFontSizeBlur}
            />
            <span className="mLeft10">{isDocument ? 'px' : _l('磅')}</span>
          </SectionItem>

          {!isDocument &&
            (info.watermarkstyle === '3' ? (
              <SectionItem className="mTop24">
                <div className="label ">{_l('疏密度')}</div>
                <Segmented
                  block
                  className="flex"
                  value={info.watermarkdensity}
                  options={getMaskDensityOptions()}
                  onChange={value => setInfo({ watermarkdensity: value })}
                />
              </SectionItem>
            ) : (
              <SectionItem className="mTop24">
                <div className="label">{_l('水印位置')}</div>
                <table className="positionBox">
                  {_.chunk(getMaskPosition(), 3).map(row => {
                    return (
                      <tr key={row[0].value}>
                        {row.map(col => (
                          <td
                            key={col.value}
                            className={cx({ active: col.value === info.position })}
                            onClick={() => setInfo({ position: col.value })}
                          >
                            {col.text}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </table>
              </SectionItem>
            ))}
        </div>

        {!isDocument && (
          <>
            <div className="splitLine"></div>
            <div className="previewContent">
              <div className="previewWrap">
                {loading ? (
                  <LoadDiv />
                ) : (
                  <div className="imageBox">{!previewUrl && <span className="defaultText">{_l('水印示例')}</span>}</div>
                )}
              </div>
              <Button color="primary" variant="outlined" loading={loading} onClick={previewImage}>
                {_l('预览')}
              </Button>
            </div>
          </>
        )}
      </WaterMarkSettingWrap>
    </Modal>
  );
}
