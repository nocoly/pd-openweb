import React, { useMemo } from 'react';
import { languages, tokenize } from 'prismjs/components/prism-core';
import moment from 'moment';
import 'prismjs/components/prism-json';
import styled from 'styled-components';
import { Icon, ScrollView } from 'ming-ui';
import { Button, Flex, Popover } from 'ming-ui/antd-components';
import CopyButton from '../../../components/CopyButton';
import ListTable from '../../../components/ListTable';
import StatusTag from '../../../components/StatusTag';

const Preview = styled.div`
  position: relative;
  border: 1px solid var(--color-border-secondary);
  border-radius: 4px;
  background: var(--color-background-card);
  pre {
    margin: 0;
    padding: 12px 44px 12px 16px;
    font:
      12px/1.6 Menlo,
      Consolas,
      monospace;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    color: var(--color-text-primary);
  }
  .property {
    color: var(--color-link);
  }
  .string {
    color: var(--color-link-visited);
  }
  .number,
  .boolean,
  .null {
    color: var(--color-primary-dark);
  }
  .copyLog {
    position: absolute;
    inset-inline-end: 18px;
    bottom: 8px;
    &:not(:hover):not(:focus-visible) {
      background: var(--color-background-card);
    }
  }
`;

const LogContent = ({ raw = '' }) => {
  const content = useMemo(() => {
    if (raw.length > 32 * 1024 || !/^[\s]*[[{]/.test(raw)) return raw;
    try {
      JSON.parse(raw);
    } catch {
      return raw;
    }

    // 直接排版原文 token，保留长整数字面量和重复字段。
    const tokens = tokenize(raw, languages.json);
    if (tokens.length > 2048) return raw;
    let depth = 0;
    return tokens.map((token, index) => {
      if (typeof token === 'string') return token.trim();
      const value = token.content;
      if (value === '}' || value === ']') depth--;
      const newline = () => '\n' + '  '.repeat(Math.min(depth, 32));
      const prefix = value === '}' || value === ']' ? newline() : '';
      if (value === '{' || value === '[') depth++;
      const suffix = ['{', '[', ','].includes(value) ? newline() : value === ':' ? ' ' : '';
      return (
        <span key={index} className={token.type}>
          {prefix}
          {value}
          {suffix}
        </span>
      );
    });
  }, [raw]);

  return (
    <Flex vertical gap={8}>
      <span className="textSecondary">{content !== raw ? _l('日志详情') : _l('日志原文')}</span>
      <Preview>
        <ScrollView style={{ height: 'auto', maxHeight: 360 }} options={{ overflow: { x: 'hidden' } }}>
          <pre tabIndex={0} aria-label={_l('日志完整内容')}>
            <code>{content}</code>
          </pre>
        </ScrollView>
        <CopyButton className="copyLog" text={raw} label={_l('复制完整日志原文')} />
      </Preview>
    </Flex>
  );
};

const Identifier = ({ value, display, label }) =>
  value ? (
    <Flex align="center" gap={4}>
      <Popover trigger="click" title={label} content={<span className="WordBreak">{value}</span>}>
        <Button type="text" size="small" className="minWidth0" aria-label={_l('查看完整%0', label)}>
          <span className="ellipsis">{display || value}</span>
        </Button>
      </Popover>
      <CopyButton text={value} label={_l('复制%0', label)} />
    </Flex>
  ) : (
    '—'
  );

const LogTable = ({ rows, access, emptyText, loading, pagination }) => {
  const columns = [
    {
      title: _l('日志时间（北京时间）'),
      dataIndex: 'time',
      width: 168,
      render: time => (time == null ? '—' : moment(time).utcOffset(480).format('YYYY/MM/DD HH:mm:ss')),
    },
    {
      title: _l('日志内容'),
      dataIndex: 'message',
      width: 340,
      render: (message, row) => (
        <Flex align="center" gap={6}>
          {row.memoryLimit && <StatusTag>{_l('内存超限')}</StatusTag>}
          <span className="ellipsis" title={message}>
            {message || '—'}
          </span>
        </Flex>
      ),
    },
    ...(access
      ? [
          {
            title: _l('状态码'),
            dataIndex: 'statusCode',
            width: 85,
            render: code =>
              code == null ? (
                '—'
              ) : (
                <StatusTag tone={code >= 500 ? 'error' : code >= 400 ? 'warning' : 'success'}>{code}</StatusTag>
              ),
          },
          {
            title: _l('耗时（毫秒）'),
            dataIndex: 'durationMs',
            width: 116,
            render: value => value?.toLocaleString() ?? '—',
          },
        ]
      : [
          {
            title: _l('级别'),
            dataIndex: 'level',
            width: 85,
            render: level =>
              level ? (
                <StatusTag tone={{ INFO: 'processing', WARN: 'warning', ERROR: 'error' }[level.toUpperCase()]}>
                  {level}
                </StatusTag>
              ) : (
                '—'
              ),
          },
        ]),
    {
      title: _l('资源名称'),
      dataIndex: 'resource',
      width: 160,
      render: (value, row) => <Identifier value={value} display={row.resourceLabel} label={_l('资源名称')} />,
    },
    {
      title: _l('请求 ID'),
      dataIndex: 'requestId',
      width: 190,
      render: value => <Identifier value={value} label={_l('请求 ID')} />,
    },
  ];
  return (
    <ListTable
      size="small"
      tableLayout="fixed"
      scroll={{ x: 1100 }}
      loading={loading}
      columns={columns}
      dataSource={rows.map((row, index) => ({ ...row, key: [row.time, row.requestId, index].join('/') }))}
      emptyText={emptyText}
      pagination={pagination || { pageSize: 20, showSizeChanger: false, showTotal: total => _l('共 %0 条', total) }}
      expandable={{
        columnWidth: 40,
        expandIcon: ({ expanded, onExpand, record }) => (
          <Button
            type="text"
            size="small"
            aria-expanded={expanded}
            aria-label={expanded ? _l('收起日志内容') : _l('展开日志内容')}
            icon={<Icon icon={expanded ? 'arrow-down' : 'arrow-right-tip'} />}
            onClick={event => onExpand(record, event)}
          />
        ),
        expandedRowRender: row => <LogContent raw={row.raw} />,
      }}
    />
  );
};

export default LogTable;
