import React, { Component } from 'react';
import { Input } from 'ming-ui/antd-components';

export default class EmailInput extends Component {
  state = { error: false };

  render() {
    const { inputClassName, onInputKeydown, clickCallback } = this.props;

    return (
      <div>
        <Input
          type="tel"
          className={inputClassName}
          status={this.state.error ? 'error' : undefined}
          placeholder={_l('填写邮箱')}
          onBlur={e => {
            //邮箱验证规则
            const emailReg =
              /^[\u4e00-\u9fa5\w&-]+(\.[\u4e00-\u9fa5\w&-]+)*@[\u4e00-\u9fa5\w-]+(\.[\u4e00-\u9fa5\w-]+)*\.[\u4e00-\u9fa5\w-]+$/i;

            if (!!e.target.value.trim() && !emailReg.test(e.target.value.trim())) {
              this.setState({ error: true });
              this.props.onChange({ value: e.target.value.trim(), isErr: true });
              alert(_l('请输入正确的邮箱'), 3);
              return;
            }

            this.setState({ error: false });
            this.props.onChange({ value: e.target.value.trim(), isErr: false });
          }}
          onKeyDown={onInputKeydown}
          onClick={clickCallback}
        />
      </div>
    );
  }
}
