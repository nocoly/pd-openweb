import React, { useEffect, useRef, useState } from 'react';
import { Icon } from 'ming-ui';
import { Alert, Button, Flex, Form, Input, Modal, Tooltip } from 'ming-ui/antd-components';
import { submitAction } from './submitAction';

const countCharacters = value => Array.from(value || '').length;

const getEditBlockedMessage = task => {
  if (!task) return '';

  if (['needs_attention', 'reconciling'].includes(task.state)) {
    return _l('此 Compute 的其他操作结果尚未确认，基础信息尚未保存。');
  }

  return _l('其他操作进行中，基础信息尚未保存，请等待操作完成后检查状态再保存。');
};

const ActionDialog = ({ type, row, projectId, onCancel, reload }) => {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const request = useRef(null);
  useEffect(() => () => request.current?.abort(), []);
  const isEdit = type === 'edit';
  const isDelete = type === 'delete';
  const editBlockedMessage = isEdit ? getEditBlockedMessage(row.task) : '';
  const paused = row.control?.state === 'disabled';
  const controlLabel = paused ? _l('开启') : _l('暂停');
  const saveLabel = submitting ? _l('保存中...') : _l('保存');
  const displayName = row.displayName || row.name;
  const title = isEdit
    ? _l('编辑')
    : isDelete
      ? _l('删除 Compute「%0」', displayName)
      : _l('%0 Compute？', controlLabel);

  const submit = async values => {
    if (request.current || editBlockedMessage) return;
    const abortController = new AbortController();
    request.current = abortController;
    setSubmitting(true);
    try {
      const message = await submitAction({ type, row, projectId, values, abortController });

      if (!abortController.signal.aborted) {
        alert(message);
        onCancel();
        reload();
      }
    } catch (failure) {
      if (!abortController.signal.aborted) {
        alert(failure.message || _l('Compute 请求失败'), 2);
      }
    } finally {
      request.current = null;
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open
      title={title}
      width={isEdit ? 600 : 520}
      okText={isEdit ? saveLabel : isDelete ? _l('确认删除') : controlLabel}
      confirmLoading={submitting}
      okButtonProps={{ danger: isDelete, disabled: !!editBlockedMessage || (isEdit && submitting) }}
      cancelButtonProps={{ disabled: submitting }}
      closable={!submitting}
      keyboard={!submitting}
      cancelText={_l('取消')}
      onCancel={() => !request.current && onCancel()}
      onOk={() => form.submit()}
    >
      <Form
        form={form}
        autoComplete="off"
        layout="vertical"
        requiredMark={false}
        disabled={submitting}
        initialValues={isEdit ? { displayName, description: row.description } : undefined}
        onFinish={submit}
      >
        {isEdit ? (
          <>
            <Form.Item
              name="displayName"
              label={_l('名称')}
              rules={[
                { required: true, whitespace: true, message: _l('请输入名称') },
                {
                  validator: (_, value = '') =>
                    countCharacters(value.trim()) > 50 || /[\r\n]/.test(value) || value.includes('\0')
                      ? Promise.reject(new Error(_l('名称最多 50 个字符，且不能包含换行')))
                      : Promise.resolve(),
                },
              ]}
            >
              <Input count={{ show: true, max: 50, strategy: countCharacters }} />
            </Form.Item>
            <Form.Item
              name="description"
              label={_l('说明')}
              extra={_l('最多 200 个字符。')}
              rules={[{ max: 200, message: _l('说明最多 200 个字符') }]}
            >
              <Input.TextArea
                autoSize={{ minRows: 2, maxRows: 4 }}
                placeholder={_l('请输入 Compute 的用途或业务说明')}
                count={{ show: true, max: 200, strategy: countCharacters }}
              />
            </Form.Item>
          </>
        ) : isDelete ? (
          <Flex vertical gap={16}>
            <Alert
              type="warning"
              showIcon
              title={_l('删除后无法恢复')}
              description={_l(
                '将销毁该 Compute 的独立环境及其中数据，网站应用与后端服务将停止访问。请确认已备份需要保留的数据。',
              )}
            />
            <Form.Item label={_l('输入标识 %0 确认删除', row.name)}>
              <Flex gap={8}>
                <Form.Item
                  name="identifier"
                  noStyle
                  rules={[{ type: 'enum', enum: [row.name], required: true, message: _l('请输入完整的标识') }]}
                >
                  <Input aria-label={_l('输入标识确认删除')} />
                </Form.Item>
                <Tooltip title={_l('填入标识')}>
                  <Button
                    aria-label={_l('填入标识')}
                    icon={<Icon icon="enter" />}
                    onClick={() => form.setFieldValue('identifier', row.name)}
                  />
                </Tooltip>
              </Flex>
            </Form.Item>
          </Flex>
        ) : (
          <>
            <p>
              <strong>{_l('Compute：%0', displayName)}</strong>
            </p>
            <p>
              {paused
                ? _l('开启后将恢复此 Compute 的环境访问，实际服务可用性取决于部署及资源状态。')
                : _l('暂停后，此 Compute 的网站应用和 API 将暂时无法使用。暂停不会停止资源点计费。')}
            </p>
          </>
        )}
      </Form>
      {editBlockedMessage && <Alert type="error" showIcon title={editBlockedMessage} />}
    </Modal>
  );
};

export default ActionDialog;
