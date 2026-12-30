import React, { useEffect, useState } from 'react';
import styled from 'styled-components';
import { Icon, SvgIcon } from 'ming-ui';
import { Flex, Input, Popover, Skeleton } from 'ming-ui/antd-components';
import { fetchDefaultApps, searchApps } from '../appSource';

const FilterButton = styled.button`
  padding: 2px;
  border: 0;
  background: transparent;
  color: var(--color-text-tertiary);
  cursor: pointer;
  font-size: 16px;
  &.selected,
  &:hover {
    color: var(--color-mingo);
  }
  &.clearFilter {
    font-size: 12px;
  }
`;

const AppList = styled.div`
  width: 244px;
  .sessionAppSearch {
    padding: 12px 12px 0;
  }
  .sessionAppOptions {
    max-height: 260px;
    overflow-y: auto;
    padding: 0 8px 8px;
  }
  .sessionAppOption {
    display: block;
    width: 100%;
    padding: 10px;
    border: 0;
    border-radius: 4px;
    text-align: start;
    background: transparent;
    color: var(--color-text-primary);
    cursor: pointer;
    &:hover,
    &.selected {
      background: var(--color-background-hover);
    }
  }
  .sessionFilterAppIcon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 22px;
    height: 22px;
    border-radius: 5px;
    color: var(--color-white);
  }
`;

export default function SessionAppFilter({ projectId, value, onChange, onOptions }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState({ loading: false, apps: [] });
  useEffect(() => {
    if (!open || !projectId) return undefined;
    const abortController = new AbortController();
    let active = true;
    const timer = setTimeout(async () => {
      setResult(previous => ({ ...previous, loading: true }));
      try {
        const apps = await (query
          ? searchApps(projectId, query, { abortController })
          : fetchDefaultApps(projectId, { abortController }));

        if (active) {
          setResult({ loading: false, apps });
          onOptions?.(apps);
        }
      } catch {
        if (active) setResult({ loading: false, apps: [] });
      }
    }, 200);

    return () => {
      active = false;
      clearTimeout(timer);
      abortController.abort();
    };
  }, [projectId, query, onOptions, open]);
  return (
    <Flex align="center" gap={8}>
      {!!value && (
        <FilterButton
          type="button"
          className="clearFilter"
          aria-label={_l('清除应用筛选')}
          onClick={() => onChange('')}
        >
          {_l('取消筛选')}
        </FilterButton>
      )}
      <Popover
        open={open}
        onOpenChange={setOpen}
        trigger="click"
        placement="bottomRight"
        noPadding
        content={
          <AppList>
            <Flex vertical gap={8}>
              <div className="sessionAppSearch">
                <Input
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder={_l('搜索应用')}
                  prefix={<Icon icon="search" />}
                  allowClear
                />
              </div>
              <div className="sessionAppOptions">
                {result.loading ? (
                  <Skeleton active paragraph={{ rows: 4 }} />
                ) : result.apps.length ? (
                  result.apps.map(app => (
                    <button
                      type="button"
                      className={`sessionAppOption${app.id === value ? ' selected' : ''}`}
                      key={app.id}
                      onClick={() => {
                        onChange(app.id);
                        setOpen(false);
                        setQuery('');
                      }}
                    >
                      <Flex align="center" gap={8}>
                        <span
                          className="sessionFilterAppIcon"
                          style={{ background: app.iconColor || 'var(--color-mingo)' }}
                        >
                          {app.iconUrl ? (
                            <SvgIcon url={app.iconUrl} fill="var(--color-white)" size={16} />
                          ) : (
                            <Icon icon="dashboard" />
                          )}
                        </span>
                        <span className="ellipsis" title={app.name}>
                          {app.name}
                        </span>
                      </Flex>
                    </button>
                  ))
                ) : (
                  <span className="textTertiary Font12">{_l('没有找到应用')}</span>
                )}
              </div>
            </Flex>
          </AppList>
        }
      >
        <FilterButton
          type="button"
          className={value ? 'selected' : ''}
          aria-label={_l('按应用筛选')}
          title={_l('按应用筛选')}
        >
          <Icon icon="filter" />
        </FilterButton>
      </Popover>
    </Flex>
  );
}
