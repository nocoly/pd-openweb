import React, { lazy, Suspense } from 'react';
import useFunctionWrapComponent from 'ming-ui/hooks/useFunctionWrapComponent';

const LoadableFolderSelectDialog = lazy(() => import('./FunctionWrapFolderSelectDialog'));

function FolderSelectDialogLoader(props) {
  return (
    <Suspense fallback={null}>
      <LoadableFolderSelectDialog {...props} />
    </Suspense>
  );
}

const getFolderSelectDialogProps = options => ({ options, visibleName: 'open' });

const openFolderSelectDialog = (openDialog, param = {}) =>
  new Promise((resolve, reject) => {
    openDialog({ ...param, resolve, reject });
  });

export function useFolderSelectDialog() {
  const { open: openDialog, holder } = useFunctionWrapComponent(FolderSelectDialogLoader, getFolderSelectDialogProps);
  const open = React.useCallback(params => openFolderSelectDialog(openDialog, params), [openDialog]);

  return { open, holder };
}
