import React, { Component } from 'react';
import _ from 'lodash';
import paymentAjax from 'src/api/payment';
import PageTableCon from 'src/pages/Admin/components/PageTableCon';
import { getCurrentProject } from 'src/utils/services/project';
import { formatProjectDate } from 'src/utils/services/projectDate';
import { getPayMethods, PAY_CHANNEL_TYPE, PAY_STATUS } from '../config';
import { formatCurrencyAmount, loadCurrencySymbols } from '../currencyAmount';

export default class PaymentDetails extends Component {
  constructor(props) {
    super(props);
    this.state = {
      loading: false,
      list: [],
    };
    this.columns = [
      { title: _l('交易单号'), dataIndex: 'merchantOrderId', width: 350 },
      {
        title: _l('支付内容'),
        dataIndex: 'description',
        width: 250,
        render: text => {
          return <span title={text}>{text}</span>;
        },
      },
      {
        title: _l('支付金额'),
        dataIndex: 'amount',
        width: 160,
        render: (text, record) => formatCurrencyAmount(text, record),
      },
      {
        title: _l('支付状态'),
        dataIndex: 'payOrderType',
        width: 160,
        render: (text, record) => {
          const { status } = record;
          return (_.find(PAY_STATUS, item => item.value === status) || {}).label;
        },
      },
      {
        title: _l('支付方式'),
        dataIndex: 'payOrderType',
        width: 160,
        render: (text, record) => {
          if (props.orderInfo.merchantPaymentChannel === PAY_CHANNEL_TYPE.STRIPE) {
            const paymentMethodType = record.stripePaymentInfo?.paymentMethodType;
            if (!paymentMethodType) return '-';
            return getPayMethods().find(item => item.type === paymentMethodType)?.label || 'Other';
          }

          return (_.find(getPayMethods(), item => item.value === record.payOrderType) || {}).label || '-';
        },
      },
      // {
      //   title: _l('付款人'),
      //   dataIndex: 'createAId',
      //   width: 260,
      //   render: (text, record) => {
      //     const { accountId, accountName, avatar } = record;
      //     return (
      //       <div className="flexRow">
      //         <UserHead
      //           className="circle"
      //           user={{
      //             userHead: avatar,
      //             accountId: accountId,
      //           }}
      //           size={24}
      //           projectId={props.projectId}
      //         />
      //         <UserName
      //           className="textPrimary Font13 pLeft5 pRight10 pTop3 flex ellipsis"
      //           user={{
      //             userName: accountName,
      //             accountId: accountId,
      //           }}
      //         />
      //       </div>
      //     );
      //   },
      // },
      // { title: _l('付款人ID'), dataIndex: 'accountId', width: 300 },
      {
        title: _l('支付时间'),
        dataIndex: 'updateTime',
        width: 200,
        render: (text, record) => {
          const { status } = record;
          return _.includes([2, 6, 7], status)
            ? '-'
            : getCurrentProject(this.props.projectId).dateFormat
              ? formatProjectDate(text, this.props.projectId, 'HH:mm:ss')
              : text;
        },
      },
    ];
  }

  componentDidMount() {
    this.getList();
  }

  componentWillUnmount() {
    this.listPromise = null;
  }

  getList = () => {
    this.setState({ loading: true });
    const { orderInfo, projectId } = this.props;
    const promise = paymentAjax.getPayOrderDetailList({
      projectId,
      orderId: orderInfo.orderId,
    });
    this.listPromise = promise;

    promise
      .then(async ({ payOrderDetails = [], dataCount }) => {
        await loadCurrencySymbols(payOrderDetails);
        if (promise !== this.listPromise) return;
        this.setState({ loading: false, list: payOrderDetails, count: dataCount });
      })
      .catch(() => {
        if (promise !== this.listPromise) return;
        this.setState({ loading: false });
      });
  };

  render() {
    const { onClose = () => {} } = this.props;
    const { loading, list, pageIndex, count } = this.state;

    return (
      <div className="orgManagementWrap">
        <div className="orgManagementHeader">
          <div>
            <i className="icon-backspace Font22 hoverColorPrimary Hand" onClick={onClose} />
            <span className="Font17 bold mLeft10">{_l('交易明细')}</span>
          </div>
        </div>
        <div className="orgManagementContent">
          <PageTableCon
            paginationInfo={{ pageIndex, pageSize: 50 }}
            loading={loading}
            columns={this.columns}
            dataSource={list}
            count={count}
            getDataSource={this.getList}
          />
        </div>
      </div>
    );
  }
}
