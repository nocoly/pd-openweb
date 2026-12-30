import React, { forwardRef, useCallback, useContext, useMemo } from 'react';
import { ConfigContext } from 'antd/es/config-provider';
import defaultLocale from 'antd/es/locale/en_US';
import AntdPopconfirm from 'antd/es/popconfirm';
import cx from 'classnames';
import PropTypes from 'prop-types';
import useColorMix from 'ming-ui/hooks/useColorMix';
import { getCustomColorMixes, getCustomColorStyle, isCustomColor } from '../Button';
import { transformSemanticConfig } from '../utils';
import './index.less';

const mergeStyles = styles => ({
  ...styles,
  root: {
    minWidth: 280,
    ...styles?.root,
  },
});

function useButtonTextRef(buttonProps, rootPrefixCls) {
  const { color, style } = buttonProps || {};
  const colorMixes = useMemo(() => getCustomColorMixes(color, rootPrefixCls, style), [color, rootPrefixCls, style]);
  const colorMixRef = useColorMix(colorMixes);
  // Antd ActionButton owns the button ref, so attach the fallback through its label.
  return useCallback(element => colorMixRef(element?.closest('button, a') || null), [colorMixRef]);
}

const getButtonProps = (buttonProps, rootPrefixCls) => ({
  ...buttonProps,
  ...(isCustomColor(buttonProps?.color) ? { color: 'primary', variant: buttonProps?.variant ?? 'solid' } : {}),
  style: {
    '--hap-button-padding-inline-sm': '16px',
    ...getCustomColorStyle(buttonProps?.color, rootPrefixCls),
    ...buttonProps?.style,
  },
});

const Popconfirm = forwardRef(
  (
    {
      destroyOnHidden = true,
      arrow = false,
      icon = null,
      placement = 'bottomRight',
      okButtonProps,
      cancelButtonProps,
      okText,
      cancelText,
      styles,
      rootClassName,
      ...props
    },
    ref,
  ) => {
    const { getPrefixCls, locale } = useContext(ConfigContext);
    const rootPrefixCls = getPrefixCls();
    const okTextRef = useButtonTextRef(okButtonProps, rootPrefixCls);
    const cancelTextRef = useButtonTextRef(cancelButtonProps, rootPrefixCls);
    const buttonLocale = { ...defaultLocale.Popconfirm, ...locale?.Popconfirm };

    return (
      <AntdPopconfirm
        {...props}
        ref={ref}
        destroyOnHidden={destroyOnHidden}
        arrow={arrow}
        icon={icon}
        placement={placement}
        rootClassName={cx('hap-popconfirm-popup', rootClassName)}
        styles={transformSemanticConfig(styles, mergeStyles)}
        okButtonProps={getButtonProps(okButtonProps, rootPrefixCls)}
        cancelButtonProps={getButtonProps(cancelButtonProps, rootPrefixCls)}
        okText={
          isCustomColor(okButtonProps?.color) ? <span ref={okTextRef}>{okText || buttonLocale.okText}</span> : okText
        }
        cancelText={
          isCustomColor(cancelButtonProps?.color) ? (
            <span ref={cancelTextRef}>{cancelText || buttonLocale.cancelText}</span>
          ) : (
            cancelText
          )
        }
      />
    );
  },
);

Popconfirm.displayName = 'Popconfirm';
Popconfirm._InternalPanelDoNotUseOrYouWillBeFired = AntdPopconfirm._InternalPanelDoNotUseOrYouWillBeFired;

Popconfirm.propTypes = {
  destroyOnHidden: PropTypes.bool,
  arrow: PropTypes.oneOfType([PropTypes.bool, PropTypes.object]),
  icon: PropTypes.node,
  placement: PropTypes.string,
  okButtonProps: PropTypes.object,
  cancelButtonProps: PropTypes.object,
  okText: PropTypes.node,
  cancelText: PropTypes.node,
  styles: PropTypes.oneOfType([PropTypes.object, PropTypes.func]),
  rootClassName: PropTypes.string,
};

export default Popconfirm;
