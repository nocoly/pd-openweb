// 回复的操作栏：复制 / 朗读 / 重新生成 / 分享 / 反馈（由 ChatPanel 迁出）。
import React, { useEffect, useRef, useState } from 'react';
import copy from 'copy-to-clipboard';
import { BgIconButton } from 'ming-ui';
import PlayAnimation from 'src/components/Mingo/ChatBot/components/sound_animation.svg';
import { SpeechSynthesizer } from 'src/utils/platform/browser/audio';
import { browserIsMobile } from 'src/utils/platform/browser/device';
import { MessageActionsBar } from '../ui';
import { CopyTraceIdButton } from '../ui/Feedback';

// 禁用态：去掉 hover 效果（悬浮底色 + tooltip）。BgIconButton 的 disabled 悬浮底色因 CSS 优先级仍会命中，
// 用 pointer-events:none 从根上屏蔽 hover 与 tooltip 触发（图标本身的置灰样式仍保留）。
export const DISABLED_NO_HOVER = { pointerEvents: 'none' };

// 本轮回复生成中点击重新生成 / 分享时的提示；带 key 避免连点叠出多条 toast
export function alertGenerating() {
  alert({ msg: _l('正在生成消息，无法操作'), type: 3, key: 'agentMessageGenerating' });
}

// 复制按钮：assistant 回复与 user 提问共用。无正文时置灰（用户提问的复制不因搭建 / 方案而禁用，永远可复制）。
export function CopyButton({ text, disabled }) {
  const off = disabled || !text;
  const iconStyle = browserIsMobile() ? { fontSize: 22 } : {};

  return (
    <BgIconButton
      size="small"
      icon="copy_custom"
      iconStyle={iconStyle}
      style={off ? DISABLED_NO_HOVER : undefined}
      popupPlacement="top"
      tooltip={_l('复制')}
      disabled={off}
      onClick={() => {
        copy(text);
        alert(_l('复制成功'));
      }}
    />
  );
}

// assistant 回复底部操作栏：复制 / 朗读 / 重新生成 / 分享。朗读复用 SpeechSynthesizer（与对话机器人一致，
// 支持朗读中停止）；「搭建应用 / 方案生成」类消息（opsDisabled，按 agentName 判定）暂不支持分享，置灰禁用。
// 重新生成（V6.3）入口单独控制：showRegenerate 决定是否显示（所有 assistant 回复，按 agent 支持名单过滤），
// regenerateDisabled 在后端 messageId 未回填时先置灰（V6.4 起 completed 即回填，正常收尾后立即可点）。
// 本轮生成中（submitting）不置灰：整屏历史消息的按钮会随每轮问答反复灰亮，改为保持常态样式、
// 点击时提示「正在生成消息」，与「本条能力上就不支持」（置灰）区分开。
export function AssistantActions({
  text,
  always,
  shareable,
  traceId,
  enableFeedback,
  onFeedback,
  submitting,
  selecting,
  opsDisabled,
  showRegenerate,
  regenerateDisabled,
  onRegenerate,
  onShare,
}) {
  const [isPlaying, setIsPlaying] = useState(false);
  const speechRef = useRef(null);
  const isMobile = browserIsMobile();
  const iconStyle = isMobile ? { fontSize: 22 } : {};
  const hasText = !!text;
  const showContentActions = hasText || shareable;

  // 卸载 / 切换会话时停止朗读，避免遗留语音继续播报
  useEffect(() => {
    return () => {
      if (speechRef.current) speechRef.current.clear();
    };
  }, []);

  const handleSpeak = () => {
    if (!speechRef.current) speechRef.current = new SpeechSynthesizer();

    if (isPlaying) {
      speechRef.current.clear();
      setIsPlaying(false);
      return;
    }

    speechRef.current.speak((text || '').replace(/#/g, ''), {
      onEnd: () => setIsPlaying(false),
    });
    setIsPlaying(true);
  };

  // 多选分享态：整屏都在勾选消息，单条的重新生成 / 分享一并让位，避免与勾选、底部分享条抢操作
  const opsOff = opsDisabled || selecting;
  const regenOff = regenerateDisabled || selecting;

  return (
    <MessageActionsBar always={always}>
      <BgIconButton.Group className="t-items-center" gap={6}>
        {showContentActions && <CopyButton text={text} />}
        {showContentActions && window.speechSynthesis && (
          <BgIconButton
            size="small"
            icon="bofang"
            iconComponent={isPlaying ? <img width={16} height={16} src={PlayAnimation} alt="" /> : null}
            iconStyle={{ ...iconStyle, ...(isPlaying ? { color: 'var(--color-mingo)' } : {}) }}
            style={hasText ? undefined : DISABLED_NO_HOVER}
            popupPlacement="top"
            tooltip={isPlaying ? _l('停止朗读') : _l('朗读')}
            disabled={!hasText}
            onClick={handleSpeak}
          />
        )}
        {showContentActions && showRegenerate && (
          <BgIconButton
            size="small"
            icon="ic_refresh_black"
            iconStyle={iconStyle}
            style={regenOff ? DISABLED_NO_HOVER : undefined}
            popupPlacement="top"
            tooltip={_l('重新生成')}
            disabled={regenOff}
            onClick={() => {
              if (submitting) return alertGenerating();
              onRegenerate();
            }}
          />
        )}
        {shareable && (
          <BgIconButton
            size="small"
            icon="share"
            iconStyle={iconStyle}
            style={opsOff ? DISABLED_NO_HOVER : undefined}
            popupPlacement="top"
            tooltip={_l('分享')}
            disabled={opsOff}
            onClick={() => {
              if (submitting) return alertGenerating();
              onShare();
            }}
          />
        )}
        {traceId &&
          (enableFeedback ? (
            <BgIconButton
              size="small"
              icon="get_help"
              iconStyle={{
                ...iconStyle,
                color: 'var(--color-mingo)',
              }}
              popupPlacement="top"
              tooltip={_l('反馈')}
              onClick={() => onFeedback(traceId)}
            />
          ) : (
            <CopyTraceIdButton traceId={traceId} />
          ))}
      </BgIconButton.Group>
    </MessageActionsBar>
  );
}
