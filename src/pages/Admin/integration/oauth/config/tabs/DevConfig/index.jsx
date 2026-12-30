import React, { useRef, useState } from 'react';
import _ from 'lodash';
import styled from 'styled-components';
import { Icon } from 'ming-ui';
import { Button, Flex, Form, Input } from 'ming-ui/antd-components';
import RegExpValidator from 'src/utils/domain/validation/expression';
import { pathCompletion } from 'src/utils/platform/navigation/path';
import FormContent from '../FormContent.style';
import CopyButton from './CopyButton';
import Credentials from './Credentials';
import IpWhitelist from './IpWhitelist';

const Content = styled(FormContent)`
  .configForm {
    padding-inline-end: 16px;
    overflow-x: hidden;
  }
  .authUrl {
    min-height: 32px;
    padding: 6px 10px;
    border: 1px solid var(--color-border-primary);
    border-radius: 4px;
    overflow-wrap: anywhere;
  }
  .redirectField {
    flex: 1;
    min-width: 0;
    margin-bottom: 0;
  }
`;

// 沿用平台配置的 URL 校验口径，至少保留一条可编辑地址。
const validateRedirectUri = (_, value) =>
  RegExpValidator.isURL(value) ? Promise.resolve() : Promise.reject(new Error(_l('重定向URL格式不正确')));

export default function DevConfig({
  app,
  readOnly = false,
  formRef,
  onSave,
  onRegenerate,
  saving,
  regenerating,
  onHasChangesChange,
}) {
  const [hasChanges, setHasChanges] = useState(false);
  const pendingRedirectRef = useRef(null);
  const authUrl = pathCompletion('/oauth/authorize', { hasDomain: true, localHasDomain: true });
  const initialValues = {
    redirectUris: readOnly || app.redirectUris.length ? app.redirectUris : [''],
    ipWhitelist: app.ipWhitelist,
  };

  return (
    <Content vertical gap={24}>
      <Flex vertical gap={8}>
        <div className="Font16 Bold">{_l('开发配置')}</div>
        <div className="textSecondary">{_l('用于标识集成身份并完成 OAuth 鉴权，请妥善保管。')}</div>
      </Flex>
      <Form
        ref={formRef}
        id="oauthAppDevConfig"
        className="configForm"
        layout="vertical"
        initialValues={initialValues}
        disabled={saving || regenerating}
        onValuesChange={(changedValues, values) => {
          if (readOnly) return;
          const changed = !_.isEqual(values, initialValues);
          setHasChanges(changed);
          onHasChangesChange(changed);
        }}
        onFinish={values => !readOnly && hasChanges && onSave(values)}
        scrollToFirstError
      >
        <Form.Item label={_l('授权 URL')}>
          <Flex vertical gap={16}>
            <Flex gap={4} align="center" wrap>
              <span className="textSecondary Font12">{_l('使用此地址构建授权链接，用于发起用户授权。')}</span>
              <a
                className="InlineBlock mLeft5 Font13 colorPrimary hoverColorPrimaryDark"
                href={`${md.global.Config.OpenApiDocUrl.replace(/\/+$/, '')}/docs?version=v3&auth=oauth2&lang=${encodeURIComponent(window.getCurrentLang())}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                {_l('查看文档')}
              </a>
            </Flex>
            <Flex gap={10} align="center">
              <div className="authUrl flex minWidth0">{authUrl}</div>
              <CopyButton value={authUrl} label={_l('授权 URL')} />
            </Flex>
          </Flex>
        </Form.Item>
        <Form.Item label={_l('鉴权密钥')}>
          <Credentials
            clientId={app.clientId}
            clientSecret={app.clientSecret}
            onRegenerate={readOnly ? undefined : onRegenerate}
            saving={saving}
            regenerating={regenerating}
          />
        </Form.Item>
        <Form.Item label={_l('重定向 URL')}>
          <Flex vertical gap={16}>
            <div className="textSecondary Font12">
              {_l('添加用于接收免登授权码的重定向 URL。授权请求中的 redirect_uri 须与其中一个已配置的地址匹配。')}
            </div>
            <Form.List name="redirectUris">
              {(fields, { add, remove }) => (
                <Flex vertical gap={8}>
                  {fields.map(({ key, ...field }) => (
                    <Flex key={key} align="start" gap={8}>
                      <Form.Item
                        {...field}
                        className="redirectField"
                        rules={readOnly ? undefined : [{ validator: validateRedirectUri }]}
                      >
                        <Input
                          ref={input => {
                            // 只在本次新增行挂载时聚焦，避免普通重渲染抢走输入焦点。
                            if (input && pendingRedirectRef.current === field.name) {
                              pendingRedirectRef.current = null;
                              input.focus();
                              formRef?.current?.scrollToField(['redirectUris', field.name], { block: 'nearest' });
                            }
                          }}
                          readOnly={readOnly}
                          placeholder={_l('请填写')}
                          aria-label={_l('重定向 URL %0', field.name + 1)}
                          autoFocus={!readOnly && field.name === 0}
                        />
                      </Form.Item>
                      {!readOnly && (
                        <>
                          {fields.length > 1 && (
                            <Button
                              type="text"
                              aria-label={_l('删除重定向 URL %0', field.name + 1)}
                              icon={<Icon icon="delete_12" className="Font16 textSecondary" />}
                              onClick={() => remove(field.name)}
                            />
                          )}
                          <Button
                            type="text"
                            aria-label={_l('添加重定向 URL')}
                            icon={<Icon icon="add" className="Font16 textSecondary" />}
                            onClick={() => {
                              pendingRedirectRef.current = fields.length;
                              add('');
                            }}
                          />
                        </>
                      )}
                    </Flex>
                  ))}
                </Flex>
              )}
            </Form.List>
          </Flex>
        </Form.Item>
        <Form.Item name="ipWhitelist" label={_l('IP 白名单')}>
          <IpWhitelist readOnly={readOnly} disabled={saving || regenerating} />
        </Form.Item>
      </Form>
      {!readOnly && (
        <Flex>
          <Button
            type="primary"
            htmlType="submit"
            form="oauthAppDevConfig"
            loading={saving}
            disabled={regenerating || !hasChanges}
          >
            {_l('保存')}
          </Button>
        </Flex>
      )}
    </Content>
  );
}
