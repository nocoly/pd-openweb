/** 应用集成侧栏的 API 文档入口，按版本打开独立文档站。 */
import React from 'react';
import styled from 'styled-components';
import { Flex } from 'ming-ui/antd-components';
import Beta from '../Beta';

const DocGroup = styled.div`
  margin-block-start: 24px;
  padding-block-start: 12px;
  border-top: 1px solid var(--color-border-secondary);
`;

/** 使用部署配置中的文档站地址，保留站点子路径并传递版本与应用鉴权筛选。 */
export function getApiDocUrl(baseUrl, version, language) {
  return `${baseUrl.replace(/\/+$/, '')}/docs?version=${version}&auth=app&lang=${encodeURIComponent(language)}`;
}

/** 将版本入口作为外链展示，不改变当前授权及字段对照表的选中状态。 */
export default function ApiDocLinks() {
  const baseUrl = md.global.Config.OpenApiDocUrl;
  if (!baseUrl) return null;

  return (
    <DocGroup role="navigation" aria-label={_l('API 文档')}>
      <div className="worksheetApiGroupTitle">{_l('API 文档')}</div>
      {[
        { version: 'v3', label: _l('V3 文档') },
        { version: 'v2', label: _l('V2 文档') },
      ].map(({ version, label }) => (
        <a
          className="worksheetApiMenuTitle Block textPrimary"
          key={version}
          href={getApiDocUrl(baseUrl, version, window.getCurrentLang())}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Flex align="center" gap={8}>
            <Flex align="center" gap={4}>
              <span>{label}</span>
              {version === 'v3' && <Beta />}
            </Flex>
          </Flex>
        </a>
      ))}
    </DocGroup>
  );
}
