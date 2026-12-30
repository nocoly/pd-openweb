import { Modal } from 'ming-ui/antd-components';

export default function usePostConfirm() {
  const [modal, holder] = Modal.useModal();

  return { open: modal.confirm, holder };
}
