import React, { useLayoutEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import './index.less';

const NOOP = () => {};

/** “其他”选项共用的输入交互，仅负责输入、输入法事件与自适应高度。 */
const OtherTextarea = ({
  value = '',
  className = '',
  onChange,
  onBlur = NOOP,
  onCompositionStart = NOOP,
  onCompositionEnd = NOOP,
  ...props
}) => {
  const textareaRef = useRef(null);

  useLayoutEffect(() => {
    if (!textareaRef.current) return;

    textareaRef.current.style.height = '0px';
    textareaRef.current.style.height = `${textareaRef.current.scrollHeight + 2}px`;
  }, [value]);

  return (
    <textarea
      {...props}
      ref={textareaRef}
      className={`mobileOtherTextarea ${className || ''}`}
      maxLength={200}
      rows={1}
      spellCheck={false}
      value={value}
      onChange={event => onChange(event.target.value)}
      onBlur={event => onBlur(event.target.value, event)}
      onCompositionStart={onCompositionStart}
      onCompositionEnd={event => onCompositionEnd(event.target.value, event)}
    />
  );
};

OtherTextarea.propTypes = {
  value: PropTypes.string,
  className: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  onBlur: PropTypes.func,
  onCompositionStart: PropTypes.func,
  onCompositionEnd: PropTypes.func,
};

export default OtherTextarea;
