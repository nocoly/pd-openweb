import React, { useEffect, useId, useRef, useState } from 'react';
import styled from 'styled-components';
import { Flex, Select, Tabs } from 'ming-ui/antd-components';
import computeApps from 'src/pages/compute/api/apps';
import { normalizeComputeWebsiteUrl } from 'src/utils/domain/compute/websiteUrl';
import { PERMISSION_ENUM } from 'src/utils/domain/security/permission';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';
import { getMyPermissions, hasPermission } from 'src/utils/services/security/permission';

const COMPUTE_SELECT_STYLES = {
  popup: {
    root: { paddingBlock: 6, borderRadius: 4, boxShadow: 'var(--shadow-lg)' },
    listItem: { minHeight: 40, paddingBlock: 10, fontSize: 13, lineHeight: '20px' },
  },
};

const Content = styled(Flex)`
  font-size: 13px;
  color: var(--color-text-primary);

  .computeSelect {
    width: 100%;
    --hap-select-height: 36px;
  }
  .websiteInfo {
    min-height: 28px;
    color: var(--color-text-secondary);
  }
`;

const FilterTabs = styled(Tabs)`
  .computeScopeHeader {
    margin: 0 0 4px;
    padding-inline: 9px;
  }
  .computeScopeHeader::before {
    border-bottom-color: var(--color-border-secondary);
  }
  .computeScopeTab {
    min-width: 40px;
    height: 40px;
    justify-content: center;
    padding: 0 4px;
    font-size: 13px;
    line-height: 18px;
    color: var(--color-text-secondary);
  }
  .computeScopeTab:first-child {
    min-width: 60px;
  }
  .computeScopeTab [role='tab'][aria-selected='true'] {
    font-weight: 700;
    color: var(--color-primary);
    text-shadow: none;
  }
  .computeScopeIndicator {
    height: 2px;
    background: var(--color-primary);
  }
`;

function ComputeWebsiteSelectContent({ projectId, defaultValue, onChange, disabled = false }) {
  const computeId = useId();
  const [list, setList] = useState({ loading: true, options: [], error: false, count: 0, total: 0 });
  const [query, setQuery] = useState({ page: 1, keyword: '', createdByMe: true, composing: false });
  const { page, keyword, createdByMe, composing } = query;
  const previousKeyword = useRef(keyword);
  const [canManage, setCanManage] = useState(false);
  const listPending = useRef(false);
  const [selectedOption, setSelectedOption] = useState({ value: defaultValue || undefined });
  const selectedIncarnation = selectedOption.value;
  const [detail, setDetail] = useState({
    loading: !!defaultValue && !!projectId && projectId !== 'external',
    data: null,
    error: false,
  });

  useEffect(() => {
    if (!projectId || projectId === 'external') return;
    let active = true;
    getMyPermissions(projectId, false)
      .then(permissions => {
        if (active) setCanManage(hasPermission(permissions, PERMISSION_ENUM.COMPUTE));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [projectId]);

  useEffect(() => {
    if (!projectId || projectId === 'external') return;
    listPending.current = true;
    if (composing) return;
    const abortController = new AbortController();

    const load = async () => {
      try {
        const result = await computeApps.listApps(
          { page, pageSize: 100, createdByMe, keyword: keyword.trim() ? keyword : undefined },
          { abortController, silent: true, headers: { 'X-HAP-Compute-Org': projectId } },
        );
        if (abortController.signal.aborted) return;
        if (!Array.isArray(result?.apps) || !Number.isInteger(result.total) || result.total < 0) {
          throw new Error('Invalid Compute list');
        }

        if (!result.apps.length && result.total > 0) throw new Error('Incomplete Compute list');

        const options = result.apps
          .filter(app => typeof app?.incarnation === 'string' && app.incarnation.trim())
          .map(app => ({ value: app.incarnation, label: app.displayName || app.incarnation }));
        setList(previous => {
          const merged = [
            ...new Map(
              [...(page === 1 ? [] : previous.options), ...options].map(option => [option.value, option]),
            ).values(),
          ];
          return {
            loading: false,
            error: !merged.length,
            options: merged,
            count: (page === 1 ? 0 : previous.count) + result.apps.length,
            total: result.total,
          };
        });
      } catch (error) {
        if (!abortController.signal.aborted) {
          setList(previous => ({ ...previous, loading: false, error: true }));
          if (page > 1) alertIfNotUnauthorized(error, _l('获取更多 Compute 失败'), 2);
        }
      } finally {
        if (!abortController.signal.aborted) listPending.current = false;
      }
    };

    const searchChanged = keyword !== previousKeyword.current;
    previousKeyword.current = keyword;
    const timer = searchChanged ? setTimeout(load, 300) : undefined;
    if (!timer) load();
    return () => {
      clearTimeout(timer);
      abortController.abort();
    };
  }, [projectId, page, createdByMe, keyword, composing]);

  useEffect(() => {
    if (!selectedIncarnation || !projectId || projectId === 'external') return;
    const abortController = new AbortController();

    const load = async () => {
      try {
        const data = await computeApps.getAppByIncarnation(
          { incarnation: selectedIncarnation },
          { abortController, silent: true, headers: { 'X-HAP-Compute-Org': projectId } },
        );
        if (!data || typeof data !== 'object') throw new Error('Invalid Compute detail');
        if (!abortController.signal.aborted) {
          setDetail({ loading: false, data: { ...data, url: normalizeComputeWebsiteUrl(data.url) }, error: false });
        }
      } catch {
        if (!abortController.signal.aborted) setDetail({ loading: false, data: null, error: true });
      }
    };

    load();
    return () => abortController.abort();
  }, [projectId, selectedIncarnation]);

  const website = detail.data;
  const websiteName = website?.displayName || selectedIncarnation;
  const hasProject = !!projectId && projectId !== 'external';

  const changeFilter = next => {
    if (disabled || !hasProject) return;
    if (next.keyword === keyword || next.createdByMe === createdByMe) return;
    listPending.current = true;
    setList({ loading: true, options: [], error: false, count: 0, total: 0 });
    setQuery(previous => ({ ...previous, ...next, page: 1 }));
  };

  return (
    <Content vertical gap={24}>
      <Flex vertical gap={8}>
        <label className="Bold" htmlFor={computeId}>
          {_l('选择 Compute')}
        </label>
        <Select
          id={computeId}
          className="computeSelect"
          placeholder={_l('搜索 Compute 名称')}
          options={list.options}
          value={selectedIncarnation}
          allowClear
          showSearch
          components={{ input: <input autoComplete="off" placeholder="" /> }}
          searchValue={keyword}
          onCompositionStartCapture={() => setQuery(previous => ({ ...previous, composing: true, page: 1 }))}
          onCompositionEndCapture={event => {
            const keyword = event.target.value.slice(0, 200);
            setQuery(previous => ({ ...previous, composing: false, keyword }));
          }}
          onSearch={value => changeFilter({ keyword: value.slice(0, 200) })}
          filterOption={false}
          notFoundContent={list.loading ? _l('加载中...') : _l('无可用 Compute')}
          popupRender={menu => (
            <Flex vertical>
              {canManage && (
                <FilterTabs
                  classNames={{
                    header: 'computeScopeHeader',
                    item: 'computeScopeTab',
                    indicator: 'computeScopeIndicator',
                  }}
                  tabBarGutter={20}
                  indicator={{ size: origin => origin - 8, align: 'center' }}
                  activeKey={createdByMe ? 'mine' : 'all'}
                  onMouseDown={event => event.preventDefault()}
                  onChange={key => changeFilter({ createdByMe: key === 'mine' })}
                  items={[
                    { key: 'mine', label: _l('我的'), disabled },
                    { key: 'all', label: _l('全部'), disabled },
                  ]}
                />
              )}
              {menu}
            </Flex>
          )}
          loading={hasProject && list.loading}
          disabled={disabled || !hasProject}
          onPopupScroll={event => {
            const { scrollTop, clientHeight, scrollHeight } = event.target;
            if (
              disabled ||
              listPending.current ||
              list.error ||
              list.count >= list.total ||
              scrollTop + clientHeight < scrollHeight - 16
            )
              return;
            listPending.current = true;
            setList(previous => ({ ...previous, loading: true }));
            setQuery(previous => ({ ...previous, page: previous.page + 1 }));
          }}
          labelRender={() => selectedOption.label || websiteName}
          onChange={(incarnation, option) => {
            setSelectedOption({ value: incarnation, label: option?.label });
            setDetail({ loading: !!incarnation, data: null, error: false });
            onChange?.(incarnation);
          }}
          styles={{
            ...COMPUTE_SELECT_STYLES,
            popup: {
              ...COMPUTE_SELECT_STYLES.popup,
              root: { ...COMPUTE_SELECT_STYLES.popup.root, ...(canManage ? { paddingTop: 0 } : {}) },
            },
          }}
        />
        {!hasProject && <span className="textSecondary">{_l('请先选择组织')}</span>}
      </Flex>
      {selectedIncarnation && (
        <Flex vertical gap={12}>
          <div className="Bold">{_l('网站应用')}</div>
          <Flex className="websiteInfo" align="center" gap={12} wrap>
            {detail.loading ? (
              _l('加载中...')
            ) : detail.error ? (
              <span>{_l('网站应用加载失败')}</span>
            ) : website?.url ? (
              <>
                <span className="Bold textPrimary WordBreak">{websiteName}</span>
                <span className="WordBreak">{website.url}</span>
              </>
            ) : (
              <span>{_l('无可用网站应用')}</span>
            )}
          </Flex>
        </Flex>
      )}
    </Content>
  );
}

export default function ComputeWebsiteSelect({ projectId, defaultValue, onChange, disabled }) {
  // 组织或已保存的关联改变时重新初始化，避免显示上一次编辑的网站。
  return (
    <ComputeWebsiteSelectContent
      key={`${projectId || ''}:${defaultValue || ''}`}
      projectId={projectId}
      defaultValue={defaultValue}
      onChange={onChange}
      disabled={disabled}
    />
  );
}
