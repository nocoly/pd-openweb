import React, { lazy, Suspense } from 'react';
import useFunctionWrapComponent from 'ming-ui/hooks/useFunctionWrapComponent';

const LazyRelationControl = lazy(() => import('./relationControl'));

function RelationControlModal({ onClose, onSubmit, ...props }) {
  return (
    <Suspense fallback={null}>
      <LazyRelationControl
        {...props}
        onSubmit={item => {
          onClose();
          onSubmit?.(item);
        }}
      />
    </Suspense>
  );
}

export function useRelationControlModal() {
  return useFunctionWrapComponent(RelationControlModal);
}
