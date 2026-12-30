import React from 'react';
import { Modal } from 'ming-ui/antd-components';
import useFunctionWrapComponent from 'ming-ui/hooks/useFunctionWrapComponent';
import PostDetails from 'src/pages/feed/components/post/postDetails/postDetails';

const DIALOG_STYLES = { body: { borderTop: '1px solid var(--color-border-primary)' } };

function FeedDetailDialog({ visible, onClose, postItem }) {
  return (
    <Modal
      open={visible}
      width={800}
      wrapClassName="chatFeedDialog"
      title={_l('动态详情')}
      footer={null}
      styles={DIALOG_STYLES}
      onCancel={onClose}
    >
      <PostDetails onRemove={onClose} postItem={postItem} />
    </Modal>
  );
}

export function useFeedDetailDialog() {
  return useFunctionWrapComponent(FeedDetailDialog);
}
