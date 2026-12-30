import styled from 'styled-components';
import { Flex } from 'ming-ui/antd-components';

export const LogoWrap = styled.div`
  width: 52px;
  height: 52px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 13px;
  border-radius: 13px;
  overflow: hidden;
  background: var(--color-primary-transparent-light);
  color: var(--color-primary);
  font-size: 32px;

  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
`;

export const ConsentWrap = styled(Flex)`
  min-height: 100vh;
  min-height: 100dvh;
  width: 100%;
  padding: 16px 24px 32px;
  box-sizing: border-box;
  background: var(--color-background-secondary);
  color: var(--color-text-primary);

  @media (max-width: 560px) {
    justify-content: flex-start;
    background: var(--color-background-primary);
    padding: 0 0 calc(136px + env(safe-area-inset-bottom, 0px));
  }
`;

export const ConsentCard = styled(Flex)`
  width: 640px;
  max-width: 100%;
  height: min(680px, calc(100vh - 48px));
  height: min(680px, calc(100dvh - 48px));
  min-height: 420px;
  flex-shrink: 0;
  overflow: hidden;
  border: 1px solid var(--color-border-secondary);
  border-radius: 14px;
  background: var(--color-background-card);
  box-shadow: var(--shadow-sm);
  box-sizing: border-box;

  button {
    font: inherit;
    cursor: pointer;
  }

  .scopeToggle:focus-visible,
  .expandAll:focus-visible,
  .permissionList:focus-visible {
    outline: 2px solid var(--color-primary-focus);
    outline-offset: -2px;
  }

  .consentHeader {
    padding: 20px 32px 12px;
    text-align: center;
    flex-shrink: 0;
    overflow-wrap: anywhere;

    h1 {
      margin: 0;
      font-size: 21px;
      line-height: 1.45;
      font-weight: 600;
    }

    p {
      margin: 7px 0 0;
      color: var(--color-text-secondary);
      font-size: 13px;
      line-height: 1.6;
    }

    strong {
      color: var(--color-text-primary);
    }
  }

  .permissionSection {
    padding: 0 32px;
    flex: 1;
    min-height: 0;
    overflow: hidden;
  }

  .permissionToolbar {
    padding-block-end: 11px;
    flex-shrink: 0;
    font-size: 12px;
    color: var(--color-text-secondary);
  }

  .expandAll {
    padding: 2px 0;
    border: 0;
    background: transparent;
    color: var(--color-primary);
    white-space: nowrap;
  }

  .permissionList {
    min-height: 0;
    flex: 1;
    overflow-y: auto;
    overscroll-behavior: contain;
    border-top: 1px solid var(--color-border-secondary);
    scrollbar-width: thin;
  }

  .permissionGroup {
    border-bottom: 1px solid var(--color-border-secondary);
  }

  .scopeToggle {
    --scope-gap: 11px;
    display: block;
    width: 100%;
    padding: 13px 1px;
    border: 0;
    text-align: start;
    background: transparent;
    color: var(--color-text-primary);

    &:hover {
      background: var(--color-background-hover);
    }
  }

  .scopeIcon {
    width: 32px;
    height: 32px;
    align-self: center;
    flex-shrink: 0;
    border-radius: 8px;
    font-size: 18px;
  }

  .scopeText {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .scopeName,
  .scopeSummary {
    display: block;
  }

  .scopeName {
    font-size: 13px;
    font-weight: 600;
    line-height: 1.5;
  }

  .scopeSummary {
    padding-block-start: 2px;
    font-size: 11px;
    line-height: 1.55;
    color: var(--color-text-tertiary);
  }

  .scopeCount {
    font-size: 12px;
    line-height: 19.5px;
    white-space: nowrap;
    color: var(--color-text-secondary);
  }

  .scopeArrow {
    font-size: 14px;
    line-height: 19.5px;
    color: var(--color-text-tertiary);
  }

  .expanded .scopeArrow {
    transform: rotate(180deg);
  }

  .scopeDetails {
    list-style: none;
    margin: 0;
    padding: 12px 23px 16px 43px;
    font-size: 12px;
    line-height: 1.55;
    color: var(--color-text-secondary);
    overflow-wrap: anywhere;

    &[hidden] {
      display: none;
    }

    .Icon {
      padding-block-start: 2px;
      color: var(--color-text-tertiary);
    }
  }

  .consentFooter {
    padding: 16px 32px 20px;
    flex-shrink: 0;
    background: var(--color-background-card);
  }

  .consentActions {
    button {
      min-width: 0;
      width: 100%;
      height: 40px;
      flex-shrink: 0;
      border-radius: 7px;
      font-size: 13px;
      font-weight: 500;
    }
  }

  @media (max-width: 560px) {
    height: auto;
    min-height: 0;
    overflow: visible;
    border: 0;
    border-radius: 0;
    box-shadow: none;

    ${LogoWrap} {
      width: 48px;
      height: 48px;
    }

    .consentHeader {
      padding: 24px 20px 18px;

      h1 {
        font-size: 19px;
      }

      p {
        font-size: 12px;
        margin-block-end: 18px;
      }
    }

    .permissionSection {
      flex: none;
      min-height: 0;
      padding-inline: 20px;
      overflow: visible;
    }

    .permissionList {
      max-height: none;
      overflow: visible;
    }

    .scopeToggle {
      --scope-gap: 9px;
      padding: 14px 0;
    }

    .scopeIcon {
      width: 30px;
      height: 30px;
    }

    .scopeDetails {
      padding-inline: 39px 8px;
    }

    .consentFooter {
      padding: 0;
    }

    .consentActions {
      position: fixed;
      z-index: 1;
      inset: auto 0 0;
      padding: 12px max(20px, calc(50vw - 300px)) calc(12px + env(safe-area-inset-bottom, 0px));
      background: var(--color-background-card);

      button {
        height: 44px;
      }
    }

    .permissionGroup:last-child {
      border-bottom: 0;
    }
  }
`;

export const ResultWrap = styled(Flex)`
  min-height: 100vh;
  min-height: 100dvh;
  padding: 24px;
  box-sizing: border-box;
  background: var(--color-background-secondary);
  color: var(--color-text-primary);

  @media (max-width: 560px) {
    padding: 20px;
    background: var(--color-background-primary);
  }
`;

export const ResultCard = styled(Flex)`
  width: 400px;
  max-width: 100%;
  overflow: hidden;
  border: 1px solid var(--color-border-secondary);
  border-radius: 14px;
  background: var(--color-background-card);
  box-shadow: var(--shadow-sm);

  .resultApp {
    padding: 21px 28px;
    border-bottom: 1px solid var(--color-border-secondary);
    font-size: 13px;
    font-weight: 600;
    overflow-wrap: anywhere;

    img {
      width: 38px;
      height: 38px;
      flex-shrink: 0;
      border-radius: 10px;
      object-fit: contain;
    }
  }

  .resultContent {
    padding: 36px 30px 30px;
    text-align: center;

    h1 {
      margin: 20px 0 8px;
      font-size: 21px;
      line-height: 1.5;
      font-weight: 600;
      color: var(--color-text-primary);
    }

    p {
      margin: 0;
      color: var(--color-text-secondary);
      font-size: 14px;
      line-height: 1.9;
      overflow-wrap: anywhere;
    }
  }

  .stateOrb {
    width: 80px;
    height: 80px;
    border-radius: 50%;
    font-size: 38px;
    color: var(--color-text-tertiary);
    background: var(--color-background-tertiary);

    &.loading {
      color: var(--color-primary);
      background: var(--color-primary-transparent-light);
    }
    &.success {
      color: var(--color-success);
      background: var(--color-success-bg);
    }
    &.error {
      color: var(--color-error);
      background: var(--color-error-bg);
    }
    &.warning {
      color: var(--color-warning);
      background: var(--color-warning-bg);
    }
  }

  &.unidentified {
    .resultContent {
      padding: 58px 32px 42px;
    }
    .stateOrb {
      width: 88px;
      height: 88px;
    }
  }

  @media (max-width: 560px) {
    box-shadow: none;
    .resultContent {
      padding: 32px 20px;
      p {
        font-size: 12px;
      }
    }
  }
`;
