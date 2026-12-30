import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Modal } from 'ming-ui/antd-components';
import calendarAjax from 'src/api/calendar';
import { pathCompletion } from 'src/utils/platform/navigation/path';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';
import { getCalendarSubmitData, getInitialCalendarForm } from './calendarForm';
import CreateCalendarContent from './CreateCalendarContent';
import './css/createCalendar.less';

const getCalendarShareOptions = data => ({
  linkURL: pathCompletion(`/apps/calendar/detail_${data.calendarID}`),
  content: _l('日程创建成功'),
  isCalendar: true,
  calendarOpt: {
    title: _l('分享日程'),
    openURL: pathCompletion('/m/detail/calendar/'),
    isAdmin: true,
    keyStatus: true,
    name: data.name,
    startTime: data.startDate,
    endTime: data.endDate,
    address: data.address,
    shareID: data.calendarID,
    recurTime: '',
    token: data.token,
  },
});

export default function CreateCalendarModal(props) {
  const { open, onClose, openCreateShare, callback, createShare = true, frameid = 'createCalendar' } = props;
  const [value, setValue] = useState(() => getInitialCalendarForm(props, md.global.Account.accountId));
  const [submitting, setSubmitting] = useState(false);
  const titleInputRef = useRef(null);
  const pending = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const updateValue = useCallback(patch => {
    setValue(current => ({ ...current, ...(typeof patch === 'function' ? patch(current) : patch) }));
  }, []);

  const handleClose = () => {
    mounted.current = false;
    onClose();
  };

  const handleSubmit = async () => {
    if (pending.current || !mounted.current) return false;

    if (!value.isAttachComplete) {
      alert(_l('文件上传中，请稍等'), 3);
      return false;
    }

    const { start, end, ...data } = getCalendarSubmitData(value);

    if (!data.name) {
      alert(_l('请输入日程标题'), 3);
      titleInputRef.current?.focus();
      return false;
    }

    if (end.isBefore(start) || (!data.isAll && !end.isAfter(start))) {
      alert(_l('结束时间不能早于或等于开始时间'), 2);
      return false;
    }

    pending.current = true;
    setSubmitting(true);
    try {
      const source = await calendarAjax.insertCalendar({
        ...data,
        startDate: start.toISOString(),
        endDate: end.toISOString(),
      });
      if (!mounted.current) return false;

      if (source.code === 9) {
        alert(_l('邀请短信发送数量已达最大限制，请移除外部用户创建日程'));
        return false;
      }

      if (source.code !== 1) {
        alert(_l('操作失败，请稍后再试'), 2);
        return false;
      }

      const calendar = {
        ...source.data,
        name: data.name,
        address: data.address,
        startDate: start,
        endDate: end,
        isRecur: data.isRecur,
      };
      handleClose();
      if (createShare && window.platformENV.isHap) openCreateShare(getCalendarShareOptions(calendar));
      if (typeof callback === 'function') callback(calendar);
      return true;
    } catch (error) {
      if (mounted.current) alertIfNotUnauthorized(error, _l('操作失败，请稍后再试'), 2);
      return false;
    } finally {
      pending.current = false;
      if (mounted.current) setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      cancelText={_l('取消')}
      confirmLoading={submitting}
      okText={_l('创建')}
      title={_l('创建日程')}
      width={680}
      className={`${frameid} createCalendar_container`}
      onCancel={handleClose}
      onOk={handleSubmit}
    >
      <CreateCalendarContent
        value={value}
        onChange={updateValue}
        titleInputRef={titleInputRef}
        projectId={props.ProjectID}
        categoryColors={props.ColorClass}
      />
    </Modal>
  );
}
