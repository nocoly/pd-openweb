import React from 'react';
import styled from 'styled-components';
import { Flex } from 'ming-ui/antd-components';
import CopyButton from '../CopyButton';

const Address = styled(Flex)`
  min-width: 0;
  a {
    color: var(--color-link);
    &:hover {
      color: var(--color-link-hover);
    }
  }
`;

const WebsiteAddress = ({ url, copyLabel = _l('复制网站应用地址') }) => (
  <Address align="center" gap={4}>
    <a href={url} target="_blank" rel="noopener noreferrer" title={url} className="ellipsis">
      {url}
    </a>
    <CopyButton text={url} label={copyLabel} />
  </Address>
);

export default WebsiteAddress;
