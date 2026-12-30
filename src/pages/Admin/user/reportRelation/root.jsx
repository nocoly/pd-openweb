import React, { Component, Fragment } from 'react';
import { connect } from 'react-redux';
import cx from 'classnames';
import { LoadDiv } from 'ming-ui';
import { Checkbox, Tooltip } from 'ming-ui/antd-components';
import projectSettingController from 'src/api/projectSetting';
import { fetchRootSubordinates, initRoot, setBatchMode, updateCollapse } from './actions';
import { setStructureForAll, setStructureSelfEdit } from './common';
import BatchActions from './components/BatchActions';
import Node from './components/node';
import NodeDialog from './components/NodeDialog';
import SearchInput from './components/searchBox';

class Root extends Component {
  constructor(props) {
    super(props);
    this.state = {
      auth: props.from != 'myReport',
      authForAll: false,
      searchUser: undefined,
      nodeDialogVisible: false,
      rootLoading: true,
    };
  }

  componentDidMount() {
    const { dispatch } = this.props;
    dispatch(setBatchMode(false));
    dispatch(initRoot());
    dispatch(fetchRootSubordinates('')).finally(() => {
      if (!this.isUnmounted) {
        this.setState({ rootLoading: false });
      }
    });
    dispatch(updateCollapse());

    projectSettingController
      .getStructureForAll({
        projectId: this.props.projectId,
      })
      .then(auth => {
        this.setState({
          authForAll: auth.allowStructureForAll,
          allowStructureSelfEdit: auth.allowStructureSelfEdit,
        });
      });
  }

  componentWillUnmount() {
    this.isUnmounted = true;
  }

  changeSubordinate = checked => {
    setStructureSelfEdit({
      projectId: this.props.projectId,
      isAllowStructureSelfEdit: !checked,
    }).then(() => {
      this.setState({
        allowStructureSelfEdit: !checked,
      });
    });
  };

  changeReporting = checked => {
    setStructureForAll({
      projectId: this.props.projectId,
      forAll: !checked,
    }).then(() => {
      this.setState({
        authForAll: !checked,
      });
    });
  };

  render() {
    const { batchMode, selectedIds, dispatch, treeVersion, movingIds } = this.props;
    const { auth, authForAll, allowStructureSelfEdit, searchUser, nodeDialogVisible, rootLoading } = this.state;

    return (
      <Fragment>
        {auth && (
          <div className="AppAdminReportRelation rootBoardHeader flexRow">
            <div className="Font17 flex Bold">
              {_l('汇报关系')}
              <Tooltip
                title={
                  <span className="textWhite">
                    {_l(
                      '在工作表和工作流的汇报关系检索时，若当前用户的所有下级用户总数超过2000（含），系统将默认仅获取当前用户的“直属下一级”所有用户。',
                    )}
                    <div>{_l('注：用户离职时不会被移出汇报关系，您可以手动移除')}</div>
                  </span>
                }
                placement="top"
              >
                <i className="icon-info_outline textTertiary mLeft5" />
              </Tooltip>
            </div>

            <Fragment>
              <Tooltip title={_l('勾选后允许员工在「个人账户/我的组织/我的汇报关系」中管理下属')} placement="top">
                <span className="rootBoardHeaderTips">
                  <Checkbox
                    checked={allowStructureSelfEdit}
                    onChange={event => this.changeSubordinate(!event.target.checked, undefined, event)}
                    className="mLeft15"
                  >
                    {_l('允许员工自行管理下属')}
                  </Checkbox>
                </span>
              </Tooltip>
              <Tooltip title={_l('勾选后允许员工在「个人账户/我的组织/我的汇报关系」中查看汇报关系')} placement="top">
                <span className="rootBoardHeaderTips">
                  <Checkbox
                    checked={authForAll}
                    onChange={event => this.changeReporting(!event.target.checked, undefined, event)}
                    className="mLeft15"
                  >
                    {_l('全员可以查看汇报关系')}
                  </Checkbox>
                </span>
              </Tooltip>
            </Fragment>
          </div>
        )}
        <div className={cx('AppAdminReportRelation mainContent rootBoard box-sizing', { rootBoardBox: auth })}>
          <div className="card pAll20 box-sizing mLeft16 mRight16 h100">
            {auth && (
              <div className="reportRelationActions">
                <BatchActions
                  batchMode={batchMode}
                  selectedIds={selectedIds}
                  dispatch={dispatch}
                  movingIds={movingIds}
                  disabled={rootLoading}
                />
                <SearchInput onChange={user => this.setState({ searchUser: user, nodeDialogVisible: true })} />
              </div>
            )}
            {nodeDialogVisible && (
              <NodeDialog
                key={treeVersion}
                auth={auth}
                id={searchUser.accountId}
                user={searchUser}
                handleClose={() => {
                  this.setState({
                    nodeDialogVisible: false,
                    searchUser: undefined,
                  });
                }}
                selectSearchUser={user => {
                  this.setState({ searchUser: user });
                }}
              />
            )}
            <div
              className="wrapper"
              ref={el => {
                this.wrapper = el;
              }}
            >
              {rootLoading ? (
                <LoadDiv className="reportRelationRootLoading" />
              ) : (
                <Node
                  auth={auth}
                  projectId={this.props.projectId}
                  batchMode={auth && batchMode}
                  selectedIds={auth ? selectedIds : undefined}
                />
              )}
            </div>
          </div>
        </div>
      </Fragment>
    );
  }
}

export default connect(({ batchMode, selectedIds, treeVersion, movingIds }) => ({
  batchMode,
  selectedIds,
  treeVersion,
  movingIds,
}))(Root);
