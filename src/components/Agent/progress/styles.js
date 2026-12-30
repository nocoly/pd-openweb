// 执行中与等待用户操作共用同一套文字颜色、流光及减少动态效果设置。
import styled, { keyframes } from 'styled-components';
import { colors } from '../ui/tokens';

const shimmer = keyframes`from { background-position: 200% 0; } to { background-position: -200% 0; }`;
export const ProgressText = styled.span`
  overflow-wrap: anywhere;
  &[data-running='true'] {
    background: linear-gradient(
      100deg,
      ${colors.textMuted} 35%,
      ${colors.textSubtle} 48%,
      ${colors.text} 52%,
      ${colors.textMuted} 65%
    );
    background-size: 200% 100%;
    background-clip: text;
    -webkit-background-clip: text;
    color: transparent;
    animation: ${shimmer} 2s linear infinite;
  }
  @media (prefers-reduced-motion: reduce) {
    &[data-running='true'] {
      animation: none;
      color: ${colors.textMuted};
    }
  }
`;
