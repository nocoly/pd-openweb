import React, { useState } from 'react';
import _ from 'lodash';
import styled from 'styled-components';
import { Icon, UserHead } from 'ming-ui';
import SelectUser from 'mobile/components/SelectUser';
import { getTabTypeBySelectUser } from 'src/utils/domain/control/controlSelection';
import FilterRule from './FilterRule';

const UsersCon = styled.div`
  position: relative;
  padding-right: ${props => (props.$showArrow ? '24px' : '0')};
  .addBtn {
    display: inline-block;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    background: var(--color-background-secondary);
    text-align: center;
    line-height: 26px;
    font-size: 16px;
    color: var(--color-text-tertiary);
  }
  .rightArrow {
    position: absolute;
    top: 0;
    right: 0;
    display: flex;
    align-items: center;
    height: 28px;
    line-height: 1;
    font-size: 16px;
    color: var(--color-text-placeholder);
  }
`;
const UserItem = styled.span`
  display: inline-flex;
  align-items: center;
  vertical-align: middle;
  height: 28px;
  background: var(--color-background-secondary);
  border-radius: 14px;
  margin: 0 8px 10px 0;
  padding-right: 5px;
  max-width: 100%;
  box-sizing: border-box;
  line-height: 28px;
  .userAvatar {
    flex-shrink: 0;
    width: 28px;
    height: 28px;
    border-radius: 50%;
  }
  .userName {
    min-width: 0;
    white-space: nowrap;
    text-overflow: ellipsis;
    overflow: hidden;
    margin: 0 8px 0 8px;
    max-width: 180px;
  }
  > .icon {
    flex-shrink: 0;
  }
`;

const emptyAvatar = _.get(md, 'global.FileStoreConfig.pictureHost')
  ? md.global.FileStoreConfig.pictureHost + '/UserAvatar/undefined.gif?imageView2/1/w/100/h/100/q/90'
  : '';

export default function Users(props) {
  const { control, values = [], onChange = () => {}, projectId, appId, isMultiple, advancedSetting } = props;
  const { shownullitem, nullitemname, navshow, navfilters = '[]' } = advancedSetting;
  const [showSelectUser, setShowSelectUser] = useState(false);
  const [showFilterRule, setShowFilterRule] = useState(false);
  const nullItemName = nullitemname || _l('为空');
  const userType = getTabTypeBySelectUser(control);
  const staticAccounts = safeParse(navfilters)
    .map(safeParse)
    .map(v => ({
      accountId: v.id,
      fullname: v.name,
      avatar: v.avatar,
    }));

  const openSelectUser = () => {
    if (shownullitem === '1' && navshow === '2' && !staticAccounts.length && userType !== 2) {
      alert(_l('暂无可选成员'), 3);
      return;
    }

    setShowSelectUser(true);
  };

  const pickUser = () => {
    if (shownullitem === '1') {
      setShowFilterRule(true);
    } else {
      openSelectUser();
    }
  };

  const onSave = users => {
    onChange({
      values: isMultiple
        ? _.uniqBy([...values.filter(item => item.accountId !== 'isEmpty'), ...users], 'accountId')
        : users,
    });
  };

  // 删除
  const deleteCurrentUser = item => {
    onChange({ values: values.filter(v => v.accountId !== item.accountId) });
  };

  return (
    <div className="controlWrapper">
      <div className="Font14 bold mBottom15 controlName">{control.controlName}</div>
      <UsersCon $showArrow={!isMultiple && values.length > 0}>
        {values.map(item => {
          return (
            <UserItem key={item.accountId}>
              {/* <img src={item.avatar} alt="" className="userAvatar" /> */}
              <UserHead
                className="userAvatar"
                user={{
                  userHead: item.avatar || emptyAvatar,
                  accountId: item.accountId,
                }}
                size={28}
                appId={appId}
                projectId={projectId}
              />
              <span className="userName">{item.accountId === 'isEmpty' ? nullItemName : item.fullname}</span>
              <Icon icon="close" onClick={() => deleteCurrentUser(item)} />
            </UserItem>
          );
        })}
        {((!isMultiple && _.isEmpty(values)) || isMultiple) && (
          <span className="addBtn" onClick={pickUser}>
            <Icon icon="add" />
          </span>
        )}
        {!isMultiple && !_.isEmpty(values) && (
          <Icon onClick={pickUser} icon="arrow-right-border" className="rightArrow" />
        )}
      </UsersCon>

      <FilterRule
        visible={showFilterRule}
        nullItemName={nullItemName}
        onClose={() => setShowFilterRule(false)}
        onSelectEmpty={() => {
          onChange({ values: [{ accountId: 'isEmpty', fullname: nullItemName }] });
          setShowFilterRule(false);
        }}
        onSelectValue={() => {
          setShowFilterRule(false);
          openSelectUser();
        }}
      />

      {showSelectUser && (
        <SelectUser
          projectId={projectId}
          visible={true}
          type="user"
          userType={userType}
          appId={appId || ''}
          onlyOne={!isMultiple}
          advancedSetting={{ ...advancedSetting, shownullitem: '0' }}
          onClose={() => setShowSelectUser(false)}
          onSave={onSave}
          staticAccounts={navshow === '2' ? staticAccounts : []}
        />
      )}
    </div>
  );
}
