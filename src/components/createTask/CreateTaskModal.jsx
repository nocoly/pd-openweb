import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Modal } from 'ming-ui/antd-components';
import calendarAjax from 'src/api/calendar';
import taskAjax from 'src/api/taskCenter';
import { pathCompletion } from 'src/utils/platform/navigation/path';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';
import CreateTaskContent from './CreateTaskContent';
import { getCalendarTaskSubmitData, getCreatedTask, getInitialTaskForm, getTaskSubmitData } from './taskForm';
import useTaskStages from './useTaskStages';
import './css/createTask.css';

export default function CreateTaskModal(props) {
  const { open, onClose, openCreateShare, onCreated, callback, relationCallback, shareCallback, createShare, itemId } =
    props;
  const [value, setValue] = useState(() =>
    getInitialTaskForm(props, md.global.Account, window.localStorage.getItem('lastProjectId')),
  );
  const [submitting, setSubmitting] = useState(false);
  const pending = useRef(false);
  const mounted = useRef(true);
  const titleInputRef = useRef(null);
  const { options: stageOptions, loaded: stagesLoaded } = useTaskStages(value.projectId, value.folderId);
  const stage =
    stageOptions.find(option => option.value === value.stageId) ||
    stageOptions[0] ||
    (!stagesLoaded && value.folderId && value.stageId ? { value: value.stageId, label: value.stageName } : undefined);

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

    if (!value.taskName.trim()) {
      alert(_l('请输入任务名称'), 3);
      titleInputRef.current?.focus();
      return false;
    }

    const form = { ...value, stageId: stage?.value || '', stageName: stage?.label || '' };
    const data = getTaskSubmitData(form, props);
    pending.current = true;
    setSubmitting(true);

    const shareTask = (taskId, content, limitedCount) => {
      if (limitedCount) alert(_l('有%0位外部用户邀请失败，外部用户短信邀请用量达到上限', limitedCount));
      openCreateShare({ linkURL: pathCompletion(`/apps/task/task_${taskId}`), content });
    };

    try {
      if (props.CalenderID) {
        const source = await calendarAjax.convertCalendarToTask(getCalendarTaskSubmitData(data, props));
        if (!mounted.current) return false;
        if (source.code !== 1 || !source.data) throw new Error();
        shareTask(source.data.taskId, _l('已转为任务'));
        handleClose();
        return true;
      }

      const source = await taskAjax.addTask(data);
      if (!mounted.current) return false;
      if (!source.status || !source.data) throw new Error();

      safeLocalStorageSetItem('lastProjectId', form.projectId);
      const task = getCreatedTask(source.data, form);
      const result = { ...source, data: task };

      if (typeof relationCallback === 'function') {
        relationCallback(task);
      } else if (itemId) {
        shareTask(task.taskID, _l('已转为任务'));
        if (typeof callback === 'function') callback();
        if (typeof onCreated === 'function') onCreated(task);
      } else if (typeof onCreated === 'function') {
        onCreated(task);
      } else if (typeof callback === 'function') {
        callback(result);
        if (createShare === true) shareTask(task.taskID, _l('任务创建成功'), task.limitedCount);
      } else if (typeof shareCallback === 'function') {
        shareCallback(result);
      } else {
        shareTask(task.taskID, _l('任务创建成功'), task.limitedCount);
      }

      handleClose();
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
      title={_l('创建任务')}
      width={570}
      className={`${props.frameid || 'createTask'} createTaskConfirm`}
      cancelText={_l('取消')}
      okText={_l('创建')}
      confirmLoading={submitting}
      onCancel={handleClose}
      onOk={handleSubmit}
    >
      <CreateTaskContent
        value={value}
        defaultShowDescription={props.defaultShowDescription}
        onChange={updateValue}
        onSubmit={handleSubmit}
        titleInputRef={titleInputRef}
        stageOptions={stageOptions}
        stage={stage}
      />
    </Modal>
  );
}
