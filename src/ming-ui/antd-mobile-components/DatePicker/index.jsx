import React, { forwardRef, useCallback, useImperativeHandle, useMemo, useRef, useState } from 'react';
import DatePickerView from 'antd-mobile/es/components/date-picker-view';
import PickerView from 'antd-mobile/es/components/picker-view';
import PropTypes from 'prop-types';
import PopupWrapper from '../PopupWrapper';
import {
  getColumnTemplate,
  getDateFromTimePickerValue,
  getDateMinuteFilter,
  getDatePanelRange,
  getDateUnits,
  getInitialDate,
  getInitialTime,
  getTimeColumns,
  getTimePickerValue,
  getTimeUnits,
  isRangeInvalid,
  normalizeBoundary,
  normalizeMinuteStep,
  normalizePrecision,
} from './utils';
import './index.less';

const DEFAULT_MIN = new Date(1900, 0, 1, 0, 0, 0);
const DEFAULT_MAX = new Date(9999, 11, 31, 23, 59, 59, 999);

const getWeekdayText = date => [_l('日'), _l('一'), _l('二'), _l('三'), _l('四'), _l('五'), _l('六')][date.getDay()];

const getCaptions = units => {
  const captions = {
    year: _l('年'),
    month: _l('月'),
    day: _l('日/周'),
    hour: _l('时'),
    minute: _l('分'),
    second: _l('秒'),
  };

  return units.map(unit => captions[unit]);
};

const PickerCaptions = ({ captions, columnTemplate }) => (
  <div className="datePickerCaptions" style={{ gridTemplateColumns: columnTemplate }}>
    {captions.map((caption, index) => (
      <span key={`${caption}-${index}`} className="ellipsis">
        {caption}
      </span>
    ))}
  </div>
);

// 列结构统一由 mode、precision 和 minuteStep 描述，不向业务层暴露底层 Picker 的 dateConfig。
// 日期类模式交给 DatePickerView 处理大小月、闰年和日期联动；纯时间模式仅生成时、分、秒列。
const PickerPanel = forwardRef(({ mode, value, precision, minuteStep, min, max }, ref) => {
  const units = useMemo(() => (mode === 'time' ? getTimeUnits(precision) : getDateUnits(precision)), [mode, precision]);
  const [draftValue, setDraftValue] = useState(() =>
    mode === 'date'
      ? getInitialDate({ value, minuteStep, min, max })
      : getInitialTime({ value, precision, minuteStep, min, max, ignoreDate: mode === 'time' }),
  );
  const captions = getCaptions(units);
  const draftYear = draftValue.getFullYear();
  const datePanelRange = useMemo(() => getDatePanelRange(draftYear, min, max), [draftYear, min, max]);
  const columnTemplate = getColumnTemplate(units, mode);
  const timeValue = useMemo(
    () => (mode === 'time' ? getTimePickerValue(draftValue, units) : []),
    [draftValue, mode, units],
  );
  const timeColumns = useCallback(
    selected => getTimeColumns({ units, selected, date: draftValue, min, max, minuteStep }),
    [draftValue, max, min, minuteStep, units],
  );
  const minuteFilter = useMemo(() => {
    const filter = getDateMinuteFilter({ minuteStep, min, max });
    return filter ? { minute: filter } : undefined;
  }, [max, min, minuteStep]);
  const renderDateLabel = useCallback(
    (type, number) => {
      if (type === 'day') {
        // renderLabel 不提供当前年月，需要结合滚动中的草稿值计算每一天对应的星期。
        const date = new Date(draftValue.getFullYear(), draftValue.getMonth(), number);
        return `${String(number).padStart(2, '0')} ${getWeekdayText(date)}`;
      }

      return type === 'year' ? number : String(number).padStart(2, '0');
    },
    [draftValue],
  );

  // PopupWrapper 持有确认按钮，通过 ref 读取面板草稿值，滚动过程不会提前修改业务值。
  useImperativeHandle(
    ref,
    () => ({
      getValue: () =>
        mode === 'time'
          ? getInitialTime({ value: draftValue, precision, minuteStep, min, max, ignoreDate: true })
          : draftValue,
    }),
    [draftValue, max, min, minuteStep, mode, precision],
  );

  return (
    <>
      <PickerCaptions captions={captions} columnTemplate={columnTemplate} />
      <div className={`datePickerBody ${mode === 'time' ? 'timeMode' : 'dateMode'}`}>
        {mode === 'time' ? (
          <PickerView
            columns={timeColumns}
            value={timeValue}
            onChange={selected => setDraftValue(getDateFromTimePickerValue(selected, units, draftValue))}
          />
        ) : (
          <DatePickerView
            value={draftValue}
            precision={precision}
            min={datePanelRange.min}
            max={datePanelRange.max}
            filter={minuteFilter}
            renderLabel={renderDateLabel}
            onChange={setDraftValue}
          />
        )}
      </div>
    </>
  );
});

PickerPanel.displayName = 'PickerPanel';

export default function DatePicker(props) {
  const {
    visible,
    title = '',
    value,
    mode = 'datetime',
    precision: originalPrecision,
    minuteStep: originalMinuteStep = 1,
    min: originalMin,
    max: originalMax,
    disabled = false,
    clearDisabled,
    confirmText,
    onConfirm = () => {},
    onClear,
    onClose = () => {},
    bodyClassName,
    ...popupProps
  } = props;
  const panelRef = useRef(null);
  const defaultPrecision = mode === 'date' ? 'day' : mode === 'time' ? 'minute' : 'second';
  const precision = normalizePrecision(originalPrecision || defaultPrecision);
  const minuteStep = normalizeMinuteStep(originalMinuteStep);
  const min = useMemo(
    () => (originalMin ? normalizeBoundary(originalMin, precision, 'min') : mode === 'time' ? null : DEFAULT_MIN),
    [mode, originalMin, precision],
  );
  const max = useMemo(
    () => (originalMax ? normalizeBoundary(originalMax, precision, 'max') : mode === 'time' ? null : DEFAULT_MAX),
    [mode, originalMax, precision],
  );
  const rangeInvalid = isRangeInvalid({ min, max, ignoreDate: mode === 'time' });
  // 每次重新打开或输入条件变化时重建面板，避免保留上一次未确认的滚动值。
  const panelKey = `${visible}-${mode}-${precision}-${minuteStep}-${value || ''}-${min || ''}-${max || ''}`;

  return (
    <PopupWrapper
      {...popupProps}
      visible={visible}
      title={title}
      confirmText={confirmText || _l('确认')}
      confirmDisable={disabled || rangeInvalid}
      clearDisable={disabled || (clearDisabled === undefined ? !value : clearDisabled)}
      onClose={onClose}
      onClear={onClear}
      onConfirm={() => {
        if (!disabled && panelRef.current) onConfirm(panelRef.current.getValue());
      }}
      bodyClassName={`datePickerPopupBody ${bodyClassName || ''}`}
    >
      {visible && (
        <PickerPanel
          key={panelKey}
          ref={panelRef}
          mode={mode}
          value={value}
          precision={precision}
          minuteStep={minuteStep}
          min={min}
          max={max}
        />
      )}
    </PopupWrapper>
  );
}

DatePicker.propTypes = {
  visible: PropTypes.bool.isRequired,
  title: PropTypes.string,
  value: PropTypes.any,
  mode: PropTypes.oneOf(['date', 'datetime', 'time']),
  precision: PropTypes.oneOf(['year', 'month', 'day', 'hour', 'minute', 'second']),
  minuteStep: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  min: PropTypes.any,
  max: PropTypes.any,
  disabled: PropTypes.bool,
  clearDisabled: PropTypes.bool,
  confirmText: PropTypes.string,
  onConfirm: PropTypes.func,
  onClear: PropTypes.func,
  onClose: PropTypes.func,
  bodyClassName: PropTypes.string,
};
