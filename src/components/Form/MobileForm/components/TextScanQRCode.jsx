import React, { Component } from 'react';
import cx from 'classnames';
import PropTypes from 'prop-types';
import styled from 'styled-components';
import { Icon } from 'ming-ui';
import ScanQRCode from './ScanQRCode';

const Box = styled(ScanQRCode)`
  width: 39px;
  height: 39px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--color-border-primary);
  border-radius: 3px;
  position: absolute;
  right: 0;
  top: 0;
  background-color: var(--color-background-input);
`;

export default class Widgets extends Component {
  static propTypes = {
    className: PropTypes.string,
    projectId: PropTypes.string,
    disablePhoto: PropTypes.bool,
    onChange: PropTypes.func,
  };
  render() {
    const { className, onChange, ...otherProps } = this.props;
    return (
      <Box className={cx('textScanQRCode', className)} onScanQRCodeResult={onChange} {...otherProps}>
        <Icon icon="qr_code_19" className="Font20 textSecondary" />
      </Box>
    );
  }
}
