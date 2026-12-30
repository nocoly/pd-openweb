import React, { useEffect, useState } from 'react';
import { Icon } from 'ming-ui';
import { Input, Select } from 'ming-ui/antd-components';

export const KeywordInput = ({ placeholder, ...props }) => (
  <Input
    style={{ width: 240 }}
    aria-label={placeholder}
    placeholder={placeholder}
    prefix={<Icon icon="search" className="textTertiary" />}
    allowClear
    {...props}
  />
);

export const KeywordFilter = ({ keyword = '', onFilter, ...inputProps }) => {
  const [draft, setDraft] = useState(keyword);
  const [composing, setComposing] = useState(false);

  useEffect(() => {
    const value = draft.trim();
    if (composing || value === keyword) return;
    const timer = setTimeout(() => onFilter({ keyword: value }), 300);
    return () => clearTimeout(timer);
  }, [draft, composing, keyword, onFilter]);

  return (
    <KeywordInput
      {...inputProps}
      value={draft}
      onChange={event => setDraft(event.target.value)}
      onCompositionStart={() => setComposing(true)}
      onCompositionEnd={event => {
        setDraft(event.currentTarget.value);
        setComposing(false);
      }}
    />
  );
};

export const CreatorFilter = ({ options, value, onChange }) => (
  <Select
    style={{ width: 180 }}
    aria-label={_l('创建人')}
    placeholder={_l('全部创建人')}
    allowClear
    showSearch={{ optionFilterProp: 'label' }}
    value={value || undefined}
    options={options}
    onChange={onChange}
  />
);
