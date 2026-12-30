import React, { useEffect, useState } from 'react';
import styled from 'styled-components';
import { CodeBlockCard, hasInlineSkeleton, InlineCodeBlockCard } from '../blocks/BlockView';
import { resolveEmbed, typeOfLanguage } from './embed';
import { IconCopy } from './icons';
import { MermaidBlock } from './MermaidBlock';
import { colors, radii, spacing, transitions, typography } from './tokens';

// 图表围栏语言（mingo_embed_data_chart）：流式半包 JSON 时用它判断「确定是 chart」，先占位

const Root = styled.div`
  margin: ${spacing.md} 0;
  border: 1px solid ${colors.border};
  border-radius: ${radii.card};
  background: ${colors.backgroundMuted};
  overflow: hidden;
`;

const Header = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${spacing.md};
  padding: 10px 12px 8px;
`;

const Language = styled.div`
  color: ${colors.textMuted};
  font-size: 12px;
  font-weight: 500;
  line-height: 18px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
`;

const CopyButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: ${spacing.xs};
  flex: 0 0 auto;
  height: 24px;
  padding: 0 8px;
  border: 1px solid ${colors.border};
  border-radius: ${radii.item};
  background: ${colors.background};
  color: ${colors.textMuted};
  font-size: 12px;
  line-height: 18px;
  cursor: pointer;
  transition:
    background ${transitions.hover},
    border-color ${transitions.hover},
    color ${transitions.hover};

  &:hover {
    border-color: ${colors.borderHover};
    background: ${colors.backgroundHover};
    color: ${colors.text};
  }

  svg {
    width: 14px;
    height: 14px;
  }
`;

const Body = styled.div`
  overflow-x: auto;
  overflow-y: hidden;
  padding: 0 12px 10px;
`;

const Pre = styled.pre`
  margin: 0;
  color: ${colors.text};
  font-family: ${typography.monoFamily};
  font-size: 12px;
  font-weight: 400;
  line-height: 18px;
  white-space: pre;
`;

export function CodeBlock({ code, language, isStreaming, showCopyButton = true, className }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = window.setTimeout(() => setCopied(false), 1600);

    return () => window.clearTimeout(timer);
  }, [copied]);

  if (language === 'mermaid') return <MermaidBlock code={code} isStreaming={isStreaming} />;

  // mingo_embed_data_<suffix> / mingo_embed_card_<name> 代码块：按类型分发到对应卡片组件渲染结构化数据（id、状态、回传取自消息级上下文）；
  // 未登记后缀 / JSON 残缺 / 结构校验不通过时 resolveEmbed 返回 null，自然回退成下方的普通代码块。
  const embed = resolveEmbed(language, code);

  if (embed) {
    return <InlineCodeBlockCard type={embed.suffix} data={embed.data} code={code} isStreaming={isStreaming} />;
  }

  // 流式期间已确定是带内联骨架的卡片围栏（如图表），但 JSON 还没流完（resolveEmbed 因半包返回 null）：
  // 先展示卡片占位 loading，避免裸 JSON 代码块闪现。非流式（最终仍解析失败）则照常回退普通代码块。
  const fenceType = typeOfLanguage(language);

  if (isStreaming && fenceType && hasInlineSkeleton(fenceType)) {
    return <CodeBlockCard type={fenceType} skeleton />;
  }

  async function handleCopy() {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;
    await navigator.clipboard.writeText(code);
    setCopied(true);
  }

  const showHeader = language || showCopyButton;

  return (
    <Root className={className}>
      {showHeader && (
        <Header>
          {language ? <Language>{language}</Language> : <span />}
          {showCopyButton && (
            <CopyButton type="button" onClick={handleCopy}>
              <IconCopy />
              {copied ? _l('已复制') : _l('复制')}
            </CopyButton>
          )}
        </Header>
      )}
      <Body>
        <Pre>{code}</Pre>
      </Body>
    </Root>
  );
}
