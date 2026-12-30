import React, { Fragment } from 'react';
import cx from 'classnames';
import _ from 'lodash';
import { Icon } from 'ming-ui';
import { Checkbox, MultiSegmented, Segmented } from 'ming-ui/antd-components';
import InputValue from 'src/pages/widgetConfig/widgetSetting/components/WidgetVerify/InputValue.jsx';
import { getAdvanceSetting, handleAdvancedSettingChange } from 'src/utils/domain/control/advancedSetting';
import { fixedBottomWidgets } from 'src/utils/domain/control/editorLayout';
import { updateConfig } from 'src/utils/domain/control/editorSetting';
import { isCustomWidget } from 'src/utils/domain/control/metadata';
import { canSetWidgetStyle } from 'src/utils/domain/control/style';
import { DisplayMode, SettingItem } from '../../../styled';
import { getBatchCheckboxStatus } from '../../batch';
import { SectionItem } from '../SplitLineConfig/style';
import WidgetColor from '../WidgetColor';

const DISPLAY_STYLE_TYPES = [
  { icon: 'format_bold', value: 0 },
  { icon: 'format_italic', value: 1 },
  { icon: 'format_underlined', value: 2 },
  { icon: 'strikethrough_s', value: 3 },
];

const DISPLAY_SIZE_TYPES = [
  { text: '1', value: '0' },
  { text: '1.2', value: '1' },
  { text: '1.4', value: '2' },
  { text: '1.6', value: '3' },
  { text: '1.8', value: '4' },
];

const DISPLAY_POSITION_TYPES = [
  { text: _l('常规'), value: '1', icon: 'horizontal-fieldvalue' },
  { text: _l('强调值'), value: '2', icon: 'highlight-fieldvalue' },
];

const DISPLAY_OTHER_COLOR_TYPES = [
  { text: _l('边框'), key: 'bordercolor', isDefault: true },
  { text: _l('背景'), key: 'background' },
];

// 样式
const StyleDefault = props => {
  const { data = {}, editKey = '', ignoreFormat = [], onChange, defaultStyle } = props;
  const isOldConfig = _.includes(['titledefault', 'valuedefault'], editKey);
  const defaultConfig = isOldConfig ? safeParse(defaultStyle || '{}') : getAdvanceSetting(data, [editKey]) || {};
  const colorResult =
    defaultConfig.color ||
    (_.includes(['cardtitlestyle'], editKey) && data.type !== 34
      ? 'var(--color-text-secondary)'
      : editKey.startsWith('title')
        ? 'var(--color-text-primary)'
        : 'var(--color-text-title)');
  const styleValues = defaultConfig.style || '0000';
  const styleOptions = DISPLAY_STYLE_TYPES.filter(({ value }) => !_.includes(ignoreFormat, value)).map(
    ({ icon, value }) => ({ value, icon: <Icon icon={icon} className="Font24" /> }),
  );
  const selectedStyleValues = DISPLAY_STYLE_TYPES.filter(({ value }) => styleValues[value] === '1').map(
    ({ value }) => value,
  );

  return (
    <SectionItem key={editKey}>
      <div className="label textSecondary">{_l('样式')}</div>
      <div className="flex flexRow flexCenter">
        <WidgetColor
          fromWidget={true}
          color={colorResult}
          handleChange={value => {
            if (isOldConfig) {
              const colorKey = editKey.startsWith('title') ? 'titlecolor' : 'valuecolor';
              onChange(handleAdvancedSettingChange(data, { [colorKey]: value }));
              return;
            }

            onChange(
              handleAdvancedSettingChange(data, {
                [editKey]: JSON.stringify({ ...defaultConfig, color: value }),
              }),
            );
          }}
        />

        <MultiSegmented
          className="flex mLeft8"
          options={styleOptions}
          value={selectedStyleValues}
          onChange={(value, selected) => {
            const result = updateConfig({
              config: styleValues,
              value: selected ? '1' : '0',
              index: value,
            });

            if (isOldConfig) {
              const styleKey = editKey.startsWith('title') ? 'titlestyle' : 'valuestyle';
              onChange(handleAdvancedSettingChange(data, { [styleKey]: result }));
              return;
            }

            onChange(
              handleAdvancedSettingChange(data, {
                [editKey]: JSON.stringify({ ...defaultConfig, style: result }),
              }),
            );
          }}
        />
      </div>
    </SectionItem>
  );
};

// 字号
const SizeDefault = props => {
  const { data = {}, editKey = '', onChange, defaultStyle } = props;

  if (fixedBottomWidgets(data)) {
    return null;
  }

  const isOldConfig = _.includes(['titledefault', 'valuedefault'], editKey);
  const defaultConfig = isOldConfig ? safeParse(defaultStyle || '{}') : getAdvanceSetting(data, [editKey]) || {};
  const sizeResult = defaultConfig.size || (editKey === 'rowtitlestyle' || data.type === 34 ? '1' : '0');

  return (
    <SectionItem className="mTop10">
      <div className="label textSecondary">{_l('字号')}</div>
      <Segmented
        block
        className="flex"
        value={sizeResult}
        options={DISPLAY_SIZE_TYPES.map(({ text, ...option }) => ({ ...option, label: text }))}
        onChange={value => {
          if (isOldConfig) {
            const sizeKey = editKey.startsWith('title') ? 'titlesize' : 'valuesize';
            onChange(handleAdvancedSettingChange(data, { [sizeKey]: value }));
            return;
          }

          onChange(
            handleAdvancedSettingChange(data, {
              [editKey]: JSON.stringify({ ...defaultConfig, size: value }),
            }),
          );
        }}
      />
    </SectionItem>
  );
};

// 位置
const PositionDefault = props => {
  const { data = {}, editKey, from, onChange } = props;

  if (from === 'rule') {
    return null;
  }

  const defaultConfig = getAdvanceSetting(data, [editKey]);
  const defaultCardValue = getAdvanceSetting(data, 'cardvaluestyle');
  const { direction = '1' } = defaultConfig;
  return (
    <SettingItem>
      <div className="settingItemTitle">{_l('样式')}</div>
      <DisplayMode className="flex">
        {DISPLAY_POSITION_TYPES.map(({ text, value, icon }) => {
          return (
            <div
              key={value}
              className={cx('displayItem', { active: direction === value })}
              onClick={() => {
                onChange(
                  handleAdvancedSettingChange(data, {
                    [editKey]: JSON.stringify({ ...defaultConfig, direction: value }),

                    cardvaluestyle:
                      value === '2'
                        ? JSON.stringify({
                            ...defaultCardValue,
                            size: '3',
                            style: updateConfig({
                              config: defaultCardValue.style,
                              value: '1',
                              index: 0,
                            }),
                          })
                        : JSON.stringify({
                            ...defaultCardValue,
                            size: '0',
                            style: updateConfig({
                              config: defaultCardValue.style,
                              value: '0',
                              index: 0,
                            }),
                          }),
                  }),
                );
              }}
            >
              <div className="mBottom4">
                <Icon icon={icon} className="Font20" />
              </div>
              <span className="text">{text}</span>
            </div>
          );
        })}
      </DisplayMode>
    </SettingItem>
  );
};

// 其他
const OtherDefault = props => {
  const { data = {}, editKey, onChange, batchMode, batchSourceControls = [] } = props;
  const defaultConfig = getAdvanceSetting(data, [editKey]);
  return (
    <div className="flexRow flexCenter">
      {DISPLAY_OTHER_COLOR_TYPES.map(({ text, key, isDefault }) => {
        const color =
          isDefault && _.isUndefined(defaultConfig[key]) ? 'var(--color-border-secondary)' : defaultConfig[key];
        const status = getBatchCheckboxStatus({
          data,
          batchActive: batchSourceControls,
          batchMode,
          isChecked: control => {
            const config = getAdvanceSetting(control, [editKey]);
            return Boolean(isDefault && _.isUndefined(config[key]) ? 'var(--color-border-secondary)' : config[key]);
          },
        });
        return (
          <div className="flexRow flexCenter flex" key={key}>
            <Checkbox
              className="mRight20"
              checked={batchMode ? status.checked : !!color}
              indeterminate={status.indeterminate}
              onChange={event => {
                const checkedColor =
                  key === 'background' ? 'var(--color-background-secondary)' : 'var(--color-border-secondary)';
                onChange(
                  handleAdvancedSettingChange(data, {
                    [editKey]: JSON.stringify({
                      ...defaultConfig,
                      [key]: event.target.checked ? checkedColor : '',
                    }),
                  }),
                  {
                    sourceData: handleAdvancedSettingChange(data, {
                      [editKey]: JSON.stringify({
                        ...defaultConfig,
                        [key]: event.target.checked ? '' : checkedColor,
                      }),
                    }),
                  },
                );
              }}
              size="small"
            >
              {text}
            </Checkbox>
            <WidgetColor
              color={color}
              handleChange={color => {
                onChange(
                  handleAdvancedSettingChange(data, {
                    [editKey]: JSON.stringify({ ...defaultConfig, [key]: color }),
                  }),
                );
              }}
            />
          </div>
        );
      })}
    </div>
  );
};

// 文本框高度
const TextHeightLimit = props => {
  const { data, from, onChange } = props;
  const { type, enumDefault } = data;

  if (from === 'rule' || !((type === 2 && _.includes([1, 3], enumDefault)) || type === 41)) {
    return null;
  }

  const { minheight = '90', maxheight } = getAdvanceSetting(data);
  return (
    <SettingItem>
      <div className="settingItemTitle">{_l('文本框高度（px）')}</div>
      <SectionItem>
        <div className="label textSecondary">{_l('最小')}</div>
        <InputValue
          value={minheight}
          className="w100"
          type={2}
          placeholder={_l('最小')}
          onChange={value => {
            onChange(handleAdvancedSettingChange(data, { minheight: value }));
          }}
          onBlur={value => {
            let tempMinValue = Number(value || 36);

            if (tempMinValue < 36) {
              tempMinValue = 36;
            }

            if (maxheight && tempMinValue > Number(maxheight)) {
              tempMinValue = maxheight;
            }

            onChange(handleAdvancedSettingChange(data, { minheight: tempMinValue.toString() }));
          }}
        />
      </SectionItem>
      <div className="textSecondary mTop6" style={{ paddingLeft: '50px' }}>
        {_l('最小可设为36px（单行高度）')}
      </div>
      <SectionItem>
        <div className="label textSecondary">{_l('最大')}</div>
        <InputValue
          value={maxheight || undefined}
          className="w100"
          type={2}
          placeholder={_l('自适应')}
          onChange={value => {
            onChange(handleAdvancedSettingChange(data, { maxheight: value }));
          }}
          onBlur={value => {
            let tempMaxValue = value === '' ? '' : Number(value);

            if (minheight && value && tempMaxValue < Number(minheight)) {
              tempMaxValue = minheight;
            }

            onChange(handleAdvancedSettingChange(data, { maxheight: tempMaxValue.toString() }));
          }}
        />
      </SectionItem>
    </SettingItem>
  );
};

// 字段标题
const FieldTitleStyle = props => {
  const { data, showSize = true } = props;
  const { titlestyle, titlecolor, titlesize } = getAdvanceSetting(data);
  const defaultStyle = JSON.stringify({ style: titlestyle, color: titlecolor, size: titlesize });

  return (
    <SettingItem>
      <div className="settingItemTitle">{_l('字段标题')}</div>
      <StyleDefault {...props} editKey="titledefault" ignoreFormat={[0]} defaultStyle={defaultStyle} />
      {showSize && <SizeDefault {...props} editKey="titledefault" defaultStyle={defaultStyle} />}
    </SettingItem>
  );
};

// 字段值
const FieldValueStyle = props => {
  const { data } = props;

  if (isCustomWidget(data) || !canSetWidgetStyle(data)) {
    return null;
  }

  const { valuestyle, valuecolor, valuesize } = getAdvanceSetting(data);
  const defaultStyle = JSON.stringify({ style: valuestyle, color: valuecolor, size: valuesize });

  return (
    <SettingItem>
      <div className="settingItemTitle">{data.type === 51 ? _l('字段值（文本）') : _l('字段值')}</div>
      <StyleDefault {...props} editKey="valuedefault" defaultStyle={defaultStyle} />
      <SizeDefault {...props} editKey="valuedefault" defaultStyle={defaultStyle} />
    </SettingItem>
  );
};

// 按钮
const ButtonStyle = props => {
  const { data, from } = props;

  if (from === 'rule' || data.type !== 49 || data.enumDefault !== 0) {
    return null;
  }

  return (
    <SettingItem>
      <div className="settingItemTitle">{_l('按钮')}</div>
      <OtherDefault {...props} editKey="cardstyle" />
    </SettingItem>
  );
};

// 字段
export const WidgetItem = props => {
  const { data = {}, batchActive = [], batchMode } = props;
  const controls = batchMode && batchActive.length ? batchActive : [data];
  const showTitleSize = controls.every(item => !fixedBottomWidgets(item));
  const showFieldValue = controls.every(item => !isCustomWidget(item) && canSetWidgetStyle(item));
  const showTextHeight = controls.every(
    item => (item.type === 2 && _.includes([1, 3], item.enumDefault)) || item.type === 41,
  );
  const showButton = !batchMode && controls.every(item => item.type === 49 && item.enumDefault === 0);

  return (
    <Fragment>
      <FieldTitleStyle {...props} showSize={showTitleSize} />
      {showFieldValue && <FieldValueStyle {...props} />}
      {showTextHeight && <TextHeightLimit {...props} />}
      {showButton && <ButtonStyle {...props} />}
    </Fragment>
  );
};

// 卡片记录标题
const CardRowTitleStyle = props => (
  <SettingItem>
    <div className="settingItemTitle">{_l('记录标题')}</div>
    <StyleDefault {...props} editKey="rowtitlestyle" ignoreFormat={[0]} />
    <SizeDefault {...props} editKey="rowtitlestyle" />
  </SettingItem>
);

// 卡片字段标题
const CardFieldTitleStyle = props => (
  <SettingItem>
    <div className="settingItemTitle">{_l('字段标题')}</div>
    <StyleDefault {...props} editKey="cardtitlestyle" />
    <SizeDefault {...props} editKey="cardtitlestyle" />
  </SettingItem>
);

// 卡片字段值
const CardFieldValueStyle = props => (
  <SettingItem>
    <div className="settingItemTitle">{_l('字段值（文本）')}</div>
    <StyleDefault {...props} editKey="cardvaluestyle" />
    <SizeDefault {...props} editKey="cardvaluestyle" />
  </SettingItem>
);

// 卡片其他
const CardOtherStyle = props => (
  <SettingItem>
    <div className="settingItemTitle">{_l('其他')}</div>
    <OtherDefault {...props} editKey="cardstyle" />
  </SettingItem>
);

//卡片
export const CardItem = props => {
  return (
    <Fragment>
      <PositionDefault {...props} editKey="cardtitlestyle" />
      <CardRowTitleStyle {...props} />
      <CardFieldTitleStyle {...props} />
      <CardFieldValueStyle {...props} />
      <CardOtherStyle {...props} />
    </Fragment>
  );
};
