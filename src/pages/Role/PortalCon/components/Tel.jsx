import React, { Component } from 'react';
import _ from 'lodash';
import IntlTelInput from 'ming-ui/antd-components/PhoneNumberInput/IntlTelInput';

const CN_COUNTRIES = ['cn'];

export default class Tel extends Component {
  state = { error: false };

  render() {
    const { data = {}, className, inputClassName, onInputKeydown, clickCallback, allowDropdown = false } = this.props;

    return (
      <div>
        <IntlTelInput
          className={className}
          ref={input => (this.iti = input)}
          value={data.value}
          initialCountry={allowDropdown ? _.get(md, 'global.Config.DefaultRegion') || 'cn' : 'cn'}
          onlyCountries={allowDropdown ? undefined : CN_COUNTRIES}
          allowDropdown={allowDropdown}
          onChange={(value, { isValidNumber }) => {
            if (isValidNumber) this.setState({ error: false });
            if (data.value !== value) this.props.onChange({ value, isErr: !isValidNumber });
          }}
          inputProps={{
            className: inputClassName,
            status: this.state.error ? 'error' : undefined,
            placeholder: _l('填写手机号'),
            onBlur: () => {
              if (this.iti.getNumber() && !this.iti.isValidNumber()) {
                this.setState({ error: true });
                alert(_l('请输入正确的手机号'), 3);
              }
            },
            onKeyDown: onInputKeydown,
            onClick: clickCallback,
          }}
        />
      </div>
    );
  }
}
