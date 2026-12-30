import React, { lazy, Suspense } from 'react';
import useFunctionWrapComponent from 'ming-ui/hooks/useFunctionWrapComponent';

const LoadableCreateGroup = lazy(() => import('./index'));

function LazyCreateGroup(props) {
  return (
    <Suspense fallback={null}>
      <LoadableCreateGroup {...props} />
    </Suspense>
  );
}

export function useCreateGroup() {
  return useFunctionWrapComponent(LazyCreateGroup);
}
