// 会话面板的样式组件（由 ChatPanel 迁出）。
import styled from 'styled-components';
import { ConversationContent, Message } from '../ui';

export const Wrap = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
  overflow: hidden;
  background: var(--color-background-primary);

  /* 落地页三栏：搭建/预览可见时对话收成右栏（420px），AppBuilder 占中栏；否则铺满 */
  ${p =>
    p.$dock
      ? `flex: 0 0 420px; width: 420px; min-width: 0; order: 2; border-left: 1px solid var(--color-border-secondary);`
      : `flex: 1; min-width: 0;`}
`;

export const ConversationArea = styled.div`
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  /* 窄小浮窗添加附件后，消息区必须跟随剩余高度收缩，避免覆盖输入框。 */
  > * {
    min-height: 0;
  }
`;

// 会话详情区限制最大宽并居中：宽屏（/agent 落地页）下不至于铺满整行；窄容器（应用内抽屉）不受影响。
// 消息内容用 760，输入区 792（= 760 + 左右各 16 padding），两者居中后左右内容边缘对齐。
export const CenteredMessages = styled(ConversationContent)`
  max-width: 760px;
  margin: 0 auto;
  /* 落地页（无全局 header）消息区顶部留白：40px 标题栏高度 + 16px 间距，避免首条消息贴着标题栏 */
  ${p => p.$topInset && 'padding-top: 56px;'}
  /* 固定卡片悬浮时去掉底部留白：末尾由等高留白让出卡片，滚到底时最后一行紧贴卡片顶部（间距为卡片层 8px 内边距） */
  ${p => p.$docked && 'padding-bottom: 0;'}
`;

export const ComposerArea = styled.div`
  width: 100%;
  max-width: 792px;
  margin: 0 auto;
  padding: 8px 16px 16px;
`;

// 可勾选的消息行：默认不给 checkbox 预留槽位；仅在点击某条回复的「分享」进入多选态后，
// 左侧才渲染 checkbox 槽位并占位（槽位只在多选态存在，见下方按 selecting 条件渲染）。
export const SelectableRow = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 8px;

  .selectSlot {
    flex: 0 0 16px;
    height: 16px;
    margin-top: 10px;
  }

  .messageBody {
    flex: 1;
    min-width: 0;
  }
`;

// 多选态底部操作条：占据输入区的位置（多选时不发消息），与设计稿一致
export const SelectionBar = styled.div`
  width: 100%;
  max-width: 792px;
  margin: 0 auto;
  padding: 12px 16px 16px;
  display: flex;
  align-items: center;
  gap: 12px;
  border-top: 1px solid var(--color-border-secondary);

  .selectedCount {
    color: var(--color-text-tertiary);
    font-size: 13px;
  }

  /* 分享是本条的主操作，跟 mingo 品牌色走（与发送按钮、分享页「继续对话」一致） */
  .shareBtn {
    background-color: var(--color-mingo);
    border-color: var(--color-mingo);

    &:hover {
      background-color: var(--color-mingo-light) !important;
      border-color: var(--color-mingo-light) !important;
    }
  }
`;

// 固定卡片对应的状态行（生成问题... / 等待你的回复... / 等待你的确认...）：放在消息流末尾，随对话滚动
export const DockedStatusLine = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 8px;
  font-size: 13px;
  line-height: 22px;
  color: var(--color-text-tertiary);
  svg {
    flex-shrink: 0;
    color: var(--color-text-tertiary);
  }
`;

// 并入回复的卡片作答回传：上一条回复的页脚已隐藏，由本身上下留白与前后内容隔开
export const TurnReplyMessage = styled(Message)`
  margin: 16px 0;
`;

// 并入回复的卡片作答回传文字（如「同意执行」）：弱化状态行，随回复左对齐
export const TurnReplyLine = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  line-height: 18px;
  color: var(--color-text-tertiary);
  .icon {
    font-size: 16px;
  }
`;

// 输入区占位：固定卡片出现时输入框只隐藏不卸载，保持占位高度，对话滚动区域不随卡片出现 / 收起而变化
export const ComposerSlot = styled.div`
  flex: none;
  width: 100%;
  ${p => p.$hidden && 'visibility: hidden;'}
`;

// 待答提问卡 / 确认卡：绝对贴底悬浮（相对 Wrap），不占文档流、不挤压对话区；超出输入区的部分由对话末尾等高留白让出，
// 桌面端为正文保留 160px，矮窗口最多预留 40%；长选项在卡片内部滚动。层透传指针、卡片本身可点。
export const DockedAskLayer = styled.div`
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 2;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  width: 100%;
  max-width: 792px;
  max-height: ${p => (p.$isMobile ? '60%' : 'max(60%, calc(100% - 160px))')};
  margin: 0 auto;
  padding: 8px 16px 16px;
  pointer-events: none;
  > * {
    pointer-events: auto;
  }
`;

export const DebugLine = styled.div`
  margin: 2px 0 8px;
  font-family: 'SFMono-Regular', 'SF Mono', Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--color-text-tertiary);
`;

// 消息级 loading 三点（附件解析等有独立状态行的阶段不重复出三点，见 extractInProgress）
export const LoadingRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

export const EmptyState = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48px 24px;
  color: var(--color-text-secondary);
  text-align: center;
  gap: 6px;
  .title {
    font-size: 16px;
    font-weight: 600;
    color: var(--color-text-primary);
  }
`;

export const PlainUserText = styled.div`
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.6;
`;
