import React, { lazy, Suspense } from 'react';
import useFunctionWrapComponent from 'ming-ui/hooks/useFunctionWrapComponent';

const LoadableShareAttachmentDialog = lazy(() => import('./FunctionWrapShareAttachmentDialog'));

function ShareAttachmentDialogLoader(props) {
  return (
    <Suspense fallback={null}>
      <LoadableShareAttachmentDialog {...props} />
    </Suspense>
  );
}

const getShareAttachmentProps = ({ callbacks, options }) => ({ callbacks, options, visibleName: 'open' });

export function useShareAttachment() {
  const { open: openDialog, holder } = useFunctionWrapComponent(ShareAttachmentDialogLoader, getShareAttachmentProps);
  const open = React.useCallback((options, callbacks) => openDialog({ callbacks, options }), [openDialog]);

  return { open, holder };
}
