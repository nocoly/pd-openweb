import _ from 'lodash';
import styled, { css } from 'styled-components';
import { FORM_CONTROL_COLORS, FORM_CONTROL_CSS_VARIABLES } from '../../formTheme';

/* Ant Design 直接读取配色，挂在字段容器之外的弹层也能使用。 */
const CONTROL_THEME = {
  colorBorder: FORM_CONTROL_COLORS.border,
  colorBgContainer: FORM_CONTROL_COLORS.background,
  hoverBorderColor: FORM_CONTROL_COLORS.hoverBorder,
  activeBorderColor: FORM_CONTROL_COLORS.focusBorder,
  hoverBg: FORM_CONTROL_COLORS.background,
  activeBg: FORM_CONTROL_COLORS.background,
};

/* Select 的输入区背景有独立 token，需要与通用背景同步。 */
const SELECT_THEME = {
  ...CONTROL_THEME,
  selectorBg: CONTROL_THEME.colorBgContainer,
};

export const DESKTOP_FORM_THEME = {
  components: {
    Input: CONTROL_THEME,
    InputNumber: {
      ...CONTROL_THEME,
      handleBg: CONTROL_THEME.colorBgContainer,
      handleBorderColor: CONTROL_THEME.colorBorder,
      handleHoverColor: CONTROL_THEME.activeBorderColor,
    },
    Select: SELECT_THEME,
    TreeSelect: SELECT_THEME,
    DatePicker: {
      ...CONTROL_THEME,
      /* 弹层挂在表单之外时，继续使用弹层背景。 */
      colorBgContainer: 'var(--form-control-input-bg, var(--color-background-card))',
    },
  },
};

/* 字段值：注入共用配色，处理随字号、高度、字段类型变化的样式。 */
export const CustomFormItemControlWrap = styled.div`
  ${FORM_CONTROL_CSS_VARIABLES}
  /* 仅字段输入区继承此背景；外部日期弹层继续使用卡片背景。 */
  --form-control-input-bg: var(--desktop-form-input-background);

  &.customFormItemControl {
    ${props => (props.$isShowRefreshBtn ? 'padding-right: 19px;' : '')}
  }
  .customFormTextarea {
    ${props => (props.$size ? `font-size: ${props.$size} !important;` : '')}
    line-height: ${props => (props.$isTextArea ? '1.5 !important' : `${props.$height - 14}px !important`)};
  }
  .customFormControlBox {
    ${props => {
      if (!props.$isTextArea && props.$height) {
        const paddingValue = _.includes([15, 16, 19, 23, 24, 42, 46], props.$type) ? 0 : 6;
        return css`
          height: min-content !important;
          min-height: ${props.$height}px !important;
          line-height: ${props.$height - 14}px !important;
          padding-top: ${paddingValue}px !important;
          padding-bottom: ${paddingValue}px !important;
        `;
      }
    }}
    ${props => (props.$size ? `font-size: ${props.$size} !important;` : '')}
    ${props => (_.includes([25, 31, 32, 33, 37, 38, 53], props.$type) ? props.$valueStyle : '')}
    & > span:first-child {
      ${props => (_.includes([2, 4, 5, 6, 7, 8, 15, 16], props.$type) ? props.$valueStyle : '')}
    }
    &.customFormControlTelPhone {
      ${props => props.$valueStyle}
      -webkit-text-fill-color: ${props => (props.$valueStyle ? 'unset' : 'var(--color-text-primary)')};
    }
    .hap-picker-input > input {
      ${props => (props.$size ? `font-size: ${props.$size} !important;` : '')}
    }
    &:not(.hap-picker-focused) .hap-picker-input > input {
      ${props => (_.includes([15, 16, 46], props.$type) ? props.$valueStyle : '')}
    }
    .PhoneNumberInput {
      ${props => (props.$size ? `font-size: ${props.$size} !important;` : '')}
      ${props => props.$valueStyle || ''}
    }
  }

  .CityPicker-input-container {
    .CityPicker-input-textCon {
      ${props => (props.$size ? `font-size: ${props.$size} !important;` : '')}
    }
    &:not(.editable) .CityPicker-input-textCon {
      ${props => props.$valueStyle}
    }
  }
`;

/* 标题和必填加载图标使用同一行高。 */
const getLabelLineHeight = titleSize => {
  const valueHeight = titleSize !== '0' ? (parseInt(titleSize) - 1) * 2 + 40 : 36;
  return `${valueHeight - 12}px !important`;
};

/* 字段标题：横排宽度、对齐方式和应用自定义文字样式。 */
export const ControlLabel = styled.div`
  ${({ $displayRow, $titlewidth_pc = '100' }) => {
    if ($displayRow) {
      return `width:${$titlewidth_pc}px !important;`;
    }
  }}
  ${({ $hasContent, $displayRow, $titlewidth_pc }) => {
    if ($displayRow && $hasContent) {
      return $titlewidth_pc === '0' ? 'width: auto !important;padding-right: 10px;' : 'padding-right: 10px;';
    }
  }}
  ${({ $displayRow }) =>
    $displayRow
      ? css`
          padding-top: 6px !important;
          padding-bottom: 6px !important;
        `
      : ''}
  line-height: ${({ $titlesize }) => getLabelLineHeight($titlesize)};
  ${({ $item, $showTitle }) =>
    $item.type === 34 && $showTitle ? 'maxWidth: calc(100% - 140px);margin-top:20px;' : 'min-height: 0px !important;'}
  .controlLabelName {
    ${({ $displayRow, $align_pc = '1', $showTitle }) => {
      if ($displayRow) {
        if (!$showTitle) {
          return 'display: none;';
        }

        return $align_pc === '1' ? 'text-align: left;' : 'text-align: right;flex: 1;';
      }

      if (!$showTitle) {
        return 'visibility: hidden;';
      }
    }}
    font-size: ${props => props.$titleSize} !important;
    color: ${props => props.$titleColor} !important;
    ${props => props.$titleStyle || ''};
  }
  .requiredBtnBox .customFormItemLoading {
    line-height: ${({ $titlesize }) => getLabelLineHeight($titlesize)};
  }
  &.isRelateRecordTable,
  &.isRelationSearchTable {
    .controlLabelName {
      margin: 14px 0 0;
      font-size: 15px;
      color: var(--color-text-primary);
    }
    .descBoxInfo {
      margin: 14px 0 0;
    }
  }
`;
