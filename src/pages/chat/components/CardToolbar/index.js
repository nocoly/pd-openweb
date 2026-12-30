import React, { Component } from 'react';
import cx from 'classnames';
import _ from 'lodash';
import moment from 'moment';
import { Icon } from 'ming-ui';
import { Dropdown } from 'ming-ui/antd-components';
import { withOpeners } from 'ming-ui/hooks/useFunctionWrapComponent';
import calendar from 'src/api/calendar';
import taskCenter from 'src/api/taskCenter';
import { useCreateShare } from 'src/components/createShare/createShare';
import { useRelationControlModal } from 'src/components/relationControl/useRelationControlModal';
import { useCreateFeed } from 'src/pages/feed/components/createFeed/load';
import * as cardSender from '../../utils/cardSender';
import Constant from '../../utils/constant';
import './index.less';

const getItems = () => [
  {
    name: _l('任务'),
    icon: 'task',
    classname: 'menuItem-task',
    fn: 'onSelectTask',
  },
  {
    name: _l('日程'),
    icon: 'bellSchedule',
    classname: 'menuItem-calendar',
    fn: 'onSelectSchedule',
  },
  {
    name: _l('投票'),
    icon: 'votenobg',
    classname: 'menuItem-votenobg',
    fn: 'onNewVote',
  },
  {
    name: _l('动态'),
    icon: 'chat-inputer-post',
    classname: 'menuItem-post',
    fn: 'onNewFeed',
  },
];

class CardToolbar extends Component {
  constructor(props) {
    super(props);
    const { session } = this.props;
    this.state = {
      visible: false,
    };
    this.acceptor = {
      avatar: session.avatar,
      id: session.id,
      isPost: session.isPost,
      projectId: session.projectId ? session.project.projectId : '',
      type: session.isGroup ? Constant.SESSIONTYPE_GROUP : Constant.SESSIONTYPE_USER,
    };
  }
  get toolItems() {
    const { isGroup } = this.props.session;
    const forbidSuites = _.uniq(md.global.SysSettings.forbidSuites.split('|')).filter(item => item !== '5');
    return getItems().filter(item => {
      if (item.icon === 'task') {
        return !forbidSuites.includes('2');
      }

      if (item.icon === 'bellSchedule') {
        return !forbidSuites.includes('3');
      }

      return isGroup ? !forbidSuites.includes('1') : false;
    });
  }
  handleOpen(item) {
    item.fn && this[item.fn]();
    this.setState({
      visible: false,
    });
  }
  onSelectTask() {
    const { session, onSendCardMsg, openRelationControl } = this.props;

    return cardSender.selectTask(openRelationControl).then(result => {
      if (!result) return;

      if (!session.isGroup) {
        return taskCenter
          .batchAddTaskMember({
            taskIDstr: result.card.entityid,
            memberstr: session.id,
            specialAccounts: {},
          })
          .then(() => {
            onSendCardMsg(result);
          });
      } else {
        onSendCardMsg(result);
      }
    });
  }
  onSelectSchedule() {
    const { session, onSendCardMsg, openRelationControl } = this.props;

    return cardSender.selectSchedule(openRelationControl).then(result => {
      if (!result) return;

      if (!session.isGroup) {
        const calendarOpts = result.card.entityid.split('_');
        return calendar
          .addMembers({
            calendarID: calendarOpts[0],
            memberIDs: session.id,
            specialAccounts: {},
            isAllCalendar: true,
            recurTime: calendarOpts[1] ? moment(calendarOpts[1], 'YYYYMMDDHHmmss', true).toISOString() : '',
          })
          .then(() => {
            onSendCardMsg(result);
          });
      } else {
        onSendCardMsg(result);
      }
    });
  }
  onNewVote() {
    cardSender
      .newVote(this.acceptor, {
        showSuccessTip: false,
        openCreateFeed: this.props.openCreateFeed,
        openCreateShare: this.props.openCreateShare,
      })
      .then(result => {
        this.props.onSendCardMsg(result);
      });
  }
  onNewFeed() {
    cardSender
      .newFeed(this.acceptor, {
        showSuccessTip: false,
        openCreateFeed: this.props.openCreateFeed,
        openCreateShare: this.props.openCreateShare,
      })
      .then(result => {
        this.props.onSendCardMsg(result);
      });
  }
  handleChange(visible) {
    this.setState({
      visible,
    });
  }
  renderMenuItems() {
    return this.toolItems.map(item => ({
      key: item.fn,
      icon: <Icon icon={item.icon} className="Font16 textSecondary" />,
      label: item.name,
      onClick: this.handleOpen.bind(this, item),
    }));
  }
  render() {
    const { visible } = this.state;

    if (!this.toolItems.length) {
      return <div className="ChatPanel-addToolbar noTool" />;
    }

    return (
      <Dropdown
        getPopupContainer={() => document.querySelector('.ChatPanel-wrapper')}
        menu={{ items: this.renderMenuItems(), style: { width: 180 } }}
        open={visible}
        placement="topLeft"
        trigger={['click']}
        onOpenChange={this.handleChange.bind(this)}
      >
        <div className={cx('ChatPanel-addToolbar addToolbarHover')}>
          <i className="icon-plus" />
        </div>
      </Dropdown>
    );
  }
}

export default withOpeners(CardToolbar, {
  openCreateShare: useCreateShare,
  openCreateFeed: useCreateFeed,
  openRelationControl: useRelationControlModal,
});
