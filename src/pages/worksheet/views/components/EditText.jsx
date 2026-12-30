import React, { useEffect, useRef, useState } from 'react';
import { Input } from 'ming-ui/antd-components';

export default function EditText({ content, onBlur, style }) {
  const [value, setValue] = useState(content);
  const $ref = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      const $dom = $ref.current?.resizableTextArea?.textArea;
      if (!$dom) return;
      $dom.focus();
      $dom.select();
    }, 200);

    return () => clearTimeout(timer);
  }, []);

  return (
    <Input.TextArea
      ref={$ref}
      autoSize
      variant="borderless"
      style={{
        wordBreak: 'break-all',
        minHeight: '22px',
        marginBottom: '-6px',
        padding: '0 14px',
        ...style,
      }}
      className="editTitleTextInput"
      value={value}
      onChange={event => setValue(event.target.value)}
      onBlur={() => {
        onBlur(value, value !== content);
      }}
    />
  );
}
