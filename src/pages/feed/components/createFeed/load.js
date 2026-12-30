import { useCallback } from 'react';
import { Modal } from 'ming-ui/antd-components';

export function useCreateFeed() {
  const [modal, holder] = Modal.useModal();
  const open = useCallback(
    options =>
      import('./index').then(({ default: createFeed }) => createFeed({ ...options, openConfirm: modal.confirm })),
    [modal],
  );

  return { open, holder };
}
