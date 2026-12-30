import React from 'react';
import styled from 'styled-components';
import { ConfigProvider, Table } from 'ming-ui/antd-components';
import EmptyState from '../EmptyState';

const StyledTable = styled(Table)`
  .hap-table-content {
    scrollbar-width: thin;
    &::-webkit-scrollbar:horizontal {
      height: 6px;
    }
  }
`;

const theme = {
  components: {
    Table: {
      headerBg: 'var(--color-background-primary)',
      headerColor: 'var(--color-text-secondary)',
      headerSplitColor: 'transparent',
      headerSortActiveBg: 'var(--color-background-primary)',
      headerSortHoverBg: 'var(--color-background-primary)',
      fixedHeaderSortActiveBg: 'var(--color-background-primary)',
      bodySortBg: 'var(--color-background-primary)',
      rowHoverBg: 'var(--color-background-hover)',
      borderColor: 'var(--color-border-secondary)',
      headerBorderRadius: 0,
    },
  },
};

const styles = {
  header: {
    cell: {
      padding: 12,
      fontSize: 13,
      lineHeight: '20px',
      whiteSpace: 'nowrap',
      borderBottomColor: 'var(--color-border-primary)',
    },
  },
  body: { row: { height: 60 }, cell: { paddingInline: 10, fontSize: 14 } },
};

const ListTable = ({ emptyText, locale, ...props }) => (
  <ConfigProvider theme={theme}>
    <StyledTable {...props} styles={styles} locale={{ emptyText: <EmptyState description={emptyText} />, ...locale }} />
  </ConfigProvider>
);

export default ListTable;
