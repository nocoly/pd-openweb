import styled from 'styled-components';
import { ConfigContent } from '../components/ConfigLayout';

export default styled(ConfigContent)`
  .configForm {
    flex: 1;
    min-height: 0;
    overflow-y: auto;

    .authUrl,
    input[readonly],
    textarea[readonly] {
      background-color: var(--color-background-secondary);
    }

    input[readonly],
    textarea[readonly] {
      border-color: var(--color-border-primary);
      box-shadow: none;
    }
  }
  .hap-form-item-label > label {
    font-weight: 700;
  }
  .inlineAction {
    align-self: flex-start;
    height: auto;
    padding: 0;
  }
`;
