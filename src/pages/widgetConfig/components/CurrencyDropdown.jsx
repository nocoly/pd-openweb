import React, { useState } from 'react';
import _ from 'lodash';
import { Dropdown } from 'ming-ui/antd-components';
import { DropdownContentWrap, DropdownPlaceholder } from '../styled';

const CurrencyList = ({ currencyList, lang, onSelect }) => {
  const [searchValue, setSearchValue] = useState('');
  const filteredCurrencies = searchValue
    ? currencyList.filter(item => {
        const currencyName = _.get(item, ['currencyName', lang], '');

        return (
          currencyName.includes(searchValue) ||
          item.currencyCode.includes(searchValue.toLocaleUpperCase()) ||
          item.symbol.includes(searchValue)
        );
      })
    : currencyList;

  return (
    <DropdownContentWrap>
      <div className="searchWrap" onClick={event => event.stopPropagation()}>
        <i className="icon-search Font16 textSecondary" />
        <input
          autoFocus
          value={searchValue}
          placeholder={_l('搜索')}
          onChange={event => setSearchValue(event.target.value)}
        />
      </div>
      {filteredCurrencies.length ? (
        <div className="countryContent">
          {filteredCurrencies.map(item => (
            <div key={item.currencyCode} className="item justifyBetween" onClick={() => onSelect(item)}>
              {item.currencyCode}-{item.symbol}
              <span className="countryName overflow_ellipsis InlineBlock" style={{ maxWidth: '50%' }}>
                {_.get(item, ['currencyName', lang], '')}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="emptyText">{searchValue ? _l('暂无搜索结果') : _l('暂无可选项')}</div>
      )}
    </DropdownContentWrap>
  );
};

export default function CurrencyDropdown({
  currencyList = [],
  value,
  placeholder = _l('请选择'),
  allowClear = false,
  className,
  onChange,
}) {
  const [visible, setVisible] = useState(false);
  const lang = getCurrentLangCode();
  const currentCurrency = _.find(currencyList, item => item.currencyCode === value);

  return (
    <Dropdown
      trigger={['click']}
      open={visible}
      onOpenChange={setVisible}
      destroyOnHidden
      menu={{ items: [] }}
      popupRender={() => (
        <CurrencyList
          currencyList={currencyList}
          lang={lang}
          onSelect={item => {
            onChange(item);
            setVisible(false);
          }}
        />
      )}
    >
      <DropdownPlaceholder className={className} $cancelAble={allowClear && !!currentCurrency}>
        {currentCurrency ? (
          <div className="text overflow_ellipsis">
            {`${currentCurrency.currencyCode}-${currentCurrency.symbol}`}
            <span className="mLeft10">{_.get(currentCurrency, ['currencyName', lang], '')}</span>
          </div>
        ) : (
          <div className="placeholder">{placeholder}</div>
        )}
        {allowClear && (
          <i
            className="icon-cancel textTertiary Font14 clearIcon"
            onClick={event => {
              event.stopPropagation();
              onChange();
            }}
          />
        )}
        <i className="icon-arrow-down-border Font14 textTertiary arrowIcon" />
      </DropdownPlaceholder>
    </Dropdown>
  );
}
