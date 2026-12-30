import React from 'react';
import { Icon } from 'ming-ui';
import { Button, Flex, Form, Input } from 'ming-ui/antd-components';
import ListTable from '../../../../../components/ListTable';

const Variables = ({ editing, variables, saving }) => {
  const form = Form.useFormInstance();
  const nameColumn = { title: _l('变量名'), dataIndex: 'key', width: '32%' };
  const valueColumn = { title: _l('变量值'), dataIndex: 'value' };
  const tableProps = { size: 'small', rowKey: 'key', pagination: false, emptyText: _l('暂无环境变量') };

  if (!editing)
    return (
      <ListTable
        {...tableProps}
        dataSource={variables}
        columns={[
          nameColumn,
          {
            ...valueColumn,
            render: value => value || '*****',
          },
        ]}
      />
    );

  return (
    <Form.List name="variables">
      {(fields, { add, remove }) => {
        const existing = name => !!form.getFieldValue(['variables', name, 'originalKey']);
        return (
          <Flex vertical gap={12}>
            <ListTable
              {...tableProps}
              dataSource={fields}
              scroll={{ x: 520 }}
              columns={[
                {
                  ...nameColumn,
                  render: (_, { name }) => (
                    <>
                      <Form.Item name={[name, 'originalKey']} hidden>
                        <Input />
                      </Form.Item>
                      <Form.Item
                        name={[name, 'key']}
                        style={{ margin: 0 }}
                        rules={[
                          {
                            required: true,
                            pattern: /^[A-Z_][A-Z0-9_]*$/,
                            message: _l('仅支持大写字母、数字和下划线，且不得以数字开头'),
                          },
                          {
                            validator: (_, value) =>
                              /^(HAP_COMPUTE_|TENCENTCLOUD_|SCF_)|^(TZ|DATABASE_URL)$/.test(value)
                                ? Promise.reject(new Error(_l('平台保留变量不可编辑')))
                                : Promise.resolve(),
                          },
                        ]}
                      >
                        <Input
                          aria-label={_l('变量名称')}
                          disabled={saving || existing(name)}
                          placeholder={_l('变量名称')}
                        />
                      </Form.Item>
                    </>
                  ),
                },
                {
                  ...valueColumn,
                  render: (_, { name }) => {
                    const saved = existing(name);
                    return (
                      <Form.Item
                        name={[name, 'value']}
                        style={{ margin: 0 }}
                        rules={[{ required: !saved, message: _l('请输入变量值') }]}
                      >
                        <Input.Password
                          aria-label={_l('变量值')}
                          visibilityToggle={!saved}
                          autoComplete="new-password"
                          placeholder={saved ? _l('已设置，输入新值可替换') : _l('请输入变量值')}
                        />
                      </Form.Item>
                    );
                  },
                },
                {
                  title: _l('操作'),
                  width: 96,
                  render: (_, { name }) => (
                    <Button
                      type="text"
                      aria-label={_l('删除变量')}
                      icon={<Icon icon="trash" />}
                      onClick={() => remove(name)}
                    />
                  ),
                },
              ]}
            />
            <Button
              style={{ alignSelf: 'flex-start' }}
              icon={<Icon icon="add" />}
              onClick={() => add({ key: '', value: '' })}
            >
              {_l('添加变量')}
            </Button>
          </Flex>
        );
      }}
    </Form.List>
  );
};

export default Variables;
