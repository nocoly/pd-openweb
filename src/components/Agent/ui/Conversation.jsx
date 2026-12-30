import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import styled from 'styled-components';
import { ScrollView } from 'ming-ui';
import { IconArrowDown } from './icons';
import { colors, shadows, spacing, transitions } from './tokens';

// 纵向滚动、隐藏横向，静态配置提升到模块顶层避免每次 render 重建
const SCROLL_OPTIONS = { overflow: { x: 'hidden', y: 'scroll' } };
const STICK_TO_BOTTOM_THRESHOLD = 16;
const MIN_VISIBLE_CONTENT = 96;

// 外层定位容器：负责 flex 撑高，并作为悬浮「回到底部」按钮的定位参照
const Viewport = styled.div`
  position: relative;
  display: flex;
  min-height: 240px;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  overflow: hidden;
  background: ${colors.background};
`;

const Root = styled(ScrollView)`
  flex: 1;
  min-height: 0;
  overflow: hidden;
  padding: 0 16px;

  @media (max-width: 768px) {
    padding: 16px 20px 0;
  }
`;

const Content = styled.div`
  width: 100%;
  padding: 8px 0 30px;

  @media (max-width: 768px) {
    padding: 0 0 20px;
  }
`;

const Empty = styled.div`
  display: flex;
  min-height: 240px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 24px 16px;
  text-align: center;
`;

const EmptyTitle = styled.div`
  margin-bottom: ${spacing.sm};
  color: ${colors.text};
  font-size: 18px;
  font-weight: 600;
  line-height: 26px;
`;

const EmptyDescription = styled.div`
  max-width: 480px;
  color: ${colors.textMuted};
  font-size: 14px;
  line-height: 22px;
`;

const ScrollButton = styled.button`
  position: sticky;
  bottom: 20px;
  display: inline-flex;
  width: 36px;
  height: 36px;
  /* flex 列容器里不加收缩约束会被压扁、圆形变椭圆；居中只用 align-self，
     不要再叠加 left:50% + translateX —— sticky 下会横向偏移并被 overflow-x:hidden 裁成半圆 */
  flex: none;
  box-sizing: border-box;
  align-self: center;
  align-items: center;
  justify-content: center;
  border: 1px solid ${colors.border};
  border-radius: 50%;
  /* 浅色底色用接近白的 #fafafa（#f5f5f5 偏灰）；暗色 #fafafa 对应 #090909 反而比面板暗，单独提到卡片面 */
  background: ${colors.backgroundMuted};
  box-shadow: ${shadows.subtle};
  color: ${colors.textMuted};
  cursor: pointer;
  transition:
    background ${transitions.hover},
    color ${transitions.hover},
    border-color ${transitions.hover};

  [data-theme='dark'] & {
    background: ${colors.backgroundCard};
  }

  &:hover {
    border-color: ${colors.brand};
    /* 用不透明的 hover 面，避免 brandSoft 半透明在滚动内容上透字 */
    background: ${colors.backgroundHover};
    color: ${colors.brand};
  }

  svg {
    width: 20px;
    height: 20px;
  }
`;

// 会话内悬浮按钮：脱离滚动内容、绝对定位于 Viewport 底部居中，不随内容滚动
const FloatingScrollButton = styled(ScrollButton)`
  position: absolute;
  left: 50%;
  bottom: 20px;
  transform: translateX(-50%);
`;

export function Conversation({
  children,
  autoScroll = true,
  emptyState,
  scrollButtonOffset = 120,
  scrollBottomSignal = 0,
  sessionId,
  stickBottomKey = '',
  bottomInset = 0,
  ...props
}) {
  const scrollViewRef = useRef(null);
  // ScrollView（OverlayScrollbars）实际的滚动视口节点，经 setViewPortRef 异步拿到
  const [viewport, setViewport] = useState(null);
  // 同一节点的 ref 副本：写 scrollTop 走 ref，避免修改 state 持有的值
  const viewportRef = useRef(null);
  const handleViewport = useCallback(node => {
    viewportRef.current = node;
    setViewport(node);
  }, []);
  const [showScrollButton, setShowScrollButton] = useState(false);
  // 用户一旦 wheel/touchmove 就关掉自动跟随；autoScroll 由 false → true 时（新一轮流式）再打开
  const stickToBottomRef = useRef(true);
  // 外层提前撑住正文，避免步骤折叠时浏览器先把滚动位置拉回。
  const wrapperRef = useRef(null);
  const contentRef = useRef(null);
  const contentWidthRef = useRef(0);
  const reserveRef = useRef(0);

  const followRef = useRef(null);
  const stopFollowing = useCallback(() => {
    if (followRef.current) cancelAnimationFrame(followRef.current.frame);
    followRef.current = null;
  }, []);

  // 历史会话、固定卡片仍直接定位。
  const stickToBottom = useCallback(() => {
    stopFollowing();
    const el = viewportRef.current;

    if (el) el.scrollTop = Math.max(0, el.scrollHeight - reserveRef.current - el.clientHeight);
  }, [stopFollowing]);

  // 流式追加只更新目标，复用同一个动画。保留小数位置，避免高刷屏上被 scrollTop 取整卡住。
  const followBottom = useCallback(() => {
    const el = viewportRef.current;
    if (!el || !stickToBottomRef.current) return;
    const target = Math.max(0, el.scrollHeight - reserveRef.current - el.clientHeight);

    // 折叠和表格重排后先填满底部空白，自动跟随只向下滚动。
    if (target <= el.scrollTop) {
      stopFollowing();
      return;
    }

    if (followRef.current?.target === target) return;
    const streamingBody = el.querySelector('.md-body[data-streaming]');
    const table = streamingBody ? streamingBody.lastElementChild?.tagName === 'TABLE' : followRef.current?.table;

    if (followRef.current) {
      followRef.current.target = target;
      followRef.current.table = table;
      return;
    }

    let position = el.scrollTop;
    let smoothTarget = position;
    let last = performance.now();
    const follow = { target, table };

    const step = now => {
      const distance = follow.target - position;

      if (Math.abs(distance) <= 0.5) {
        el.scrollTop = follow.target;
        followRef.current = null;
        return;
      }

      // 图表批量撑高时限制跟随速度，慢帧也不一次跳过一整行以上。
      const elapsed = Math.max(0, now - last);
      const maxStep = Math.min(24, elapsed * 1.8);
      // 表格整行出现时先平滑目标位置，避免每行都从接近静止突然加速。
      const weight = 1 - Math.exp(-elapsed / (follow.table ? 150 : 115));
      smoothTarget = follow.table ? smoothTarget + (follow.target - smoothTarget) * weight : follow.target;
      const delta = (Math.min(smoothTarget, follow.target) - position) * weight;
      position += Math.max(-maxStep, Math.min(maxStep, delta));
      last = now;
      el.scrollTop = position;
      follow.frame = requestAnimationFrame(step);
    };

    followRef.current = follow;
    follow.frame = requestAnimationFrame(step);
  }, [stopFollowing]);

  // 通过 ScrollView API 重算与底部的距离，控制「回到底部」按钮显隐
  const updateScrollButton = useCallback(() => {
    const info = scrollViewRef.current?.getScrollInfo?.();

    if (!info) return;
    // 扣掉底部占位再算到真实内容底部的距离，避免占位期间误显「回到底部」按钮
    const remaining = info.scrollHeight - info.scrollTop - info.clientHeight;
    const distanceToBottom = remaining - reserveRef.current;
    const isAtBottom = remaining <= STICK_TO_BOTTOM_THRESHOLD;

    if (isAtBottom) stickToBottomRef.current = true;
    setShowScrollButton(!followRef.current && distanceToBottom > scrollButtonOffset);
  }, [scrollButtonOffset]);

  // 切换/新建会话导致消息被清空、或视口刚就绪时，scroll 事件不会触发，需主动重算距离
  useEffect(() => {
    updateScrollButton();
  }, [children, viewport, updateScrollButton]);

  useEffect(() => {
    if (!viewport) return undefined;
    const onUserScroll = () => {
      stickToBottomRef.current = false;
      stopFollowing();
    };

    viewport.addEventListener('wheel', onUserScroll, { passive: true });
    viewport.addEventListener('touchmove', onUserScroll, { passive: true });
    return () => {
      stopFollowing();
      viewport.removeEventListener('wheel', onUserScroll);
      viewport.removeEventListener('touchmove', onUserScroll);
    };
  }, [viewport, stopFollowing]);

  useEffect(() => {
    if (autoScroll) {
      // 上翻后发起新一轮，直接定位新问题，避免限速后滚过整段历史。
      if (!stickToBottomRef.current) stickToBottom();
      stickToBottomRef.current = true;
    } else if (followRef.current) {
      followBottom();
    }
  }, [autoScroll, followBottom, stickToBottom]);

  // 回复结束后仅跟踪本轮尚未加载的图片和流程图，不跟随历史消息展开或面板尺寸变化。
  const wasStreamingRef = useRef(false);
  useLayoutEffect(() => {
    const justFinished = wasStreamingRef.current && !autoScroll;
    wasStreamingRef.current = autoScroll;
    if (!justFinished || !stickToBottomRef.current || typeof ResizeObserver === 'undefined') return undefined;

    const row = contentRef.current?.querySelector('.agentMessageRow:last-child');
    const pending = Array.from(row?.querySelectorAll('.md-body img, [data-mermaid-pending]') || []).filter(
      node => !node.complete,
    );
    if (!pending.length) return undefined;
    const observer = new ResizeObserver(entries => {
      for (const { target } of entries) {
        if (target.tagName === 'IMG' ? !target.naturalWidth : target.hasAttribute('data-mermaid-pending')) continue;
        observer.unobserve(target);
        followBottom();
      }
    });
    pending.forEach(node => observer.observe(node));
    return () => observer.disconnect();
  }, [autoScroll, sessionId, scrollBottomSignal, followBottom]);

  useEffect(() => {
    if (!autoScroll || !stickToBottomRef.current || !viewport) return undefined;
    const raf = requestAnimationFrame(followBottom);

    return () => cancelAnimationFrame(raf);
  }, [autoScroll, children, viewport, followBottom]);

  useLayoutEffect(() => {
    stopFollowing();
    if (wrapperRef.current) wrapperRef.current.style.minHeight = '';
    reserveRef.current = 0;
  }, [sessionId, scrollBottomSignal, stopFollowing]);

  // 折叠只保留视口内的空白，超长步骤收起时仍让正文末尾可见。结束后上翻逐步释放占位。
  useLayoutEffect(() => {
    const wrapper = wrapperRef.current;
    const content = contentRef.current;

    if (!viewport || !wrapper || !content || typeof ResizeObserver === 'undefined') return undefined;
    // 普通会话结束后仍可手动收起工作步骤。静态分享页没有 sessionId，沿用原布局。
    if (!autoScroll && !sessionId) return undefined;

    let raf = 0;

    const updateHeight = () => {
      const contentH = content.offsetHeight;
      const width = content.offsetWidth;
      // 面板宽度变化会让正文重新换行，旧宽度下的占位不再适用。
      const gap = width === contentWidthRef.current ? wrapper.offsetHeight - contentH : 0;
      contentWidthRef.current = width;

      // 手动上翻时保留可滚动范围，避免正文追加时误判用户已回到底部。
      const below =
        autoScroll && !stickToBottomRef.current
          ? 0
          : Math.max(0, viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight);
      const reserve = Math.max(0, Math.min(gap - below, viewport.clientHeight - MIN_VISIBLE_CONTENT));

      reserveRef.current = reserve;
      wrapper.style.minHeight = `${contentH + reserve}px`;
      if (!autoScroll) return;

      cancelAnimationFrame(raf);
      if (stickToBottomRef.current) raf = requestAnimationFrame(followBottom);
    };

    const ro = new ResizeObserver(updateHeight);

    const releaseReserve = () => {
      if (reserveRef.current) updateHeight();
    };

    ro.observe(content);
    ro.observe(viewport);
    if (!autoScroll) viewport.addEventListener('scroll', releaseReserve);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      viewport.removeEventListener('scroll', releaseReserve);
    };
  }, [autoScroll, viewport, followBottom, sessionId, scrollBottomSignal]);

  // 底部固定卡片出现 / 换成另一张（key 变化）：强制贴底，让消息最后一行落在卡片顶部
  useEffect(() => {
    if (!stickBottomKey || !viewport) return undefined;
    stickToBottomRef.current = true;
    const raf = requestAnimationFrame(stickToBottom);

    return () => cancelAnimationFrame(raf);
  }, [stickBottomKey, viewport, stickToBottom]);

  // 底部留白随卡片高度变化（骨架换真卡、翻题）：仍处于贴底跟随则重新贴底，最后一行保持在卡片顶部
  useEffect(() => {
    if (!viewport || !stickToBottomRef.current) return undefined;
    const raf = requestAnimationFrame(stickToBottom);

    return () => cancelAnimationFrame(raf);
  }, [bottomInset, viewport, stickToBottom]);

  // 一次性贴底信号（如打开历史会话）：与 autoScroll 无关，强制滚到底部并恢复贴底跟随
  useEffect(() => {
    if (!scrollBottomSignal || !viewport) return undefined;
    stickToBottomRef.current = true;
    const raf = requestAnimationFrame(() => {
      stickToBottom();
    });

    return () => cancelAnimationFrame(raf);
  }, [scrollBottomSignal, viewport, stickToBottom]);

  const hasContent = useMemo(() => {
    const array = Array.isArray(children) ? children : [children];

    return array.some(Boolean);
  }, [children]);

  const defaultEmpty = (
    <Empty>
      <EmptyTitle>{_l('开始新的对话')}</EmptyTitle>
      <EmptyDescription>{_l('输入问题、上传文件或发起任务，智能助手会在这里持续输出结果。')}</EmptyDescription>
    </Empty>
  );

  return (
    <Viewport {...props}>
      <Root ref={scrollViewRef} setViewPortRef={handleViewport} onScroll={updateScrollButton} options={SCROLL_OPTIONS}>
        {/* 流式表格重新排版时，避免浏览器的滚动锚定与跟随动画同时调整位置。 */}
        <div ref={wrapperRef} style={autoScroll ? { overflowAnchor: 'none' } : undefined}>
          <div ref={contentRef}>{hasContent ? children : emptyState || defaultEmpty}</div>
        </div>
        {/* 底部悬浮层（如固定卡片）高出输入区的部分：在内容末尾让出等高留白，滚动区域本身不变 */}
        {bottomInset > 0 && <div aria-hidden style={{ height: `${bottomInset}px`, flex: 'none' }} />}
      </Root>
      {showScrollButton && (
        <FloatingScrollButton
          type="button"
          aria-label={_l('滚动到底部')}
          onClick={() => {
            const info = scrollViewRef.current?.getScrollInfo?.();

            stickToBottomRef.current = true;
            if (info) scrollViewRef.current.scrollTo({ top: info.scrollHeight - reserveRef.current }, 'smooth');
          }}
        >
          <IconArrowDown />
        </FloatingScrollButton>
      )}
    </Viewport>
  );
}

export function ConversationContent({ children, className }) {
  return <Content className={className}>{children}</Content>;
}

export function ConversationScrollButton(props) {
  return (
    <ScrollButton type="button" {...props}>
      <IconArrowDown />
    </ScrollButton>
  );
}
