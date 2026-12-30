import React, { useRef, useState } from 'react';
import moment from 'moment';
import { DatePicker, Flex, Modal } from 'ming-ui/antd-components';
import useFunctionWrapComponent from 'ming-ui/hooks/useFunctionWrapComponent';
import postAjax from 'src/api/post';

const HOUR_PICKER_CONFIG = { format: 'HH' };
const DEADLINE_PICKER_STYLE = { flex: 1, minWidth: 0 };

function EditVoteEndTimeModal({ postItem, callback, onClose }) {
  const [deadline, setDeadline] = useState(() => moment(postItem.Deadline));
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const submit = async () => {
    if (submittingRef.current || !deadline.isValid()) return;

    submittingRef.current = true;
    setSubmitting(true);

    let result;

    try {
      result = await postAjax.editVoteDeadline({ postId: postItem.postID, deadline: deadline.format() });
    } catch {
      // 请求层统一提示错误，保留弹窗以便重试。
      return;
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }

    if (result) {
      alert(_l('修改成功'));
      callback?.(deadline.format('YYYY-MM-DD HH:mm'));
      onClose();
    } else {
      alert(_l('修改失败'), 2);
    }
  };

  return (
    <Modal
      open
      title={_l('修改截止日期')}
      confirmLoading={submitting}
      okButtonProps={{ disabled: !deadline.isValid() }}
      cancelButtonProps={{ disabled: submitting }}
      onOk={submit}
      onCancel={() => {
        if (!submittingRef.current) onClose();
      }}
    >
      <Flex align="center" gap={10}>
        <span>{_l('截止日期')}: </span>
        <DatePicker
          style={DEADLINE_PICKER_STYLE}
          allowClear={false}
          disabled={submitting}
          format="LL LT"
          needConfirm
          showTime={HOUR_PICKER_CONFIG}
          value={deadline}
          onChange={value => {
            if (!submittingRef.current && value?.isValid()) setDeadline(value.clone().startOf('hour'));
          }}
        />
      </Flex>
    </Modal>
  );
}

export function useEditVoteEndTimeModal() {
  return useFunctionWrapComponent(EditVoteEndTimeModal);
}
