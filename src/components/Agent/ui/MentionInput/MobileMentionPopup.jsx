import React from 'react';
import styled from 'styled-components';
import { Icon, LoadDiv, ScrollView, SvgIcon } from 'ming-ui';
import { PopupWrapper, SearchBar } from 'ming-ui/antd-mobile-components';

const HIDDEN_SCROLLBAR_OPTIONS = { scrollbars: { visibility: 'hidden' } };

const Content = styled.div`
  height: 100%;
  display: flex;
  flex-direction: column;
  min-height: 0;

  .mentionAppList {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
    padding-bottom: calc(10px + env(safe-area-inset-bottom));
  }

  .mentionSection {
    padding: 8px 18px;
    font-size: 12px;
  }

  .mentionAppItem {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 48px;
    padding: 0 18px;
  }

  .appIcon {
    width: 28px;
    height: 28px;
    border-radius: 6px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    > div {
      display: flex;
      line-height: 0;
    }
  }

  .appName {
    flex: 1;
    min-width: 0;
    font-size: 15px;
    color: var(--color-text-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .mentionEmpty,
  .mentionLoading {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 160px;
    color: var(--color-text-tertiary);
    font-size: 14px;
  }
`;

export default function MobileMentionPopup({
  apps,
  loading,
  enableAppMention,
  initialQuery,
  onSearch,
  onSelect,
  onClose,
}) {
  return (
    <PopupWrapper
      visible
      title={enableAppMention ? _l('选择应用') : _l('搜索')}
      headerType="withIcon"
      headerTitleAlign="left"
      bodyClassName="heightPopupBody40"
      onClose={onClose}
    >
      <Content>
        <SearchBar
          defaultValue={initialQuery}
          placeholder={enableAppMention ? _l('搜索应用') : _l('搜索 Compute')}
          onChange={value => {
            if (!value.trim()) onSearch('');
          }}
          onSearch={onSearch}
        />
        <ScrollView className="mentionAppList" options={HIDDEN_SCROLLBAR_OPTIONS}>
          {loading ? (
            <div className="mentionLoading">
              <LoadDiv size={24} />
            </div>
          ) : apps.length ? (
            apps.map((app, index) => {
              const isCompute = app.type === 'compute';
              return (
                <React.Fragment key={`${app.type || 'app'}:${app.id}`}>
                  {isCompute && apps[index - 1]?.type !== 'compute' && (
                    <div className="mentionSection textTertiary">{_l('Compute')}</div>
                  )}
                  <div className="mentionAppItem" onClick={() => onSelect(app)}>
                    <div
                      className="appIcon"
                      style={isCompute ? undefined : { background: app.iconColor || 'var(--color-mingo)' }}
                    >
                      {isCompute ? (
                        <Icon icon="Compute" style={{ fontSize: 22, color: 'var(--color-primary)' }} />
                      ) : app.iconUrl ? (
                        <SvgIcon url={app.iconUrl} fill="#fff" size={22} />
                      ) : (
                        <Icon icon="dashboard" style={{ fontSize: 22, color: '#fff' }} />
                      )}
                    </div>
                    <div className="appName">{app.name}</div>
                  </div>
                </React.Fragment>
              );
            })
          ) : (
            <div className="mentionEmpty">{enableAppMention ? _l('没有找到应用') : _l('没有搜索结果')}</div>
          )}
        </ScrollView>
      </Content>
    </PopupWrapper>
  );
}
