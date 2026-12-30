import React from 'react';
import { Button, Flex } from 'ming-ui/antd-components';

function getConfigErrorMessage(status) {
  switch (status) {
    case 'notFound':
      return _l('应用不存在或已被删除');
    case 'invalidSource':
      return _l('此应用不支持通过当前页面配置');
    case 'disabled':
      return _l('组织尚未开启 OAuth 集成');
    default:
      return _l('加载失败');
  }
}

export default function ConfigError({ status, onRetry }) {
  return (
    <Flex vertical align="center" justify="center" gap={20} className="flex">
      <div>{getConfigErrorMessage(status)}</div>
      {status === 'failed' && <Button onClick={onRetry}>{_l('重试')}</Button>}
    </Flex>
  );
}
