import React, { Component } from 'react';
import cx from 'classnames';
import _ from 'lodash';
import { Icon } from 'ming-ui';
import { Tooltip } from 'ming-ui/antd-components';
import instance from 'src/pages/workflow/api/instanceVersion';
import store from 'src/redux/configureStore';
import './index.less';

export const getTodoCount = (params = {}) => {
  // 全部应用和单个应用可同时查询，不能取消其他调用方的计数请求。
  return instance.getTodoCount(params).then(list => {
    const mySponsor = list[0]; // 我的发起
    const waitingWrite = list[3]; // 待填写
    const waitingApproval = list[4]; // 待审批
    const waitingExamine = list[5]; // 待查看

    const waitingDispose = waitingWrite + waitingApproval; // 待处理
    const myProcessCount = waitingDispose + waitingExamine; // 我的流程总数

    return {
      mySponsor,
      waitingWrite,
      waitingApproval,
      waitingExamine,
      waitingDispose,
      myProcessCount,
    };
  });
};

export default class Entry extends Component {
  render() {
    const { countData, onClick, type, renderContent, className, scopeTrigger } = this.props;
    const count = countData ? (countData.waitingDispose > 99 ? '99+' : countData.waitingDispose) : 0;
    const { waitingExamine = 0 } = countData || {};
    const isNative = ['native', 'integration'].includes(type);
    const { iconColor } = store.getState().appPkg;

    if (_.isFunction(renderContent)) {
      return renderContent({ count, waitingExamine, scopeTrigger }, onClick);
    }

    return (
      <Tooltip title={_l('流程待办')}>
        <div
          className={`myProcessHeader pointer mRight10 ${isNative ? 'textSecondary' : 'textWhite'} ${className}`}
          onClick={onClick}
        >
          <Icon
            icon={cx('task_alt', { appIcon: !isNative })}
            className={cx('mRight5', { Font24: isNative, Font20: !isNative })}
          />
          {!!count && (
            <span className={`count ${isNative ? 'native' : 'app'}`} style={{ color: isNative ? '' : iconColor }}>
              {count}
            </span>
          )}
          {!!waitingExamine && !count && <span className="weakCount"></span>}
          {scopeTrigger}
        </div>
      </Tooltip>
    );
  }
}
