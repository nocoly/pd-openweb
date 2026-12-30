import React from 'react';
import { Flex } from 'ming-ui/antd-components';

const PageHeading = ({ title, description, extra, className }) => (
  <Flex className={className} align="center" justify="space-between" wrap gap={12}>
    <Flex vertical gap={4}>
      <h1 className="Font22 mp0">{title}</h1>
      {description && <div className="textSecondary">{description}</div>}
    </Flex>
    {extra}
  </Flex>
);

export default PageHeading;
