import React from 'react';
import PropTypes from 'prop-types';
import OtherTextarea from './OtherTextarea';

/** 下拉选择弹层内的“其他”输入框，值由选择组件暂存，确认后再写入表单。 */
const PopupOtherInput = ({ value = '', placeholder = '', onChange }) => {
  return (
    <div
      className="mobileOptionOtherInput"
      onClick={event => event.stopPropagation()}
      onTouchStart={event => event.stopPropagation()}
    >
      <OtherTextarea placeholder={placeholder} value={value} onChange={onChange} />
    </div>
  );
};

PopupOtherInput.propTypes = {
  value: PropTypes.string,
  placeholder: PropTypes.string,
  onChange: PropTypes.func.isRequired,
};

export default PopupOtherInput;
