import React, { useEffect, useState } from 'react';
import { Link, Prompt } from 'react-router-dom';
import styled from 'styled-components';
import { Icon, LoadDiv, ScrollView } from 'ming-ui';
import { Alert, Button, Flex, Modal, Select } from 'ming-ui/antd-components';
import ComputeTabs from '../../../components/ComputeTabs';
import EmptyState from '../../../components/EmptyState';
import StatusTag from '../../../components/StatusTag';
import { getServiceType } from '../../../core/config';
import InlineNotice from '../../components/InlineNotice';
import ServiceLogs, { useFunctionLogs } from '../../components/ServiceLogs';
import Configuration from './Configuration';
import Source from './Source';
import Versions from './Versions';

const BackLink = styled(Link)`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  border-radius: 4px;

  &:hover {
    background-color: var(--color-background-hover);
  }
`;

const ServiceSelect = styled(Select)`
  max-width: 100%;
  font: inherit;

  &.hap-select-open {
    color: var(--color-primary);
    background-color: var(--color-primary-transparent-light);
  }
  &:hover:not(.hap-select-disabled) .hap-select-suffix,
  &.hap-select-open .hap-select-suffix {
    color: inherit;
  }
  &.hap-select-open .hap-select-suffix {
    transform: rotate(180deg);
  }
`;

const ServiceDetail = ({
  app,
  computeId,
  name,
  back,
  history,
  listed,
  current,
  loading,
  error,
  envPending,
  refresh,
  updateDescription,
}) => {
  const service = listed.find(item => item.name === name || item.cloudName === name);
  const [tab, setTab] = useState('config');
  const showingCode = tab === 'code';
  const managed = Boolean(app.managed);
  const hasVersions = !managed || current?.stage === 'production';
  const today = useFunctionLogs(computeId, managed ? null : service?.name, null, 'today');
  const memoryLimitToday = today.data?.rows?.some(row => row.memoryLimit);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modal, contextHolder] = Modal.useModal();

  useEffect(() => {
    if (!dirty && !saving) return;
    const confirmUnload = event => {
      event.preventDefault();
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', confirmUnload);
    return () => window.removeEventListener('beforeunload', confirmUnload);
  }, [dirty, saving]);

  const leave = action => {
    if (saving) return;
    if (!dirty) return action();
    modal.confirm({
      title: _l('放弃未保存的修改？'),
      content: _l('离开后，尚未保存的配置将丢失。'),
      okText: _l('放弃修改'),
      cancelText: _l('继续编辑'),
      onOk: () => {
        setDirty(false);
        action();
      },
    });
  };

  const label = item => item.cloudName || app.functions?.[item.name]?.cloudName || item.name;
  const serviceName = service ? label(service) : _l('后端服务');
  const title = (
    <Flex align="center" gap={8} className="minWidth0">
      <BackLink className="textPrimary hoverColorPrimary" to={back} aria-label={_l('返回后端服务列表')}>
        <Icon icon="backspace" className="Font18" />
      </BackLink>
      <h1 className="Font16 mp0 ellipsis" style={{ maxWidth: 400 }} title={serviceName}>
        {service && managed && !loading && listed.length > 1 ? (
          <ServiceSelect
            className={saving ? undefined : 'hoverColorPrimary hoverBgColorPrimaryTransparent'}
            aria-label={_l('选择后端服务')}
            variant="borderless"
            disabled={saving}
            value={service.name}
            popupMatchSelectWidth={280}
            menuItemSelectedIcon={({ isSelected }) => (
              <Icon icon="done" className={isSelected ? undefined : 'Visibility'} style={{ marginInlineStart: 8 }} />
            )}
            options={listed.map(item => ({ value: item.name, label: label(item), type: item.type }))}
            optionRender={({ label, data }) => (
              <Flex align="center" gap={8}>
                <span className="flex ellipsis">{label}</span>
                <span className="Font12 textTertiary">{getServiceType(data.type)}</span>
              </Flex>
            )}
            onChange={value => history.push({ ...back, pathname: back.pathname + '/' + encodeURIComponent(value) })}
          />
        ) : (
          serviceName
        )}
      </h1>
      {service && <StatusTag>{getServiceType(service.type)}</StatusTag>}
    </Flex>
  );
  return (
    <ScrollView
      element="main"
      className="flex minWidth0"
      style={{ padding: '24px 32px', boxSizing: 'border-box' }}
      options={{ paddingAbsolute: false, overflow: { x: 'hidden' } }}
    >
      <div className={showingCode ? 'h100 flexColumn' : undefined}>
        {contextHolder}
        <Prompt when={dirty || saving} message={() => (saving ? false : _l('放弃未保存的修改？'))} />
        <Flex align="center" gap={12} justify="space-between">
          {title}
          {(service || !loading) && (
            <Button
              className="flex-shrink-0"
              disabled={saving}
              aria-label={_l('刷新后端服务详情')}
              icon={<Icon icon="refresh1" />}
              onClick={() => leave(refresh)}
            />
          )}
        </Flex>
        {error && <Alert type="error" showIcon title={error} />}
        {loading ? (
          <LoadDiv />
        ) : service ? (
          <ComputeTabs
            destroyOnHidden
            classNames={showingCode ? { root: 'flex minHeight0', body: 'h100', content: 'h100' } : undefined}
            activeKey={tab === 'versions' && !hasVersions ? 'config' : tab}
            onChange={next => leave(() => setTab(next))}
            items={[
              {
                key: 'config',
                label: _l('配置'),
                children: (
                  <Configuration
                    service={service}
                    app={app}
                    release={current}
                    saving={saving}
                    onSavingChange={setSaving}
                    onDirtyChange={setDirty}
                    updateDescription={updateDescription}
                  />
                ),
              },
              {
                key: 'code',
                label: _l('代码'),
                children: <Source app={app.name} service={service} release={current} />,
              },
              ...(hasVersions
                ? [
                    {
                      key: 'versions',
                      label: _l('版本'),
                      children: managed ? (
                        <Versions app={app} name={service.name} releaseId={current.id} onRestored={refresh} />
                      ) : (
                        <InlineNotice>{_l('原地代码回退已停用。此应用不能从这里更换或回退代码。')}</InlineNotice>
                      ),
                    },
                  ]
                : []),
              {
                key: 'logs',
                label: memoryLimitToday ? _l('日志（今日有内存超限记录）') : _l('日志'),
                children: (
                  <ServiceLogs
                    computeId={computeId}
                    name={service.name}
                    current={current}
                    todayRequest={managed ? undefined : today}
                    initialRange={memoryLimitToday ? 'today' : '1h'}
                  />
                ),
              },
            ]}
          />
        ) : (
          !error && (
            <EmptyState
              description={
                envPending
                  ? _l('运行环境尚未就绪，请查看 Compute 的操作状态。')
                  : _l('后端服务不存在，可能已被删除或重新部署后更名')
              }
            />
          )
        )}
      </div>
    </ScrollView>
  );
};

export default ServiceDetail;
