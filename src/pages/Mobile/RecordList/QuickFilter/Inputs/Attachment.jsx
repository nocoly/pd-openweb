import React from 'react';
import { func, number, shape } from 'prop-types';
import { FILTER_CONDITION_TYPE } from 'src/utils/domain/worksheet/filterConstants';
import { Option } from './Options';

export default function Attachment({ control, filterType, onChange = () => {} }) {
  return (
    <div className="controlWrapper">
      <div className="Font14 bold mBottom15 controlName">{control.controlName}</div>
      <div>
        {[
          { text: _l('为空'), value: FILTER_CONDITION_TYPE.ISNULL },
          { text: _l('不为空'), value: FILTER_CONDITION_TYPE.HASVALUE },
        ].map(item => {
          const checked = filterType === item.value;
          return (
            <Option
              key={item.value}
              className={checked ? 'checked' : ''}
              onClick={() => onChange({ filterType: checked ? 0 : item.value, values: [] })}
            >
              {item.text}
            </Option>
          );
        })}
      </div>
    </div>
  );
}

Attachment.propTypes = {
  control: shape({}),
  filterType: number,
  onChange: func,
};
