import _ from 'lodash';
import { getAdvanceSetting } from 'src/utils/domain/control/advancedSetting';

export const NUM_5_SETTINGS = {
  max: 5,
  itemicon: 'star',
  itemcolor: JSON.stringify({
    type: 1,
    color: '#FED156',
    colors: [],
  }),
};

const NUM_5 = 5;
const COLOR_FED156 = '#FED156';
const COLOR_FF9300 = '#FF9300';
const COLOR_F52222 = '#F52222';
const COLOR_EB2F96 = '#EB2F96';
const COLOR_1677ff = '#1677ff';
const COLOR_00C345 = '#00C345';

/** 评分控件可选的预设颜色列表。 */
export const SCORE_COLORS_LIST = [
  '#1677ff',
  '#08C9C9',
  '#00C345',
  '#FAD714',
  '#FF9300',
  '#F52222',
  '#EB2F96',
  '#7500EA',
  '#2D46C4',
  '#484848',
];

// 十星配置
const NUM_10_SETTINGS = {
  max: 10,
  itemicon: 'rectangle',
  itemcolor: JSON.stringify({
    type: 2,
    color: '',
    colors: [
      { key: '1', value: COLOR_F52222 },
      { key: '2', value: COLOR_F52222 },
      { key: '3', value: COLOR_F52222 },
      { key: '4', value: COLOR_F52222 },
      { key: '5', value: COLOR_FED156 },
      { key: '6', value: COLOR_FED156 },
      { key: '7', value: COLOR_FED156 },
      { key: '8', value: COLOR_00C345 },
      { key: '9', value: COLOR_00C345 },
      { key: '10', value: COLOR_00C345 },
    ],
  }),
};

// 获取动态默认颜色组
/** 按评分上限补齐动态分级颜色。 */
export const getDynamicColors = (colors, max) => {
  if (colors && colors.length === max && colors.length > 0) {
    return colors;
  } else {
    return Array.from({ length: max }).map((item, index) => ({ key: `${index + 1}`, value: COLOR_FED156 }));
  }
};

// 获取展示颜色
/** 获取评分控件当前图标的展示颜色。 */
export const getColor = (data = {}) => {
  const { itemicon, itemcolor } = data.advancedSetting || {};
  const selectColor = JSON.parse(itemcolor || '{}');
  return selectColor.type === 1
    ? selectColor.color
    : _.get(
        _.find(DISPLAY_ICON, i => i.name === itemicon),
        'defaultColor',
      );
};

// 根据enumDefault将老配置替换成新的
/** 按历史评分类型返回五级或十级默认设置。 */
export const getDefaultData = data => {
  return data.enumDefault === 2 ? NUM_10_SETTINGS : NUM_5_SETTINGS;
};

/** 将评分字段配置转换为展示数据，由业务调用方决定文字显隐和交互方式。 */
export const getScoreDisplayConfig = (data, score = 0, { fallbackText = score } = {}) => {
  const control = data || {};
  const advancedSetting = getAdvanceSetting(control);
  const isOldData = !advancedSetting.itemicon;
  const { max, itemicon, showvalue, itemcolor } = isOldData ? getDefaultData(control) : advancedSetting;
  const colors = safeParse(itemcolor || '{}');
  const itemnames = getAdvanceSetting(control, 'itemnames');
  const text = _.get(itemnames, [score - 1, 'value']) || fallbackText;
  const count = Math.max(0, parseInt(max, 10) || 0);
  const getColor = value =>
    (colors?.type === 1 ? colors.color : _.get(colors, ['colors', value - 1, 'value'])) ||
    safeParse(NUM_5_SETTINGS.itemcolor).color;

  return {
    count,
    icon: itemicon,
    foregroundColor: getColor(score),
    hover: getColor,
    ...(Array.isArray(itemnames) && itemnames.length > 0
      ? {
          customTooltips: Array.from({ length: count }, (item, index) =>
            String(_.get(itemnames, [index, 'value']) || index + 1),
          ),
        }
      : {}),
    text,
    showText: (showvalue === '1' || isOldData) && !!text,
  };
};

const getScoreTileLabels = () => [
  _l('一级'),
  _l('二级'),
  _l('三级'),
  _l('四级'),
  _l('五级'),
  _l('六级'),
  _l('七级'),
  _l('八级'),
  _l('九级'),
  _l('十级'),
];

/** 生成等级项；默认数字文案，平铺使用中文级别文案，自定义名称始终优先。 */
export const getScoreItems = (data = {}, displayType = 'dropdown') => {
  const advancedSetting = data.advancedSetting || {};
  const defaultSetting = getDefaultData(data);
  const setting = advancedSetting.itemicon ? { ...defaultSetting, ...advancedSetting } : defaultSetting;
  const max = Number(setting.max);
  const itemNames = safeParse(advancedSetting.itemnames, 'array');
  const itemColor = safeParse(setting.itemcolor);
  const tileLabels = displayType === 'tile' ? getScoreTileLabels() : [];

  return Array.from({ length: max }).map((item, index) => {
    const score = index + 1;
    const customName = _.find(itemNames, name => String(name.key) === String(score));

    return {
      key: String(score),
      score,
      text: _.get(customName, 'value') || tileLabels[index] || _l('%0 级', score),
      icon: setting.itemicon,
      color:
        itemColor.type === 1
          ? itemColor.color
          : _.get(
              _.find(itemColor.colors, color => String(color.key) === String(score)),
              'value',
            ),
    };
  });
};

/** 评分控件支持的图标及其默认颜色配置。 */
export const DISPLAY_ICON = [
  {
    name: 'star',
    defaultColor: COLOR_FED156,
    defaultNum: NUM_5,
  },
  {
    name: 'sentiment_very_satisfied',
    defaultColor: COLOR_FED156,
    defaultNum: NUM_5,
  },
  {
    name: 'lightbulb1',
    defaultColor: COLOR_FED156,
    defaultNum: NUM_5,
  },
  {
    name: 'wb_sunny',
    defaultColor: COLOR_FED156,
    defaultNum: NUM_5,
  },
  {
    name: 'thumb_up_14',
    defaultColor: COLOR_FF9300,
    defaultNum: NUM_5,
  },
  {
    name: 'rocket_launch',
    defaultColor: COLOR_FF9300,
    defaultNum: NUM_5,
  },
  {
    name: 'fire',
    defaultColor: COLOR_F52222,
    defaultNum: NUM_5,
  },
  {
    name: 'favorite',
    defaultColor: COLOR_F52222,
    defaultNum: NUM_5,
  },
  {
    name: 'bug',
    defaultColor: COLOR_F52222,
    defaultNum: NUM_5,
  },
  {
    name: 'warning',
    defaultColor: COLOR_F52222,
    defaultNum: NUM_5,
  },
  {
    name: 'emergency',
    defaultColor: COLOR_F52222,
    defaultNum: NUM_5,
  },
  {
    name: 'set_top',
    defaultColor: COLOR_F52222,
    defaultNum: NUM_5,
  },
  {
    name: 'flag',
    defaultColor: COLOR_F52222,
    defaultNum: NUM_5,
  },
  {
    name: 'bookmark',
    defaultColor: COLOR_F52222,
    defaultNum: NUM_5,
  },
  {
    name: 'clear_bold',
    defaultColor: COLOR_F52222,
    defaultNum: NUM_5,
  },
  {
    name: 'flower',
    defaultColor: COLOR_EB2F96,
    defaultNum: NUM_5,
  },
  {
    name: 'inbox',
    defaultColor: COLOR_1677ff,
    defaultNum: NUM_5,
  },
  {
    name: 'snow',
    defaultColor: COLOR_1677ff,
    defaultNum: NUM_5,
  },
  {
    name: 'shield',
    defaultColor: COLOR_1677ff,
    defaultNum: NUM_5,
  },
  {
    name: 'rectangle',
    defaultColor: COLOR_1677ff,
    defaultNum: NUM_5,
  },
  {
    name: 'rounded_square',
    defaultColor: COLOR_00C345,
    defaultNum: NUM_5,
  },
];
