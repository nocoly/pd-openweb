import React, { lazy, Suspense } from 'react';
import useFunctionWrapComponent from 'ming-ui/hooks/useFunctionWrapComponent';

const LoadableAddOldTaskModal = lazy(() => import('./AddOldTaskModal'));

function AddOldTaskModalLoader(props) {
  return (
    <Suspense fallback={null}>
      <LoadableAddOldTaskModal {...props} />
    </Suspense>
  );
}

const getAddOldTaskProps = props => ({ ...props, visibleName: 'open' });

export default function useAddOldTask() {
  return useFunctionWrapComponent(AddOldTaskModalLoader, getAddOldTaskProps);
}
