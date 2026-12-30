import React from 'react';
import { func, number } from 'prop-types';
import styled from 'styled-components';
import { Button } from 'ming-ui/antd-components';
import { FILTER_CONDITION_TYPE } from 'src/utils/domain/worksheet/filterConstants';

const Con = styled.div`
  display: flex;
  flex-wrap: wrap;
`;

const BUTTON_STYLE = {
  '--hap-control-height-sm': '28px',
  '--hap-button-padding-inline-sm': '12px',
};

export default function Attachment({ filterType, onChange = () => {} }) {
  return (
    <Con>
      {[
        { text: _l('为空'), value: FILTER_CONDITION_TYPE.ISNULL },
        { text: _l('不为空'), value: FILTER_CONDITION_TYPE.HASVALUE },
      ].map(item => {
        const checked = filterType === item.value;
        return (
          <Button
            className="mTop2 mRight6 mBottom2 Normal"
            color={checked ? 'primary' : 'default'}
            variant={checked ? 'solid' : 'outlined'}
            shape="round"
            size="small"
            style={BUTTON_STYLE}
            key={item.value}
            aria-pressed={checked}
            onClick={() => onChange({ filterType: checked ? 0 : item.value, values: [] })}
          >
            {item.text}
          </Button>
        );
      })}
    </Con>
  );
}

Attachment.propTypes = {
  filterType: number,
  onChange: func,
};
