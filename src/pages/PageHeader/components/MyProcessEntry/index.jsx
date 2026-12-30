import React, { Fragment, lazy, Suspense, useEffect, useReducer, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from 'ming-ui';
import { Dropdown, Flex } from 'ming-ui/antd-components';
import MyProcessEntry, { getTodoCount } from 'src/pages/workflow/MyProcess/Entry';

const LoadableMyProcess = lazy(() => import('src/pages/workflow/MyProcess'));

const nextRefresh = version => version + 1;
const formatCount = count => (count > 99 ? '99+' : count || 0);
const getScopeStorageKey = () => `myProcessEntryScope_${md.global.Account.accountId}`;

const getCachedScope = () => {
  try {
    const scope = localStorage.getItem(getScopeStorageKey());
    return scope === 'all' || scope === 'app' ? scope : null;
  } catch {
    return null;
  }
};

const keepPreviousCount = () => {};

function ScopedMyProcessEntry(props) {
  const { type, appId, renderContent } = props;
  const [countData, setCountData] = useState({});
  const [appCountData, setAppCountData] = useState({});
  const [selectedScope, setSelectedScope] = useState(getCachedScope);
  const [processScope, setProcessScope] = useState(null);
  const [refreshVersion, refreshCounts] = useReducer(nextRefresh, 0);
  const canSelectScope = !!appId && appCountData.waitingDispose > 0;
  const scope = !appId || appCountData.waitingDispose === 0 ? 'all' : selectedScope || 'app';

  useEffect(() => {
    let active = true;
    getTodoCount().then(data => {
      if (active) setCountData(data);
    }, keepPreviousCount);
    if (appId) {
      getTodoCount({ apkId: appId }).then(data => {
        if (active) setAppCountData(data);
      }, keepPreviousCount);
    }

    return () => {
      active = false;
    };
  }, [appId, refreshVersion]);

  const scopeTrigger = canSelectScope ? (
    <Dropdown
      trigger={['click']}
      placement="bottomRight"
      menu={{
        selectable: true,
        selectedKeys: [scope],
        style: { minWidth: 240 },
        items: [
          {
            key: 'all',
            icon: <Icon icon="task_alt" className="Font18" />,
            label: (
              <Flex align="center" justify="space-between" gap={24}>
                <span>{_l('所有应用待办')}</span>
                <span className="textSecondary">{formatCount(countData.waitingDispose)}</span>
              </Flex>
            ),
          },
          {
            key: 'app',
            icon: <Icon icon="hap" className="Font18" />,
            label: (
              <Flex align="center" justify="space-between" gap={24}>
                <span>{_l('当前应用待办')}</span>
                <span className="textSecondary">{formatCount(appCountData.waitingDispose)}</span>
              </Flex>
            ),
          },
        ],
        onClick: ({ key, domEvent }) => {
          domEvent.stopPropagation();
          setSelectedScope(key);
          setProcessScope(key);
          safeLocalStorageSetItem(getScopeStorageKey(), key);
        },
      }}
    >
      <span className="pointer" onClick={event => event.stopPropagation()}>
        <Icon icon="expand_more" className="Font18" />
      </span>
    </Dropdown>
  ) : null;

  return (
    <Fragment>
      <MyProcessEntry
        type={type}
        renderContent={renderContent}
        countData={scope === 'app' ? appCountData : countData}
        scopeTrigger={scopeTrigger}
        onClick={() => {
          setProcessScope(scope);
        }}
      />
      {processScope &&
        createPortal(
          <Suspense fallback={null}>
            <LoadableMyProcess
              appId={processScope === 'app' ? appId : undefined}
              countData={countData}
              onInitialCountData={setCountData}
              onCancel={() => {
                setProcessScope(null);
              }}
              updateCountData={refreshCounts}
            />
          </Suspense>,
          document.querySelector('#containerWrapper'),
        )}
    </Fragment>
  );
}

export default function PageHeaderMyProcessEntry(props) {
  return <ScopedMyProcessEntry key={props.appId || 'all'} {...props} />;
}
