import React from 'react';
import styled from 'styled-components';
import { Icon } from 'ming-ui';
import { Button } from 'ming-ui/antd-components';
import { copyTextToClipboard } from 'src/utils/platform/browser/clipboard';

const IconButton = styled(Button)`
  flex-shrink: 0;

  /* 表格行和文字按钮使用同一悬浮底色，叠一层主题前景色以区分按钮。 */
  &:hover::after,
  &:focus-visible::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    background: var(--color-text-primary);
    opacity: 0.04;
    pointer-events: none;
  }
`;

const CopyButton = ({ text, label, className }) => (
  <IconButton
    className={className}
    type="text"
    size="small"
    aria-label={label}
    title={label}
    icon={<Icon icon="content_copy" />}
    onClick={async () => {
      if (await copyTextToClipboard(text)) alert(_l('已复制'));
      else alert(_l('复制失败，请重试'), 2);
    }}
  />
);

export default CopyButton;
