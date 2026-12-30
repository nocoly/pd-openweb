import React, { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import AntdSearchBar from 'antd-mobile/es/components/search-bar';
import cx from 'classnames';
import debounce from 'lodash/debounce';
import PropTypes from 'prop-types';
import Icon from '../../components/Icon';
import './index.less';

const SearchBar = forwardRef((props, ref) => {
  const {
    value,
    defaultValue = '',
    onChange,
    onSearch,
    searchMode = 'realtime',
    debounceWait = 600,
    disabled = false,
    placeholder = _l('搜索'),
    searchIcon,
    className,
    onCompositionStart,
    onCompositionEnd,
    onCancel,
    ...restProps
  } = props;
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
  const keywords = value === undefined ? uncontrolledValue : value;
  const searchRef = useRef(null);
  const composingRef = useRef(false);
  const onSearchRef = useRef(onSearch);

  useLayoutEffect(() => {
    onSearchRef.current = onSearch;
  }, [onSearch]);

  const debouncedSearch = useMemo(
    () => debounce(nextValue => onSearchRef.current?.(nextValue), debounceWait),
    [debounceWait],
  );

  useEffect(() => {
    debouncedSearch.cancel();
    return () => debouncedSearch.cancel();
  }, [debouncedSearch, disabled, searchMode]);

  useImperativeHandle(
    ref,
    () => ({
      keywords,
      focus: () => searchRef.current?.focus(),
      blur: () => searchRef.current?.blur(),
      clear: () => searchRef.current?.clear(),
      get nativeElement() {
        return searchRef.current?.nativeElement || null;
      },
    }),
    [keywords],
  );

  const scheduleSearch = nextValue => {
    if (!disabled && searchMode === 'realtime' && !composingRef.current) {
      debouncedSearch(nextValue);
    }
  };

  const handleSearch = nextValue => {
    debouncedSearch.cancel();
    if (!disabled && !composingRef.current) {
      onSearchRef.current?.(nextValue);
    }
  };

  return (
    <div className="mdMobileSearchBar">
      <AntdSearchBar
        {...restProps}
        ref={searchRef}
        className={cx('mdMobileSearchBar-control', className)}
        value={keywords}
        placeholder={placeholder}
        searchIcon={searchIcon === undefined ? searchMode === 'manual' ? null : <Icon icon="h5_search" /> : searchIcon}
        onChange={nextValue => {
          if (value === undefined) setUncontrolledValue(nextValue);
          onChange?.(nextValue);
          scheduleSearch(nextValue);
        }}
        onSearch={handleSearch}
        onCompositionStart={event => {
          composingRef.current = true;
          debouncedSearch.cancel();
          onCompositionStart?.(event);
        }}
        onCompositionEnd={event => {
          composingRef.current = false;
          scheduleSearch(event.currentTarget.value);
          onCompositionEnd?.(event);
        }}
        onCancel={() => {
          debouncedSearch.cancel();
          onCancel?.();
        }}
      />
      {searchMode === 'manual' && (
        <button
          type="button"
          className="mdMobileSearchBar-submit"
          aria-label={_l('搜索')}
          disabled={disabled}
          onMouseDown={event => event.preventDefault()}
          onClick={() => handleSearch(keywords)}
        >
          <Icon icon="h5_search" />
        </button>
      )}
    </div>
  );
});

SearchBar.propTypes = {
  value: PropTypes.string,
  defaultValue: PropTypes.string,
  onChange: PropTypes.func,
  onSearch: PropTypes.func,
  searchMode: PropTypes.oneOf(['realtime', 'manual']),
  debounceWait: PropTypes.number,
  disabled: PropTypes.bool,
  placeholder: PropTypes.string,
  searchIcon: PropTypes.node,
  className: PropTypes.string,
  onCompositionStart: PropTypes.func,
  onCompositionEnd: PropTypes.func,
  onCancel: PropTypes.func,
};

export default SearchBar;
