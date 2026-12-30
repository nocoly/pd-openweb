import React, { Component } from 'react';
import styled from 'styled-components';
import { Icon, LoadDiv, SvgIcon } from 'ming-ui';
import { Button, Flex, Modal, Segmented } from 'ming-ui/antd-components';
import pluginAjax from 'src/api/plugin';
import { MingoCreationInput as CreationInput } from 'src/components/Agent/host';
import { isSandboxEnvironment } from 'src/utils/domain/app/sandbox';
import { PERMISSION_ENUM } from 'src/utils/domain/security/permission';
import { VIEW_TYPE_ICON } from 'src/utils/domain/worksheet/constants';
import { pathCompletion } from 'src/utils/platform/navigation/path';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';
import { checkPermission, FEATURE_PERMISSION, hasFeaturePermission } from 'src/utils/services/security/permission';

const VIEW_MODAL_STYLES = {
  container: {
    padding: 24,
    borderRadius: 8,
    minHeight: 430,
    boxShadow: 'none',
    display: 'flex',
    flexDirection: 'column',
  },
  body: { display: 'flex', flexDirection: 'column', flex: 1 },
  header: { marginBottom: 16 },
  title: { fontSize: 18, lineHeight: '28px', fontWeight: 700 },
  mask: { backgroundColor: 'rgb(0 0 0 / 70%)' },
};

const PLUGIN_SEGMENTED_STYLES = {
  root: { padding: 2 },
  label: { fontWeight: 'inherit', minHeight: 32, lineHeight: '18px' },
};

const Wrap = styled.div`
  ${({ $plugins }) => $plugins && 'display: flex; flex-direction: column; flex: 1; min-height: 0;'}
  .pluginListActions {
    margin-block-start: auto;
    .hap-btn {
      padding-inline: 0;
    }
  }

  .viewTypesTitle {
    color: var(--color-text-secondary);
    font-size: 13px;
    font-weight: 700;
    line-height: 18px;
  }
  .viewTypeButton {
    appearance: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 32px;
    padding-inline: 16px;
    border: 0;
    border-radius: 6px;
    background: var(--color-background-tertiary);
    color: var(--color-text-primary);
    box-shadow: none;
    font-family: inherit;
    font-size: 14px;
    font-weight: 500;
    line-height: 24px;
    cursor: pointer;
    transition: none;
    animation: none;
    .Icon {
      font-size: 16px;
      flex: none;
    }
    > span {
      opacity: 0.85;
    }
    &:not(:disabled):hover {
      background: var(--color-background-disabled);
      font-weight: 700;
    }
    &:disabled {
      cursor: wait;
    }
    &:focus-visible {
      outline: 2px solid var(--color-primary);
      outline-offset: 2px;
    }
  }
  &&& .pluginBack {
    padding: 0;
    width: 20px;
    height: 26px;
    color: var(--color-text-secondary);
    background: transparent;
    &:not(:disabled):hover {
      color: var(--color-primary);
      background: transparent;
    }
  }
  .pluginViewEntry {
    border-block-start: 1px solid color-mix(in srgb, var(--color-background-overlay-light) 50%, transparent);
    margin-block-start: 25px;
    padding-block-start: 18px;
    button {
      padding: 0;
      height: 24px;
      font-weight: 700;
      font-size: 14px;
      color: var(--color-text-primary);
      gap: 7px;
      .Icon {
        color: var(--color-text-secondary);
      }
      .hap-btn-content {
        opacity: 0.85;
      }
    }
  }
  .pluginSourceTabs {
    .hap-segmented-item {
      font-weight: 400;
    }
    .hap-segmented-item-selected {
      font-weight: 700;
    }
  }
  .pluginList {
    flex: 1;
    min-height: 0;
    max-height: min(520px, calc(100vh - 240px));
    margin-inline-end: -24px;
    padding-inline-end: 24px;
    overflow-x: hidden;
    overflow-y: auto;
  }
  &&& .pluginViewEntry button:not(:disabled):hover,
  &&& .pluginListActions button:not(:disabled):hover {
    color: var(--color-primary);
    background: transparent;
    .Icon {
      color: inherit;
    }
  }
  .pluginGrid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
  }
  .pluginItem {
    min-width: 0;
    height: 36px;
    padding-inline: 6px;
    justify-content: flex-start;
    font-size: 14px;
    color: var(--color-text-primary);
    > span:last-child {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
  .pluginEmpty {
    padding-block: 48px;
    text-align: center;
    color: var(--color-text-tertiary);
  }
`;

export default class AddViewDisplayMenu extends Component {
  state = {
    myPlugins: [],
    orgPlugins: [],
    loading: false,
    loadFailed: false,
    pluginSource: 'company',
    showPlugins: false,
    recommending: false,
  };

  componentWillUnmount() {
    const request = this.request;
    this.request = null;
    request?.abort?.();
  }

  getCustomList = () => {
    this.request?.abort?.();
    const { projectId, appId } = this.props;
    this.setState({ showPlugins: true, loading: true, loadFailed: false });
    const request = pluginAjax.getAll({ projectId, pageIndex: 1, pageSize: 10000, appId });
    this.request = request;
    request.then(
      res => {
        if (this.request !== request) return;
        this.setState({ myPlugins: res.myPlugins || [], orgPlugins: res.orgPlugins || [], loading: false });
      },
      err => {
        if (this.request !== request) return;
        this.setState({ loading: false, loadFailed: true });
        alertIfNotUnauthorized(err, _l('加载失败，请重试'), 2);
      },
    );
  };

  handleRecommendBusyChange = recommending => this.setState({ recommending });

  handlePluginSourceChange = pluginSource => this.setState({ pluginSource });

  backToViewTypes = () => this.setState({ showPlugins: false });

  createPlugin = () => {
    this.props.onClick({
      id: 'customize',
      name: _l('自定义视图'),
      pluginName: _l('自定义视图'),
      pluginSource: 0,
      pluginIcon: 'sys_12_4_puzzle',
      pluginIconColor: 'var(--color-cyan-dark)',
      isNew: true,
    });
  };

  renderPluginGroup = (items, isDev = false) => {
    if (!items.length) return <div className="pluginEmpty">{_l('暂无插件视图')}</div>;
    return (
      <div className="pluginGrid">
        {items.map(({ id, name, icon, iconUrl, iconColor = 'var(--color-cyan-dark)' }) => (
          <Button
            key={id}
            type="text"
            className="pluginItem"
            title={name}
            icon={
              <SvgIcon
                url={iconUrl || 'https://fp1.mingdaoyun.cn/customIcon/sys_12_4_puzzle.svg'}
                fill={iconColor}
                size={18}
              />
            }
            onClick={() =>
              this.props.onClick({
                id: 'customize',
                name: _l('自定义视图'),
                pluginSource: isDev ? 0 : 1,
                pluginId: id,
                pluginName: name,
                pluginIcon: icon || 'sys_12_4_puzzle',
                pluginIconColor: iconColor,
              })
            }
          >
            {name}
          </Button>
        ))}
      </div>
    );
  };

  render() {
    const { onClick, onClose, canAddCustomView, projectId, appId, worksheetId, worksheetName, onAiSent } = this.props;
    const { myPlugins, orgPlugins, loading, showPlugins, recommending, loadFailed, pluginSource } = this.state;
    const hasPluginAuth =
      hasFeaturePermission(projectId, FEATURE_PERMISSION.PLUGIN) ||
      checkPermission(projectId, PERMISSION_ENUM.MANAGE_PLUGINS);
    const viewTypes = VIEW_TYPE_ICON.filter(
      item => item.id !== 'customize' && (md.global.SysSettings.enableMap || item.id !== 'map'),
    );
    return (
      <Modal
        open
        className="mingoCreationDialog"
        closeIcon={<Icon icon="close" className="Font24 textSecondary" />}
        width={640}
        styles={VIEW_MODAL_STYLES}
        title={
          showPlugins ? (
            <Wrap>
              <Flex align="center" gap={8}>
                <Button
                  className="pluginBack"
                  type="text"
                  aria-label={_l('返回')}
                  icon={<Icon icon="backspace" className="Font20" />}
                  onClick={this.backToViewTypes}
                />
                <span>{_l('插件扩展视图')}</span>
              </Flex>
            </Wrap>
          ) : (
            _l('新建视图')
          )
        }
        footer={null}
        mask={{ closable: !recommending }}
        keyboard={!recommending}
        onCancel={() => !recommending && onClose()}
      >
        <Wrap $plugins={showPlugins}>
          {showPlugins ? (
            <Flex vertical gap={16} style={{ flex: 1, minHeight: 0 }}>
              <Segmented
                block
                className="pluginSourceTabs"
                styles={PLUGIN_SEGMENTED_STYLES}
                value={pluginSource}
                options={[
                  { label: _l('组织发布的'), value: 'company' },
                  { label: _l('我开发的'), value: 'my' },
                ]}
                onChange={this.handlePluginSourceChange}
              />
              <Flex vertical className="pluginList">
                {loading ? (
                  <LoadDiv />
                ) : loadFailed ? (
                  <Button onClick={this.getCustomList}>{_l('重新加载')}</Button>
                ) : (
                  this.renderPluginGroup(pluginSource === 'my' ? myPlugins : orgPlugins, pluginSource === 'my')
                )}
              </Flex>
              {hasPluginAuth && (
                <Flex className="pluginListActions" gap={32}>
                  <Button type="text" icon={<Icon icon="plus" />} onClick={this.createPlugin}>
                    {_l('开发视图插件')}
                  </Button>
                  {!isSandboxEnvironment() && (
                    <Button
                      type="text"
                      icon={<Icon icon="launch" />}
                      iconPlacement="end"
                      onClick={() => window.open(pathCompletion('/plugin'))}
                    >
                      {_l('管理插件')}
                    </Button>
                  )}
                </Flex>
              )}
            </Flex>
          ) : (
            <Flex vertical>
              <CreationInput
                inline
                appId={appId}
                projectId={projectId}
                worksheetId={worksheetId}
                worksheetName={worksheetName}
                objectType="view"
                constraints={{ supportedViewTypes: viewTypes.map(item => item.id) }}
                onSent={onAiSent}
                onBusyChange={this.handleRecommendBusyChange}
              />
              <Flex vertical gap={16} style={{ paddingBlockStart: 32 }}>
                <span className="viewTypesTitle">{_l('选择视图类型')}</span>
                <Flex wrap gap="13px 12px">
                  {viewTypes.map(({ id, icon, text, color }) => (
                    <button
                      key={id}
                      type="button"
                      className="viewTypeButton"
                      aria-label={text}
                      disabled={recommending}
                      onClick={() => onClick({ id })}
                    >
                      <Icon icon={icon} style={{ color }} />
                      <span>{text}</span>
                    </button>
                  ))}
                </Flex>
              </Flex>
              {canAddCustomView && !md.global.SysSettings.hidePlugin && (
                <div className="pluginViewEntry">
                  <Button
                    type="text"
                    icon={<Icon icon="extension" className="Font16" />}
                    disabled={recommending}
                    onClick={this.getCustomList}
                  >
                    {_l('插件扩展视图')}
                  </Button>
                </div>
              )}
            </Flex>
          )}
        </Wrap>
      </Modal>
    );
  }
}
