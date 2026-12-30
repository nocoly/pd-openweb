/* PC 表单控件的统一配色；调整默认、hover、背景或聚焦色时，只修改这里。 */
export const FORM_CONTROL_COLORS = {
  border: 'var(--color-border-primary)',
  hoverBorder: 'var(--color-border-tertiary)',
  background: 'var(--color-background-input)',
  focusBorder: 'var(--color-primary)',
};

/* 字段容器向 Less 提供同一组变量，按所在 DOM 的主题解析颜色。 */
export const FORM_CONTROL_CSS_VARIABLES = {
  '--desktop-form-border-color': FORM_CONTROL_COLORS.border,
  '--desktop-form-hover-border-color': FORM_CONTROL_COLORS.hoverBorder,
  '--desktop-form-input-background': FORM_CONTROL_COLORS.background,
  '--desktop-form-focus-border-color': FORM_CONTROL_COLORS.focusBorder,
};

// 根据实际 DOM 层级解析变量，使 Modal 弹层回退到全局禁用态主题。
const DISABLED_CONTROL_THEME = {
  colorBgContainerDisabled: 'var(--form-control-disabled-bg, var(--color-background-disabled))',
  colorBorderDisabled: 'var(--form-control-disabled-border, var(--color-background-disabled))',
  colorTextDisabled: 'var(--form-control-disabled-text, var(--color-text-disabled))',
};

export const FORM_THEME = {
  components: {
    Input: DISABLED_CONTROL_THEME,
    Select: DISABLED_CONTROL_THEME,
    DatePicker: DISABLED_CONTROL_THEME,
  },
};
