// 交互卡片的统一渲染入口：按登记表取组件，未登记的类型不渲染（代码块回退普通代码块由调用方处理）。
// 所有卡片组件统一收到 { id, data, status, respond }，并包一层错误边界。
// 动态组件用 createElement：走 JSX 会触发 react-hooks/static-components 告警。
import React, { createContext, useContext } from 'react';
import PropTypes from 'prop-types';
import { BLOCK_STATUS } from '../ui/embed/protocol';
import BlockErrorBoundary from './BlockErrorBoundary';
import { ensureBuiltinBlocks } from './builtins';
import { codeBlockId, eventBlockId, getBlockDefinition } from './registry';

function definitionOf(type) {
  ensureBuiltinBlocks();
  return getBlockDefinition(type);
}

// 消息级卡片上下文：由渲染消息的一方提供，让 markdown 正文里的代码块卡片也能拿到 id、状态与回传。
// { messageKey: 与卡片汇总一致的消息标识, respond(blockId, result), statusOf(blockId) }；未提供时卡片只读。
export const BlockMessageContext = createContext(null);

// 消息片段是已登记渲染组件的事件卡片
export function isEventBlock(kind) {
  const def = definitionOf(kind);

  return !!(def && def.source === 'event' && def.component);
}

// 内联代码块卡片骨架（流式中 JSON 未完整时占位，如图表）
export function hasInlineSkeleton(type) {
  const def = definitionOf(type);

  return !!(def && def.skeleton && def.placement === 'inline');
}

// 已登记渲染组件的代码块类型（只读分享页、正文分发用）
export function hasCodeBlockComponent(type) {
  const def = definitionOf(type);

  return !!(def && def.source === 'code-block' && def.component);
}

// ① 代码块卡片：{ id, type, data, status, isStreaming, docked, latest, respond, onStop }；skeleton 为 true 时渲染骨架
// latest：所在回复是否为最新一条（如交付卡片据此决定默认展开）
export function CodeBlockCard({ type, skeleton, id, data, status, isStreaming, docked, latest, respond, onStop }) {
  const def = definitionOf(type);
  const Component = def && (skeleton ? def.skeleton : def.component);

  if (!Component) return null;
  return (
    <BlockErrorBoundary type={type} resetKey={data}>
      {React.createElement(Component, {
        id,
        data,
        status: status || (isStreaming ? BLOCK_STATUS.STREAMING : BLOCK_STATUS.READY),
        isStreaming,
        docked,
        latest,
        respond,
        onStop,
      })}
    </BlockErrorBoundary>
  );
}

// 消息正文（markdown）里的代码块卡片：从消息级上下文取 id、状态与回传。
// 只有可交互类型、且卡片未完成时才给 respond；没有上下文（如只读场景）时只展示。
export function InlineCodeBlockCard({ type, data, code, isStreaming }) {
  const ctx = useContext(BlockMessageContext);
  const def = definitionOf(type);
  const id = ctx ? codeBlockId(ctx.messageKey, type, data, code) : undefined;
  const status = isStreaming ? BLOCK_STATUS.STREAMING : (id && ctx.statusOf(id)) || BLOCK_STATUS.READY;
  const canRespond = !!(ctx && def && def.interactive && !isStreaming && status !== BLOCK_STATUS.DONE);

  return (
    <CodeBlockCard
      type={type}
      id={id}
      data={data}
      status={status}
      isStreaming={isStreaming}
      latest={!!(ctx && ctx.latest)}
      respond={canRespond ? result => ctx.respond(id, result) : undefined}
    />
  );
}

// ② 事件卡片：{ part, message, env, respond }；id 默认按消息与片段计算（会话级卡片由调用方传入）
export function EventBlockCard({ id, part, message, env, respond }) {
  const def = definitionOf(part.kind);

  if (!def || !def.component) return null;
  return (
    <BlockErrorBoundary type={part.kind} resetKey={part}>
      {React.createElement(def.component, {
        id: id || (message ? eventBlockId(message, part) : part.kind),
        data: part,
        status: part.status === 'resolved' ? BLOCK_STATUS.DONE : BLOCK_STATUS.READY,
        respond,
        message,
        env,
      })}
    </BlockErrorBoundary>
  );
}

CodeBlockCard.propTypes = {
  type: PropTypes.string.isRequired,
  skeleton: PropTypes.bool,
  id: PropTypes.string,
  data: PropTypes.object,
  status: PropTypes.string,
  isStreaming: PropTypes.bool,
  docked: PropTypes.bool,
  latest: PropTypes.bool,
  respond: PropTypes.func,
  onStop: PropTypes.func,
};
InlineCodeBlockCard.propTypes = {
  type: PropTypes.string.isRequired,
  data: PropTypes.object.isRequired,
  code: PropTypes.string,
  isStreaming: PropTypes.bool,
};
EventBlockCard.propTypes = {
  id: PropTypes.string,
  part: PropTypes.object.isRequired,
  message: PropTypes.object,
  env: PropTypes.object,
  respond: PropTypes.func,
};
