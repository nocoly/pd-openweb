import React from 'react';
import cx from 'classnames';
import { Input } from 'ming-ui/antd-components';
import { getCheckAndOther } from 'src/utils/domain/control/value';

const TEXTAREA_STYLES = { root: { maxHeight: 400 } };
const getInputValue = value => (getCheckAndOther(value).otherValue || '').replace(/\r\n|\n/g, ' ');

export default class OtherInput extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      inputValue: getInputValue(props.value),
      valueFromProps: props.value,
    };
    this.isOnComposition = false;
  }

  static getDerivedStateFromProps(props, state) {
    if (props.value !== state.valueFromProps) {
      return {
        inputValue: getInputValue(props.value),
        valueFromProps: props.value,
      };
    }

    return null;
  }

  handleChange(checkIds, value) {
    const { onChange, changeValue = () => {} } = this.props;
    const newValues = checkIds.map(i => (i === 'other' && value ? `other:${value}` : i));
    onChange(JSON.stringify(newValues));
    changeValue(value);
  }

  render() {
    const {
      isSubList,
      type,
      advancedSetting = {},
      value,
      options,
      isSelect,
      className,
      disabled,
      fromFilter,
    } = this.props;
    const { inputValue } = this.state;
    const { checkIds, otherValue } = getCheckAndOther(value);
    if (fromFilter || (disabled && !otherValue)) return null;

    const noDelOptions = options.filter(i => !i.isDeleted);

    const compositionOptions = {
      onCompositionStart: () => (this.isOnComposition = true),
      onCompositionEnd: event => {
        if (event.type === 'compositionend') {
          this.isOnComposition = false;
        }

        // 谷歌浏览器：compositionstart onChange compositionend
        // 火狐浏览器：compositionstart compositionend onChange
        if (window.isChrome) {
          this.handleChange(checkIds, event.target.value.trim());
        }
      },
    };

    if (checkIds.includes('other') && noDelOptions.find(i => i.key === 'other') && (!isSubList || type !== 10)) {
      return (
        <div className={className} style={isSelect || disabled ? {} : { paddingLeft: '26px' }}>
          <Input.TextArea
            autoSize
            maxLength={200}
            disabled={disabled}
            className={cx('customFormControlBox customFormTextareaBox escclose', {
              mTop10: isSelect,
              'controlDisabled controlOtherDisabled': disabled,
            })}
            spellCheck={false}
            styles={TEXTAREA_STYLES}
            value={inputValue}
            placeholder={advancedSetting.otherhint}
            onChange={event => {
              const nextValue = event.target.value;
              this.setState({ inputValue: nextValue });
              if (!this.isOnComposition) {
                this.handleChange(checkIds, nextValue.trim());
              }
            }}
            onBlur={event => {
              this.handleChange(checkIds, event.target.value.trim());
            }}
            {...compositionOptions}
          />
        </div>
      );
    }

    return null;
  }
}
