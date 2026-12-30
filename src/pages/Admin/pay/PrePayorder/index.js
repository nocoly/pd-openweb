import React, { Component, Fragment } from 'react';
import { ActionSheet } from 'antd-mobile';
import cx from 'classnames';
import _ from 'lodash';
import { Icon, LoadDiv, Qr } from 'ming-ui';
import { Button, Modal, Radio } from 'ming-ui/antd-components';
import useFunctionWrapComponent from 'ming-ui/hooks/useFunctionWrapComponent';
import paymentAjax from 'src/api/payment';
import AdminConfirmScope from 'src/pages/Admin/components/AdminConfirmScope';
import ApplyInvoiceBtn from 'src/pages/invoice/ApplyInvoiceBtn';
import { formatNumberThousand } from 'src/utils/domain/control/number';
import { browserIsMobile } from 'src/utils/platform/browser/device';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';
import PayErrorIcon from '../components/PayErrorIcon';
import { getOrderStatusInfo, PAY_CHANNEL, PAY_CHANNEL_TYPE } from '../config';
import { formatCurrencyAmount, loadCurrencySymbols } from '../currencyAmount';
import { formatDate } from '../util';
import './index.less';

const INVOICE_BUTTON_PROPS = { color: 'default', variant: 'outlined' };

export default class PrePayOrder extends Component {
  confirmRef = React.createRef();
  constructor(props) {
    super(props);

    this.state = {
      preOrderInfo: {},
      orderInfo: {},
      loading: false,
      orderId: props.orderId,
      activePayChannel: undefined,
      selectedMerchants: [], // 工作表支付配置中选中的商户列表
      showStripePayConfirm: false,
      stripeConfirmLoading: false,
    };
    this.conformAction = null;
  }

  componentDidMount() {
    this.props.orderId ? this.getData() : this.handlePrePayOrder();
    if (!browserIsMobile()) return;

    // 监听h5浏览器返回
    window.addEventListener('popstate', this.handleBack, false);
  }

  componentWillUnmount() {
    this.unmounted = true;
    this.orderPromise = null;
    if (!browserIsMobile()) return;
    window.removeEventListener('popstate', this.handleBack, false);
  }

  handleBack = () => {
    this.props.onCancel();
  };

  // 生成预检订单
  handlePrePayOrder = async () => {
    const { worksheetId, rowId, paymentModule, projectId, appId, payNow } = this.props;
    const isMobile = browserIsMobile();

    this.setState({ loading: true });

    let selectedMerchants = [];
    const merchantPromise = paymentAjax.getPaymentSettingSelectedMerchants(
      { worksheetId, projectId, appId },
      { silent: true },
    );
    this.orderPromise = merchantPromise;

    try {
      selectedMerchants = (await merchantPromise).filter(
        item => item.merchantPaymentChannel !== PAY_CHANNEL_TYPE.AGGREGATE,
      );
    } catch ({ errorCode, errorMessage }) {
      if (merchantPromise !== this.orderPromise) return;
      this.setState({ orderStatus: errorCode ? errorCode : -1, errorMessage, loading: false });
      return;
    }

    if (merchantPromise !== this.orderPromise) return;

    if (selectedMerchants.length > 1 || !payNow) {
      // 多商户 || 未开启立即支付
      const promise = paymentAjax.getPrePayOrder({ worksheetId, rowId, paymentModule }, { silent: true });
      this.orderPromise = promise;
      promise
        .then(async res => {
          await loadCurrencySymbols([res]);
          if (promise !== this.orderPromise) return;
          const activePayChannel =
            isMobile && selectedMerchants.length
              ? selectedMerchants[0].merchantPaymentChannel
              : selectedMerchants.length === 1
                ? selectedMerchants[0].merchantPaymentChannel
                : undefined;

          if (res.status !== 0) {
            this.setState({
              orderInfo: res,
              orderStatus: res.status,
              loading: false,
              selectedMerchants,
              activePayChannel,
            });
          } else {
            this.setState({
              preOrderInfo: res,
              orderStatus: res.status,
              loading: false,
              selectedMerchants,
              activePayChannel,
            });
          }
        })
        .catch(({ errorCode, errorMessage }) => {
          if (promise !== this.orderPromise) return;
          this.setState({ orderStatus: errorCode ? errorCode : -1, errorMessage, loading: false });
        });
    } else {
      // 仅一个商户&开启立即支付
      this.setState({ selectedMerchants });
      this.handlePay(selectedMerchants);
    }
  };

  // 创建订单
  handlePay = merchants => {
    if (this.payPending) return;

    const {
      worksheetId,
      rowId,
      paymentModule,
      appId,
      isAtOncePayment,
      onUpdateSuccess = () => {},
      onCancel = () => {},
    } = this.props;
    const { orderInfo = {}, preOrderInfo = {}, selectedMerchants = [], activePayChannel } = this.state;
    const merchantList = merchants || selectedMerchants;
    const selectedMerchant =
      merchantList.length === 1
        ? merchantList[0]
        : _.find(merchantList, item => item.merchantPaymentChannel === activePayChannel);
    const selectedMerchantNo = selectedMerchant?.merchantNo;

    if (merchantList.length > 1 && !selectedMerchantNo) {
      alert(_l('请选择支付方式'), 2);
      return;
    }

    const isMobile = browserIsMobile();
    const backUrlForTicket =
      isMobile && window.isWeiXin && appId && worksheetId && rowId
        ? `${md.global.Config.WebUrl}${
            paymentModule === 3 && location.pathname.includes('portal') ? `portal/` : ''
          }mobile/record/${appId}/${worksheetId}/${rowId}`
        : undefined;

    this.payPending = true;
    this.setState({ payLoading: true });

    return paymentAjax
      .createOrder({
        worksheetId,
        rowId,
        paymentModule,
        merchantNo: selectedMerchantNo,
        atOnce: isAtOncePayment,
        stripeReturnUrl: window.location.href,
        ...(backUrlForTicket ? { backUrlForTicket } : {}),
      })
      .then(res => {
        if (this.unmounted) return;

        if (res && res.orderId) {
          if (preOrderInfo.amount <= 0) {
            this.setState(
              { orderInfo: { ...orderInfo, orderId: res.orderId }, loading: true, payLoading: false },
              this.checkPayOrder,
            );
          } else if (isMobile) {
            this.setState({ payLoading: false });

            onCancel();
            location.href = `${md.global.Config.WebUrl}orderpay/${res.orderId}`;
          } else {
            this.stripeCheckoutSession = res.stripeCheckoutSession;
            this.setState({ orderId: res.orderId, payLoading: false }, () => this.getData());
          }

          onUpdateSuccess({ orderId: res.orderId });
        } else {
          this.setState({ orderStatus: res, loading: false, payLoading: false });
        }
      })
      .catch(({ errorCode, errorMessage }) => {
        if (this.unmounted) return;
        this.setState({ orderStatus: errorCode ? errorCode : -1, errorMessage, loading: false, payLoading: false });
      })
      .finally(() => {
        this.payPending = false;
        if (!this.unmounted) this.setState({ payLoading: false });
      });
  };

  // 获取订单信息
  getData = async orderId => {
    const { orderStatus } = this.state;
    orderId = orderId ? orderId : this.state.orderId;

    this.setState({ loading: orderStatus === 4 ? false : true });

    const promise = paymentAjax.getPayOrder({ orderId: orderId });
    this.orderPromise = promise;
    const orderInfo = await promise;
    await loadCurrencySymbols([orderInfo]);
    if (promise !== this.orderPromise) return;
    orderInfo.msg = _.includes([7, 8], orderInfo.status) ? _l('订单已取消') : orderInfo.msg;
    const { status, msg, expireCountdown, amount, expireTime, merchantPaymentChannel } = orderInfo || {};

    if (status !== 0) {
      this.setState({ orderInfo, orderStatus: status, loading: false, errorMessage: msg });
      return;
    }

    this.setState({ orderInfo, loading: false, orderStatus: status, expireCountdown });
    amount > 0 && merchantPaymentChannel !== PAY_CHANNEL_TYPE.STRIPE && this.pollOrderStatus(orderInfo);
    expireTime !== 0 && amount <= 0 && this.handleCountDown(expireCountdown);
  };

  // 先打开新页，避免恢复会话的异步请求导致浏览器拦截跳转。
  handleStripePay = async () => {
    if (!window.platformENV.isOverseas || window.platformENV.isLocal) return;
    if (this.stripePayPending || this.state.showStripePayConfirm) return;

    const payWindow = window.open('', '_blank');

    if (!payWindow) {
      alert(_l('请允许浏览器打开新窗口后重试'), 2);
      return;
    }

    payWindow.opener = null;
    this.stripePayPending = true;
    this.setState({ payLoading: true });

    try {
      const session =
        this.stripeCheckoutSession?.expiresAt * 1000 > Date.now()
          ? this.stripeCheckoutSession
          : await paymentAjax.stripePay({ orderId: this.state.orderInfo.orderId }, { silent: true });

      if (this.unmounted || payWindow.closed) {
        payWindow.close();
        return;
      }

      const url = new URL(session.checkoutUrl);

      if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Invalid checkout URL');

      this.stripeCheckoutSession = session;
      payWindow.location.replace(url.href);
      this.setState({ showStripePayConfirm: true });
    } catch (error) {
      payWindow.close();
      if (!this.unmounted) alertIfNotUnauthorized(error, error.errorMessage || _l('发起支付失败，请稍后重试'), 2);
    } finally {
      this.stripePayPending = false;
      if (!this.unmounted) this.setState({ payLoading: false });
    }
  };

  // 仅以服务端核实的订单状态触发付款后的业务流程。
  handleStripePayConfirm = async () => {
    if (!window.platformENV.isOverseas || window.platformENV.isLocal) return;
    if (this.stripePayPending || !this.state.showStripePayConfirm) return;

    this.stripePayPending = true;
    this.setState({ stripeConfirmLoading: true });

    try {
      const orderInfo = await paymentAjax.queryStripePayOrder(
        { orderId: this.state.orderInfo.orderId },
        { silent: true },
      );

      if (this.unmounted) return;

      this.setState({ orderInfo, orderStatus: orderInfo.status, showStripePayConfirm: false });

      if (orderInfo.status !== 1) {
        alert(_l('尚未支付成功，请确认后重试'), 2);
        return;
      }

      const {
        onUpdateSuccess = () => {},
        payFinished = () => {},
        onCancel,
        paySuccessReturnUrl,
        notDialog,
      } = this.props;

      onUpdateSuccess({ orderStatus: 1, onCancel });
      payFinished({ onCancel, isSuccess: true, amount: orderInfo.amount, orderId: orderInfo.orderId });

      if (paySuccessReturnUrl) {
        notDialog
          ? window.parent.postMessage({ type: 'navigate', returnUrl: decodeURIComponent(paySuccessReturnUrl) }, '*')
          : (location.href = paySuccessReturnUrl);
      }
    } catch (error) {
      if (this.unmounted) return;
      this.setState({ showStripePayConfirm: false });
      alertIfNotUnauthorized(error, error.errorMessage || _l('查询支付状态失败，请稍后重试'), 2);
    } finally {
      this.stripePayPending = false;
      if (!this.unmounted) this.setState({ stripeConfirmLoading: false });
    }
  };

  // 无需支付时时效倒计时
  handleCountDown = expireCountdown => {
    if (expireCountdown > 0) {
      this.setState({ expireCountdown }, () => {
        setTimeout(() => this.handleCountDown(expireCountdown - 1), 1000);
      });
    } else {
      this.setState({ orderStatus: 4 });
    }
  };

  // 轮询订单状态
  pollOrderStatus = (orderInfo = {}) => {
    const { onUpdateSuccess = () => {}, payFinished = () => {}, paySuccessReturnUrl, onCancel, notDialog } = this.props;
    const { orderId } = orderInfo;

    paymentAjax
      .getPayOrderStatus({ orderId })
      .then(({ status, expireCountdown, msg, amount = orderInfo.amount, description = orderInfo.description }) => {
        msg = _.includes([7, 8], status) ? _l('订单已取消') : msg;

        if (status === 1 && paySuccessReturnUrl) {
          notDialog
            ? window.parent.postMessage({ type: 'navigate', returnUrl: decodeURIComponent(paySuccessReturnUrl) }, '*')
            : (location.href = paySuccessReturnUrl);
          return;
        }

        if (_.includes([1, 4], status)) {
          this.getData();
          onUpdateSuccess({ orderStatus: status, onCancel });
          payFinished({ onCancel, isSuccess: status === 1, amount, orderId });
        } else {
          this.setState(
            {
              orderStatus: orderInfo.expireTime !== 0 && expireCountdown < 0 && !msg ? 4 : status,
              expireCountdown,
              orderInfo: msg ? { ...orderInfo, status, msg, description } : { ...orderInfo, amount, description },
            },
            () => {
              if (amount === 0 && !msg) {
                this.handleCountDown(expireCountdown);
              }

              if (!!msg || amount === 0) return;

              setTimeout(() => {
                this.pollOrderStatus(orderInfo);
              }, 1000);
            },
          );
        }
      });
  };

  // 检查订单<=0的订单
  checkPayOrder = () => {
    const { orderInfo = {} } = this.state;
    const { paySuccessReturnUrl, payFinished = () => {}, onCancel } = this.props;
    const { orderId } = orderInfo;

    paymentAjax.checkPayOrder({ orderId }).then(({ payedResult, orderId }) => {
      if (payedResult) {
        payFinished({ onCancel, isSuccess: true, amount: 0, orderId });
        if (paySuccessReturnUrl) {
          location.href = paySuccessReturnUrl;
        } else if (browserIsMobile()) {
          location.href = `${md.global.Config.WebUrl}orderpay/${orderId}`;
        } else {
          this.setState({ orderInfo: { ...orderInfo, status: 1 }, orderStatus: 1, loading: false });
        }
      } else {
        this.getData(orderId);
      }
    });
  };

  // 已生成订单
  renderOrderInfo = () => {
    const { title, paymentModule } = this.props;
    const { orderInfo = {}, expireCountdown } = this.state;
    const {
      description,
      amount = 0,
      orderId,
      aliPayStatus,
      wechatPayStatus,
      createTime,
      shortName,
      expireTime,
      status,
      msg,
      merchantPaymentChannel,
    } = orderInfo;
    const isStripe = merchantPaymentChannel === PAY_CHANNEL_TYPE.STRIPE;
    const lang = getCurrentLang();
    const langQuery = lang ? `?sys_lang=${encodeURIComponent(lang)}` : '';
    const m = Math.floor((expireCountdown / 60) % 60);
    const s = Math.floor(expireCountdown % 60);
    const timeMsg = m > 0 && s > 0 ? _l('%0分%1秒', m, s) : m > 0 ? _l('%0分', m) : s > 0 ? _l('%0秒', s) : '';

    return (
      <div className="orderPayWrap">
        <div className="Font24 bold mBottom24">
          {isStripe ? _l('确认订单') : title ? title : amount <= 0 ? _l('确认订单') : _l('扫码支付')}
        </div>
        {description && <div className="Font15 mBottom16">{_l('支付内容：%0', description)}</div>}
        <div className="Font15 mBottom16">{_l('订单编号：%0', orderId)}</div>
        <div className="Font15 mBottom16">{_l('收款方：%0', shortName)}</div>
        <div className="Font15 mBottom16">{_l('下单时间：%0', formatDate(createTime))}</div>
        <div
          className={cx('orderPayCon flexRow', {
            'flexColumn justifyContentCenter alignItemsCenter ': status !== 0,
            pBottom25: isStripe,
          })}
        >
          {status !== 0 ? (
            <Fragment>
              <PayErrorIcon />
              <div className="Red Font17">
                {_.includes([50, 70, 73, 74], status) ? _l('未查询到支付内容或付款金额！') : msg}
              </div>
            </Fragment>
          ) : (
            <Fragment>
              <div className="flex flexColumn justifyContentCenter">
                <div className="Font15 bold">
                  {_l('应付金额：')}
                  <span className="amount Font40 colorPrimary">
                    {formatCurrencyAmount(amount <= 0 ? 0 : formatNumberThousand(amount), orderInfo)}
                  </span>
                </div>
                {paymentModule === 5 ? null : expireTime === 0 ? (
                  <div className="Font15">
                    {amount <= 0
                      ? _l('订单已生成，请完成确认')
                      : isStripe
                        ? _l('订单已生成，请前往 Stripe 完成支付')
                        : _l('订单已生成，请使用移动设备扫码完成支付')}
                  </div>
                ) : m > 0 || s > 0 ? (
                  <div className="Font15">
                    {amount <= 0
                      ? _l('订单已生成，请于 %0 内完成确认', timeMsg)
                      : _l('订单已生成，请于 %0 内完成支付', timeMsg)}
                  </div>
                ) : null}
              </div>
              {amount <= 0 ? (
                <Button type="primary" className="okPay mRight24 mTop106" onClick={this.checkPayOrder}>
                  {_l('确认')}
                </Button>
              ) : isStripe ? null : (
                <div>
                  <div className="qrCode">
                    <Qr
                      content={`${md.global.Config.WebUrl}orderpay/${orderId}${langQuery}`}
                      width={140}
                      height={140}
                    />
                  </div>
                  <div
                    className="flexRow alignItemsCenter justifyContentCenter mBottom10 mTop6"
                    style={{ margin: '0 auto' }}
                  >
                    {aliPayStatus === 2 && (
                      <Fragment>
                        <i className="icon-zhifubao aliColor Font28 TxtMiddle" />
                        <span className={cx('mLeft6', { mRight20: wechatPayStatus === 2 })}>{_l('支付宝')}</span>
                      </Fragment>
                    )}
                    {wechatPayStatus === 2 && (
                      <Fragment>
                        <i className="icon-invite-wechat weChatColor Font20 TxtMiddle" />
                        <span className="mLeft6 mRight6">{_l('微信')}</span>
                      </Fragment>
                    )}
                  </div>
                </div>
              )}
            </Fragment>
          )}
        </div>
        {isStripe && amount > 0 && status === 0 && (
          <div className="mTop30 flexRow justifyContentCenter">
            <Button type="primary" loading={this.state.payLoading} onClick={this.handleStripePay}>
              {_l('前往 Stripe 支付')}
            </Button>
          </div>
        )}
      </div>
    );
  };

  // 支付状态
  renderPayStatus = () => {
    const { worksheetId, notDialog } = this.props;
    const { errorMessage, orderInfo = {} } = this.state;
    const orderStatus = errorMessage || orderInfo.msg ? -1 : this.state.orderStatus;
    const { text, icon, color } = getOrderStatusInfo(orderStatus, errorMessage || orderInfo.msg) || {};

    return (
      <div className="payStatusWrap flexColumn alignItemsCenter justifyContentCenter">
        {orderStatus === 4 ? (
          <i className={`overTimeIcon icon ${icon}`} />
        ) : (
          <div
            className="okIcon"
            style={_.includes([1, 2, 3, 5], orderStatus) ? { background: color } : { color, fontSize: '44px' }}
          >
            <i className={`icon ${icon}`} />
          </div>
        )}
        <div className="Font24 bold mBottom24">{errorMessage || text}</div>

        {orderInfo.orderId && !orderInfo.msg && (
          <div className="flexRow">
            <ApplyInvoiceBtn
              component={Button}
              componentProps={INVOICE_BUTTON_PROPS}
              className="okPay mRight8"
              orderInfo={{ orderId: orderInfo.orderId, orderStatus, amount: orderInfo.amount }}
              isOpenInvoice={orderInfo.isOpenInvoice}
              invoiceStatus={orderInfo.invoiceStatus}
              invoiceId={orderInfo.invoiceId}
              worksheetId={worksheetId}
              landPageOpen={notDialog}
            />
            <Button
              type="primary"
              className="okPay"
              onClick={() => {
                window.open(`${md.global.Config.WebUrl}orderpay/${orderInfo.orderId}`);
              }}
            >
              {_l('查看订单')}
            </Button>
          </div>
        )}
      </div>
    );
  };

  // 放弃支付
  handleConfirmCancelPay = () => {
    const { isPaySuccessAddRecord, cancelPayCallback = () => {}, onCancel = () => {} } = this.props;
    const { orderInfo = {}, orderStatus } = this.state;
    const { status } = orderInfo;
    const isMobile = browserIsMobile();

    if (isPaySuccessAddRecord && (status === 0 || orderStatus == 0)) {
      if (isMobile) {
        this.conformAction = ActionSheet.show({
          popupClassName: 'md-adm-actionSheet',
          actions: [],
          extra: (
            <div className="flexColumn w100">
              <div className="bold textPrimary Font17 pTop10">{_l('您确定放弃支付？')}</div>
              <div className="Font13 textTertiary mBottom10">{_l('放弃支付后，当前填写的表单数据不会提交')}</div>
              <div className="valignWrapper flexRow confirm mTop24">
                <Button
                  shape="round"
                  className="flex mRight6 bold ellipsis Font13"
                  onClick={() => this.conformAction.close()}
                >
                  {_l('取消')}
                </Button>
                <Button
                  type="primary"
                  shape="round"
                  className="flex mLeft6 bold flex ellipsis Font13"
                  onClick={() => {
                    this.conformAction.close();
                    cancelPayCallback();
                    onCancel();
                  }}
                >
                  {_l('确定')}
                </Button>
              </div>
            </div>
          ),
        });
      } else {
        this.confirmRef.current?.confirm({
          title: _l('您确定放弃支付？'),
          content: _l('放弃支付后，当前填写的表单数据不会提交'),
          onOk: () => {
            cancelPayCallback();
            onCancel();
          },
        });
      }
    } else {
      onCancel();
    }
  };

  render() {
    const { onCancel = () => {}, notDialog, isPaySuccessAddRecord, isAtOncePayment } = this.props;
    const {
      loading,
      preOrderInfo = {},
      orderInfo = {},
      orderStatus,
      errorMessage,
      payLoading,
      activePayChannel,
      selectedMerchants = [],
    } = this.state;
    const { amount, description } = preOrderInfo;
    const isMobile = browserIsMobile();
    const isAli = navigator.userAgent.toLowerCase().indexOf('alipay') !== -1; // 支付宝环境
    const channels = isAli
      ? [PAY_CHANNEL_TYPE.ALIPAY, PAY_CHANNEL_TYPE.LAKALA, PAY_CHANNEL_TYPE.STRIPE]
      : window.isWeiXin
        ? [PAY_CHANNEL_TYPE.WECHAT, PAY_CHANNEL_TYPE.LAKALA, PAY_CHANNEL_TYPE.STRIPE]
        : PAY_CHANNEL.map(item => item.value);

    const payChannels = selectedMerchants
      .filter(v => (isMobile ? _.includes(channels, v.merchantPaymentChannel) : true))
      .map(item => _.find(PAY_CHANNEL, channel => channel.value === item.merchantPaymentChannel))
      .filter(Boolean);

    if (isAtOncePayment && !orderInfo.orderId) return null;

    return (
      <Modal
        rootClassName={cx({ payNowContainer: notDialog })}
        mask={{ closable: false }}
        keyboard
        className={isMobile ? 'mobilePayOrderDialog' : 'payOrderDialog'}
        open
        closable={!isMobile && !notDialog}
        footer={null}
        width={800}
        onCancel={this.handleConfirmCancelPay}
      >
        <AdminConfirmScope ref={this.confirmRef} />
        {loading ? (
          <div className={cx('loadingWrap', { notDialog })}>
            <LoadDiv />
          </div>
        ) : _.includes([1, 2, 3, 4, 5], orderStatus) ? (
          this.renderPayStatus()
        ) : orderInfo.orderId ? (
          this.renderOrderInfo()
        ) : orderStatus || errorMessage ? (
          <div className="preOrderWrap flexColumn alignItemsCenter justifyContentCenter">
            {!isPaySuccessAddRecord && <div className="Font24 bold mBottom30">{_l('表单已提交')}</div>}
            <PayErrorIcon />
            <div className="Red mTop20 Font17">
              {_.includes([50, 70, 73, 74], orderStatus)
                ? _l('未查询到支付内容或付款金额！')
                : orderInfo.msg || errorMessage}
            </div>
            {isMobile && <div className="flex"></div>}
            <Button type="primary" className={cx('mTop30 okPay', { 'w100 mobileOkPay': isMobile })} onClick={onCancel}>
              {_l('确认')}
            </Button>
          </div>
        ) : (
          <div className="preOrderWrap">
            <div className={cx('bold Font24', { mBottom16: isMobile })}>{description}</div>
            <div className="colorPrimary bold mBottom10 mTop10">
              <span className="Font50 amount">
                {formatCurrencyAmount(amount <= 0 ? 0 : formatNumberThousand(amount), preOrderInfo)}
              </span>
            </div>

            {payChannels.length > 1 ? (
              <Fragment>
                {isMobile ? (
                  <Fragment>
                    <div className="line"></div>
                    <div className="TxtLeft">{_l('支付方式')}</div>
                    <div className="mobilePayChannel flex">
                      {payChannels.map(item => {
                        return (
                          <div key={item.value} className="mobilePayChannelItem flexCenter">
                            <div className="channelIcon" style={{ backgroundColor: item.iconBgColor }}>
                              {item.value === PAY_CHANNEL_TYPE.STRIPE ? (
                                <span className="bold">S</span>
                              ) : (
                                <Icon icon={item.icon} className="Font24" style={{ color: item.iconColor }} />
                              )}
                            </div>
                            <div className="flex Font15 bold TxtLeft">{item.label}</div>
                            <Radio
                              className="mRight0"
                              checked={activePayChannel === item.value}
                              onChange={() =>
                                this.setState({
                                  activePayChannel: item.value,
                                })
                              }
                            />
                          </div>
                        );
                      })}
                    </div>
                  </Fragment>
                ) : (
                  <div className="payChannel valignWrapper justifyContentCenter">
                    {payChannels.map(item => {
                      return (
                        <div
                          key={item.value}
                          className={cx('payChannelItem valignWrapper justifyContentCenter Relative Hand', {
                            activePayChannel: activePayChannel === item.value,
                          })}
                          onClick={() => this.setState({ activePayChannel: item.value }, this.handlePay)}
                        >
                          <div className="channelIcon" style={{ backgroundColor: item.iconBgColor }}>
                            {item.value === PAY_CHANNEL_TYPE.STRIPE ? (
                              <span className="bold">S</span>
                            ) : (
                              <Icon icon={item.icon} className="Font24" style={{ color: item.iconColor }} />
                            )}
                          </div>
                          <div>{item.label}</div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Fragment>
            ) : isMobile ? (
              <div className="flex"></div>
            ) : (
              ''
            )}
            {(isMobile || !!payChannels.length) && (
              <div className="flexRow justifyContentCenter">
                {isMobile && (
                  <div
                    className={cx('cancelPay Font14 Hand', { 'flex mRight6': isMobile })}
                    onClick={this.handleConfirmCancelPay}
                  >
                    {_l('放弃支付')}
                  </div>
                )}
                {(payChannels.length <= 1 || isMobile) && (
                  <Button
                    type="primary"
                    disabled={payLoading}
                    className={cx('okPay', { 'flex mobilePay mLeft6': isMobile })}
                    icon={!payLoading && !isMobile ? <i className="icon icon-navigation_key Font16" /> : null}
                    onClick={() => this.handlePay()}
                  >
                    {payLoading ? _l('处理中...') : isMobile ? _l('支付') : _l('立即支付')}
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
        <Modal
          open={this.state.showStripePayConfirm}
          title={_l('已完成支付？')}
          width={480}
          closable={false}
          mask={{ closable: false }}
          keyboard={false}
          footer={
            <div className="TxtCenter">
              <Button type="primary" loading={this.state.stripeConfirmLoading} onClick={this.handleStripePayConfirm}>
                {_l('确定')}
              </Button>
            </div>
          }
        >
          <div className="pBottom10">{_l('如果支付过程遇到问题或者支付失败，请及时联系我们')}</div>
        </Modal>
      </Modal>
    );
  }
}

export function usePrePayOrder() {
  return useFunctionWrapComponent(PrePayOrder);
}
