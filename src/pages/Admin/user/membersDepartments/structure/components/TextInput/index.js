import React, { forwardRef } from 'react';
import { Input } from 'ming-ui/antd-components';
import { checkForm } from '../../constant';

const TextInput = forwardRef(function TextInput(props, ref) {
  const {
    label,
    field,
    error,
    value,
    placeholder,
    onChange,
    onFocus,
    maxLength,
    disabled,
    isRequired,
    type = 'text',
  } = props;

  return (
    <div className="formGroup">
      <div className="formLabel">
        {label}
        {isRequired ? <span className="TxtMiddle Red">*</span> : null}
      </div>
      <Input
        className="formControl"
        status={error ? 'error' : undefined}
        ref={ref}
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        onChange={onChange}
        onFocus={onFocus}
        type={type}
        autoComplete={type === 'password' ? 'new-password' : undefined}
        maxLength={maxLength}
      />
      {props.children}
      {error && checkForm[field] && <div className="Block Red LineHeight25 Hidden">{checkForm[field](value)}</div>}
    </div>
  );
});

export default TextInput;
