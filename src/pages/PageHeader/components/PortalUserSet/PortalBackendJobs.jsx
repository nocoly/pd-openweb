import React, { lazy, Suspense, useEffect } from 'react';
import { useDispatch, useSelector, useStore } from 'react-redux';
import styled from 'styled-components';
import { Icon } from 'ming-ui';
import { Drawer, Flex, Tooltip } from 'ming-ui/antd-components';
import { setToolbarConfig } from 'src/pages/chat/redux/actions';
import { registerBackgroundJobEvents } from 'src/pages/chat/runtime/backgroundJobs';
import { CHAT_EVENT } from 'src/utils/domain/chat/events';
import { emitter } from 'src/utils/platform/browser/dom';

const BackendJobs = lazy(() => import('src/pages/chat/containers/BackendJobsDrawer'));

const Entry = styled(Flex)`
  position: relative;
  width: 36px;
  .portalBackendJobsCount {
    position: absolute;
    inset-inline-end: -4px;
    top: 50%;
    transform: translateY(-100%);
    padding: 1px 5px;
    border-radius: 8px;
    line-height: 12px;
    font-size: 12px;
    color: var(--color-white);
    background-color: var(--color-error);
  }
`;

export default function PortalBackendJobs() {
  const store = useStore();
  const dispatch = useDispatch();
  const { backendJobsVisible, ongoingCount = 0 } = useSelector(state => state.chat.toolbarConfig);

  useEffect(() => {
    return registerBackgroundJobEvents({
      socket: window.IM?.socket,
      store,
      emitter,
      onCount: ongoingCount => dispatch(setToolbarConfig({ ongoingCount })),
    });
  }, [store, dispatch]);

  const close = () => dispatch(setToolbarConfig({ backendJobsVisible: false }));

  return (
    <>
      <Tooltip title={_l('后台作业')}>
        <Entry
          align="center"
          justify="center"
          className="pointer"
          onClick={() => {
            if (backendJobsVisible) {
              close();
            } else {
              emitter.emit(CHAT_EVENT.OPEN_BACKGROUND_JOBS);
            }
          }}
        >
          <Icon icon="multi_select" className="Font20 textWhite" />
          {ongoingCount > 0 && (
            <span className="portalBackendJobsCount">{ongoingCount > 99 ? '99+' : ongoingCount}</span>
          )}
        </Entry>
      </Tooltip>
      <Drawer
        placement="right"
        open={backendJobsVisible}
        size={520}
        destroyOnHidden
        focusable={{ trap: false }}
        closable={false}
        onClose={close}
        styles={{ mask: { backgroundColor: 'transparent' }, body: { padding: 0 } }}
      >
        <Suspense fallback={null}>
          <BackendJobs visible={backendJobsVisible} onClose={close} />
        </Suspense>
      </Drawer>
    </>
  );
}
