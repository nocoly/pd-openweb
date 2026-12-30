import React, { Component } from 'react';
import cx from 'classnames';
import _ from 'lodash';
import { Checkbox, Flex } from 'ming-ui/antd-components';
import NoData from './NoData';
import { isAccountChecked, isAccountIncluded } from './selection';
import User from './User';

export default class ExtraUserList extends Component {
  render() {
    let data = this.props.data;
    const { fixedOptions = [] } = this.props;

    if (fixedOptions.length || (data.list && data.list.length)) {
      const currentId = _.get(
        _.find([...fixedOptions, ...(data.list || [])], (i, idx) => idx === this.props.currentIndex),
        'accountId',
      );

      return (
        <div>
          {!!fixedOptions.length && (
            <div className="GSelect-fixedOptions">
              {fixedOptions.map(option => (
                <Flex
                  key={option.accountId}
                  id={`GSelect-User-${option.accountId}`}
                  className={cx('GSelect-User', { hoverSearchUserItem: currentId === option.accountId })}
                  align="center"
                  gap={12}
                  onClick={() => {
                    if (!isAccountIncluded(option, this.props.selectedAccountIds)) this.props.onChange(option);
                  }}
                >
                  <Checkbox
                    checked={isAccountChecked(option, this.props.selectedUsers, this.props.selectedAccountIds)}
                    disabled={isAccountIncluded(option, this.props.selectedAccountIds)}
                  />
                  <span>{option.fullname}</span>
                </Flex>
              ))}
            </div>
          )}
          {data.list && data.list.length ? (
            <div>
              {data.list.map(user => (
                <User
                  user={user}
                  projectId={this.props.projectId}
                  onChange={this.props.onChange}
                  checked={isAccountChecked(user, this.props.selectedUsers, this.props.selectedAccountIds)}
                  key={'user' + user.accountId}
                  currentId={currentId}
                  disabled={isAccountIncluded(user, this.props.selectedAccountIds)}
                />
              ))}
            </div>
          ) : null}
        </div>
      );
    }

    return <NoData>{this.props.keywords ? _l('无搜索结果') : _l('暂无成员')}</NoData>;
  }
}
