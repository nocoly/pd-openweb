import React, { Component } from 'react';
import _ from 'lodash';
import PropTypes from 'prop-types';
import { getCheckAndOther } from 'src/utils/domain/control/value';
import OtherTextarea from './OtherTextarea';

const getOtherValue = value => (getCheckAndOther(value).otherValue || '').replace(/\r\n|\n/g, ' ');

const handleChange = (props, checkIds, value) => {
  const { onChange, changeValue = () => {} } = props;
  const newValues = checkIds.map(item => (item === 'other' && value ? `other:${value}` : item));
  onChange(JSON.stringify(newValues));
  changeValue(value);
};

/** 平铺单选、多选共用的“其他”输入框，输入后直接写入表单值。 */
export default class OtherInput extends Component {
  static propTypes = {
    advancedSetting: PropTypes.object,
    value: PropTypes.string,
    options: PropTypes.array,
    className: PropTypes.string,
    disabled: PropTypes.bool,
    fromFilter: PropTypes.bool,
    onChange: PropTypes.func.isRequired,
    changeValue: PropTypes.func,
  };

  static defaultProps = {
    advancedSetting: {},
    value: '',
    options: [],
    className: '',
    disabled: false,
    fromFilter: false,
    changeValue: () => {},
  };

  state = {
    currentValue: getOtherValue(this.props.value),
  };

  isOnComposition = false;

  debouncedOnChange = _.debounce((props, checkIds, value) => {
    handleChange(props, checkIds, value);
  }, 300);

  componentDidUpdate(prevProps) {
    if (prevProps.value !== this.props.value) {
      const currentValue = getOtherValue(this.props.value);

      if (currentValue !== this.state.currentValue) {
        this.setState({ currentValue });
      }
    }
  }

  componentWillUnmount() {
    this.debouncedOnChange.cancel();
  }

  render() {
    const { advancedSetting, value, options, className, disabled, fromFilter } = this.props;
    const { checkIds, otherValue } = getCheckAndOther(value);
    const noDelOptions = options.filter(item => !item.isDeleted);

    if (fromFilter || (disabled && !otherValue)) return null;
    if (!checkIds.includes('other') || !noDelOptions.find(item => item.key === 'other')) return null;

    return (
      <div className={`mTop10 ${className || ''}`}>
        <OtherTextarea
          disabled={disabled}
          className="customFormControlBox customFormTextarea controlMinHeight escclose customFormFocusControl"
          placeholder={advancedSetting.otherhint}
          value={this.state.currentValue}
          onChange={value => {
            const nextValue = value.trim();
            this.setState({ currentValue: nextValue });
            if (!this.isOnComposition) {
              this.debouncedOnChange(this.props, checkIds, nextValue);
            }
          }}
          onBlur={value => handleChange(this.props, checkIds, value.trim())}
          onCompositionStart={() => (this.isOnComposition = true)}
          onCompositionEnd={(value, event) => {
            this.isOnComposition = false;
            // Chrome 的 compositionend 晚于 onChange，需要在此补写最终值。
            if (window.isChrome && event.type === 'compositionend') {
              handleChange(this.props, checkIds, value.trim());
            }
          }}
        />
      </div>
    );
  }
}
