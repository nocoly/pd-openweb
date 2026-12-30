import React, { Component } from 'react';
import cx from 'classnames';
import PropTypes from 'prop-types';
import { Checkbox } from 'ming-ui/antd-components';
import Icon from 'ming-ui/components/Icon';
import OpList from './opList';
import User from './user';

export default class Item extends Component {
  static propTypes = {
    id: PropTypes.string,
    name: PropTypes.string,
    add: PropTypes.func,
    remove: PropTypes.func,
    replace: PropTypes.func,
  };

  constructor(props) {
    super(props);

    this.state = {
      showOpList: false,
    };
    this.timer = null;
  }

  renderOpList() {
    const toggleList = flag => {
      if (flag === undefined) {
        this.setState({
          showOpList: !this.state.showOpList,
        });
      } else {
        this.setState({ showOpList: false });
      }
    };

    const { add, replace, remove, move, status } = this.props;
    const listProps = {
      toggleList: () => {
        toggleList(false);
      },
      showAddBtn: status === 1,
      add,
      replace,
      remove,
      move,
    };
    return (
      <div className="opList">
        <Icon
          icon="more_horiz"
          className="itemOperator"
          onClick={() => {
            toggleList();
          }}
        />
        {this.state.showOpList ? <OpList {...listProps} /> : null}
      </div>
    );
  }

  render() {
    const { isHighLight, auth, status, batchMode, checked, selectionDisabled, onSelect, fullname } = this.props;
    const isDisabled = status !== 1;
    const itemClassName = cx('node', {
      disabled: isDisabled,
      hoverBorderColorPrimary: !isDisabled,
      'bgColorPrimaryTransparent borderColorPrimary': isHighLight,
      batchNode: batchMode,
    });
    return (
      <div
        className="InlineBlock Relative pRight40 nodeWrapper"
        onMouseLeave={() => {
          this.setState({ showOpList: false });
        }}
      >
        <div className={itemClassName}>
          {batchMode && (
            <Checkbox
              checked={!!checked}
              disabled={!!selectionDisabled}
              onChange={onSelect}
              aria-label={_l('选择 %0', fullname)}
              className="reportRelationNodeCheckbox"
            />
          )}
          <User {...this.props} />
        </div>
        {auth && !batchMode ? this.renderOpList() : null}
      </div>
    );
  }
}
