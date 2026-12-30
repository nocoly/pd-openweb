import React, { useEffect, useState } from 'react';
import _ from 'lodash';
import { Icon } from 'ming-ui';
import { Avatar, Button, Flex, Form, Input } from 'ming-ui/antd-components';
import FormContent from '../FormContent.style';
import AppIcon from './AppIcon';

export default function BaseInfo({
  app,
  readOnly = false,
  onSave,
  inputRef,
  formRef,
  saving,
  uploading,
  onHasChangesChange,
  onUploadingChange,
}) {
  const [hasChanges, setHasChanges] = useState(false);
  const nameRef = readOnly ? undefined : inputRef;
  const initialValues = {
    name: app.name,
    icon: app.icon ? { ...app.icon, url: app.iconUrl } : undefined,
    desc: app.desc || '',
  };

  // 编辑详情可能晚于抽屉展开返回，表单挂载后补齐首个输入框的聚焦。
  useEffect(() => {
    nameRef?.current?.focus({ cursor: 'end' });
  }, [nameRef]);

  return (
    <FormContent vertical gap={24}>
      <Flex vertical gap={8}>
        <div className="Font16 Bold">{_l('基础信息')}</div>
        <div className="textSecondary">{_l('用于在授权页展示')}</div>
      </Flex>
      <Form
        ref={formRef}
        id="oauthAppBaseInfo"
        className="configForm"
        layout="vertical"
        initialValues={initialValues}
        disabled={saving}
        onValuesChange={(changedValues, values) => {
          if (readOnly) return;
          const changed = !_.isEqual(values, initialValues);
          setHasChanges(changed);
          onHasChangesChange(changed);
        }}
        onFinish={values => !readOnly && (app.id === 'new' || hasChanges) && onSave(values)}
        scrollToFirstError
      >
        <Form.Item
          name="name"
          label={_l('名称')}
          rules={readOnly ? undefined : [{ required: true, whitespace: true, message: _l('请输入名称') }]}
        >
          <Input ref={nameRef} readOnly={readOnly} placeholder={_l('请输入')} />
        </Form.Item>
        {readOnly ? (
          <Form.Item label={_l('图标')}>
            <Avatar size={66} src={app.iconUrl} alt={_l('应用图标')} icon={<Icon icon="oauth" />} />
          </Form.Item>
        ) : (
          <Form.Item
            name="icon"
            label={_l('图标')}
            rules={[
              {
                required: true,
                validator: (_, value) => (value?.key ? Promise.resolve() : Promise.reject(new Error(_l('请上传图标')))),
              },
            ]}
          >
            <AppIcon onLoadingChange={onUploadingChange} disabled={saving} uploading={uploading} />
          </Form.Item>
        )}
        <Form.Item name="desc" label={_l('描述')}>
          <Input.TextArea readOnly={readOnly} placeholder={_l('请输入')} autoSize={{ minRows: 3, maxRows: 10 }} />
        </Form.Item>
      </Form>
      {!readOnly && (
        <Flex>
          <Button
            type="primary"
            htmlType="submit"
            form="oauthAppBaseInfo"
            loading={saving}
            disabled={uploading || (app.id !== 'new' && !hasChanges)}
          >
            {_l('保存')}
          </Button>
        </Flex>
      )}
    </FormContent>
  );
}
