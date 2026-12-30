import React, { createContext, useContext } from 'react';

export const WidgetSizeContext = createContext(null);

export default function WidgetSizeLabel({ layout }) {
  const size = useContext(WidgetSizeContext) || layout;
  return (
    <div className="layoutInfo">
      <div>{_l('宽：%0格', size.w)}</div>
      <div>{_l('高：%0格', size.h)}</div>
    </div>
  );
}
