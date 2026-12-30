import React, { useLayoutEffect, useRef } from 'react';
import { Input } from 'ming-ui/antd-components';

export default function SelectOnMountTextArea(props) {
  const textareaRef = useRef();

  useLayoutEffect(() => {
    const element = textareaRef.current?.nativeElement;
    (element?.tagName === 'TEXTAREA' ? element : element?.querySelector('textarea'))?.select();
  }, []);

  return <Input.TextArea {...props} ref={textareaRef} />;
}
