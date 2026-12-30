import styled from 'styled-components';

export const Gallery = styled.div`
  height: 100%;
  overflow: auto;
  color: var(--color-text-primary);
  background: var(--color-background-secondary);

  .contentWidth {
    box-sizing: border-box;
    width: 100%;
    max-width: 1440px;
    margin-inline: auto;
    padding-inline: clamp(20px, 4vw, 64px);
  }
  header {
    background: var(--color-background-card);
    border-bottom: 1px solid var(--color-border-secondary);
  }
  .masthead {
    min-height: 64px;
    font-size: 14px;
  }
  .masthead strong {
    font-size: 18px;
    letter-spacing: 0.02em;
  }
  .brandIcon {
    display: inline-grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: 9px;
    color: var(--color-text-inverse);
    background: var(--color-primary);
    font-size: 21px;
  }
  .brandDivider {
    height: 14px;
    border-inline-start: 1px solid var(--color-border-primary);
  }
  .version,
  .caption code,
  .count {
    font-family: ui-monospace, monospace;
    font-variant-numeric: tabular-nums;
  }
  .version,
  .caption code {
    color: var(--color-text-secondary);
    font-size: 12px;
  }
  .catalog {
    padding-block: clamp(28px, 4vw, 56px) 56px;
  }
  h1,
  h2,
  p {
    margin: 0;
  }
  h1 {
    color: var(--color-text-primary);
    font-size: clamp(28px, 3vw, 40px);
    line-height: 1.25;
    font-weight: 650;
  }
  p {
    line-height: 1.6;
    color: var(--color-text-secondary);
    font-size: 14px;
  }
  .search {
    width: 264px;
    max-width: 100%;
  }
  .search .Icon,
  .count {
    opacity: 0.75;
  }
  .count {
    font-size: 11px;
  }
  .filters {
    border-bottom: 1px solid var(--color-border-secondary);
    padding-block-end: 18px;
  }
  article {
    overflow: hidden;
    background: var(--color-background-card);
    border: 1px solid var(--color-border-secondary);
    border-radius: 12px;
  }
  .preview {
    box-sizing: border-box;
    min-height: 158px;
    padding: 18px;
  }
  .sampleField {
    width: 244px;
    max-width: 100%;
  }
  .caption {
    padding: 16px 20px;
    border-top: 1px solid var(--color-border-secondary);
  }
  .caption h2 {
    color: var(--color-text-primary);
    font-size: 16px;
    font-weight: 600;
    line-height: 1.5;
  }
  @media (max-width: 600px) {
    .search {
      width: 100%;
    }
    .preview {
      min-height: 136px;
    }
  }
`;
