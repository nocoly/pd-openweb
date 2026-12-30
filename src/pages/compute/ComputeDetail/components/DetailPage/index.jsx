import React from 'react';
import styled from 'styled-components';
import { ScrollView } from 'ming-ui';
import { Flex } from 'ming-ui/antd-components';
import PageHeading from '../../../components/PageHeading';

export const DetailCard = styled(Flex)`
  height: 100%;
  min-width: 0;
  padding: 16px 20px;
  background: var(--color-background-card);
  border: 1px solid var(--color-border-secondary);
  border-radius: 8px;
`;

const DetailPage = ({ title, description, children }) => (
  <ScrollView element="main" className="flex minWidth0" options={{ overflow: { x: 'hidden' } }}>
    <Flex vertical gap={24} style={{ padding: '40px 32px' }}>
      <PageHeading title={title} description={description} />
      {children}
    </Flex>
  </ScrollView>
);

export default DetailPage;
