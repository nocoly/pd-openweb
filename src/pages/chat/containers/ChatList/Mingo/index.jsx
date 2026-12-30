import React, { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { connect } from 'react-redux';
import { bindActionCreators } from 'redux';
import cx from 'classnames';
import _ from 'lodash';
import styled from 'styled-components';
import { Tooltip } from 'ming-ui/antd-components';
import {
  dismissMingoTaskActivity,
  getMingoTaskActivity,
  setMingoPanelVisible,
  useMingoActivity,
  useMingoTaskActivity,
} from 'src/components/Agent/host';
import ExecutionNavigation from 'src/components/Agent/host/ExecutionNavigation';
import { MINGO_TASK_TYPE } from 'src/components/Mingo/ChatBot/enum';
import { canShowMingoEntry } from 'src/components/Mingo/permission';
import * as actions from 'src/pages/chat/redux/actions';
import { emitter } from 'src/utils/platform/browser/dom';
import mingoActiveHover from './images/mingo-active-hover.gif';
import mingoActive from './images/mingo-active.png';
import buildTipImg from './images/mingo-build-tip.svg';
import mingoClick from './images/mingo-click.gif';
import mingoDefault from './images/mingo-default.png';
import mingoHover from './images/mingo-hover.gif';
import mingoWriting from './images/mingo-writing.gif';
import TaskActivityCard from './TaskActivityCard';

const Wrap = styled.div`
  height: 70px;
  &.active::before {
    content: '';
    position: absolute;
    left: 4px;
    top: 50%;
    height: 12px;
    width: 4px;
    border-radius: 3px;
    transform: translateY(-50%);
    background-color: ${props => props.$aiColor};
  }
  .logo {
    width: 100%;
    position: relative;
  }
`;

const Mingo = props => {
  const { toolbarConfig, setToolbarConfig } = props;
  const { mingoVisible } = toolbarConfig;
  const { isOpenMingoAI } = toolbarConfig;

  // 后台活动：面板收起期间任务运行中 → 图标换成执行中动图；任务结束 → 恢复静态图标并弹出完成气泡（展开面板即清除）
  const activity = useMingoActivity();
  const backgroundRunning = !mingoVisible && activity.running;
  const task = useMingoTaskActivity();
  const showTaskCard = isOpenMingoAI && canShowMingoEntry() && !mingoVisible && !!task;
  const [hoverNow, setHoverNow] = useState(null);
  const [clickNow, setClickNow] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const wrapRef = useRef(null);
  // 首次访问引导气泡：提示右下角 mingo 可以搭建应用；点击 mingo 后写 localStorage，不再显示
  const [buildTipVisible, setBuildTipVisible] = useState(() => !localStorage.getItem('mingoBuildTipDismissed'));
  const [buildTipPos, setBuildTipPos] = useState(null);

  const { aiBrandName, aiBrandLogoUrl, aiBrandThemeColor } = md.global.SysSettings;
  // 组织禁用 MingoAI 时外层容器已整体隐藏，引导气泡是 portal 到 body 的，需一并跟随，避免定位到屏幕外仍露出
  const showBuildTip = isOpenMingoAI && canShowMingoEntry() && !mingoVisible && buildTipVisible;

  const dismissBuildTip = () => {
    setBuildTipVisible(false);
    safeLocalStorageSetItem('mingoBuildTipDismissed', '1');
  };

  const handleOpenMingo = () => {
    if (!mingoVisible && md.global.SysSettings.hideAIBasicFun) return;

    dismissBuildTip();
    if (mingoVisible) {
      setToolbarConfig({ mingoVisible: false });
      localStorage.removeItem('toolBarOpenType');
    } else {
      setToolbarConfig({
        organizationDrawerVisible: false,
        mingoVisible: true,
        sessionListVisible: false,
        favoriteVisible: false,
        userDrawerVisible: false,
        settingDrawerVisible: false,
        backendJobsVisible: false,
      });
      safeLocalStorageSetItem('toolBarOpenType', 'mingo');
      if (isPlaying) return;
      setClickNow(Date.now());
      setIsPlaying(true);
      setTimeout(() => {
        setIsPlaying(false);
        setClickNow(null);
        setHoverNow(null);
      }, 3800);
    }
  };

  const handleForcedSetMingoVisible = useCallback(
    ({ mingoVisible = true, mingoWindowed } = {}) => {
      if (mingoVisible && md.global.SysSettings.hideAIBasicFun) return;

      setToolbarConfig({
        mingoVisible,
        mingoFixing: true,
        ...(typeof mingoWindowed === 'boolean' ? { mingoWindowed } : {}),
        ...(mingoVisible ? { backendJobsVisible: false } : {}),
      });
    },
    [setToolbarConfig],
  );

  const getLogo = () => {
    if (aiBrandLogoUrl) {
      return aiBrandLogoUrl;
    }

    if (backgroundRunning) {
      return mingoWriting;
    }

    if (clickNow || isPlaying) {
      return mingoClick;
    }

    if (hoverNow) {
      return mingoVisible ? mingoActiveHover : mingoHover;
    }

    if (mingoVisible) {
      return mingoActive;
    }

    return mingoDefault;
  };

  const Content = (
    <Wrap
      ref={wrapRef}
      className={cx('mingo flexColumn alignItemsCenter justifyContentCenter pointer pTop6 Relative', {
        active: mingoVisible,
      })}
      $aiColor={aiBrandThemeColor || 'var(--color-mingo)'}
      onClick={handleOpenMingo}
      onMouseEnter={() => {
        setClickNow(null);
        setHoverNow(Date.now());
      }}
      onMouseLeave={() => {
        setHoverNow(null);
        setClickNow(null);
      }}
    >
      <img className="logo" src={getLogo()} style={{ width: aiBrandLogoUrl ? 34 : undefined }} />
    </Wrap>
  );

  // 气泡用 portal + fixed 定位（避免被工具栏 overflow 裁剪）：尖角对准图标垂直中间、左侧留 10px。
  // TIP_X/TIP_Y 为尖角在 480×120 原图内的坐标。
  useEffect(() => {
    if (!showBuildTip) return undefined;
    // 原图 480×120 等比缩放到高度 60（宽 240）；尖角坐标同步减半
    const TIP_X = 232.474;
    const TIP_Y = 28.484;
    const GAP = 10;

    const measure = () => {
      const logo = wrapRef.current && wrapRef.current.querySelector('.logo');
      if (!logo) return;
      const r = logo.getBoundingClientRect();
      setBuildTipPos({ left: r.left - GAP - TIP_X, top: r.top + r.height / 2 - TIP_Y });
    };

    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [showBuildTip]);

  // 引导气泡只做轻量提示：展示 5s 后自动消失，并持久化标记，避免一直显示或反复弹出
  useEffect(() => {
    if (!showBuildTip) return undefined;
    const timer = setTimeout(dismissBuildTip, 5000);
    return () => clearTimeout(timer);
  }, [showBuildTip]);

  // 告知运行时面板是否可见：收起期间结束的任务才提示结果，展开即视为已查看
  useEffect(() => {
    setMingoPanelVisible(!!mingoVisible);
  }, [mingoVisible]);

  const handleOpenTask = () => {
    const currentTask = getMingoTaskActivity();

    if (
      !currentTask ||
      currentTask.scopeKey !== task.scopeKey ||
      currentTask.sessionId !== task.sessionId ||
      currentTask.runId !== task.runId
    ) {
      return;
    }

    window.mingoPendingStartTask = {
      type: task.scopeKey === 'help' ? MINGO_TASK_TYPE.MINGDAO_HELP_CHAT : MINGO_TASK_TYPE.CREATE_APP_ASSIGNMENT,
      drawerSessionScope: task.scopeKey.startsWith('drawer:') ? task.scopeKey.slice('drawer:'.length) : undefined,
    };
    emitter.emit('SET_MINGO_VISIBLE', { mingoVisible: true });
    dismissBuildTip();
  };

  useEffect(() => {
    emitter.on('SET_MINGO_VISIBLE', handleForcedSetMingoVisible);
    return () => {
      emitter.off('SET_MINGO_VISIBLE', handleForcedSetMingoVisible);
    };
  }, [handleForcedSetMingoVisible]);

  return (
    <Fragment>
      <ExecutionNavigation />
      {isOpenMingoAI &&
        (mingoVisible ? (
          Content
        ) : (
          <Tooltip
            title={backgroundRunning ? _l('Mingo 正在后台执行任务中，点击查看详情') : aiBrandName || _l('AI助手')}
            shortcut="M"
            placement="left"
            align={{ offset: [3, 0] }}
            mouseLeaveDelay={0.1}
          >
            {Content}
          </Tooltip>
        ))}
      {showTaskCard &&
        createPortal(
          <TaskActivityCard
            task={task}
            onOpen={handleOpenTask}
            onDismiss={options => dismissMingoTaskActivity(task.sessionId, { ...options, runId: task.runId })}
          />,
          document.body,
        )}
      {showBuildTip &&
        !showTaskCard &&
        buildTipPos &&
        createPortal(
          <img
            src={buildTipImg}
            alt=""
            onClick={handleOpenMingo}
            style={{
              position: 'fixed',
              left: buildTipPos.left,
              top: buildTipPos.top,
              width: 240,
              height: 60,
              cursor: 'pointer',
              // 低于 ming-ui Dialog（z-index:1000），避免引导气泡盖在弹层之上
              zIndex: 999,
            }}
          />,
          document.body,
        )}
    </Fragment>
  );
};

export default connect(
  state => ({
    toolbarConfig: state.chat.toolbarConfig,
  }),
  dispatch => bindActionCreators(_.pick(actions, ['setToolbarConfig']), dispatch),
)(Mingo);
