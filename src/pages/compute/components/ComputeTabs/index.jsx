import styled from 'styled-components';
import { Tabs } from 'ming-ui/antd-components';

const ComputeTabs = styled(Tabs)`
  > .hap-tabs-nav [role='tab'][aria-selected='true'] {
    font-weight: bold;
  }
`;

export default ComputeTabs;
