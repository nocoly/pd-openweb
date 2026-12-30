import styled from 'styled-components';

const AppointFieldsWrap = styled.div`
  .controlname {
    width: 200px;
    &.isChild {
      margin-left: 24px;
      width: 176px;
    }
  }
  .actionListBox {
    width: 110px;
  }
  .valueDef {
    flex: 1;
    .inputDef {
      width: 100%;
      .optionsCon {
        border-radius: 4px;
        padding: 0 10px;
        border: 1px solid var(--color-border-tertiary);
        background: var(--color-background-primary);
        height: 36px;
        line-height: 36px;
        width: 100%;
        position: relative;
        .txt {
          display: block;
          width: 100%;
          line-height: 36px;
          height: 100%;
        }
      }
      .settingItemTitle {
        display: none;
      }
      & > div {
        margin-top: 0;
      }
      .defaultOptionsWrap {
        width: 215px;
      }
    }
  }
`;

export default AppointFieldsWrap;
