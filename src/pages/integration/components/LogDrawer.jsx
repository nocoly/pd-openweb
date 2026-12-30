import React, { useEffect } from 'react';
import { useSetState } from 'react-use';
import cx from 'classnames';
import moment from 'moment';
import styled from 'styled-components';
import { Icon, LoadDiv } from 'ming-ui';
import { ConfigProvider, Drawer, Select } from 'ming-ui/antd-components';
import Oauth2Ajax from 'src/pages/workflow/api/oauth2';
import { Table } from 'src/ming-ui/antd-components/AsyncAntd';
import LogDialog from 'src/pages/integration/apiIntegration/ConnectWrap/content/TokenLog/LogDialog';
import { TableWrap } from 'src/pages/integration/apiIntegration/style';
import LogTimeRangePicker from 'src/pages/integration/components/LogTimeRangePicker';
import { formatProjectDate } from 'src/utils/services/projectDate';

const Wrap = styled.div`
  background: var(--color-background-primary);
  padding: 12px 24px 30px;
  width: 100%;
  max-width: 800px;
  margin: 0 auto;
  .moreBtn {
    height: 36px;
    line-height: 36px;
    border: 1px solid var(--color-border-secondary);
    border-radius: 20px;
    padding: 0 48px;
    color: var(--color-primary);
  }
  .noData {
    text-align: center;
    padding-bottom: 140px;
    .iconCon {
      width: 130px;
      height: 130px;
      line-height: 130px;
      background: var(--color-background-secondary) !important;
      color: var(--color-text-tertiary);
      border-radius: 50%;
      margin: 80px auto 0;
    }
  }
  .hap-table {
    tr {
      display: flex;
    }
    td,
    th {
      padding: 15px 8px !important;
      flex: 1;
      .fromTxt a {
        color: var(--color-text-title) !important;
      }
      &:nth-child(1) {
        flex: 3;
      }
      &:nth-child(4),
      &:nth-child(3) {
        flex: 2;
      }
    }
    tr:hover {
      td,
      th {
        .fromTxt {
          color: var(--color-primary) !important;
          a {
            color: var(--color-primary) !important;
          }
        }
      }
    }
  }
  .logSearch {
    width: 155px;
    input {
      width: 100%;
    }
  }
  .pickUser {
    border-width: 1px;
    border-style: solid;
    border-color: var(--color-border-primary);
    height: 36px;
    width: 100px;
    box-sizing: border-box;
    border-radius: 4px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 5px 8px;
    .activeCon {
      width: 20px;
      height: 100%;
    }
    .add,
    .closeIcon {
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%);
    }
    .add {
      z-index: 1;
      opacity: 1;
    }
    .closeIcon {
      z-index: 0;
      opacity: 0;
    }
    &:hover {
      border-color: var(--color-primary);
    }
    &.hs {
      &:hover {
        .add {
          z-index: 0;
          opacity: 0;
        }
        .closeIcon {
          z-index: 1;
          opacity: 1;
        }
      }
    }
  }
  .dropSearchType,
  .statusDropdown {
    width: 94px;
  }
`;

export default function (props) {
  const { showRefreshLog, onClose } = props;
  const [{ list, id, show, loading, pageIndex, isAll, keyWord, type, status, time, user }, setState] = useSetState({
    list: [],
    id: '',
    show: false,
    loading: false,
    pageIndex: 1,
    isAll: false,
    keyWord: '', //
    type: '', //日志类型
    status: '', //状态
    time: ['', ''],
    user: {},
  });

  const getRefreshClientCredentialsLogs = () => {
    if (isAll || loading) {
      return;
    }

    setState({ loading: true });
    let obj = {};

    if (time[0]) {
      obj.startDate = time[0].format('YYYY/MM/DD HH:mm');
    }

    if (time[1]) {
      obj.endDate = time[1].format('YYYY/MM/DD HH:mm');
    }

    Oauth2Ajax.getRefreshClientCredentialsLogs(
      {
        id: props.processId,
        pageSize: 50,
        pageIndex,
        title: keyWord,
        status,
        ...obj,
        type, //日志类型
        // createBy: user.accountId,
      },
      { isIntegration: true },
    ).then(res => {
      setState({
        list: pageIndex === 1 ? res : list.concat(...res),
        loading: false,
        isAll: res.length < 50,
      });
    });
  };

  useEffect(() => {
    getRefreshClientCredentialsLogs();
  }, [pageIndex, keyWord, type, status, time, user]);

  const columns = [
    {
      title: _l('来源'),
      dataIndex: 'title',
      render: () => {
        return <div className="Bold WordBreak textSecondary">{_l('获取token')}</div>;
      },
    },
    {
      title: _l('状态'),
      dataIndex: 'status',
      render: (text, record) => {
        return (
          <span className={cx({ Red: record.completeType !== 1 })}>
            {record.completeType === 1 ? _l('完成') : _l('未完成')}
          </span>
        );
      },
    },
    {
      title: _l('时间'),
      dataIndex: 'createDate',
      render: (text, record) => {
        return (
          <span className="textTertiary">
            {formatProjectDate(record.createdDate, props.companyId, { timeFormat: 'HH:mm:ss' })}
          </span>
        );
      },
    },
    {
      title: _l('耗时'),
      dataIndex: 'take',
      render: (text, record) => {
        if (!record.completeDate) {
          return '';
        }

        return `${moment(record.completeDate).diff(moment(record.createdDate), 'milliseconds')} ms`;
      },
    },
    {
      title: _l('详情'),
      dataIndex: 'option',
      render: (text, record) => {
        return (
          <div className="optionCon">
            <span
              className="colorPrimary Hand"
              onClick={() => {
                setState({
                  id: record.id,
                  show: true,
                });
              }}
            >
              {_l('查看详情')}
            </span>
          </div>
        );
      },
    },
  ];

  const noDataRender = () => {
    return (
      <div className="noData TxtCenter">
        <span className="iconCon InlineBlock TxtCenter ">
          <Icon icon="manage" className="icon InlineBlock Font64 TxtMiddle" />
        </span>
        <p className="textTertiary mTop20 mBottom0">{_l('暂无相关日志记录')}</p>
      </div>
    );
  };

  const renderCon = () => {
    if (loading && pageIndex === 1) {
      return <LoadDiv />;
    }

    if (list.length <= 0) {
      return noDataRender();
    } else {
      return (
        <TableWrap className="mTop20">
          <ConfigProvider>
            <Table
              rowKey={record => record.groupId}
              columns={columns}
              dataSource={list}
              pagination={false}
              showSorterTooltip={false}
              size="small"
            />
            {loading ? (
              <LoadDiv />
            ) : (
              !isAll && (
                <div className="TxtCenter">
                  <span
                    className="moreBtn InlineBlock mTop45 Hand"
                    onClick={() => {
                      setState({ pageIndex: pageIndex + 1 });
                    }}
                  >
                    {_l('查看更多')}
                  </span>
                </div>
              )
            )}
          </ConfigProvider>
        </TableWrap>
      );
    }
  };

  return (
    <Drawer
      onClose={onClose}
      open={showRefreshLog}
      placement="right"
      rootClassName="asdasd"
      closable={false}
      mask={false}
      size={800}
      title={
        <div className="flexRow">
          <span className="flex">{_l('查看日志')}</span>
          <Icon icon="close" className=" Font20 textTertiary Hand" onClick={onClose} />
        </div>
      }
      styles={{ body: { padding: 0 } }}
    >
      <Wrap className="213 h100">
        <div className="flexRow">
          <Select
            value={status}
            className="statusDropdown Width200"
            onChange={value => {
              if (status !== value) {
                setState({
                  status: value,
                  pageIndex: 1,
                  isAll: false,
                });
              }
            }}
            options={[
              {
                label: _l('全部状态'),
                value: '',
              },
              {
                label: _l('完成'),
                value: 1,
              },
              {
                label: _l('失败'),
                value: 0,
              },
            ]}
          />
          <LogTimeRangePicker
            projectId={props.companyId}
            value={time}
            onChange={time => setState({ time, pageIndex: 1, isAll: false })}
          />
        </div>
        {renderCon()}
        {show && (
          <LogDialog
            projectId={props.companyId}
            logInfo={list.find(o => o.id === id) || {}}
            onCancel={() => setState({ show: false })}
          />
        )}
      </Wrap>
    </Drawer>
  );
}
