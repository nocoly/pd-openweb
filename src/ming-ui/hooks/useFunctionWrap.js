import React, { useState } from 'react';
import FunctionWrapHolder from 'ming-ui/components/FunctionWrap/FunctionWrapHolder';
import { createFunctionWrapStore } from 'ming-ui/components/FunctionWrap/store';

export default function useFunctionWrap() {
  const [store] = useState(createFunctionWrapStore);

  const holder = <FunctionWrapHolder store={store} />;

  return [store.open, holder];
}
