import React, { cloneElement, Fragment, useCallback, useEffect, useState } from 'react';
import { withRouter } from 'react-router-dom';
import { connect } from 'react-redux';
import { bindActionCreators } from 'redux';
import _ from 'lodash';
import styled from 'styled-components';
import { Drawer } from 'ming-ui/antd-components';
import DragMask from 'worksheet/common/DragMask';
import { getDrawerSessionScope } from 'src/components/Mingo/drawerSessionScope';
import { canShowMingoPanel } from 'src/components/Mingo/permission';
import BackendJobs from 'src/pages/chat/containers/BackendJobsDrawer';
import Favorite from 'src/pages/chat/containers/FavoriteDrawer';
import Mingo from 'src/pages/chat/containers/MingoDrawer';
import ExecutionGlow from 'src/pages/chat/containers/MingoDrawer/ExecutionGlow';
import MingoWindow from 'src/pages/chat/containers/MingoDrawer/MingoWindow';
import SessionList from 'src/pages/chat/containers/SessionListDrawer';
import * as actions from 'src/pages/chat/redux/actions';
import { useWorkspaceEnv } from 'src/utils/platform/runtime/useWorkspaceEnv';

const FixingWrap = styled.div`
  border-left: 2px solid var(--color-border-secondary);
`;

const Drag = styled.div(
  ({ $left }) => `
  position: fixed;
  z-index: 99;
  left: ${$left}px;
  width: 2px;
  height: 100%;
  cursor: ew-resize;
  &:hover {
    border-left: 1px solid var(--color-border-primary);
  }
`,
);

const defaultWidth = 400;
const rightToolbarWidth = 52;
// 拖拽可调宽的上下限（抽屉宽度本身）。mingo 侧滑层最大 640，其余抽屉沿用 800。
const MAX_DRAWER_WIDTH_BY_TYPE = { mingo: 640 };
const DEFAULT_MAX_DRAWER_WIDTH = 800;
const MIN_DRAWER_WIDTH = 250;
const getBodyWidth = () => _.get(document.body, 'clientWidth', window.innerWidth || 0);

const ToolbarDrawer = props => {
  const { type, fixing, visible, width, onClose, drawerSessionScope, destroyOnHidden = false } = props;
  const [dragMaskVisible, setDragMaskVisible] = useState(false);
  const bodyWidth = getBodyWidth();
  const maxDrawerWidth = MAX_DRAWER_WIDTH_BY_TYPE[type] || DEFAULT_MAX_DRAWER_WIDTH;
  // 注：min/maxDrawerWidht 是 dragLeft（左侧留白）的边界，与抽屉宽度反向——
  // dragLeft 越小抽屉越宽，故抽屉最大宽 → dragLeft 下界 minDrawerWidht。
  const minDrawerWidht = bodyWidth - maxDrawerWidth - rightToolbarWidth;
  const maxDrawerWidht = bodyWidth - MIN_DRAWER_WIDTH - rightToolbarWidth;
  const clampDragLeft = v => Math.min(Math.max(v, minDrawerWidht), maxDrawerWidht);
  const drawerWidth = bodyWidth - width - rightToolbarWidth;
  // 初始按上限 clamp：之前拖到超过新上限（如 mingo 历史宽 > 640）的，打开即收回到上限
  const [dragLeft, setDragLeft] = useState(clampDragLeft(drawerWidth));
  const drawerWidht = bodyWidth - dragLeft - rightToolbarWidth;

  // 以 localStorage 中持久化的宽度为实时基准（拖拽只更新本地存储，width prop 在 DrawerWrap 重渲染前是旧值），
  // 并按当前窗口宽度重新换算 dragLeft 与边界，避免窗口缩放后丢弃用户刚拖好的宽度。
  const handleResize = useCallback(() => {
    const bodyW = getBodyWidth();
    const savedWidth = Number(localStorage.getItem(`${type}DrawerWidth`)) || width;
    const minLeft = bodyW - maxDrawerWidth - rightToolbarWidth;
    const maxLeft = bodyW - MIN_DRAWER_WIDTH - rightToolbarWidth;
    setDragLeft(Math.min(Math.max(bodyW - savedWidth - rightToolbarWidth, minLeft), maxLeft));
  }, [type, width, maxDrawerWidth]);

  useEffect(() => {
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [handleResize]);

  useEffect(() => {
    if (visible) {
      handleResize();
    }
  }, [visible, handleResize]);

  const renderDrag = () => {
    return (
      <Fragment>
        {dragMaskVisible && (
          <DragMask
            value={dragLeft}
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
            }}
            min={minDrawerWidht}
            max={maxDrawerWidht}
            onChange={value => {
              setDragLeft(value);
              const width = bodyWidth - value - rightToolbarWidth;
              localStorage.setItem(`${type}DrawerWidth`, width);
              setDragMaskVisible(false);
            }}
          />
        )}
        <Drag
          $left={dragLeft}
          onMouseDown={() => {
            setDragMaskVisible(true);
          }}
        />
      </Fragment>
    );
  };

  return (
    <Fragment>
      {type === 'mingo' && visible && drawerSessionScope && (
        <ExecutionGlow
          key={drawerSessionScope}
          drawerSessionScope={drawerSessionScope}
          right={drawerWidht + rightToolbarWidth}
        />
      )}
      {fixing ? (
        visible && (
          <FixingWrap style={{ width: drawerWidht }}>
            {renderDrag()}
            {props.children}
          </FixingWrap>
        )
      ) : (
        <Drawer
          placement="right"
          open={visible}
          destroyOnHidden={destroyOnHidden}
          focusable={{ trap: false }}
          closable={false}
          onClose={() => {
            onClose();
            localStorage.removeItem('toolBarOpenType');
          }}
          getContainer={() => document.querySelector('#containerWrapper')}
          size={drawerWidht}
          rootStyle={{
            // position: 'absolute',
            zIndex: 20,
            right: 52,
          }}
          styles={{
            mask: {
              backgroundColor: 'transparent',
            },
            body: {
              padding: 0,
            },
          }}
        >
          {renderDrag()}
          {cloneElement(props.children, {
            drawerVisible: visible,
          })}
        </Drawer>
      )}
    </Fragment>
  );
};

const DrawerWrap = props => {
  // 面板独立于应用路由存活，需要订阅应用 / 组织环境变化重新校验。
  const workspaceEnv = useWorkspaceEnv();
  const mingoAllowed = canShowMingoPanel();
  const { toolbarConfig, setToolbarConfig } = props;
  const {
    mingoVisible,
    mingoFixing,
    mingoWindowed,
    sessionListVisible,
    sessionListFixing,
    favoriteVisible,
    favoriteFixing,
    backendJobsVisible,
  } = toolbarConfig;
  const mingoDrawerWidth = Number(localStorage.getItem(`mingoDrawerWidth`) || defaultWidth);
  const sessionListDrawerWidth = Number(localStorage.getItem(`sessionListDrawerWidth`) || 250);
  const favoriteDrawerWidth = Number(localStorage.getItem(`favoriteDrawerWidth`) || defaultWidth);
  const backendJobsDrawerWidth = Number(localStorage.getItem(`backendJobsDrawerWidth`) || 520);

  return (
    <Fragment>
      {/* 窗口模式：浮动窗口，可拖拽移动、调整大小；否则沿用侧边抽屉 / 固定 */}
      {mingoAllowed &&
        (mingoWindowed ? (
          <MingoWindow visible={mingoVisible}>
            <Mingo drawerVisible={mingoVisible} />
          </MingoWindow>
        ) : (
          <ToolbarDrawer
            type="mingo"
            drawerSessionScope={getDrawerSessionScope(props.location, workspaceEnv)}
            width={mingoDrawerWidth}
            fixing={mingoFixing}
            visible={mingoVisible}
            onClose={() => setToolbarConfig({ mingoVisible: false })}
          >
            <Mingo />
          </ToolbarDrawer>
        ))}
      <ToolbarDrawer
        type="sessionList"
        width={sessionListDrawerWidth}
        fixing={sessionListFixing}
        visible={sessionListVisible}
        onClose={() => setToolbarConfig({ sessionListVisible: false })}
      >
        <SessionList />
      </ToolbarDrawer>
      <ToolbarDrawer
        type="favorite"
        width={favoriteDrawerWidth}
        fixing={favoriteFixing}
        visible={favoriteVisible}
        onClose={() => setToolbarConfig({ favoriteVisible: false })}
      >
        <Favorite />
      </ToolbarDrawer>
      <ToolbarDrawer
        type="backendJobs"
        width={backendJobsDrawerWidth}
        fixing={false}
        visible={backendJobsVisible}
        destroyOnHidden
        onClose={() => setToolbarConfig({ backendJobsVisible: false })}
      >
        <BackendJobs visible={backendJobsVisible} onClose={() => setToolbarConfig({ backendJobsVisible: false })} />
      </ToolbarDrawer>
    </Fragment>
  );
};

export default withRouter(
  connect(
    state => ({
      toolbarConfig: state.chat.toolbarConfig,
    }),
    dispatch => bindActionCreators(_.pick(actions, ['setToolbarConfig']), dispatch),
  )(DrawerWrap),
);
