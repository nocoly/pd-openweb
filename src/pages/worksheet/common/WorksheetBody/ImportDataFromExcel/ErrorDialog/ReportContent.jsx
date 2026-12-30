import React from 'react';
import styled from 'styled-components';
import { Button, Flex } from 'ming-ui/antd-components';

const Content = styled(Flex)`
  flex: 1;
  min-height: 0;
  min-width: 0;
  font-size: 13px;
  line-height: 20px;
  .reportSummary {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }
`;

const ReportList = styled.div`
  flex: 1;
  min-height: 0;
  overflow: auto;
  overflow-wrap: anywhere;
  border: 1px solid var(--color-border-primary);
  border-radius: 3px;
  padding: 12px;
`;

const DOWNLOAD_STYLE = {
  flexShrink: 0,
  height: 'auto',
  padding: 0,
  border: 0,
  fontSize: 13,
  fontWeight: 400,
  lineHeight: '20px',
};
const HEADER_STYLE = { flexShrink: 0 };

// 四类报告共用统计栏、下载入口和滚动明细，各类型只提供展示内容及下载行为。
export default function ReportContent({ summary, downloadProps, children }) {
  return (
    <Content vertical gap={16}>
      <Flex align="start" gap={12} style={HEADER_STYLE}>
        <div className="reportSummary">{summary}</div>
        <Button {...downloadProps} type="link" style={DOWNLOAD_STYLE}>
          {_l('下载错误报告')}
        </Button>
      </Flex>
      <ReportList>
        <Flex vertical gap={8}>
          {children}
        </Flex>
      </ReportList>
    </Content>
  );
}
