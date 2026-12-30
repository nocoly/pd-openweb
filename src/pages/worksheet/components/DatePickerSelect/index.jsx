import React, { useRef, useState } from 'react';
import en_US from 'antd/es/date-picker/locale/en_US';
import moment from 'moment';
import { DatePicker, Dropdown } from 'ming-ui/antd-components';
import { getDateToEn } from 'src/utils/domain/control/date';

const CUSTOM_TIME_FORMAT = {
  hour: 'YYYY-MM-DD HH',
  minute: 'YYYY-MM-DD HH:mm',
  second: 'YYYY-MM-DD HH:mm:ss',
};
const CUSTOM_TIME_PICKER_FORMAT = {
  hour: 'HH',
  minute: 'HH:mm',
  second: 'HH:mm:ss',
};
const DEFAULT_DROPDOWN_WIDTH = 239;
const RANGE_PICKER_STYLES = {
  root: {
    pointerEvents: 'none',
    opacity: 0,
    position: 'absolute',
    bottom: 0,
    insetInlineStart: 0,
  },
};

const getDefaultOptions = (today = moment()) => [
  {
    label: _l('今天'),
    key: 'today',
    value: [today.clone().startOf('day').format(), today.clone().endOf('day').format()],
  },
  {
    label: _l('昨天'),
    key: 'yesterday',
    value: [
      today.clone().subtract(1, 'days').startOf('day').format(),
      today.clone().subtract(1, 'days').endOf('day').format(),
    ],
  },
  {
    label: _l('前天'),
    key: 'beforeYesterday',
    value: [
      today.clone().subtract(2, 'days').startOf('day').format(),
      today.clone().subtract(2, 'days').endOf('day').format(),
    ],
  },
  {
    label: _l('本周'),
    key: 'tswk',
    value: [today.clone().startOf('week').format(), today.clone().endOf('day').format()],
  },
  {
    label: _l('上周'),
    key: 'lswk',
    value: [
      today.clone().subtract(1, 'w').startOf('week').format(),
      today.clone().subtract(1, 'w').endOf('week').endOf('day').format(),
    ],
  },
  {
    label: _l('本月'),
    key: 'month',
    value: [today.clone().startOf('month').format(), today.clone().endOf('day').format()],
  },
  {
    label: _l('上月'),
    key: 'lastmonth',
    value: [
      today.clone().subtract(1, 'months').startOf('month').format(),
      today.clone().subtract(1, 'months').endOf('month').endOf('day').format(),
    ],
  },
  {
    label: _l('自定义'),
    key: 'custom',
    value: undefined,
  },
];

function getCustomRangeLabel(value, timeMode, dateFormat) {
  const format = CUSTOM_TIME_FORMAT[timeMode] || CUSTOM_TIME_FORMAT.minute;

  return value
    .map(time =>
      getDateToEn(
        dateFormat ? format.replace('YYYY-MM-DD', dateFormat.replace(/#EN#$/, '')) : format,
        time,
        dateFormat || '',
      ),
    )
    .join(' ~ ');
}

export default function DatePickSelect(props) {
  const {
    options,
    onChange,
    onOpenChange,
    open,
    selectedValue,
    timePicker = false,
    timeMode = 'minute',
    dateFormat,
    dropdownWidth = DEFAULT_DROPDOWN_WIDTH,
    preventOpenOnClear = false,
    align,
    children,
  } = props;
  const [innerOpen, setInnerOpen] = useState(false);
  const [panelVisible, setPanelVisible] = useState(false);
  const clearingRef = useRef(false);
  const dropdownOpen = open ?? innerOpen;
  const dateTimeFormat = CUSTOM_TIME_FORMAT[timeMode] || CUSTOM_TIME_FORMAT.minute;
  const timeFormat = CUSTOM_TIME_PICKER_FORMAT[timeMode] || CUSTOM_TIME_PICKER_FORMAT.minute;
  const dateOptions = options || getDefaultOptions();
  const dropdownMenuStyle = {
    width: dropdownWidth === 'trigger' ? undefined : dropdownWidth,
    minWidth: 0,
  };

  const updateOpen = (nextOpen, info) => {
    // 预设选项自行关闭菜单，自定义日期需要保留菜单内的日期面板。
    if (info?.source === 'menu') return;

    if (clearingRef.current) {
      clearingRef.current = false;
      if (nextOpen) return;
    }

    setInnerOpen(nextOpen);
    if (!nextOpen) {
      setPanelVisible(false);
    }

    onOpenChange?.(nextOpen);
  };

  const handleOptionChange = item => {
    updateOpen(false);
    onChange(item);
  };

  const handleCustomChange = (item, value) => {
    if (value && (value.length !== 2 || value.some(time => !time))) {
      return;
    }

    handleOptionChange({
      ...item,
      label: timePicker && value ? getCustomRangeLabel(value, timeMode, dateFormat) : item.label,
      value: value?.map(time => moment(time).format()),
    });
  };

  const menuItems = dateOptions.map(item => {
    if (item.key !== 'custom') {
      return {
        key: item.key,
        label: item.label,
        onClick: () => handleOptionChange(item),
      };
    }

    return {
      key: item.key,
      onClick: () => setPanelVisible(true),
      label: (
        <div>
          <span>{_l('自定义日期')}</span>
          <div onClick={event => event.stopPropagation()}>
            <DatePicker.RangePicker
              open={panelVisible}
              value={selectedValue}
              format={
                dateFormat
                  ? `${dateFormat.replace(/#EN#$/, '')}${timePicker ? ` ${timeFormat}` : ''}`
                  : timePicker
                    ? dateTimeFormat
                    : 'YYYY-MM-DD'
              }
              locale={dateFormat?.includes('#EN#') ? en_US : undefined}
              showTime={timePicker ? { format: timeFormat } : false}
              needConfirm={timePicker}
              placement="bottomRight"
              styles={RANGE_PICKER_STYLES}
              onOpenChange={nextOpen => {
                if (!nextOpen) {
                  setPanelVisible(false);
                }
              }}
              onChange={value => handleCustomChange(item, value)}
            />
          </div>
        </div>
      ),
    };
  });
  const trigger = preventOpenOnClear
    ? React.cloneElement(React.Children.only(children), {
        onMouseDown: event => {
          if (event.nativeEvent?._select_lazy) {
            clearingRef.current = true;
          }

          children.props.onMouseDown?.(event);
        },
      })
    : children;

  return (
    <Dropdown
      open={dropdownOpen}
      trigger={['click']}
      placement="bottomRight"
      align={align}
      onOpenChange={updateOpen}
      menu={{ items: menuItems, style: dropdownMenuStyle }}
    >
      {trigger}
    </Dropdown>
  );
}
