// 输入区：拦截卡、转人工栏、输入框（待提交修改 / 附件 / 语音）（由 ChatPanel 迁出）。
import React from 'react';
import { useGlobalStore } from 'src/common/providers/GlobalStore';
import AddedFiles from 'src/components/Mingo/ChatBot/components/AddedFiles';
import { canEditApp, canEditData } from 'src/utils/domain/permission/app';
import { browserIsMobile } from 'src/utils/platform/browser/device';
import { useWorkspaceEnv } from 'src/utils/platform/runtime/useWorkspaceEnv';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';
import { requestAnonymousVoiceToken } from '../anonymous';
import { EventBlockCard } from '../blocks/BlockView';
import { getPromptAgents, selectPromptAgent } from '../promptAgents';
import { resolveCurrentAppId } from '../runtime/context';
import { useSessionState } from '../runtime/useSession';
import { AnonAttachmentSlot, PromptInput } from '../ui';
import ModifyPlanComposer from '../ui/ModifyPlanComposer';
import { fetchHelpSessionShareUrl, HelpComposerBar, openCustomerService } from '../ui/TransferHuman';
import AttachmentUploader from './AttachmentUploader';
import { ComposerArea } from './styles';

const PROMPT_INPUT_ID = 'agent-prompt-input';

export default function Composer({
  controller,
  runtime = {},
  isSingleMingoPlan = false,
  promptInputRef,
  openCaptcha,
  inAppContext,
  upgradeVersionDialog,
  onTransferUrl: setTransferUrl,
  // 发起新一轮前的运行中确认（其它会话运行中时先确认终止）
  guardSubmit = run => run(),
}) {
  const {
    interceptError,
    messages,
    sessionId,
    draft,
    draftAttachments,
    pendingEdits,
    submitting,
    selectedPromptAgent,
  } = useSessionState(controller);
  const { set } = controller;
  const { sessionId: setSessionId, draft: setDraft, draftAttachments: setDraftAttachments } = set;
  const {
    anonymous = false,
    helpMode = false,
    enableHumanSupport = true,
    enableMention = true,
    autoFocus = false,
    forceEnableVoice = false,
    enableAttachment = true,
    promptPlaceholder,
    promptInputComponent: PromptInputComponent = PromptInput,
    enableAttachmentAppPicker = false,
  } = runtime || {};
  const mentionEnabled = enableMention && !anonymous;
  const { store: { appInfo, activeWorksheet } = {} } = useGlobalStore() || {};
  const workspaceEnv = useWorkspaceEnv();
  const currentAppId = resolveCurrentAppId(controller.ctx);
  const agentOptions = getPromptAgents({
    appId: currentAppId,
    projectId: controller.getContextProjectId(),
    canReviseApp:
      appInfo?.id === currentAppId && appInfo?.appStatus !== 20 && canEditApp(appInfo?.permissionType, appInfo?.isLock),
    canManageData:
      appInfo?.id === currentAppId &&
      appInfo?.appStatus !== 20 &&
      (canEditApp(appInfo?.permissionType, appInfo?.isLock) || canEditData(appInfo?.permissionType)),
    worksheet: activeWorksheet,
    workspaceEnv,
  });
  const effectiveAgent = agentOptions.some(option => option.name === selectedPromptAgent) ? selectedPromptAgent : '';

  return (
    <ComposerArea className="agentComposerArea">
      {/* 拦截卡（会话级）：重试 / 关闭 / 充值 / 升级，回传走统一卡片通道 */}
      {interceptError && (
        <EventBlockCard
          id="intercept-error"
          part={interceptError}
          respond={action => controller.respond('intercept-error', action)}
          env={{
            openUpgradeDialog: upgradeVersionDialog,
            getProjectId: controller.getContextProjectId,
          }}
        />
      )}
      {helpMode && enableHumanSupport && (
        <HelpComposerBar
          onTransfer={() => {
            // 会话尚无消息（无可分享内容）时不出分享弹层，直接打开人工客服窗口
            if (!messages.length) {
              openCustomerService();
              return;
            }

            fetchHelpSessionShareUrl(sessionId)
              .then(url => {
                if (url) setTransferUrl(url);
              })
              .catch(err => {
                console.error('[agent] fetch help session share link failed', err);
                alertIfNotUnauthorized(err, _l('获取分享链接失败'), 2);
              });
          }}
        />
      )}
      <PromptInputComponent
        ref={promptInputRef}
        autoFocus={autoFocus}
        value={draft}
        projectId={mentionEnabled ? controller.getContextProjectId() : undefined}
        enableMention={mentionEnabled}
        currentAppId={!browserIsMobile() ? currentAppId : undefined}
        enableAgentPicker={!browserIsMobile() && !anonymous && !helpMode && !runtime.agentName}
        selectedAgent={effectiveAgent}
        onAgentChange={name => selectPromptAgent(name, agentOptions, set.selectedPromptAgent)}
        agentOptions={agentOptions}
        forceEnableVoice={forceEnableVoice}
        getVoiceAuthConfig={
          // 匿名语音凭证是 plan 漏斗专属（voice-token 按 app-plan-builder-public 签发）；
          // 其它匿名场景（如帮助页）不走该链路
          anonymous && isSingleMingoPlan
            ? () =>
                requestAnonymousVoiceToken(sessionId, {
                  openCaptcha,
                  onSessionRefresh: setSessionId,
                })
            : undefined
        }
        onChange={setDraft}
        onSubmit={(text, mentions) => {
          const composed = typeof text === 'string' ? text : draft;

          guardSubmit(() => {
            // 有待提交修改时：把多条修改 + 当前输入文字一并打包成 modify_plan 发送，避免只发文字、漏带修改
            if (pendingEdits.length) {
              controller.submitPendingEdits(composed);
              return;
            }

            controller.submitPrompt(composed, undefined, mentions, { agentName: effectiveAgent || undefined });
          });
        }}
        onStop={() => controller.stop()}
        submitting={submitting}
        // 有待提交修改时即使输入框为空也允许发送（直接提交聚合修改，无需先手敲文字）
        canSendWhenEmpty={pendingEdits.length >= 1}
        placeholder={
          // runtime 指定优先；否则已有消息流（含从历史进入还原的对话）统一提示「发消息」
          promptPlaceholder ||
          (messages.length
            ? _l('发消息')
            : anonymous && isSingleMingoPlan
              ? _l('继续补充需求或修改方案')
              : inAppContext
                ? _l('对当前应用提问或继续搭建')
                : _l('@应用提问或开始搭建一个新应用'))
        }
        inputId={PROMPT_INPUT_ID}
        // 必须输入文字才能发送：仅有附件（无正文）时保持发送禁用，不再因已上传附件放开 canSendWhenEmpty
        attachments={
          pendingEdits.length >= 1 || draftAttachments.length ? (
            <React.Fragment>
              {pendingEdits.length >= 1 && (
                <ModifyPlanComposer
                  edits={pendingEdits}
                  onDelete={controller.deletePendingEdit}
                  onSubmit={controller.submitPendingEdits}
                />
              )}
              {draftAttachments.length ? (
                <AddedFiles
                  hideShare
                  files={draftAttachments}
                  onRemove={id => set.draftAttachments(prev => prev.filter(f => f.id !== id))}
                />
              ) : null}
            </React.Fragment>
          ) : null
        }
        attachmentSlot={
          // 智能客服（helpMode）不支持附件输入，整体关掉上传入口；
          // 匿名附件走 plan 漏斗的 upload-token + 七牛直传（按 app-plan-builder-public 签发）；
          // 其它匿名场景（如帮助页）无匿名上传契约，不提供附件入口
          !enableAttachment || helpMode || (anonymous && !isSingleMingoPlan) ? null : anonymous ? (
            <AnonAttachmentSlot
              sessionId={sessionId}
              files={draftAttachments}
              onChange={setDraftAttachments}
              onAfterAdd={() => setTimeout(() => promptInputRef.current && promptInputRef.current.focus(), 0)}
            />
          ) : (
            <AttachmentUploader
              files={draftAttachments}
              onChange={setDraftAttachments}
              inputId={PROMPT_INPUT_ID}
              onChooseApp={enableAttachmentAppPicker ? app => promptInputRef.current?.insertApp(app) : undefined}
              onAfterAdd={() => setTimeout(() => promptInputRef.current && promptInputRef.current.focus(), 0)}
            />
          )
        }
      />
    </ComposerArea>
  );
}
