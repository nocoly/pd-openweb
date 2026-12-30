import React, { useCallback, useMemo, useState } from 'react';
import { languages, tokenize } from 'prismjs/components/prism-core';
import 'prismjs/components/prism-clike';
import 'prismjs/components/prism-javascript';
import 'prismjs/components/prism-json';
import styled from 'styled-components';
import { Icon, LoadDiv, ScrollView } from 'ming-ui';
import { ConfigProvider, Flex, Input, Tree } from 'ming-ui/antd-components';
import adminApi from '../../../../api/admin';
import EmptyState from '../../../../components/EmptyState';
import InlineNotice from '../../../components/InlineNotice';
import useDetailRequest from '../../../core/useDetailRequest';

const treeTheme = { components: { Tree: { indentSize: 12, switcherSize: 18, titleHeight: 24 } } };

const Workspace = styled(Flex)`
  flex: 1;
  min-height: 0;
  overflow: hidden;
  border: 1px solid var(--color-border-primary);
  border-radius: 8px;
  background: var(--color-background-card);

  aside {
    flex: none;
    width: 240px;
    border-inline-end: 1px solid var(--color-border-primary);
    @media (max-width: 1000px) {
      width: min(180px, 42%);
    }
  }
  header {
    display: flex;
    align-items: center;
    flex: none;
    height: 44px;
    padding-inline: 16px;
    border-bottom: 1px solid var(--color-border-secondary);
  }
  .treeFiles {
    padding-inline: 8px;
  }
  .sourcePath,
  pre {
    font-family: Menlo, Consolas, monospace;
    font-size: 13px;
  }
`;

const Preview = styled.pre`
  margin: 0;
  padding: 20px 24px;
  line-height: 1.7;
  white-space: pre;
  tab-size: 2;
  code {
    font: inherit;
  }
  .keyword {
    color: var(--color-error);
  }
  .string {
    color: var(--color-link-visited);
  }
  .function,
  .class-name {
    color: var(--color-mingo);
  }
  .property,
  .number,
  .boolean {
    color: var(--color-link);
  }
  .comment {
    color: var(--color-text-tertiary);
  }
`;

// 以文本节点渲染源码，包含标记字符的文件也能按原文预览。
const renderTokens = tokens =>
  tokens.map((token, index) =>
    typeof token === 'string' ? (
      token
    ) : (
      <span key={index} className={token.type}>
        {Array.isArray(token.content) ? renderTokens(token.content) : token.content}
      </span>
    ),
  );

const CodePreview = ({ path = '', content = '' }) => {
  const code = useMemo(() => {
    const grammar = /\.json$/i.test(path) ? languages.json : /\.[cm]?js$/i.test(path) && languages.javascript;
    return grammar && content.length <= 32768 ? renderTokens(tokenize(content, grammar)) : content;
  }, [path, content]);
  return (
    <ScrollView className="flex minHeight0 bgSecondary">
      <Preview tabIndex={0} aria-label={_l('代码预览')}>
        <code>{code}</code>
      </Preview>
    </ScrollView>
  );
};

const SourceFiles = ({ files }) => {
  const [path, setPath] = useState('server.mjs');
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState([]);
  const tree = [];
  const folders = new Map();
  const search = query.trim().toLowerCase();
  files
    .filter(file => file.path.toLowerCase().includes(search))
    .forEach(file => {
      let prefix = '';
      let level = tree;
      const parts = file.path.split('/');
      parts.slice(0, -1).forEach(part => {
        prefix += part + '/';
        if (!folders.has(prefix)) {
          const folder = { key: prefix, title: part, selectable: false, children: [] };
          level.push(folder);
          folders.set(prefix, folder);
        }

        level = folders.get(prefix).children;
      });
      level.push({ key: file.path, title: parts[parts.length - 1], isLeaf: true });
    });
  const file =
    files.find(item => item.path === path) ||
    files.find(item => !item.binary && /\.(?:[cm]?js|jsx|tsx?|py|go|java|cs)$/i.test(item.path)) ||
    files[0];
  return (
    <Workspace>
      <Flex component="aside" vertical aria-label={_l('源码目录')}>
        <header>
          <strong>{_l('文件目录')}</strong>
        </header>
        <div style={{ padding: 12 }}>
          <Input
            value={query}
            allowClear
            aria-label={_l('搜索源码文件')}
            placeholder={_l('搜索文件')}
            prefix={<Icon icon="search" className="textTertiary" />}
            onChange={e => setQuery(e.target.value)}
          />
        </div>
        <ScrollView className="flex minHeight0" options={{ overflow: { x: 'hidden' } }}>
          <div className="treeFiles">
            {tree.length ? (
              <ConfigProvider theme={treeTheme}>
                <Tree
                  blockNode
                  aria-label={_l('源码文件')}
                  styles={{ item: { marginBottom: 0 } }}
                  titleRender={node => (
                    <span title={node.key} className="ellipsis">
                      {node.title}
                    </span>
                  )}
                  treeData={tree}
                  selectedKeys={[file.path]}
                  expandedKeys={search ? [...folders.keys()] : expanded}
                  onExpand={setExpanded}
                  onSelect={keys => keys.length && setPath(keys[0])}
                />
              </ConfigProvider>
            ) : (
              <span className="textSecondary">{_l('没有匹配的文件')}</span>
            )}
          </div>
        </ScrollView>
      </Flex>
      <Flex component="section" vertical flex={1} className="minWidth0" aria-label={_l('代码预览')}>
        <header>
          <span className="sourcePath ellipsis" title={file.path}>
            {file.path}
          </span>
        </header>
        {file.binary ? (
          <EmptyState description={_l('此文件为二进制文件，无法预览')} />
        ) : (
          <CodePreview key={file.path} path={file.path} content={file.content} />
        )}
      </Flex>
    </Workspace>
  );
};

export default function Source({ app, service, release }) {
  const load = useCallback(
    (org, options) => {
      const params = { org, app, fn: service.name };
      return release
        ? adminApi.getReleaseFunctionCode({ ...params, stage: release.stage, release: release.id }, options)
        : adminApi.getFunctionCode(params, options);
    },
    [app, service.name, release],
  );
  const { data, error, loading } = useDetailRequest(load);
  if (loading) return <LoadDiv />;
  if (error) {
    if (
      ['Updating', 'UpdatingAndPublishing', 'Publishing'].includes(service.status) &&
      [502, 503].includes(error.status) &&
      error.code !== 'upstream_failed'
    )
      return <InlineNotice>{_l('后端服务正在更新，源码暂时无法读取')}</InlineNotice>;
    if (error.code === 'environment_paused') return <InlineNotice type="warning">{error.message}</InlineNotice>;
    return <InlineNotice type="error">{error.message}</InlineNotice>;
  }

  if (!data?.available) return <EmptyState description={data?.reason || _l('暂无代码文件')} />;
  return (
    <Flex vertical gap={12} className="h100">
      {data.reason && <InlineNotice>{data.reason}</InlineNotice>}
      {data.files?.length ? (
        <SourceFiles files={data.files} />
      ) : (
        <CodePreview path={data.handler} content={data.code} />
      )}
    </Flex>
  );
}
