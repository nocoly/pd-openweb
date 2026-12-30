import React from 'react';
import AntdRate from 'antd-mobile/es/components/rate';
import cx from 'classnames';
import PropTypes from 'prop-types';

export default function Rate({
  disabled = false,
  readOnly = false,
  foregroundColor = 'var(--color-yellow)',
  backgroundColor = 'var(--color-text-disabled)',
  className,
  style,
  ...restProps
}) {
  return (
    <AntdRate
      {...restProps}
      readOnly={disabled || readOnly}
      className={cx('mdMobileRate', className)}
      style={{
        '--active-color': foregroundColor,
        '--inactive-color': backgroundColor,
        '--inactive-color-half': backgroundColor,
        ...style,
      }}
    />
  );
}

Rate.propTypes = {
  disabled: PropTypes.bool,
  readOnly: PropTypes.bool,
  foregroundColor: PropTypes.string,
  backgroundColor: PropTypes.string,
  className: PropTypes.string,
  style: PropTypes.object,
};
