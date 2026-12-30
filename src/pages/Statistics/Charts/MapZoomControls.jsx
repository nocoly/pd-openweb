import React from 'react';
import styled from 'styled-components';
import { Icon } from 'ming-ui';
import { Flex, Tooltip } from 'ming-ui/antd-components';

const Controls = styled(Flex)`
  position: absolute;
  width: 40px;
  height: 90px;
  border-radius: 4px;
  background-color: var(--color-background-primary);
  box-shadow: var(--shadow-sm);
  z-index: 10;
  .icon:hover {
    color: var(--color-primary) !important;
  }
`;

export default function MapZoomControls({ run, style }) {
  return (
    <Controls vertical align="center" justify="center" gap={10} style={style}>
      <Tooltip title={_l('放大')}>
        <Icon className="pointer Font20 textSecondary" icon="add" onClick={() => run('zoomIn')} />
      </Tooltip>
      <Tooltip title={_l('完整显示')}>
        <Icon className="pointer Font17 textSecondary" icon="gps_fixed" onClick={() => run('reset')} />
      </Tooltip>
      <Tooltip title={_l('缩小')}>
        <Icon className="pointer Font20 textSecondary" icon="minus" onClick={() => run('zoomOut')} />
      </Tooltip>
    </Controls>
  );
}
