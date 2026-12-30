import React from 'react';
import { connect } from 'react-redux';
import cx from 'classnames';
import _ from 'lodash';
import PropTypes from 'prop-types';
import { Button, Input, Popover, Tooltip } from 'ming-ui/antd-components';
import { useDialogSelectUser } from 'ming-ui/functions/dialogSelectUser';
import { withOpeners } from 'ming-ui/hooks/useFunctionWrapComponent';
import DateFilter from 'src/components/DateFilter';
import postEnum from '../../../constants/postEnum';
import { changeFontSize, changeListType, filter } from '../../../redux/postActions';
import { Tab, Tabs } from '../../common/tabs/tabs';
import './postFilter.css';

const MAX_TIP_ACCOUNTS = 5;
const MAX_FILTER_ACCOUNTS = 50;

/**
 * 首页动态列表的头部筛选器
 */
class HomePostFilter extends React.Component {
  static propTypes = {
    dispatch: PropTypes.func,
    openDialogSelectUser: PropTypes.func,
    fontSize: PropTypes.number,
    searchKeywords: PropTypes.string,
    title: PropTypes.string,
    options: PropTypes.shape({
      listType: PropTypes.string,
      projectId: PropTypes.string,
      groupId: PropTypes.string,
      accountId: PropTypes.string,
      filterAccounts: PropTypes.array,
      startDate: PropTypes.string,
      endDate: PropTypes.string,
    }),
  };

  state = { searchPopoverOpen: false };

  setFontSize = step => {
    const fontSize = this.props.fontSize + step;
    this.props.dispatch(changeFontSize(fontSize));
  };

  handleSelectMy = () => {
    this.props.dispatch(changeListType({ listType: postEnum.LIST_TYPE.user, accountId: md.global.Account.accountId }));
  };

  handleSelectIReply = () => {
    this.props.dispatch(
      changeListType({ listType: postEnum.LIST_TYPE.ireply, accountId: md.global.Account.accountId }),
    );
  };

  searchPost = (nextOptions = {}) => {
    const { options } = this.props;
    // 关键词默认沿用当前生效的搜索条件（含左侧导航搜索），避免选人、选日期时丢失
    const {
      keywords = options.keywords,
      filterAccounts = options.filterAccounts,
      startDate = options.startDate,
      endDate = options.endDate,
    } = nextOptions;

    this.props.dispatch(
      filter({
        keywords: keywords || null,
        filterAccounts: _.isEmpty(filterAccounts) ? null : filterAccounts,
        startDate,
        endDate,
      }),
    );
  };

  /** 选人弹层默认定位到当前网络 */
  getSelectUserProjectId() {
    const { options } = this.props;

    if (options.projectId) return options.projectId;

    const projects = _.get(md, 'global.Account.projects') || [];
    let currentProjectId = '';

    try {
      currentProjectId = localStorage.getItem('currentProjectId');
    } catch {
      /* 浏览器禁用本地存储时回落到第一个网络 */
    }

    if (currentProjectId && projects.some(project => project.projectId === currentProjectId)) {
      return currentProjectId;
    }

    return _.get(projects, '0.projectId') || '';
  }

  /** 仅「全部动态」支持按人员筛选，与左侧导航「全部动态」的选中条件保持一致 */
  isAccountFilterVisible() {
    const { options } = this.props;

    return (
      options.listType === postEnum.LIST_TYPE.project &&
      !options.groupId &&
      !options.accountId &&
      !options.projectId &&
      options.projectId !== ''
    );
  }

  // 接口不支持人员筛选与关键词搜索同时生效，两者互斥：已选人员时禁用搜索，已有关键词时禁用人员筛选
  isSearchDisabled() {
    return this.isAccountFilterVisible() && !_.isEmpty(this.props.options.filterAccounts);
  }

  isAccountFilterDisabled() {
    return !!this.props.options.keywords;
  }

  /** 已选人员过多时只展示前几个，避免 Tooltip 过长 */
  getAccountFilterTip() {
    const filterAccounts = this.props.options.filterAccounts || [];

    if (this.isAccountFilterDisabled()) return _l('搜索时不支持按人员筛选，请先清除搜索');

    if (!filterAccounts.length) return _l('通过人员筛选');

    const names = filterAccounts.slice(0, MAX_TIP_ACCOUNTS).map(account => account.fullname);

    return filterAccounts.length > MAX_TIP_ACCOUNTS
      ? _l('%0 等 %1 人', names.join('、'), filterAccounts.length)
      : names.join('、');
  }

  handleClearAccounts = () => {
    this.searchPost({ filterAccounts: null });
  };

  handleSelectAccounts = () => {
    const { options } = this.props;

    this.props.openDialogSelectUser({
      SelectUserSettings: {
        projectId: this.getSelectUserProjectId(),
        selectedUsers: options.filterAccounts || [],
        // 允许在弹层内取消全部人员后确认，以此清除筛选
        allowSelectNull: true,
        maxCount: MAX_FILTER_ACCOUNTS,
        callback: (users = []) => {
          this.searchPost({ filterAccounts: users });
        },
      },
    });
  };

  handleSearch = event => {
    this.searchPost({ keywords: event.currentTarget.value });
    this.setState({ searchPopoverOpen: false });
  };

  handleClearSearch = () => {
    this.searchPost({ keywords: null });
  };

  handleSearchPopoverOpenChange = searchPopoverOpen => {
    if (searchPopoverOpen && this.isSearchDisabled()) return;
    this.setState({ searchPopoverOpen });
  };

  render() {
    const { options } = this.props;
    const allowDecreaseFontSize = (md.cheat && md.cheat.unlimitFontSize) || this.props.fontSize > 12;
    const allowIncreaseFontSize = (md.cheat && md.cheat.unlimitFontSize) || this.props.fontSize < 14;
    const isIReply = options.listType === postEnum.LIST_TYPE.ireply;
    // 切换到其它 tab 时 changeListType 会以默认值重置 filterAccounts
    const showAccountFilter = this.isAccountFilterVisible();
    const searchDisabled = this.isSearchDisabled();
    const accountFilterDisabled = this.isAccountFilterDisabled();
    const filterAccounts = options.filterAccounts || [];

    let left;

    if (options.accountId !== md.global.Account.accountId) {
      // 群组或个人首页
      left = <div className="left flex postListTitle">{this.props.title || _l('动态墙')}</div>;
    } else if (options.accountId) {
      // 我的主页
      left = (
        <div className="left flex listTypeFilter">
          <Tabs>
            <Tab focused={options.listType === postEnum.LIST_TYPE.user} onClick={this.handleSelectMy}>
              <span className="tabItemContent">{_l('我发布的')}</span>
            </Tab>
            <Tab focused={isIReply} onClick={this.handleSelectIReply}>
              <span className="tabItemContent">{_l('我回复的')}</span>
            </Tab>
          </Tabs>
        </div>
      );
    } else {
      left = (
        <div className="left flex postListTitle">{isIReply ? _l('我回复的') : this.props.title || _l('动态墙')}</div>
      );
    }

    return (
      <div className="postHeader homePostFilter flexRow alignItemsCenter w100 clearfix">
        {left}
        <div className="searchFilter Right flexRow alignItemsCenter pRight10">
          <Tooltip title={searchDisabled ? _l('按人员筛选时不支持搜索，请先清除人员筛选') : _l('搜索动态')}>
            <Popover
              placement="bottomRight"
              trigger="click"
              open={this.state.searchPopoverOpen}
              onOpenChange={this.handleSearchPopoverOpenChange}
              content={
                <Input
                  allowClear
                  autoFocus
                  defaultValue={this.props.searchKeywords || ''}
                  placeholder={_l('回车搜索')}
                  style={{ width: 220 }}
                  onClear={this.handleClearSearch}
                  onPressEnter={this.handleSearch}
                />
              }
            >
              <Button
                type="text"
                size="small"
                aria-label={_l('搜索动态')}
                disabled={searchDisabled}
                icon={
                  <i
                    className={cx('icon-search Font18', {
                      colorPrimary: !searchDisabled && this.props.searchKeywords,
                      textSecondary: !searchDisabled && !this.props.searchKeywords,
                    })}
                  />
                }
              />
            </Popover>
          </Tooltip>
          {showAccountFilter && (
            <div className="accountFilter flexRow alignItemsCenter">
              <Tooltip title={this.getAccountFilterTip()}>
                <Button
                  type="text"
                  size="small"
                  aria-label={_l('通过人员筛选')}
                  disabled={accountFilterDisabled}
                  icon={
                    <i
                      className={cx('icon-group Font18', {
                        colorPrimary: !accountFilterDisabled && filterAccounts.length,
                        textSecondary: !accountFilterDisabled && !filterAccounts.length,
                      })}
                    />
                  }
                  onClick={this.handleSelectAccounts}
                >
                  {!!filterAccounts.length && <span className="colorPrimary Font14">({filterAccounts.length})</span>}
                </Button>
              </Tooltip>
              {!!filterAccounts.length && (
                <Tooltip title={_l('清除人员筛选')}>
                  <i
                    className="icon-closeelement-bg-circle accountFilterClear"
                    role="button"
                    aria-label={_l('清除人员筛选')}
                    onClick={this.handleClearAccounts}
                  />
                </Tooltip>
              )}
            </div>
          )}
          <Tooltip title={options.startDate ? _l('%0 至 %1', options.startDate, options.endDate) : _l('通过时间筛选')}>
            <DateFilter
              onChange={(startDate, endDate) => {
                this.searchPost({
                  startDate: startDate ? startDate.format('YYYY-MM-DD') : null,
                  endDate: endDate ? endDate.format('YYYY-MM-DD') : null,
                });
              }}
            >
              <Button
                className={cx({ hide: isIReply })}
                type="text"
                size="small"
                aria-label={_l('通过时间筛选')}
                icon={
                  <i
                    className={cx(
                      'icon-task_custom_today Font18',
                      options.startDate ? 'colorPrimary' : 'textSecondary',
                    )}
                  />
                }
              />
            </DateFilter>
          </Tooltip>
          <div className="filterDivider" />
          <div className="InlineBlock">
            <Button
              className="Normal"
              type="text"
              size="small"
              disabled={!allowDecreaseFontSize}
              onClick={() => this.setFontSize(-1)}
            >
              A-
            </Button>
            <Button
              className="Normal"
              type="text"
              size="small"
              disabled={!allowIncreaseFontSize}
              onClick={() => this.setFontSize(1)}
            >
              A+
            </Button>
          </div>
        </div>
      </div>
    );
  }
}

export default withOpeners(connect(state => state.post)(HomePostFilter), { openDialogSelectUser: useDialogSelectUser });
