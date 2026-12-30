import React, { Fragment, useRef, useState } from 'react';
import cx from 'classnames';
import _ from 'lodash';
import { arrayOf, func, number, shape } from 'prop-types';
import styled from 'styled-components';
import {
  Radio as _Radio,
  Flex,
  Input,
  InputNumber,
  Radio,
  Select,
  Slider,
  Switch,
  Tooltip,
} from 'ming-ui/antd-components';
import ControlSelect from 'worksheet/components/ControlSelect';
import { FILTER } from 'src/utils/domain/control/dynamicValue';
import { getMaxQrCodeSize, getQrLabelDimensions, MIN_QR_CODE_SIZE_MM } from './codeSize';
import {
  A4_LAYOUT_LIST,
  BAR_HEIGHT_LIST,
  BAR_LABEL_SIZE,
  BAR_LAYOUT,
  BAR_LAYOUT_LIST,
  BAR_POSITION,
  BAR_POSITION_LIST,
  CODE_FAULT_TOLERANCE_LIST,
  PRINT_TYPE,
  PRINT_TYPE_LIST,
  QR_LABEL_SIZE,
  QR_LABEL_SIZE_LIST,
  QR_LAYOUT,
  QR_LAYOUT_LIST,
  QR_POSITION,
  QR_POSITION_LIST,
  SOURCE_TYPE,
  SOURCE_TYPE_LIST,
  SOURCE_URL_TYPE_LIST,
} from './enum';
import SelectControlWithInput from './SelectControlWithInput';
import {
  getShowControlName,
  getTextLineHeightMm,
  MAX_TEXT_LINE_HEIGHT_MM,
  MIN_TEXT_LINE_HEIGHT_MM,
} from './textConfig';
import { getDefaultText } from './util';

const LABEL_MIN_WIDTH = 20;
const LABEL_MIN_HEIGHT = 20;
const LABEL_MAX_WIDTH = 200;
const LABEL_MAX_HEIGHT = 200;
const SELECT_FIELD_NAMES = { label: 'text', value: 'value' };

const Con = styled.div`
  font-size: 13px;
  height: 100%;
  width: 320px;
  background: var(--color-background-primary);
  padding: 10px 20px 30px;
  overflow: auto;
  .RadioGroupCon {
    .ant-radio-wrapper {
      width: 50%;
      display: inline-block;
      margin: 0;
    }
  }
  .switchWH {
    color: var(--color-text-tertiary);
    margin: 0 8px;
    line-height: 36px;
  }
  .customSizeUnit {
    font-size: 13px;
    margin-left: 8px;
    line-height: 36px;
  }
`;

const Tip = styled.div`
  margin-top: 10px;
  color: var(--color-text-secondary);
`;

const TypeLabel = styled.div`
  margin-top: 26px;
  color: var(--color-text-title);
  font-weight: 600;
`;
const Spacer = styled.div(
  ({ $top }) => `
  margin-top: ${$top}px;
`,
);

const ConfigItem = styled.div(
  ({ $label }) => `
  &&:before {
    content: '${$label}';
    width: 80px;
  }
  margin-top: 14px;
  display: flex;
  align-items: center;
  > div {
    max-width: calc(100% - 80px) !important;
  }
  .hap-radio-group {
    width: 100%;
    display: flex;
  }
  .hap-radio-button-wrapper-checked:not(.hap-radio-button-wrapper-disabled) {
    border-color: var(--color-primary) !important;
    color: var(--color-primary) !important;
    background-color: var(--color-background-hover);
  }
  .hap-radio-button-wrapper {
    font-size: 13px;
    box-shadow: none !important;
    flex: 1;
    text-align: center;
    height: 36px;
    line-height: 34px;
    border-color: var(--color-border-primary);
    color: var(--color-text-primary);
    background-color: var(--color-background-card);
    &:first-child {
      border-color: var(--color-border-primary);
    }
  }
`,
);

const InputGroup = styled.div`
  display: flex;
  > input {
    flex: 1;
    overflow: hidden;
    width: auto;
    min-width: 0px;
  }
`;

const SetAsTitle = styled.i`
  position: absolute;
  right: 24px;
  top: 15px;
  font-size: 18px;
  color: var(--color-text-tertiary);
  cursor: pointer;
  &.on {
    color: var(--color-primary);
  }
`;

function numberFilter(value) {
  const reg = /[^-?\d*(.\d*)?]/g;
  return String(value).replace(reg, '');
}

function OptionsSlider(props) {
  const { options = [], value, onChange } = props;

  if (!options.length) {
    return null;
  }

  const selectedIndex = Math.max(_.findIndex(options, { value }), 0);
  return (
    <Fragment>
      <Slider
        className="flex"
        tooltip={{ open: false }}
        min={0}
        max={options.length - 1}
        step={1}
        value={options.length - 1 - selectedIndex}
        onChange={index => {
          if (options[options.length - 1 - index]) {
            onChange(options[options.length - 1 - index].value);
          }
        }}
      />
      {options[selectedIndex] && <span className="mLeft10 textSecondary">{options[selectedIndex].text}</span>}
    </Fragment>
  );
}

OptionsSlider.propTypes = {
  options: arrayOf(shape({})),
  value: number,
  onChange: func,
};

function LabeSizeConfig(props) {
  const { type, width, height, onChange = () => {} } = props;
  const [size, setSize] = useState({
    width,
    height,
  });

  function handleWidthChange(e) {
    let newValue = Number(numberFilter(e.target.value) || 0);

    if (newValue < LABEL_MIN_WIDTH) {
      alert(_l('宽度不能小于%0', LABEL_MIN_WIDTH), 3);
      setSize({ ...size, width });
      return;
    }

    if (newValue > LABEL_MAX_WIDTH) {
      alert(_l('宽度不能大于%0', LABEL_MAX_WIDTH), 3);
      setSize({ ...size, width });
      return;
    }

    onChange({
      type,
      width: newValue,
    });
  }

  function handleHeightChange(e) {
    let newValue = Number(numberFilter(e.target.value) || 0);

    if (newValue < LABEL_MIN_WIDTH) {
      alert(_l('高度不能小于%0', LABEL_MIN_HEIGHT), 3);
      setSize({ ...size, height });
      return;
    }

    if (newValue > LABEL_MAX_HEIGHT) {
      alert(_l('高度不能大于%0', LABEL_MAX_HEIGHT), 3);
      setSize({ ...size, height });
      return;
    }

    onChange({
      type,
      height: newValue,
    });
  }

  return (
    <Fragment>
      <ConfigItem $label={_l('尺寸')}>
        <Select
          className="w100"
          listHeight={320}
          value={type}
          options={QR_LABEL_SIZE_LIST}
          fieldNames={SELECT_FIELD_NAMES}
          onChange={value => {
            const changes = { type: value };

            if (value === QR_LABEL_SIZE.CUSTOM) {
              changes.labelCustomWidth = 30;
              changes.labelCustomHeight = 70;
            }

            onChange(changes);
          }}
        />
      </ConfigItem>
      {type === 100 && (
        <ConfigItem $label={_l('宽/高')}>
          <div>
            <InputGroup>
              <Input
                value={size.width}
                onChange={event => {
                  setSize({ ...size, width: numberFilter(event.target.value) });
                }}
                onBlur={handleWidthChange}
                onKeyUp={e => {
                  if (e.keyCode === 13) {
                    handleWidthChange(e);
                  }
                }}
              />
              <Tooltip title={_l('交换')}>
                <span>
                  <i
                    className="switchWH icon-sync1 hoverColorPrimary Hand"
                    onClick={() => {
                      const newSize = { height: size.width, width: size.height };
                      setSize(newSize);
                      onChange({
                        type,
                        ...newSize,
                      });
                    }}
                  />
                </span>
              </Tooltip>
              <Input
                value={size.height}
                onChange={event => {
                  setSize({ ...size, height: numberFilter(event.target.value) });
                }}
                onBlur={handleHeightChange}
                onKeyUp={e => {
                  if (e.keyCode === 13) {
                    handleHeightChange(e);
                  }
                }}
              />
              <span className="customSizeUnit">mm</span>
            </InputGroup>
          </div>
        </ConfigItem>
      )}
    </Fragment>
  );
}

const QrCodeSizeCon = styled(Flex)`
  width: 100%;
  .qrCodeSizeNumber {
    flex: 1;
    width: 0;
    min-width: 0;
  }
`;

function QrCodeSizeInput({ value, max, onChange }) {
  const [draft, setDraft] = useState(value);
  const [resetKey, setResetKey] = useState(0);
  const inputText = useRef(String(value));
  const inputChanged = useRef(false);

  const commit = () => {
    // 历史尺寸可能是小数，仅聚焦、失焦时保留原值和原排版。
    if (!inputChanged.current) return;
    inputChanged.current = false;

    // InputNumber 会先格式化失焦值，校验应使用用户输入的原文。
    const next = Number(inputText.current);

    if (!Number.isFinite(next) || next < MIN_QR_CODE_SIZE_MM || next > max) {
      alert(_l('二维码尺寸需为 %0 至 %1 mm 的数字', MIN_QR_CODE_SIZE_MM, max), 3);
      setDraft(value);
      setResetKey(key => key + 1);
      inputText.current = String(value);
      return;
    }

    const size = _.floor(next, 1);
    setDraft(size);
    onChange(size);
  };

  return (
    <QrCodeSizeCon align="center" gap={8}>
      <InputNumber
        key={resetKey}
        className="qrCodeSizeNumber"
        aria-label={_l('二维码尺寸')}
        value={draft}
        min={MIN_QR_CODE_SIZE_MM}
        max={max}
        step={0.1}
        precision={1}
        changeOnBlur={false}
        onChange={setDraft}
        onInput={text => {
          inputText.current = text;
          inputChanged.current = true;
        }}
        onStep={next => {
          inputText.current = String(next);
          inputChanged.current = true;
        }}
        onBlur={commit}
        onPressEnter={event => event.currentTarget.blur()}
      />
      <span>mm</span>
    </QrCodeSizeCon>
  );
}

export default function Sider(props) {
  const { config = {}, maxLineNumber, controls, onUpdate = () => {} } = props;
  // 行高拖动期间保持字段行数稳定，避免列表重排改变侧栏高度并触发滚动。
  const isLineHeightDragging = useRef(false);
  const [maxLineNumberDuringDrag, setMaxLineNumberDuringDrag] = useState();
  const displayMaxLineNumber = maxLineNumberDuringDrag ?? maxLineNumber;
  const {
    sourceType = 0,
    sourceUrlType = 0,
    printType = 0,
    codeFaultTolerance = 7,
    showTexts = [],
    labelCustomWidth,
    labelCustomHeight,
    showBarValue = false,
    showControlName = true,
    firstIsBold = true,
    labelSize = 0,
    layout = 0,
    codeSize = 0,
    qrCodeSizeMm,
    fontSize = 1,
    position = 0,
    sourceControlId,
  } = config;
  const dimensions = printType === PRINT_TYPE.QR ? getQrLabelDimensions(config) : null;
  const maxQrCodeSizeMm = dimensions ? getMaxQrCodeSize(dimensions.width, dimensions.height) : 0;
  const hasTextLineHeight = printType === PRINT_TYPE.QR || printType === PRINT_TYPE.BAR;
  const textLineHeightMm = hasTextLineHeight ? getTextLineHeightMm(config) : 0;
  return (
    <Con>
      <Tip>
        {printType === PRINT_TYPE.BAR
          ? _l('编码方式：code128，仅支持数字、字母、符号，最大包含30个字符')
          : _l('编码方式：QR-code，可支持汉字，最大包含150个字')}
      </Tip>
      <TypeLabel className="mTop20">{printType === PRINT_TYPE.BAR ? _l('条形码数据源') : _l('数据源')}</TypeLabel>
      <Spacer $top="15" />
      {printType !== PRINT_TYPE.BAR && (
        <_Radio.Group
          value={sourceType}
          options={(SOURCE_TYPE_LIST || []).map(({ text, ...option }) => ({ ...option, label: text }))}
          onChange={event => {
            const value = event.target.value;

            if (sourceType === value) {
              return;
            }

            let newSourceControlId;

            if (value === SOURCE_TYPE.CONTROL) {
              newSourceControlId = controls.filter(FILTER[2])[0].controlId;
            }

            const defaultShowText = getDefaultText({
              printType,
              sourceType: value,
              sourceControlId: newSourceControlId,
              controls,
              showControlName: getShowControlName(showTexts[0], 0, { showControlName }),
            });
            const newShowTexts = [...showTexts];

            if (defaultShowText) {
              newShowTexts[0] = defaultShowText;
            }

            onUpdate({
              sourceType: value,
              ...(value === SOURCE_TYPE.CONTROL
                ? {
                    sourceControlId: newSourceControlId,
                  }
                : {}),
              showTexts: newShowTexts,
            });
          }}
        />
      )}
      <Spacer $top="16" />
      {sourceType === SOURCE_TYPE.URL ? (
        <Select
          className="w100"
          value={sourceUrlType}
          options={
            !md.global.Account.isPortal ? SOURCE_URL_TYPE_LIST : SOURCE_URL_TYPE_LIST.filter(item => item.value !== 1)
          }
          fieldNames={SELECT_FIELD_NAMES}
          onChange={value => onUpdate({ sourceUrlType: value })}
        />
      ) : (
        <ControlSelect
          selected={sourceControlId}
          controls={controls.filter(FILTER[2])}
          isAppendToBody
          offset={[0, 2]}
          popupStyle={{ width: 272 }}
          onChange={control => {
            const changes = {
              sourceControlId: control.controlId,
            };
            const defaultShowText = getDefaultText({
              printType,
              sourceType,
              sourceControlId: control.controlId,
              controls,
              showControlName: getShowControlName(showTexts[0], 0, { showControlName }),
            });
            const newShowTexts = [...showTexts];

            if (defaultShowText) {
              newShowTexts[0] = defaultShowText;
            }

            changes.showTexts = newShowTexts;
            onUpdate(changes);
          }}
        />
      )}
      <Spacer $top="12" />
      {printType !== PRINT_TYPE.BAR && (
        <Fragment>
          <TypeLabel>{_l('打印方式')}</TypeLabel>
          <Spacer $top="12" />
          <_Radio.Group
            value={printType}
            options={(PRINT_TYPE_LIST.filter(t => t.value !== PRINT_TYPE.BAR) || []).map(({ text, ...option }) => ({
              ...option,
              label: text,
            }))}
            onChange={event => {
              const value = event.target.value;

              if (printType === value) {
                return;
              }

              const changes = { printType: value };

              if (value === PRINT_TYPE.QR) {
                changes.layout = _.includes([QR_LAYOUT.PORTRAIT, QR_LAYOUT.LANDSCAPE], layout)
                  ? layout
                  : QR_LAYOUT.PORTRAIT;
                const positions =
                  changes.layout === QR_LAYOUT.PORTRAIT
                    ? [QR_POSITION.TOP, QR_POSITION.BOTTOM]
                    : [QR_POSITION.LEFT, QR_POSITION.RIGHT];
                changes.position = _.includes(positions, position) ? position : positions[0];
              }

              onUpdate(changes);
            }}
          />
        </Fragment>
      )}
      {/* A4 配置 */}
      {printType === PRINT_TYPE.A4 && (
        <ConfigItem $label={_l('布局')}>
          <Select
            className="w100"
            value={layout}
            options={A4_LAYOUT_LIST}
            fieldNames={SELECT_FIELD_NAMES}
            onChange={value => onUpdate({ layout: value })}
          />
        </ConfigItem>
      )}
      {/* 二维码 配置 */}
      {printType === PRINT_TYPE.QR && (
        <Fragment>
          <LabeSizeConfig
            key={`${labelCustomWidth}-${labelCustomHeight}`}
            type={labelSize}
            width={labelCustomWidth}
            height={labelCustomHeight}
            onChange={configValue => {
              const changes = { labelSize: configValue.type };
              changes.labelCustomWidth = configValue.width || labelCustomWidth || 30;
              changes.labelCustomHeight = configValue.height || labelCustomHeight || 50;
              if (changes.labelSize === QR_LABEL_SIZE.CUSTOM) {
                changes.layout =
                  changes.labelCustomHeight > changes.labelCustomWidth ? QR_LAYOUT.PORTRAIT : QR_LAYOUT.LANDSCAPE;
                if (
                  changes.layout === QR_LAYOUT.PORTRAIT &&
                  _.includes([QR_POSITION.LEFT, QR_POSITION.RIGHT], position)
                ) {
                  changes.position = QR_POSITION.TOP;
                }

                if (
                  changes.layout === QR_LAYOUT.LANDSCAPE &&
                  !_.includes([QR_POSITION.LEFT, QR_POSITION.RIGHT], position)
                ) {
                  changes.position = QR_POSITION.LEFT;
                }
              }

              onUpdate(changes);
            }}
          />
          {labelSize !== QR_LABEL_SIZE.CUSTOM && (
            <ConfigItem $label={_l('布局')}>
              <Radio.Group
                options={QR_LAYOUT_LIST}
                onChange={e =>
                  onUpdate({
                    layout: e.target.value,
                    position: e.target.value === QR_LAYOUT.PORTRAIT ? QR_POSITION.TOP : QR_POSITION.LEFT,
                  })
                }
                value={layout}
                optionType="button"
              />
            </ConfigItem>
          )}
          <TypeLabel>{_l('二维码设置')}</TypeLabel>
          <React.Fragment>
            <ConfigItem $label={_l('大小')}>
              <QrCodeSizeInput
                key={`${qrCodeSizeMm}-${maxQrCodeSizeMm}`}
                value={qrCodeSizeMm}
                max={maxQrCodeSizeMm}
                onChange={value => onUpdate({ qrCodeSizeMm: value })}
              />
            </ConfigItem>
            <Tip>{_l('可设置范围：%0～%1 mm', MIN_QR_CODE_SIZE_MM, maxQrCodeSizeMm)}</Tip>
            <ConfigItem $label={_l('位置')}>
              <Radio.Group
                options={layout === QR_LAYOUT.PORTRAIT ? QR_POSITION_LIST.slice(0, 2) : QR_POSITION_LIST.slice(2)}
                onChange={e => onUpdate({ position: e.target.value })}
                value={position}
                optionType="button"
              />
            </ConfigItem>
          </React.Fragment>
        </Fragment>
      )}
      {printType !== PRINT_TYPE.BAR && (
        <ConfigItem
          $label={_l('容错率')}
          tips={_l(
            '容错率是指二维码被遮挡多少后，仍可以扫描出来的能力。容错率越高，二维码越容易被扫描，二维码图片也越复杂。',
          )}
        >
          <Select
            className="w100"
            value={codeFaultTolerance}
            options={CODE_FAULT_TOLERANCE_LIST}
            fieldNames={SELECT_FIELD_NAMES}
            onChange={value => onUpdate({ codeFaultTolerance: value })}
          />
        </ConfigItem>
      )}
      {/* 条形码 配置 */}
      {printType === PRINT_TYPE.BAR && (
        <Fragment>
          <TypeLabel>{_l('标签打印机')}</TypeLabel>
          <LabeSizeConfig
            key={`${labelCustomWidth}-${labelCustomHeight}`}
            type={labelSize}
            width={labelCustomWidth}
            height={labelCustomHeight}
            onChange={configValue => {
              const changes = { labelSize: configValue.type };
              changes.labelCustomWidth = configValue.width || labelCustomWidth || 30;
              changes.labelCustomHeight = configValue.height || labelCustomHeight || 50;
              if (changes.labelSize === BAR_LABEL_SIZE.CUSTOM) {
                changes.layout =
                  changes.labelCustomHeight > changes.labelCustomWidth ? BAR_LAYOUT.PORTRAIT : BAR_LAYOUT.LANDSCAPE;
              }

              onUpdate(changes);
            }}
          />
          {labelSize !== BAR_LABEL_SIZE.CUSTOM && (
            <ConfigItem $label={_l('布局')}>
              <Radio.Group
                options={BAR_LAYOUT_LIST}
                onChange={e =>
                  onUpdate({
                    layout: e.target.value,
                    position: BAR_POSITION.TOP,
                  })
                }
                value={layout}
                optionType="button"
              />
            </ConfigItem>
          )}
          <TypeLabel>{_l('条形码设置')}</TypeLabel>
          <ConfigItem $label={_l('高度')}>
            {/* <Radio.Group
              options={BAR_HEIGHT_LIST}
              onChange={e =>
                onUpdate({
                  codeSize: e.target.value,
                })
              }
              value={codeSize}
              optionType="button"
            /> */}
            <OptionsSlider
              options={BAR_HEIGHT_LIST}
              value={codeSize}
              onChange={value => {
                onUpdate({ codeSize: value });
              }}
            />
          </ConfigItem>
          <ConfigItem $label={_l('位置')}>
            <Radio.Group
              options={BAR_POSITION_LIST}
              onChange={e =>
                onUpdate({
                  position: e.target.value,
                })
              }
              value={position}
              optionType="button"
            />
          </ConfigItem>
        </Fragment>
      )}
      {printType === PRINT_TYPE.BAR && (
        <div className="mTop15 flexRow justifyContentCenter">
          <div>{_l('显示文本')}</div>
          <div className="flex"></div>
          <Switch
            size="small"
            checked={showBarValue}
            onClick={(checked, event) => {
              event.stopPropagation();
              return onUpdate({
                showBarValue: !showBarValue,
              });
            }}
          />
        </div>
      )}
      <TypeLabel>{_l('显示字段')}</TypeLabel>
      <ConfigItem $label={_l('字号')}>
        <Slider
          className="flex"
          tooltip={{ open: false }}
          min={0.5}
          max={1.5}
          step={0.1}
          value={fontSize}
          onChange={newFontSize => {
            onUpdate({ fontSize: Number(newFontSize) });
          }}
        />
        <span className="mLeft10 textSecondary">{fontSize}</span>
      </ConfigItem>
      {hasTextLineHeight && (
        <ConfigItem $label={_l('行高')}>
          <Flex flex={1} align="center" gap={10}>
            <Slider
              className="flex"
              min={MIN_TEXT_LINE_HEIGHT_MM}
              max={MAX_TEXT_LINE_HEIGHT_MM}
              step={1}
              tooltip={{ formatter: value => `${value} mm` }}
              value={textLineHeightMm}
              onChange={value => {
                if (!isLineHeightDragging.current) {
                  isLineHeightDragging.current = true;
                  setMaxLineNumberDuringDrag(maxLineNumber);
                }

                onUpdate({ lineHeightMm: value });
              }}
              onChangeComplete={() => {
                isLineHeightDragging.current = false;
                setMaxLineNumberDuringDrag(undefined);
              }}
            />
            <span className="textSecondary" style={{ whiteSpace: 'nowrap' }}>
              {textLineHeightMm} mm
            </span>
          </Flex>
        </ConfigItem>
      )}
      <Tip>{_l('当前尺寸下最大容纳%0行文字，字段内容超过1行后，默认向下换行直到完整显示。', displayMaxLineNumber)}</Tip>
      {displayMaxLineNumber > 0 && (
        <div className="Relative">
          <Tooltip title={_l('显示为标题')}>
            <SetAsTitle
              className={cx('icon-title', { on: firstIsBold })}
              onClick={() => onUpdate({ firstIsBold: !firstIsBold })}
            />
          </Tooltip>
        </div>
      )}
      {[...new Array(displayMaxLineNumber)].map((o, i) => (
        <SelectControlWithInput
          type={(showTexts[i] || {}).type}
          value={(showTexts[i] || {}).value}
          forceInLine={(showTexts[i] || {}).forceInLine}
          name={(showTexts[i] || {}).name}
          showControlName={getShowControlName(showTexts[i], i, { showControlName })}
          key={i}
          index={i}
          className="mTop10"
          controls={controls}
          onChange={changes => {
            const newShowTexts = [...showTexts];
            newShowTexts[i] = { ...showTexts[i], ...changes };
            onUpdate({
              showTexts: [...newShowTexts].map(
                item => item || { forceInLine: false, showControlName, name: '', type: 2, value: '' },
              ),
            });
          }}
        />
      ))}
    </Con>
  );
}
