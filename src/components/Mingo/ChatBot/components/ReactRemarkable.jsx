import React, { lazy, Suspense, useMemo, useState } from 'react';
import { highlight, languages } from 'prismjs/components/prism-core';
import 'prismjs/components/prism-clike';
import 'prismjs/components/prism-javascript';
import cx from 'classnames';
import { get } from 'lodash';
import Remarkable from 'ming-ui/components/Remarkable';
import { useRecordInfo } from 'worksheet/common/recordInfo';
import Chart, { ChartSkeleton } from 'src/components/Agent/ui/embed/Chart';
import { EMBED_LANGUAGE_PREFIX, parseEmbed } from 'src/components/Agent/ui/embed/protocol';
import { stripIncompleteWorkEndMark, stripWorkEndMarks } from 'src/components/Agent/workParts';
import MarkdownWithCSS from 'src/pages/widgetConfig/widgetSetting/components/DevelopWithAI/ChatBot/MarkdownWithCSS';
import { browserIsMobile } from 'src/utils/platform/browser/device';
import 'prismjs/themes/prism.css';

const LoadableMobileRecordInfoWrap = lazy(() => import('src/pages/Mobile/Record/MobileRecordInfoWrap'));

// 图表嵌入围栏：后端把图表 spec 以 ```mingo_embed_data_chart\n<json>``` 落进回答正文，
// 由 Agent 侧的 Chart 组件用 g2plot 渲染（协议与渲染器和 Agent 对话共用一套）。
// 这里只认 chart 后缀：build_app / ask 等其他嵌入产物依赖 Agent 对话的上下文，在本聊天里不适用。
const CHART_EMBED_SUFFIX = 'chart';
const CHART_EMBED_LANGUAGE = `${EMBED_LANGUAGE_PREFIX}${CHART_EMBED_SUFFIX}`;

function mergeContent(content) {
  return content
    .filter(item => item.type === 'text')
    .map(item => item.text)
    .join('\n');
} // 创建基础 remarkable 实例

function createMarkdownInstance() {
  return new Remarkable({
    html: false,
    linkify: true,
    typographer: false,
  });
}

function sanitizeMdTagChunk(chunk) {
  // 匹配未闭合的 markdown 链接：[文字](未闭合的部分
  // 1. \[([^\]]+)\] - 匹配 [文字]
  // 2. \( - 匹配左括号
  // 3. [^\)]* - 匹配任意非右括号字符（链接内容）
  // 4. $ - 必须在字符串末尾（未闭合）
  const unClosedLinkPattern = /\[([^\]]+)\]\([^\)]*$/;
  const match = chunk.match(unClosedLinkPattern);

  if (match) {
    // 提取文字部分，替换成 [文字]()
    const text = match[1];
    const beforeLink = chunk.slice(0, match.index);
    return beforeLink + `[${text}]()`;
  }

  return chunk;
}

export default function ({
  className,
  isStreaming,
  style = {},
  markdown,
  workTextPrefix = '',
  renderCustomBlock,
  appId,
  isCharge,
}) {
  const { open: openRecordInfo, holder: recordInfoHolder } = useRecordInfo();
  markdown = typeof markdown === 'string' ? markdown : mergeContent(markdown);
  const [{ recordId, worksheetId }, setMobileRowInfo] = useState({});
  // 工作阶段结束标记：<workEnd />（新）与 <FINAL_ANSWER>…</FINAL_ANSWER>（旧，待废弃）均剔除，仅保留正文
  markdown = stripWorkEndMarks(markdown, workTextPrefix).replace('<FINAL_ANSWER>', '').replace('</FINAL_ANSWER>', '');

  if (isStreaming) {
    markdown = sanitizeMdTagChunk(markdown);
    markdown = stripIncompleteWorkEndMark(
      workTextPrefix +
        markdown.replace(/<\/?(?:F(?:I(?:N(?:A(?:L(?:_(?:A(?:N(?:S(?:W(?:E(?:R)?)?)?)?)?)?)?)?)?)?)?)?$/, ''),
    ).slice(workTextPrefix.length);
  } // 使用 remarkable 的原生渲染，只自定义代码块处理

  const content = useMemo(() => {
    // 存储要替换成 React 组件的块（自定义块与图表嵌入块共用同一套占位机制）
    const blocks = [];

    function pushBlock(block) {
      const blockId = `custom-block-${blocks.length}`;
      blocks.push({ ...block, id: blockId });
      return `<div data-custom-block="${blockId}"></div>`;
    } // 创建临时的 remarkable 实例用于本次渲染

    const tempMd = createMarkdownInstance(); // 自定义代码块渲染规则

    tempMd.renderer.rules.fence = function (tokens, idx) {
      const token = tokens[idx];
      const lang = token.params || ''; // 检查是否是自定义语言标识
      const embedLang = lang.trim();

      if (embedLang.startsWith(EMBED_LANGUAGE_PREFIX)) {
        const embed = parseEmbed(embedLang, token.content);

        if (embed && embed.suffix === CHART_EMBED_SUFFIX) {
          return pushBlock({
            kind: 'chart',
            data: embed.data,
          });
        } // 流式期间语言已确定是图表围栏，但 JSON 还没流完（parseEmbed 因半包返回 null）：
        // 先占位骨架，避免裸 JSON 代码块闪现。流式结束仍解析失败则照常回退成下方的普通代码块。

        if (isStreaming && embedLang === CHART_EMBED_LANGUAGE) {
          return pushBlock({
            kind: 'chartSkeleton',
          });
        }
      }

      const isCustomLang = renderCustomBlock && lang.startsWith('custom_block_');

      if (renderCustomBlock && isCustomLang) {
        // 为自定义块创建占位符
        return pushBlock({
          kind: 'custom',
          type: lang.replace('custom_block_', ''),
          content: token.content,
        });
      } // 使用 prism 进行语法高亮

      const grammar = languages[lang] || languages.javascript;
      const highlighted = highlight(token.content, grammar, lang);
      return `<pre><code class="${lang}">${highlighted}</code></pre>`;
    }; // 渲染 markdown

    const html = tempMd.render(markdown || '');
    return {
      html,
      blocks,
    };
  }, [markdown, renderCustomBlock, isStreaming]); // 将 HTML 和自定义组件组合成 React 元素

  // 占位块 → React 组件：图表交给 Agent 侧的 Chart 渲染器（未套 ChartSaveProvider，
  // 故按 chartSaveContext 的默认 canSave=false 不出现「保存」入口），其余仍交给调用方的 renderCustomBlock
  const renderBlock = block => {
    if (block.kind === 'chart') {
      return <Chart data={block.data} isStreaming={isStreaming} />;
    }

    if (block.kind === 'chartSkeleton') {
      return <ChartSkeleton />;
    }

    return renderCustomBlock({
      type: block.type,
      content: block.content,
    });
  };

  const renderContent = () => {
    const { html, blocks } = content;

    if (blocks.length === 0) {
      // 没有自定义块，直接返回 HTML
      return (
        <div
          dangerouslySetInnerHTML={{
            __html: html,
          }}
        />
      );
    } // 有自定义块，需要拆分 HTML 并插入 React 组件

    const parts = [];
    let lastIndex = 0;
    blocks.forEach((block, index) => {
      const placeholder = `<div data-custom-block="${block.id}"></div>`;
      const placeholderIndex = html.indexOf(placeholder, lastIndex);

      if (placeholderIndex !== -1) {
        // 添加占位符之前的 HTML
        if (placeholderIndex > lastIndex) {
          parts.push(
            <div
              key={`html-${index}`}
              dangerouslySetInnerHTML={{
                __html: html.substring(lastIndex, placeholderIndex),
              }}
            />,
          );
        } // 添加自定义组件

        parts.push(<div key={`custom-${index}`}>{renderBlock(block)}</div>);
        lastIndex = placeholderIndex + placeholder.length;
      }
    }); // 添加剩余的 HTML

    if (lastIndex < html.length) {
      parts.push(
        <div
          key="html-last"
          dangerouslySetInnerHTML={{
            __html: html.substring(lastIndex),
          }}
        />,
      );
    }

    return <>{parts}</>;
  };

  const handleMarkdownClick = e => {
    let linkTarget = e.target.closest('a');
    const urlObj = linkTarget && linkTarget.href && new URL(linkTarget.href);

    if (urlObj && urlObj.pathname.startsWith('/md_tag_record/')) {
      e.preventDefault();
      e.stopPropagation();
      if (!get(window.md, 'global.Account.accountId')) return;
      const [, worksheetId, recordId] = urlObj.pathname.split('/').slice(1);
      const isMobile = browserIsMobile();

      if (isMobile) {
        setMobileRowInfo({
          recordId,
          worksheetId,
        });
      } else {
        openRecordInfo({
          appId,
          isCharge,
          worksheetId: worksheetId,
          recordId: recordId,
          // 聊天正文里的记录链接没有列表上下文，记录被删或已移出视图时保持弹层并展示异常态，
          // 不要像列表打开那样直接关掉，否则用户点开后弹层会凭空消失
          disableAutoClose: true,
        });
      }

      return;
    }

    if (linkTarget) {
      window.open(linkTarget.href);
      e.preventDefault();
      e.stopPropagation();
    }
  };

  return (
    <MarkdownWithCSS
      className={cx(className, {
        isMobile: browserIsMobile(),
      })}
      style={style}
      onClick={handleMarkdownClick}
    >
      {recordInfoHolder}
      {renderContent()}

      {!!recordId && (
        <Suspense fallback={null}>
          <LoadableMobileRecordInfoWrap
            className="full"
            visible={!!recordId}
            appId={appId}
            isCharge={isCharge}
            worksheetId={worksheetId}
            rowId={recordId}
            updateMobileInfo={data => setMobileRowInfo(data)}
          />
        </Suspense>
      )}
    </MarkdownWithCSS>
  );
}
