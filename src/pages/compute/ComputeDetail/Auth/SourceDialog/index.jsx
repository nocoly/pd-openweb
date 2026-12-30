import React, { useRef, useState } from 'react';
import { Icon } from 'ming-ui';
import { Button, Drawer, Flex, Form, Input, Modal, Space } from 'ming-ui/antd-components';
import CopyButton from '../../../components/CopyButton';
import { sourceIcon } from '../authConfig';
import SetupGuide from './SetupGuide';

const IconField = ({ value, onChange, provider, loading, onLoading, siteUrl }) => {
  const input = useRef(null);
  const logo = sourceIcon(value, siteUrl) || provider.logo;

  const upload = async event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 2 * 1024 * 1024) {
      alert(_l('请选择不超过 2 MB 的 PNG 或 JPG 图片。'), 2);
      return;
    }

    onLoading(true);
    const url = URL.createObjectURL(file);

    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 40;
      const scale = 40 / Math.max(image.width, image.height);
      const w = image.width * scale;
      const h = image.height * scale;
      canvas.getContext('2d').drawImage(image, (40 - w) / 2, (40 - h) / 2, w, h);
      const data = canvas.toDataURL('image/png');
      if (data.length > 8192) alert(_l('图片过于复杂，请更换图片。'), 2);
      else onChange(data);
    } catch {
      alert(_l('图片内容无效，请重新选择。'), 2);
    } finally {
      URL.revokeObjectURL(url);
      onLoading(false);
    }
  };

  return (
    <Space wrap>
      <Button
        loading={loading}
        style={{ width: 48, height: 48, padding: 0 }}
        aria-label={_l('上传登录图标')}
        onClick={() => input.current.click()}
      >
        {logo ? (
          <img src={logo} width={40} height={40} alt="" />
        ) : (
          <Icon icon={provider.icon} className="Font24" style={{ color: provider.color }} />
        )}
      </Button>
      <Flex vertical align="start">
        {value && (
          <Button disabled={loading} type="link" size="small" onClick={() => onChange('')}>
            {_l('恢复默认')}
          </Button>
        )}
        <span className="textSecondary">{_l('点击图标上传，支持 PNG、JPG，大小不超过 2 MB')}</span>
      </Flex>
      <input ref={input} type="file" accept="image/png,image/jpeg" hidden onChange={upload} />
    </Space>
  );
};

const SourceDialog = ({ source, provider, auth, saving, onOpenNetwork, onSave, onCancel }) => {
  const [form] = Form.useForm();
  const [guide, setGuide] = useState(false);
  const [loading, setLoading] = useState(false);
  const [addressEditable, setAddressEditable] = useState(false);
  const unlockClicks = useRef(0);
  const mingdao = source.provider === 'mingdao';
  const wecom = source.provider === 'wecom';

  const unlock = () => {
    if (!addressEditable && ++unlockClicks.current === 10) setAddressEditable(true);
  };

  return (
    <>
      <Modal
        open
        width={600}
        title={
          <Space>
            {_l('配置%0', provider.name)}
            {!mingdao && (
              <Button
                color="primary"
                variant="filled"
                size="small"
                icon={<Icon icon="book" />}
                aria-expanded={guide}
                onClick={() => setGuide(true)}
              >
                {_l('配置指南')}
              </Button>
            )}
          </Space>
        }
        okText={_l('保存')}
        cancelText={_l('取消')}
        okButtonProps={{ disabled: loading }}
        confirmLoading={saving}
        onCancel={() => !saving && onCancel()}
        onOk={() => form.submit()}
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{
            ...source.config,
            description: source.description,
            name: source.name || (mingdao ? provider.name : _l('%0登录', provider.name)),
          }}
          onFinish={async ({ name, description, secret, ...fields }) => {
            if (loading || saving) return;
            const config = { ...source.config, ...fields };
            if (secret) config.secret = secret;
            if (!(await onSave({ ...source, name, description, config }))) form.setFieldValue('secret', '');
          }}
        >
          {mingdao && (
            <details className="bgSecondary" style={{ marginBlockEnd: 18, padding: '12px 16px', borderRadius: 4 }}>
              <summary className="pointer textSecondary">{_l('OAuth 应用已绑定')}</summary>
              <Flex
                vertical
                gap={12}
                style={{ paddingBlockStart: 12 }}
                role="group"
                aria-label={_l('OAuth 应用信息')}
                tabIndex={0}
                onClick={e => {
                  if (!e.target.closest('button,input')) unlock();
                }}
                onKeyDown={e => {
                  if (e.target === e.currentTarget && ['Enter', ' '].includes(e.key)) {
                    e.preventDefault();
                    unlock();
                  }
                }}
              >
                <Space>
                  Client ID：{source.config?.clientId}
                  <CopyButton text={source.config?.clientId} label={_l('复制 Client ID')} />
                </Space>
                <Flex align="start">
                  <span className="flex-shrink-0">{_l('回调地址：')}</span>
                  <Flex vertical className="minWidth0">
                    {auth.callbacks.length
                      ? auth.callbacks.map(({ stage, url }) => (
                          <span key={stage} className="ellipsis" title={url}>
                            {url}
                          </span>
                        ))
                      : _l('暂无可用的回调地址')}
                  </Flex>
                </Flex>
                {[
                  ['authorizationBaseUrl', _l('授权地址'), _l('当前环境未配置授权地址')],
                  ['baseUrl', _l('API 地址'), _l('当前环境未配置 API 地址')],
                ].map(([key, label, empty]) =>
                  addressEditable ? (
                    <Form.Item
                      key={key}
                      name={key}
                      label={label}
                      rules={[
                        {
                          validator: (_, value) => {
                            if (!value) return Promise.resolve();
                            try {
                              const url = new URL(value);
                              if (
                                ['http:', 'https:'].includes(url.protocol) &&
                                !/\s/.test(value) &&
                                !url.username &&
                                !url.password &&
                                !url.search &&
                                !url.hash
                              )
                                return Promise.resolve();
                            } catch {
                              /* 地址格式错误时显示同一条字段提示。 */
                            }

                            return Promise.reject(
                              new Error(_l('请输入有效的 HTTP 或 HTTPS 地址，不含账号、查询参数或片段')),
                            );
                          },
                        },
                      ]}
                    >
                      <Input maxLength={2048} />
                    </Form.Item>
                  ) : (
                    <span key={key}>
                      {label}：{source.config?.[key] || empty}
                    </span>
                  ),
                )}
              </Flex>
            </details>
          )}
          <Form.Item
            name="name"
            label={_l('名称')}
            rules={[
              { required: true, whitespace: true, message: _l('请填写名称') },
              {
                validator: (_, value) =>
                  Array.from(value || '').length > 50
                    ? Promise.reject(new Error(_l('名称不能超过 50 个字符')))
                    : Promise.resolve(),
              },
            ]}
          >
            <Input count={{ show: true, max: 50, strategy: value => Array.from(value).length }} />
          </Form.Item>
          {!mingdao && (
            <>
              {(wecom
                ? [
                    ['enterpriseId', _l('企业 ID')],
                    ['agentId', 'AgentId'],
                  ]
                : [['clientId', provider.client]]
              ).map(([key, label]) => (
                <Form.Item
                  key={key}
                  name={key}
                  label={label}
                  rules={[{ required: true, whitespace: true, message: _l('请填写%0', label) }]}
                >
                  <Input />
                </Form.Item>
              ))}
              <Form.Item
                name="secret"
                label={wecom ? 'Secret' : provider.secret}
                extra={source.hasSecret && _l('留空则保留已有密钥')}
                rules={[{ required: !source.hasSecret, whitespace: true, message: _l('请填写密钥') }]}
              >
                <Input.Password autoComplete="new-password" placeholder={source.hasSecret ? '••••••••' : undefined} />
              </Form.Item>
            </>
          )}
          <Form.Item name="icon" label={_l('登录图标')}>
            <IconField provider={provider} siteUrl={auth.siteUrl} loading={loading} onLoading={setLoading} />
          </Form.Item>
          <Form.Item name="description" label={_l('描述')}>
            <Input.TextArea rows={2} maxLength={500} showCount />
          </Form.Item>
        </Form>
      </Modal>
      {guide && (
        <Drawer open size="large" zIndex={1100} title={_l('%0配置指南', provider.name)} onClose={() => setGuide(false)}>
          <SetupGuide provider={source.provider} auth={auth} onOpenNetwork={onOpenNetwork} />
        </Drawer>
      )}
    </>
  );
};

export default SourceDialog;
