import React, { Component, Fragment } from 'react';
import cx from 'classnames';
import _ from 'lodash';
import { Select } from 'ming-ui/antd-components';
import { isSandboxEnvironment } from 'src/utils/domain/app/sandbox';
import { APP_TYPE } from '../../../enum';
import { getIcons } from '../../../utils';
import { DeletedOrUnopenedSandboxTitle, getSandboxAppUrl } from '../AppSelectTitle';

export default class SelectNodeObject extends Component {
  /**
   * dropdown title
   */
  renderTitle(item) {
    const { isIntegration, sandboxAppId, sandboxAppType, sandboxAppUrl } = this.props;
    const showDeletedSandboxTitle =
      isSandboxEnvironment() && !isIntegration && (!item.appId || !item.appName) && !_.isEmpty(item);

    return (
      <Fragment>
        <span
          className={cx(
            getIcons(item.nodeTypeId, item.appType, item.actionId),
            item.nodeId ? 'Font16 textSecondary' : 'Font18 errorColor',
          )}
        />
        <span className={cx('Font13 mLeft5', { errorColor: !item.nodeId })}>{item.nodeName || _l('节点已删除')}</span>

        {showDeletedSandboxTitle ? (
          <span className="Font13 mLeft5 textSecondary">
            <DeletedOrUnopenedSandboxTitle
              url={
                sandboxAppUrl ||
                getSandboxAppUrl({
                  ...item,
                  appId: item.appId || sandboxAppId,
                  appType: item.appType || sandboxAppType,
                })
              }
            />
          </span>
        ) : isIntegration || item.appType === APP_TYPE.LOOP_PROCESS ? null : item.appId ? (
          <Fragment>
            <span className="Font13 mLeft5 bold">{item.appTypeName}</span>
            <span className="Font13 mLeft5 bold">{`“${item.appName}”`}</span>
          </Fragment>
        ) : !_.isEmpty(item) ? (
          <span className="Font13 mLeft5 textSecondary">{_l('工作表已删除')}</span>
        ) : null}
      </Fragment>
    );
  }

  /**
   * dropdown list item
   */
  renderDropdownItem(item) {
    const { isIntegration } = this.props;

    return (
      <div className="flexRow alignItemsCenter">
        <span className={cx('Font16 textSecondary', getIcons(item.nodeTypeId, item.appType, item.actionId))} />
        <span className={cx('Font13 mLeft5 ellipsis flex', { textSecondary: !item.appId })}>{item.nodeName}</span>
        {isIntegration || item.appType === APP_TYPE.LOOP_PROCESS ? null : item.appId && item.appName ? (
          <Fragment>
            <span className="Font13 mLeft5 bold">{item.appTypeName}</span>
            <span className="Font13 mLeft5 bold ellipsis" style={{ maxWidth: 150 }}>{`“${item.appName}”`}</span>
          </Fragment>
        ) : (
          <span className="Font13 mLeft5 textSecondary">
            <i className="icon-info_outline Font14 mRight5" />
            {_l('设置此节点后才能选择')}
          </span>
        )}
      </div>
    );
  }

  render() {
    const { isIntegration, appList, selectNodeId, selectNodeObj, onChange, smallBorder, disabled = false } = this.props;
    const list = (appList || []).map(item => {
      return {
        label: this.renderDropdownItem(item),
        value: item.nodeId,
        disabled: (!item.appId || !item.appName) && !isIntegration,
      };
    });

    return (
      <Select
        className={cx(
          'flowDropdown mTop10',
          { 'errorBorder errorBG': selectNodeId && !selectNodeObj.nodeId },
          { flowDropdownBorder: !smallBorder },
        )}
        options={list}
        value={selectNodeId || undefined}
        disabled={disabled}
        labelRender={() => selectNodeId && this.renderTitle(selectNodeObj)}
        onChange={onChange}
      />
    );
  }
}
