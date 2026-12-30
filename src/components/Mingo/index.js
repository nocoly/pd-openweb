import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { withRouter } from 'react-router-dom';
import { connect } from 'react-redux';
import cx from 'classnames';
import { get, includes } from 'lodash';
import PropTypes from 'prop-types';
import styled from 'styled-components';
import { BgIconButton, Icon } from 'ming-ui';
import { Dropdown, Modal } from 'ming-ui/antd-components';
import { AGENT_HEADER_EVENT } from 'src/components/Agent/agentService';
import { confirmLeaveRunningSession, getDrawerSession } from 'src/components/Agent/host';
import { buildSessionShareProps } from 'src/components/Agent/sessionShare';
import mingoWordmark from 'src/pages/mingo/common/images/mingo-logo.png';
import Share from 'src/pages/worksheet/components/Share';
import { emitter } from 'src/utils/platform/browser/dom';
import { pathCompletion } from 'src/utils/platform/navigation/path';
import { useWorkspaceEnv } from 'src/utils/platform/runtime/useWorkspaceEnv';
import { MINGO_TASK_TYPE } from './ChatBot/enum';
import { getDrawerSessionScope } from './drawerSessionScope';
import MingoEntry from './Entry';
import { usePersonalSetting } from './PersonalSetting';

const MingoWrap = styled.div`
  height: 100%;
  overflow: hidden;
  background: var(--color-background-primary);
  display: flex;
  flex-direction: column;
  position: relative;
  .header {
    padding: 11px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    .chattingTitle {
      cursor: pointer;
      .backIcon:hover {
        color: var(--color-text-title) !important;
      }
    }
    /* 操作按钮组始终靠右：左侧无内容时（如窗口模式首页不显示「固定」）也不会被排到左边 */
    .headerActions {
      margin-inline-start: auto;
    }
    .brandWordmark {
      margin-left: 8px;
      height: 24px;
      width: auto;
      object-fit: contain;
      display: block;
      /* 文字 logo 视觉重心偏上，几何居中后略下沉 2px 才视觉居中 */
      margin-top: 2px;
    }
  }
`;

function getDefaultValueOfMingoCache() {
  if (window.globalStoreForMingo?.activeModule === 'worksheetControlsEdit') {
    const cacheObj = safeParse(
      localStorage.getItem(`MINGO_CACHE_CREATE_WORKSHEET_BOT_${get(md, 'global.Account.accountId')}`),
    );

    if (cacheObj && cacheObj.worksheetId === window.globalStoreForMingo.worksheetId) {
      return cacheObj;
    }
    //  && globalStoreForMingo.worksheetId
  }

  return {};
}

export function Mingo(props) {
  const {
    mingoFixing,
    mingoWindowed = false,
    onFixing,
    onToggleWindowed,
    onClose,
    drawerVisible,
    sheetList,
    worksheetInfo,
    drawerSessionScope,
  } = props;
  const [modal, contextHolder] = Modal.useModal();
  const { open: openPersonalSetting, holder: personalSettingHolder } = usePersonalSetting();
  // 抽屉未固定时，从 MingoWelcome / 首页提交会经 SET_MINGO_FIXED|SET_MINGO_VISIBLE 触发固定，
  // 而固定/非固定分属 ToolbarDrawer 的 FixingWrap / Drawer 两个分支，会把 Mingo 整体重挂，
  // 旧实例 onStartTask 设的 isChatting/taskType 随之丢失。这里在新实例挂载时直接用 pendingTask
  // 初始化进入对应任务（如 CREATE_APP → Agent），让 Agent 接力读取 window.mingoInitialMessage 自动发起。
  const pendingStartTask = window.mingoPendingStartTask;
  const [base, setBase] = useState(
    pendingStartTask && pendingStartTask.base ? { ...props.base, ...pendingStartTask.base } : props.base,
  );
  const hadPendingTask = useRef(!!pendingStartTask);
  // 记住挂载时捕获的 pendingTask 引用，供挂载后清理（避免在 effect 闭包里依赖 render 派生值）
  const pendingStartTaskRef = useRef(pendingStartTask);
  // 同理，用户手动切换固定态也会走上面的重挂链路，但没有 pendingTask 兜底：智能客服（帮助首页态才有
  // 固定按钮）取消固定后 taskType 会回落到默认的 MINGDAO_HELP_ASSISTANT，抽屉变成 Mingo 首页。
  // 切换前由 keepStateAcrossFixing 暂存当前任务态，这里在新实例挂载时消费恢复；有 pendingTask 时以其为准。
  const savedFixingState = window.mingoFixingRestoreState;
  const fixingRestoreState =
    !pendingStartTask &&
    savedFixingState &&
    savedFixingState.drawerSessionScope === drawerSessionScope &&
    (savedFixingState.taskType !== MINGO_TASK_TYPE.CREATE_APP_ASSIGNMENT ||
      getDrawerSession(savedFixingState.activeDrawerSessionScope || drawerSessionScope))
      ? savedFixingState
      : null;
  // 固定显示时刷新会先挂载 Mingo，此时 Redux base 可能尚未被 WorkSheet updateBase 写入 appId；
  // 仅用 useState 初始值会导致本地 base 一直为空，创建工作表等接口报 appId 不存在。
  useEffect(() => {
    // 存在待处理任务时跳过初次合并，避免 Redux 中的 base（如自定义页面ID）覆盖 pendingTask 中的正确数据
    if (hadPendingTask.current) {
      hadPendingTask.current = false;
      return;
    }

    setBase(prev => ({ ...prev, ...props.base }));
  }, [props.base]);
  const defaultMingoCache = useMemo(() => getDefaultValueOfMingoCache(), []);
  // 记住上次 Agent 会话：无待办任务 / 无其它缓存时，若本地存有上次会话则重开直接进入 Agent 续接（ChatPanel 内恢复消息），
  // 否则照常落到 MingoWelcome 首页。"新对话"会清掉该记录，从首页重新开始。
  const rememberedAgentSession = useMemo(() => {
    if (window.mingoPendingStartTask || fixingRestoreState || defaultMingoCache.taskType) return '';
    return window.mingoInitialSessionId || getDrawerSession(drawerSessionScope);
  }, [defaultMingoCache.taskType, drawerSessionScope, fixingRestoreState]);
  const [, setCurrentChatId] = useState(null);
  // 新版 Agent 当前会话 id（由 ChatPanel 广播 SESSION_ACTIVE 得到）：供「新窗口打开」续接同一会话、「分享」定位会话
  const [agentSessionId, setAgentSessionId] = useState(null);
  // 当前会话默认标题（首条用户消息，随 SESSION_ACTIVE 广播而来）：供「分享」弹窗标题默认值
  const [agentSessionTitle, setAgentSessionTitle] = useState('');
  const [shareVisible, setShareVisible] = useState(false);
  const [taskGeneration, setTaskGeneration] = useState(0);
  const [computeEntry, setComputeEntry] = useState(pendingStartTask?.computeEntry ?? fixingRestoreState?.computeEntry);
  // 后台任务可能来自另一个页面；按任务来源接回运行中的会话，不能重新取当前页面的空会话。
  const [activeDrawerSessionScope, setActiveDrawerSessionScope] = useState(
    pendingStartTask?.drawerSessionScope || fixingRestoreState?.activeDrawerSessionScope || drawerSessionScope,
  );
  const contentRef = useRef(null);
  const [taskType, setTaskType] = useState(
    (pendingStartTask && pendingStartTask.type) ||
      (fixingRestoreState && fixingRestoreState.taskType) ||
      defaultMingoCache.taskType ||
      (rememberedAgentSession ? MINGO_TASK_TYPE.CREATE_APP_ASSIGNMENT : MINGO_TASK_TYPE.MINGDAO_HELP_ASSISTANT),
  );
  // const [taskType, setTaskType] = useState(MINGO_TASK_TYPE.CREATE_RECORD_ASSIGNMENT);
  // const [taskType, setTaskType] = useState(MINGO_TASK_TYPE.CREATE_WORKSHEET_ASSIGNMENT); // 测试
  // const [isChatting, setIsChatting] = useState(true); // 测试
  // const [taskType, setTaskType] = useState(MINGO_TASK_TYPE.CUSTOM_BOT);
  const [isChatting, setIsChatting] = useState(
    fixingRestoreState
      ? !!fixingRestoreState.isChatting
      : !pendingStartTask?.computeEntry &&
          (!!pendingStartTask || !!defaultMingoCache.taskType || !!rememberedAgentSession),
  );
  // 镜像最新 taskType：handleBack 是挂载期 useCallback（[]），返回目标需按当前任务判定（帮助会话回帮助态）
  const taskTypeRef = useRef(taskType);
  useEffect(() => {
    taskTypeRef.current = taskType;
  }, [taskType]);
  // 同理镜像 isChatting：切换固定态的回调也是挂载期 useCallback，闭包里读不到最新值
  const isChattingRef = useRef(isChatting);
  const computeEntryRef = useRef(computeEntry);
  const activeDrawerSessionScopeRef = useRef(activeDrawerSessionScope);
  useEffect(() => {
    isChattingRef.current = isChatting;
    computeEntryRef.current = computeEntry;
    activeDrawerSessionScopeRef.current = activeDrawerSessionScope;
  }, [isChatting, computeEntry, activeDrawerSessionScope]);
  // 已在初始 state 消费 pendingTask（进入对应任务），挂载后清掉全局，避免后续无关重挂被旧任务带偏。
  // 仅清挂载时捕获的那一个引用：若挂载后又有外部入口设了新的 pendingTask（走 handleStartPendingTask），不误清。
  useEffect(() => {
    const captured = pendingStartTaskRef.current;

    if (captured && window.mingoPendingStartTask === captured) {
      window.mingoPendingStartTask = null;
    }

    // 固定态暂存只服务紧接着的这一次重挂，无论本次是否消费（带 pendingTask 的重挂会优先走 pendingTask）
    // 都要清掉，否则会在下次打开抽屉时把用户带回上一次的任务
    window.mingoFixingRestoreState = null;
  }, []);
  // 切换固定态前把当前任务态留给重挂后的新实例；只在切换固定时写入，关闭抽屉不写，
  // 保证「关闭后重开是默认态」的既有行为不变
  const keepStateAcrossFixing = useCallback(() => {
    window.mingoFixingRestoreState = {
      taskType: taskTypeRef.current,
      isChatting: isChattingRef.current,
      computeEntry: computeEntryRef.current,
      drawerSessionScope,
      activeDrawerSessionScope: activeDrawerSessionScopeRef.current,
    };
  }, [drawerSessionScope]);
  // 窗口模式本身就是常驻的独立窗口：不再切到固定（切换会重挂面板），进入任务直接在窗口里继续
  const windowedRef = useRef(mingoWindowed);
  useEffect(() => {
    windowedRef.current = mingoWindowed;
  }, [mingoWindowed]);
  const handleMingoFixing = useCallback(() => {
    if (windowedRef.current) return;
    keepStateAcrossFixing();
    onFixing({ saveStateToLocal: false });
  }, [keepStateAcrossFixing, onFixing]);
  // 头部固定按钮：与 handleMingoFixing 的区别是 saveStateToLocal 为 true（把用户选择记到本地）
  const handleToggleFixing = useCallback(() => {
    keepStateAcrossFixing();
    onFixing({ saveStateToLocal: true });
  }, [keepStateAcrossFixing, onFixing]);
  // 切换窗口模式同样会重挂面板：先暂存当前任务态（会话本身由 Agent 运行时按挂载位接上）
  const handleToggleWindowed = useCallback(() => {
    keepStateAcrossFixing();
    onToggleWindowed();
  }, [keepStateAcrossFixing, onToggleWindowed]);
  const handleStartPendingTask = useCallback(() => {
    setTimeout(() => {
      const task = window.mingoPendingStartTask;

      if (task) {
        if (task.base) {
          setBase(task.base);
        }

        const startsNewConversation = task.newConversation || task.type === MINGO_TASK_TYPE.CREATE_APP_ASSIGNMENT;

        if (startsNewConversation || task.computeEntry || computeEntryRef.current) {
          setTaskGeneration(value => value + 1);
        }

        if (startsNewConversation) {
          setAgentSessionId(null);
          setAgentSessionTitle('');
        }

        setComputeEntry(task.computeEntry);
        setActiveDrawerSessionScope(task.drawerSessionScope || drawerSessionScope);
        setIsChatting(!task.computeEntry);
        setTaskType(task.type);
        window.mingoPendingStartTask = null;
      }
    }, 0);
  }, [drawerSessionScope]);
  const goToWelcome = useCallback(
    backType => {
      // 同步先退出对话态，避免 taskType 置空的中间帧仍渲染对话头部、标题「Mingo」一闪而过
      setIsChatting(false);
      setComputeEntry(undefined);
      setActiveDrawerSessionScope(drawerSessionScope);
      setTaskType(undefined);
      setAgentSessionId(null);
      setAgentSessionTitle('');
      setShareVisible(false);
      setTimeout(() => {
        setTaskType(backType);
      }, 0);
    },
    [drawerSessionScope],
  );
  // 返回/回首页：帮助会话（智能客服）仍回帮助态（重挂后按单会话查询续接或落帮助首页），其它任务回通用首页
  const handleBack = useCallback(() => {
    goToWelcome(
      taskTypeRef.current === MINGO_TASK_TYPE.MINGDAO_HELP_CHAT
        ? MINGO_TASK_TYPE.MINGDAO_HELP_CHAT
        : MINGO_TASK_TYPE.MINGDAO_HELP_ASSISTANT,
    );
  }, [goToWelcome]);
  // 用户收起抽屉时，运行中的会话继续在后台执行。
  const handleClose = useCallback(() => {
    // 先广播会话关闭：此刻面板仍挂载，ChatPanel 把会话留在后台
    emitter.emit(AGENT_HEADER_EVENT.SESSION_CLOSE);
    // 收起保留当前入口和会话；固定/浮窗导致卸载时，在下一次挂载恢复。
    keepStateAcrossFixing();
    onClose();
  }, [keepStateAcrossFixing, onClose]);
  const initialPin = useRef(
    !rememberedAgentSession &&
      !fixingRestoreState &&
      !includes([MINGO_TASK_TYPE.MINGDAO_HELP_ASSISTANT, MINGO_TASK_TYPE.MINGDAO_HELP_CHAT], taskType) &&
      !mingoFixing,
  );
  useEffect(() => {
    if (!initialPin.current) return;
    initialPin.current = false;
    handleMingoFixing();
  }, [handleMingoFixing]);
  // 先于子面板的 passive effect 订阅，接住后台会话重挂时的元数据同步。
  useLayoutEffect(() => {
    const handleAgentSessionActive = ({ sessionId, title, drawerSessionScope: sourceScope } = {}) => {
      if (sourceScope !== activeDrawerSessionScope) return;
      if (sessionId) setAgentSessionId(sessionId);
      if (title !== undefined) setAgentSessionTitle(title || '');
    };

    emitter.on(AGENT_HEADER_EVENT.SESSION_ACTIVE, handleAgentSessionActive);
    return () => emitter.off(AGENT_HEADER_EVENT.SESSION_ACTIVE, handleAgentSessionActive);
  }, [activeDrawerSessionScope]);
  useEffect(() => {
    const handleSessionBack = ({ drawerSessionScope: sourceScope } = {}) => {
      if (!sourceScope || sourceScope === activeDrawerSessionScope) handleBack();
    };

    emitter.on('SET_MINGO_FIXED', handleMingoFixing);
    emitter.on('SET_MINGO_VISIBLE', handleStartPendingTask);
    emitter.on(AGENT_HEADER_EVENT.BACK_TO_WELCOME, handleSessionBack);
    return () => {
      emitter.off('SET_MINGO_VISIBLE', handleStartPendingTask);
      emitter.off('SET_MINGO_FIXED', handleMingoFixing);
      emitter.off(AGENT_HEADER_EVENT.BACK_TO_WELCOME, handleSessionBack);
    };
  }, [activeDrawerSessionScope, handleBack, handleMingoFixing, handleStartPendingTask]);
  // 供首页提交判断是否需要先固定（固定会重挂面板）：窗口模式无需固定，按已固定处理
  useEffect(() => {
    window.mingoFixing = mingoFixing || mingoWindowed;
  }, [drawerVisible, mingoFixing, mingoWindowed]);

  if (!drawerVisible && !mingoFixing) {
    return null;
  }

  const isCreateApp = taskType === MINGO_TASK_TYPE.CREATE_APP_ASSIGNMENT;
  const isHelpAssistant = taskType === MINGO_TASK_TYPE.MINGDAO_HELP_ASSISTANT;
  const moreMenuItems =
    isCreateApp || isHelpAssistant || onToggleWindowed
      ? [
          onToggleWindowed && {
            key: 'windowMode',
            icon: mingoWindowed ? (
              <Icon icon="sidebar" className="Font18 textTertiary" />
            ) : (
              <Icon icon="window-restore" className="Font18 textTertiary" />
            ),
            label: mingoWindowed ? _l('侧边模式') : _l('浮窗模式'),
          },
          isCreateApp && {
            key: 'share',
            icon: <Icon icon="share" className="Font18 textTertiary" />,
            label: _l('分享'),
            disabled: !agentSessionId,
          },
          (isCreateApp || isHelpAssistant) &&
            (isCreateApp || !window?.platformENV?.isLocal) && {
              key: 'newWindow',
              icon: <Icon icon="launch" className="Font18 textTertiary" />,
              label: _l('新窗口打开'),
            },
          (isCreateApp || isHelpAssistant) && {
            key: 'personalSetting',
            icon: <Icon icon="settings" className="Font18 textTertiary" />,
            label: _l('个人设置'),
          },
        ].filter(Boolean)
      : [];

  const handleMoreMenuClick = ({ key }) => {
    if (key === 'windowMode') {
      handleToggleWindowed();
    } else if (key === 'share') {
      setShareVisible(true);
    } else if (key === 'newWindow') {
      window.open(pathCompletion(isCreateApp && agentSessionId ? `/mingo/chat/${agentSessionId}` : '/mingo'), '_blank');
    } else if (key === 'personalSetting') {
      openPersonalSetting();
    }
  };

  return (
    <MingoWrap className="mingoWrap">
      {contextHolder}
      {personalSettingHolder}
      {!includes(
        [
          MINGO_TASK_TYPE.CREATE_RECORD_ASSIGNMENT,
          // MINGO_TASK_TYPE.CREATE_WORKSHEET_ASSIGNMENT,
          // MINGO_TASK_TYPE.CREATE_WORKSHEET_DATA_ASSIGNMENT,
        ],
        taskType,
      ) && (
        <div className={cx('header')}>
          {!isChatting && !mingoWindowed && (
            <BgIconButton
              tooltip={mingoFixing ? _l('取消固定') : _l('固定')}
              iconStyle={
                mingoFixing ? { color: 'var(--color-text-title)' } : { color: 'var(--color-text-placeholder)' }
              }
              icon="set_top"
              onClick={handleToggleFixing}
            />
          )}
          {isChatting && (
            <div className="chattingTitle t-flex t-flex-row t-items-center">
              {/* 搭建应用（Agent）头部去掉返回按钮（改由「新对话」回首页）；其它任务保留返回 */}
              {taskType === MINGO_TASK_TYPE.MINGDAO_HELP_CHAT ? (
                // 帮助会话（智能客服）：单会话模型，无返回/新对话，仅展示标题
                <span className="Font15 bold mLeft4" style={{ cursor: 'default' }}>
                  {_l('智能客服')}
                </span>
              ) : taskType === MINGO_TASK_TYPE.CREATE_APP_ASSIGNMENT ? (
                // 点击 logo 回到 welcome 首页：同「新对话」先清掉记住的会话，避免下次打开又恢复上次会话
                <img
                  className="brandWordmark pointer"
                  src={md.global.SysSettings.aiBrandLogoUrl || mingoWordmark}
                  alt="Mingo"
                  onClick={() =>
                    // 运行中先确认，确认后终止再回首页
                    confirmLeaveRunningSession(modal, () => {
                      emitter.emit(AGENT_HEADER_EVENT.NEW_CONVERSATION);
                      handleBack();
                    })
                  }
                />
              ) : (
                <>
                  <BgIconButton icon="backspace" onClick={handleBack} />
                  <img
                    className="brandWordmark"
                    src={md.global.SysSettings.aiBrandLogoUrl || mingoWordmark}
                    alt="Mingo"
                  />
                </>
              )}
            </div>
          )}
          <BgIconButton.Group className="headerActions" gap={6}>
            {taskType === MINGO_TASK_TYPE.CREATE_APP_ASSIGNMENT && (
              <>
                <BgIconButton
                  tooltip={_l('新对话')}
                  icon="plus"
                  onClick={() =>
                    // 新对话 = 回到 MingoWelcome 重新开始；先广播清掉记住的会话，避免重开抽屉时被旧会话恢复。
                    // 运行中先确认，确认后终止再执行
                    confirmLeaveRunningSession(modal, () => {
                      emitter.emit(AGENT_HEADER_EVENT.NEW_CONVERSATION);
                      handleBack();
                    })
                  }
                />
                <BgIconButton
                  tooltip={_l('历史对话')}
                  icon="access_time"
                  onClick={() => emitter.emit(AGENT_HEADER_EVENT.OPEN_HISTORY)}
                />
              </>
            )}
            {taskType === MINGO_TASK_TYPE.MINGDAO_HELP_ASSISTANT && !isChatting && (
              <BgIconButton
                tooltip={_l('历史对话')}
                icon="access_time"
                onClick={() => emitter.emit(AGENT_HEADER_EVENT.OPEN_HISTORY)}
              />
            )}
            {/* 分享 / 新窗口打开 / 个人设置收进「更多」：分享作用于当前会话，空会话（尚未发起首轮）时不可用 */}
            {!!moreMenuItems.length && (
              <Dropdown
                trigger={['click']}
                placement="bottomRight"
                menu={{
                  // 宽度与 icon 颜色对齐项目既有菜单规范
                  style: { width: 180 },
                  items: moreMenuItems,
                  onClick: handleMoreMenuClick,
                }}
              >
                {/* Dropdown 需要给 children 挂 onClick / ref，BgIconButton 未转发 ref，故包一层 span */}
                <span className="t-flex">
                  <BgIconButton tooltip={_l('更多')} icon="more_horiz" onClick={() => {}} />
                </span>
              </Dropdown>
            )}
            <BgIconButton tooltip={_l('收起')} icon="collaps" onClick={handleClose} />
          </BgIconButton.Group>
        </div>
      )}
      <MingoEntry
        key={taskGeneration}
        drawerSessionScope={activeDrawerSessionScope}
        computeEntry={computeEntry}
        allowEdit
        base={{ ...base, worksheetInfo: base.worksheetInfo || worksheetInfo }}
        sheetList={sheetList}
        taskType={taskType}
        ref={contentRef}
        updateIsChatting={setIsChatting}
        onUpdateChatId={setCurrentChatId}
        onUpdateTaskType={setTaskType}
        onUpdateBase={setBase}
        onClose={onClose}
        onBack={handleBack}
      />
      {shareVisible && (
        <Share
          {...buildSessionShareProps({ sessionId: agentSessionId, title: agentSessionTitle })}
          onClose={() => setShareVisible(false)}
        />
      )}
    </MingoWrap>
  );
}

Mingo.propTypes = {
  drawerSessionScope: PropTypes.string,
  mingoFixing: PropTypes.bool,
  mingoWindowed: PropTypes.bool,
  onToggleWindowed: PropTypes.func,
  onFixing: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
};

const mapStateToProps = state => ({
  base: state.sheet.base,
  sheetList: state.sheetList,
  worksheetInfo: state.sheet.worksheetInfo,
});

const RoutedMingo = withRouter(function RoutedMingo({ location, ...props }) {
  const workspaceEnv = useWorkspaceEnv();
  const drawerSessionScope = getDrawerSessionScope(location, workspaceEnv);
  return props.drawerVisible === false || !drawerSessionScope ? null : (
    <Mingo key={drawerSessionScope} {...props} drawerSessionScope={drawerSessionScope} />
  );
});

export default connect(mapStateToProps)(RoutedMingo);
