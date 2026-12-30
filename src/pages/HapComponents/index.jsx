import React, { lazy, Suspense, useState } from 'react';
import DocumentTitle from 'react-document-title';
import mobilePackage from 'antd-mobile/package.json';
import { Icon, LoadDiv } from 'ming-ui';
import { Flex, Input, Segmented, version } from 'ming-ui/antd-components';
import ExampleCatalog from './ExampleCatalog';
import { getExamples } from './examples';
import { Gallery } from './styles';

const MobileCatalog = lazy(() => import('./MobileCatalog'));

export default function HapComponents() {
  const [platform, setPlatform] = useState('desktop');
  const [query, setQuery] = useState('');
  const isMobile = platform === 'mobile';
  const clearSearch = () => setQuery('');

  return (
    <DocumentTitle title={_l('HAP 组件图鉴')}>
      <Gallery>
        <header>
          <Flex className="contentWidth masthead" align="center" justify="space-between" wrap gap={12}>
            <Flex align="center" gap={12}>
              <span className="brandIcon">
                <Icon icon="widgets" />
              </span>
              <strong>HAP</strong>
              <span className="brandDivider" aria-hidden="true" />
              <span>{_l('设计系统')}</span>
            </Flex>
            <span className="version">
              {isMobile ? `Ant Design Mobile ${mobilePackage.version}` : `Ant Design ${version}`}
            </span>
          </Flex>
        </header>
        <Flex component="main" vertical gap={24} className="contentWidth catalog">
          <Flex className="intro" align="end" justify="space-between" wrap gap={20}>
            <Flex vertical gap={8}>
              <h1>{_l('组件图鉴')}</h1>
              <p>{_l('查看 HAP 组件的实际外观，体验不同状态下的交互。')}</p>
            </Flex>
            <Input
              className="search"
              prefix={<Icon icon="search" aria-hidden="true" />}
              placeholder={_l('搜索中文或英文组件名')}
              aria-label={_l('搜索组件')}
              allowClear
              value={query}
              onChange={event => setQuery(event.target.value)}
            />
          </Flex>
          <Segmented
            aria-label={_l('组件平台')}
            style={{ alignSelf: 'flex-start' }}
            value={platform}
            onChange={setPlatform}
            options={[
              { value: 'desktop', label: _l('桌面端') },
              { value: 'mobile', label: _l('移动端') },
            ]}
          />
          {isMobile ? (
            <Suspense fallback={<LoadDiv className="mTop10" />}>
              <MobileCatalog query={query} onClearSearch={clearSearch} />
            </Suspense>
          ) : (
            <ExampleCatalog examples={getExamples()} query={query} onClearSearch={clearSearch} />
          )}
        </Flex>
      </Gallery>
    </DocumentTitle>
  );
}
