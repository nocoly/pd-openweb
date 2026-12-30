import React from 'react';
import styled, { keyframes } from 'styled-components';
import { Icon } from 'ming-ui';
import { Button } from 'ming-ui/antd-components';

const recommendationPulse = keyframes`
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.45; transform: scale(0.85); }
`;
export const RECOMMEND_LOADING = { icon: <Icon icon="auto_awesome" className="recommendLoadingIcon" /> };
export const RECOMMEND_LOADING_STYLE = {
  opacity: 1,
  color: 'var(--color-mingo)',
  background: 'var(--color-mingo-transparent)',
  cursor: 'wait',
};

export const Wrap = styled.div`
  min-width: 0;
  width: 100%;
  position: relative;
  .creationAttachmentButton {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    padding: 6px;
    border: 0;
    border-radius: 8px;
    background: transparent;
    color: var(--color-text-secondary);
    cursor: pointer;
    &:not(:disabled):hover {
      background: var(--color-background-hover);
    }
    &:disabled {
      cursor: wait;
    }
  }

  .creationPrompt {
    --color-mingo: inherit;
    min-height: ${({ $expanded }) => ($expanded ? 231 : 120)}px;
    border: ${({ $compact }) => ($compact ? 1 : 2)}px solid transparent;
    border-radius: ${({ $compact }) => ($compact ? 8 : 12)}px;
    background:
      linear-gradient(var(--color-background-card), var(--color-background-card)) padding-box,
      linear-gradient(
          ${({ $expanded, $inline, $compact }) =>
            $expanded ? '98.32deg' : $compact ? '105.72deg' : $inline ? '90deg' : '102.86deg'},
          var(--color-mingo-accent),
          var(--color-mingo)
        )
        border-box;
    box-shadow: ${({ $inline }) => ($inline ? 'none' : '0 4px 6px rgb(0 0 0 / 10%), 0 8px 16px rgb(0 0 0 / 12%)')};
    transition: none;
    &:hover,
    &.focused,
    &.disabled {
      border-color: transparent;
    }
    &.disabled {
      background-color: var(--color-background-card);
      .mentionEditor {
        background-color: transparent;
      }
    }
    .mentionInputWrap {
      flex: 1;
      min-height: 0;
    }
    .mentionEditor {
      min-height: ${({ $expanded, $compact }) => ($expanded ? 181 : $compact ? 70 : 68)}px;
      padding: 16px 15px 8px;
      font-size: 14px;
      line-height: 22px;
      background: transparent;
      &[data-empty='true']::before {
        top: 16px;
        left: 15px;
        line-height: 22px;
      }
    }
    .promptInputFooter {
      height: 48px;
      padding-block: 2px 0;
      padding-inline: 9px 15px;
      > div {
        gap: 16px;
      }
      .footerStart {
        gap: 5px;
      }
    }
    .promptInputActions {
      gap: 16px;
    }
    .sendButton {
      width: 32px;
      height: 32px;
      border-radius: 8px !important;
      &.disabled {
        opacity: 0.12;
      }
    }
    .promptVoiceButton {
      color: var(--color-text-secondary);
    }
  }
  &[aria-busy='true'] {
    .creationAttachments {
      pointer-events: none;
    }
  }
`;

export const Trigger = styled(Button)`
  --creation-gradient: linear-gradient(100deg, var(--color-mingo-accent), var(--color-mingo) 75%);
  flex: none;
  width: ${({ $stretch, $iconOnly }) => ($iconOnly ? '36px' : $stretch ? '100%' : 'auto')};
  min-width: ${({ $stretch, $iconOnly }) => ($iconOnly || $stretch ? 'auto' : '96px')};
  height: 36px;
  padding: 0 12px;
  gap: 6px;
  border: 1px solid transparent;
  && {
    border-radius: 18px;
  }
  background:
    linear-gradient(var(--color-background-card), var(--color-background-card)) padding-box,
    var(--creation-gradient) border-box;
  box-shadow: none;
  font-size: 12px;
  color: var(--color-mingo);
  .Icon {
    font-size: 16px;
    background: var(--creation-gradient);
    background-clip: text;
    -webkit-text-fill-color: transparent;
  }
  &&&:not(:disabled):hover,
  &&&:not(:disabled):active {
    border-color: transparent;
    color: var(--color-mingo);
    background:
      linear-gradient(
          100deg,
          color-mix(in srgb, var(--color-mingo-accent) 12%, transparent),
          color-mix(in srgb, var(--color-mingo) 12%, transparent) 75%
        )
        padding-box,
      linear-gradient(var(--color-background-card), var(--color-background-card)) padding-box,
      var(--creation-gradient) border-box;
  }
  &:disabled {
    border-color: var(--color-border-tertiary);
    color: var(--color-text-disabled);
    background: var(--color-background-secondary);
    .Icon {
      background: none;
      -webkit-text-fill-color: currentColor;
    }
  }
  ${({ $iconOnly, $plainIcon }) =>
    $iconOnly &&
    `
    padding: 0;
    border: 0;
    background: ${$plainIcon ? 'transparent' : 'var(--color-background-secondary)'};
    &&&:not(:disabled):hover${$plainIcon ? ', &&&:not(:disabled):active' : ''} {
      background: ${$plainIcon ? 'transparent' : 'var(--color-background-hover)'};
      border: 0;
      box-shadow: none;
    }
    &:disabled { border: 0; }
  `}
`;

export const RecommendButton = styled(Button)`
  font-weight: 400;
  min-width: 0;
  height: 32px;
  padding: 0 8px;
  gap: 5px;
  border-radius: 6px;
  color: var(--color-text-primary);
  font-size: 12px;
  font-family: inherit;
  .Icon {
    color: var(--color-text-secondary);
    font-size: 16px;
  }
  &:not(:disabled):hover {
    color: var(--color-text-primary);
    background: var(--color-background-hover);
  }
  .recommendLoadingIcon {
    color: var(--color-mingo);
    animation: ${recommendationPulse} 1.4s ease-in-out infinite;
  }
  @media (prefers-reduced-motion: reduce) {
    .recommendLoadingIcon {
      animation: none;
    }
  }
`;
