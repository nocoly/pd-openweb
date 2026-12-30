import styled from 'styled-components';

const Wrapper = styled.div(
  ({ $minHeight, $maxWidth, $maxHeight, $width }) => `
  --ck-color-button-default-hover-background: rgba(0, 0, 0, 0.1);
  --ck-color-button-on-background: rgba(0, 0, 0, 0.1);
  --ck-color-button-on-hover-background: rgba(0, 0, 0, 0.1);
  [data-theme='dark'] & {
    --ck-color-button-default-hover-background: rgba(255, 255, 255, 0.5);
    --ck-color-button-on-background: rgba(255, 255, 255, 0.5);
    --ck-color-button-on-hover-background: rgba(255, 255, 255, 0.5);
    --ck-color-base-text: var(--color-text-primary);
  }
  .ck {
    &.ckByHtml {
      .ck-content table td, .ck-content table th {
        min-width: 2em;
        padding: 0.4em;
        border: 1px solid var(--color-text-disabled);
      }
    }
    .ck-sticky-panel {
      display: none;
    }
    &.ck-toolbar,
    &.ck-button {
      min-height: 28px !important;
      .ck-icon{
        font-size: 10px;
        color: var(--color-text-title);
      }
    }
    &.ck-toolbar-dropdown>.ck-dropdown__panel{
      max-width: ${$maxWidth || $width}px ;
    }
    .ck-toolbar__items {
      height: 100% !important;
    }
    &.ck-editor__top {
      .ck-sticky-panel .ck-sticky-panel__content{
        border: none;
      }
      .ck-toolbar_grouping {
        background: var(--color-background-secondary) !important;
        border: 1px solid var(--color-border-primary) !important;
        height: 36px !important;
      }
      .ck-dropdown__panel {
        .ck-list {
          margin-left: 0;
        }
      }
      .ck-dropdown__panel.ck-dropdown__panel_sw {
        background: var(--color-background-primary) !important;
        border: 1px solid var(--color-border-secondary) !important;
        box-shadow: 0px 3px 6px 0px rgba(0, 0, 0, 0.16) !important;
      }
      .ck-dropdown__panel.ck-dropdown__panel_ne,
      .ck.ck-dropdown .ck-dropdown__panel.ck-dropdown__panel_se{
        max-height: 300px ;
        overflow-y: auto;
      }
    }
    .ck-content {
      min-height: ${$minHeight || 90}px !important;
      max-height: ${$maxHeight ? `${$maxHeight}px` : 'initial'} ;
      border: 1px solid var(--color-background-secondary) !important;
      font-size: 13px !important;
      background: var(--color-background-secondary) !important;
      border-radius: 3px !important;
      box-shadow: none !important;
      padding: 0 7.8px;
      > :first-child {
        margin-top: 11.7px;
      }
      > :last-child {
        margin-bottom: 11.7px;
      }
      &.ck-focused {
        background: var(--color-background-primary) !important;
        border: 1px solid var(--color-primary) !important;
      }
      h1 {
        font-size: 2em;
      }
      h2 {
        font-size: 1.5em;
      }
      h3 {
        font-size: 1.17em;
      }
    }
  }
  .ck-source-editing-area {
    min-height: ${$minHeight || 90}px;
    max-height: ${$maxHeight ? `${$maxHeight}px` : 'initial'};

    textarea {
      inset: 0;
      overflow: auto;
    }
  }
  &.clickInit {
    cursor: text;
  }
  &.disabled {
    .ck-content {
      background: var(--color-background-primary) !important;
      border: 0px !important;
      &.ck-focused {
        background: var(--color-background-primary) !important;
        border: 1px solid var(--color-white) !important;
      }
    }
    .ck.ck-editor__editable.ck-blurred .ck-widget.ck-widget_selected, .ck.ck-editor__editable.ck-blurred .ck-widget.ck-widget_selected:hover{
      outline: none !important;
    }
  }
  &.mdEditorContent{
    .ck {
      .ck-content {
        border: none !important;
        background: var(--color-background-primary) !important;
        border-radius: none !important;
        box-shadow: none !important;
        &.ck-focused {
          background: var(--color-background-primary) !important;
          border: none !important;
        }
      }
    }
  }
  &.showTool{
    .ck-sticky-panel {
      display: block;
      .ck-toolbar{
        background: var(--color-background-secondary);
        border: 1px solid var(--color-border-secondary) !important;
        border-left:0;
        border-right:0;
      }
    }
  }
  &.editorNull{
    min-height: ${$minHeight || 90}px ;
    background: var(--color-background-primary);
    border-radius: 2px;
    padding: 10px;
    color: var(--color-text-disabled);
    border: 1px solid var(--color-border-primary);
    overflow: hidden;
  }
  &.remarkControl{
    .ck .ck-content {
      max-height: 600px !important;
      border: 0 !important;
      background: none !important;
      padding: 0 !important;
      min-height: auto !important;
    }
  }
`,
);

export default Wrapper;
