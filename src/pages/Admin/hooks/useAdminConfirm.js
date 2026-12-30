import { Modal } from 'ming-ui/antd-components';

export function useAdminConfirm() {
  const [modal, holder] = Modal.useModal();
  return { open: modal.confirm, holder };
}
