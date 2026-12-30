import { Modal } from 'ming-ui/antd-components';

export function useWorksheetConfirm() {
  const [modal, holder] = Modal.useModal();
  return { open: modal.confirm, holder };
}
