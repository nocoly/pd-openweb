import React, { useState } from 'react';
import _ from 'lodash';
import styled from 'styled-components';
import { Button, Flex } from 'ming-ui/antd-components';
import ApiScopeList, {
  DEFAULT_DISABLED_SCOPE_CODES,
  getSelectAllState,
  normalizeScopeCodes,
  toggleAllScopeCodes,
} from 'src/pages/Admin/components/ApiScopeList';
import { ConfigContent } from '../components/ConfigLayout';

const Content = styled(ConfigContent)`
  .scopeAction {
    height: 28px;
    padding-inline: 14px;
    border-radius: 3px;
    background: var(--color-background-secondary);
    color: var(--color-text-secondary);
    font-size: 13px;
    font-weight: 400;
    line-height: 28px;
    &:not(:disabled):hover {
      background: var(--color-background-hover);
      color: var(--color-primary);
    }
  }
`;

export default function ApiPermissions({ app, onSave, saving, onHasChangesChange, readOnly = false }) {
  const [scopeCodes, setScopeCodes] = useState(app.scopeCodes);
  const hasChanges = _.xor(scopeCodes, app.scopeCodes).length > 0;
  // 已有应用使用后端权限目录，仅在展示时将组织的区域信息接口放到末尾。
  const displayScopes = app.scopes?.map(scope =>
    scope.code === 50000 && Array.isArray(scope.children)
      ? {
          ...scope,
          children: [
            ...scope.children.filter(child => child.code !== 50300),
            ...scope.children.filter(child => child.code === 50300),
          ],
        }
      : scope,
  );

  const changeCodes = codes => {
    if (readOnly || saving) return;
    setScopeCodes(codes);
    onHasChangesChange(_.xor(codes, app.scopeCodes).length > 0, codes);
  };

  return (
    <Content gap={16}>
      <Flex vertical gap={8} className="flex minHeight0">
        <Flex vertical gap={8}>
          <div className="Font16 Bold">{_l('接口权限')}</div>
          {!readOnly && (
            <div className="textSecondary">{_l('用于配置集成的访问权限，权限变更保存后，用户需重新授权。')}</div>
          )}
        </Flex>
        {!readOnly && (
          <Flex gap={6} justify="flex-end">
            <Button
              type="text"
              size="small"
              className="scopeAction"
              disabled={saving}
              onClick={() =>
                changeCodes(
                  getSelectAllState(app.scopes, scopeCodes).checked
                    ? scopeCodes
                    : toggleAllScopeCodes(app.scopes, scopeCodes),
                )
              }
            >
              {_l('全选')}
            </Button>
            <Button
              type="text"
              size="small"
              className="scopeAction"
              disabled={saving}
              onClick={() =>
                changeCodes(
                  normalizeScopeCodes(
                    app.scopes,
                    scopeCodes.filter(code => DEFAULT_DISABLED_SCOPE_CODES.includes(code)),
                  ),
                )
              }
            >
              {_l('清空')}
            </Button>
          </Flex>
        )}
        <ApiScopeList
          scopes={displayScopes}
          codes={readOnly ? app.scopeCodes : scopeCodes}
          showCheckbox={!readOnly}
          checkboxDisabled={saving}
          onChange={changeCodes}
        />
      </Flex>
      {!readOnly && (
        <Flex className="configActions">
          <Button
            type="primary"
            loading={saving}
            disabled={!hasChanges}
            onClick={() => !saving && hasChanges && onSave({ scopeCodes })}
          >
            {_l('保存')}
          </Button>
        </Flex>
      )}
    </Content>
  );
}
