// 内置交互卡片的渲染组件登记：现有卡片组件不变，这里只把登记表的统一入参适配到各组件原有的 props。
// 所有卡片组件统一入参 { id, data, status, respond }：respond 为回传（未提供时卡片不可交互，如只读分享页）；
// 代码块卡片另有 isStreaming / docked / onStop，事件卡片另有 message 与渲染方按需提供的 env（如打开预览）。
// 必须由使用方按名调用 ensureBuiltinBlocks()：package.json 的 sideEffects 只声明样式，纯副作用 import 会被摇掉。
import React from 'react';
import PropTypes from 'prop-types';
import { pathCompletion } from 'src/utils/platform/navigation/path';
import BuildProgress from '../ui/BuildProgress';
import Ask, { AskReply, AskSkeleton } from '../ui/embed/Ask';
import BuildApp from '../ui/embed/BuildApp';
import CardAsk, { CardAskReply, CardAskSkeleton } from '../ui/embed/CardAsk';
import CardConfirm, { CardConfirmSkeleton } from '../ui/embed/CardConfirm';
import Chart, { ChartSkeleton } from '../ui/embed/Chart';
import Delivery from '../ui/embed/Delivery';
import ModifyPlan from '../ui/embed/ModifyPlan';
import {
  BLOCK_REPLY_SUFFIX,
  BLOCK_STATUS,
  CARD_ASK_REPLY_TYPE,
  CARD_ASK_TYPE,
  CARD_CONFIRM_TYPE,
  DELIVERY_SUFFIX,
} from '../ui/embed/protocol';
import PlanCard from '../ui/PlanCard';
import PlanDriftCard from '../ui/PlanDriftCard';
import RebuildConfirmCard from '../ui/RebuildConfirmCard';
import { ResponseError } from '../ui/ResponseError';
import { registerBuiltinComponent } from './registry';

const partPropTypes = {
  id: PropTypes.string,
  data: PropTypes.object.isRequired,
  status: PropTypes.string,
  respond: PropTypes.func,
  message: PropTypes.object,
  env: PropTypes.object,
};

function BuildProgressBlock({ data: part, env = {} }) {
  return (
    <BuildProgress
      steps={part.steps}
      appName={part.appName || env.currentAppName}
      startedAt={part.ts}
      finishedAt={part.finishedAt}
      aborted={part.aborted}
      onOpenPreview={env.onOpenPreview}
    />
  );
}

// 方案卡：已提交卡片靠 artifactId + versionId 切版本，缺任一 id 时不给点击（纯展示）；生成中的卡片仍允许点开面板
function PlanCardBlock({ data: part, env = {} }) {
  const { onOpenPlanVersion, streamingLast, activeVersionLabel } = env;
  const canOpen = !!onOpenPlanVersion && (part.status !== 'committed' || (!!part.artifactId && !!part.versionId));

  return (
    <PlanCard
      status={part.status}
      // 选中态（蓝底）只给：正在渲染中的当前卡片，或与 AppBuilder 当前激活版本匹配的已提交卡片
      selected={
        part.status !== 'committed' ? streamingLast : !!part.versionLabel && part.versionLabel === activeVersionLabel
      }
      title={part.name ? _l('%0 搭建方案', part.name) : undefined}
      appIcon={part.appIcon}
      appColor={part.appColor}
      versionLabel={part.versionLabel}
      built={part.built}
      onClick={
        canOpen
          ? () =>
              onOpenPlanVersion({
                artifactId: part.artifactId,
                versionId: part.versionId,
                name: part.name,
                versionLabel: part.versionLabel,
                // 已搭建版本：带上 build 出来的 appId + 显式 built 布尔，让 AppBuilder 还原完成态 /
                // 切回未搭建版本时清掉上一张已搭建卡片残留的完成态
                appId: part.builtAppId || '',
                built: !!part.built,
                source: 'plan-card',
              })
          : undefined
      }
    />
  );
}

function PlanDriftBlock({ data: part, status, respond, env = {} }) {
  return (
    <PlanDriftCard
      part={part}
      disabled={!!env.disabled || status === BLOCK_STATUS.DONE || !respond}
      onConfirm={respond}
    />
  );
}

function RebuildConfirmBlock({ data: part, status, respond, env = {} }) {
  return (
    <RebuildConfirmCard
      part={part}
      disabled={!!env.disabled || status === BLOCK_STATUS.DONE || !respond}
      onConfirm={respond}
    />
  );
}

// 消息内错误卡：「重试」按原提问重发
function ErrorBlock({ data: part, respond }) {
  return <ResponseError error={part.text} onRetry={respond ? () => respond() : undefined} />;
}

// 输入区上方的拦截卡：errorCode 决定形态（信用点不足 → 充值 / 版本配额 → 升级 / 其它 → 重试）。
// 充值、升级弹窗由渲染方经 env.openUpgradeDialog 提供（holder 在面板里，卡片关闭后弹窗仍在）
function InterceptErrorBlock({ data: part, respond, env = {} }) {
  const onRespond = respond || (() => {});
  const { openUpgradeDialog, getProjectId = () => '' } = env;

  return (
    <ResponseError
      error={part.message}
      errorCode={part.errorCode}
      onClose={() => onRespond('close')}
      onRetry={part.retryable === false ? undefined : () => onRespond('retry')}
      // 信用点不足 → 复用全站「立即充值」弹窗（参见 Form/Search/OCR 等 code===20008 处理）
      onRecharge={() => {
        onRespond('close');
        const projectId = getProjectId();

        openUpgradeDialog({
          projectId,
          okText: _l('立即充值'),
          hint: _l('信用点不足，请联系管理员充值'),
          explainText: <div></div>,
          onOk: () => {
            location.href = pathCompletion(`/admin/valueaddservice/${projectId}`);
          },
        });
      }}
      // 版本/配额不足 → 复用全站「立即升级」弹窗（默认跳 /admin/upgradeservice）
      onUpgrade={() => {
        onRespond('close');
        openUpgradeDialog({
          projectId: getProjectId(),
          okText: _l('立即升级'),
          hint: _l('当前版本无法继续搭建应用，请升级版本后继续'),
        });
      }}
    />
  );
}

// 通用回传（宿主新类型未自带 respond 时）在用户侧的展示
function BlockReply({ data }) {
  return data && data.summary ? <span>{data.summary}</span> : null;
}

BuildProgressBlock.propTypes = partPropTypes;
PlanCardBlock.propTypes = partPropTypes;
PlanDriftBlock.propTypes = partPropTypes;
RebuildConfirmBlock.propTypes = partPropTypes;
ErrorBlock.propTypes = partPropTypes;
InterceptErrorBlock.propTypes = partPropTypes;
BlockReply.propTypes = { data: PropTypes.object };

let registered = false;

export function ensureBuiltinBlocks() {
  if (registered) return;
  registered = true;
  // ① 代码块卡片
  registerBuiltinComponent({ type: 'chart', component: Chart, skeleton: ChartSkeleton });
  registerBuiltinComponent({ type: 'build_app', component: BuildApp });
  registerBuiltinComponent({ type: DELIVERY_SUFFIX, component: Delivery });
  registerBuiltinComponent({ type: 'ask', component: Ask, skeleton: AskSkeleton });
  registerBuiltinComponent({ type: 'modify_plan', component: ModifyPlan });
  registerBuiltinComponent({ type: 'ask_reply', component: AskReply });
  registerBuiltinComponent({ type: BLOCK_REPLY_SUFFIX, component: BlockReply });
  // 新协议作答回顾使用紧凑样式；旧 ask_reply 的字号和间距不变。确认回传为静默段，无需组件。
  registerBuiltinComponent({ type: CARD_ASK_TYPE, component: CardAsk, skeleton: CardAskSkeleton });
  registerBuiltinComponent({ type: CARD_ASK_REPLY_TYPE, component: CardAskReply });
  registerBuiltinComponent({ type: CARD_CONFIRM_TYPE, component: CardConfirm, skeleton: CardConfirmSkeleton });
  // ② 事件卡片
  registerBuiltinComponent({ type: 'build-progress', component: BuildProgressBlock });
  registerBuiltinComponent({ type: 'plan-card', component: PlanCardBlock });
  registerBuiltinComponent({ type: 'plan-drift', component: PlanDriftBlock });
  registerBuiltinComponent({ type: 'rebuild-confirm', component: RebuildConfirmBlock });
  registerBuiltinComponent({ type: 'error', component: ErrorBlock });
  registerBuiltinComponent({ type: 'intercept-error', component: InterceptErrorBlock });
}
