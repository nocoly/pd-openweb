import { Modal } from 'ming-ui/antd-components';

export function useTaskConfirm() {
  const [modal, holder] = Modal.useModal();
  return { open: modal.confirm, holder };
}
