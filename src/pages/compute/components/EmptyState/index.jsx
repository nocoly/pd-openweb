import React from 'react';
import { ConfigProvider, Empty } from 'ming-ui/antd-components';

const theme = {
  token: {
    colorFill: 'var(--color-border-primary)',
    colorFillTertiary: 'var(--color-background-tertiary)',
    colorFillQuaternary: 'var(--color-background-secondary)',
    colorTextDescription: 'var(--color-text-tertiary)',
  },
};

const EmptyState = ({ description }) => (
  <ConfigProvider theme={theme}>
    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={description} />
  </ConfigProvider>
);

export default EmptyState;
