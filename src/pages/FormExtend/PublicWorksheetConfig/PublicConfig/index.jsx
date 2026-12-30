import React from 'react';
import { connect } from 'react-redux';
import { bindActionCreators } from 'redux';
import copy from 'copy-to-clipboard';
import _ from 'lodash';
import PropTypes from 'prop-types';
import { Icon } from 'ming-ui';
import { Button, Checkbox, Drawer, Modal, Radio, Segmented, Tabs, Tooltip } from 'ming-ui/antd-components';
import { H3, TipBlock } from 'worksheet/components/Basics';
import { SHARECARDTYPS } from 'src/components/ShareCardConfig/config';
import {
  BUTTON_POSITION_OPTIONS,
  DISPLAY_CONTENT_OPTIONS,
  FILL_OBJECT_OPTIONS,
  getPublishConfigTabs,
  TIME_PERIOD_TYPE,
  TIME_TYPE,
  WECHAT_FIELD_KEY,
} from '../../enum';
import { getLinkParams, SOURCE_FIELD_KEYS } from '../../linkParams';
import * as actions from '../../PublicWorksheetConfig/redux/actions';
import AbilityExpandSettings from './AbilityExpandSettings';
import DataCollectionSettings from './DataCollectionSettings';
import ExtensionSettings from './ExtensionSettings';
import FillSettings from './FillSettings';
import ReceiptSettings from './ReceiptSettings';
import SectionTitle from './SectionTitle';
import WeChatEnhance from './WeChatEnhance';

class PublicConfig extends React.Component {
  static propTypes = {
    originalControls: PropTypes.arrayOf(PropTypes.shape({})),
    worksheetSettings: PropTypes.shape({}),
    shareUrl: PropTypes.string,
    onClose: PropTypes.func,
    addWorksheetControl: PropTypes.func,
    updateSettings: PropTypes.func,
    refreshShareUrl: PropTypes.func,
    hideControl: PropTypes.func,
  };

  constructor(props) {
    super(props);
    const settings = props.worksheetSettings;
    this.cacheSettings = props.worksheetSettings;
    this.state = {
      activeTab: 1,
      sourceKeys: settings.extends || [],
      isEditing: false,
      daySelectPopupVisible: false,
      mappingDialogVisible: false,
      confirmDialog: { visible: false },
      fieldSearchKeyWords: '',
      weChatBind: { isBind: false },
      titleFolded: {
        writeScope: false,
        dataCollect: false,
        fillSetting: false,
        weChatSetting: false,
        abilityExpand: false,
        receipt: false,
      },
      ..._.pick(settings, [
        'ipControlId',
        'browserControlId',
        'deviceControlId',
        'systemControlId',
        'receipt',
        'needCaptcha',
        'smsVerificationFiled',
        'extendSourceId',
        'smsVerification',
        'writeScope',
        'linkSwitchTime',
        'limitWriteTime',
        'limitWriteCount',
        'limitPasswordWrite',
        'cacheDraft',
        'cacheFieldData',
        'weChatSetting',
        'abilityExpand',
        'extendDatas',
      ]),
      smsSignature: settings.smsSignature || (window.platformENV.isHap ? _l('明道云') : ''),
      timeRange: this.getTimeRange(settings),
      settingChanged: false,
      limitWriteFrequencySetting:
        _.get(settings, 'limitWriteFrequencySetting.isEnable') &&
        _.get(settings, 'limitWriteFrequencySetting.limitRangType') === 0
          ? { ...settings.limitWriteFrequencySetting, limitRangType: 1 }
          : settings.limitWriteFrequencySetting,
      displayContent: [1, 2, 3, 4],
      buttonPosition: 'center',
    };
    this.shareCardSetRef = React.createRef();
    this.extensionRef = React.createRef();
  }

  getTimeRange = settings => {
    const { monthSetting = {}, daySetting = {}, hourSetting = {} } = _.get(settings, 'limitWriteTime');
    const { defineMonth = [], monthType } = monthSetting;
    const { defineDay = [], dayType } = daySetting;
    const { rangHour = [], hourType } = hourSetting;

    const timeRange = {
      month:
        monthType === TIME_PERIOD_TYPE.SPECIFY_RANGE_MONTH
          ? { start: defineMonth[0], end: defineMonth[defineMonth.length - 1] }
          : { start: null, end: null },
      day:
        dayType === TIME_PERIOD_TYPE.SPECIFY_RANGE_DAY
          ? { start: defineDay[0], end: defineDay[defineDay.length - 1] }
          : { start: null, end: null },
      hour:
        hourType === TIME_PERIOD_TYPE.SPECIFY_RANGE_HOUR
          ? rangHour.map(item => {
              return { start: item.split('-')[0], end: item.split('-')[1] };
            })
          : [{ start: null, end: null }],
    };
    return timeRange;
  };

  resetInitState = () => {
    const settings = this.cacheSettings;
    this.setState({
      ..._.pick(settings, [
        'limitWriteFrequencySetting',
        'receipt',
        'needCaptcha',
        'smsVerificationFiled',
        'smsVerification',
        'writeScope',
        'linkSwitchTime',
        'limitWriteTime',
        'limitWriteCount',
        'limitPasswordWrite',
        'cacheDraft',
        'cacheFieldData',
        'weChatSetting',
        'abilityExpand',
      ]),
      smsSignature: settings.smsSignature || (window.platformENV.isHap ? _l('明道云') : ''),
      timeRange: this.getTimeRange(settings),
    });
  };

  getChangedIds() {
    const { worksheetSettings } = this.props;
    const { ipControlId, browserControlId, deviceControlId, systemControlId, extendSourceId } = this.state;
    const oldIds = _.uniqBy(
      [
        worksheetSettings.ipControlId,
        worksheetSettings.browserControlId,
        worksheetSettings.deviceControlId,
        worksheetSettings.systemControlId,
        worksheetSettings.extendSourceId,
      ].filter(_.identity),
    );
    return oldIds.filter(
      id => [ipControlId, browserControlId, deviceControlId, systemControlId, extendSourceId].indexOf(id) < 0,
    );
  }

  validateConfigData = () => {
    const { originalControls = [] } = this.props;
    const {
      linkSwitchTime,
      limitWriteTime,
      timeRange,
      limitWriteCount,
      limitWriteFrequencySetting,
      limitPasswordWrite,
      smsVerification,
      smsVerificationFiled,
      cacheFieldData,
      weChatSetting,
      abilityExpand,
      extendDatas,
      activeTab,
      weChatBind,
    } = this.state;

    //开启"设置链接开启/停止时间",未设置时间
    if (linkSwitchTime.isEnable) {
      if (!linkSwitchTime.startTime || linkSwitchTime.startTime.substr(0, 4) === '0001') {
        alert(_l('已开启链接时间设置，但未选择开始/停止时间'), 3);
        return false;
      }
    }

    //填写时段校验
    if (limitWriteTime.isEnable) {
      const monthType = limitWriteTime.monthSetting.monthType;
      const dayType = limitWriteTime.daySetting.dayType;
      const hourType = limitWriteTime.hourSetting.hourType;

      if (monthType !== TIME_PERIOD_TYPE.MONTHLY) {
        if (_.isEmpty(limitWriteTime.monthSetting.defineMonth)) {
          alert(
            monthType === TIME_PERIOD_TYPE.SPECIFY_RANGE_MONTH ? _l('请完整填写月份指定范围') : _l('请选择指定月份'),
            3,
          );
          return false;
        }
      }

      if (dayType !== TIME_PERIOD_TYPE.DAILY) {
        if (dayType === TIME_PERIOD_TYPE.WEEKLY) {
          if (_.isEmpty(limitWriteTime.daySetting.defineWeek)) {
            alert(_l('请选择指定星期'), 3);
            return false;
          }
        } else {
          if (_.isEmpty(limitWriteTime.daySetting.defineDay)) {
            alert(
              dayType === TIME_PERIOD_TYPE.SPECIFY_RANGE_DAY ? _l('请完整填写日期指定范围') : _l('请选择指定日期'),
              3,
            );
            return false;
          }
        }
      }

      if (hourType === TIME_PERIOD_TYPE.SPECIFY_RANGE_HOUR) {
        const isNoValidRange = timeRange[TIME_TYPE.HOUR].filter(item => item.start && item.end).length === 0;

        if (isNoValidRange) {
          alert(_l('请至少完整填写一个时间指定范围'), 3);
          return false;
        } else {
          const rangeHour = timeRange[TIME_TYPE.HOUR]
            .filter(item => item.start && item.end)
            .map(item => `${item.start}-${item.end}`);
          const newLimitWriteTime = limitWriteTime;
          newLimitWriteTime.hourSetting.rangHour = rangeHour;
          this.setState({ limitWriteTime: newLimitWriteTime });
        }
      }
    }

    //数量上限设置校验
    if (limitWriteCount.isEnable) {
      if (!limitWriteCount.limitWriteCount) {
        alert(_l('请填写收集数量上限'), 3);
        return false;
      }
    }

    //填写次数校验
    if (limitWriteFrequencySetting.isEnable) {
      if (!limitWriteFrequencySetting.limitWriteCount) {
        alert(_l('请填写限制次数'), 3);
        return false;
      }
    }

    //密码设置校验
    if (limitPasswordWrite.isEnable) {
      if (!limitPasswordWrite.limitPasswordWrite) {
        alert(_l('已开启凭密码填写，请设置密码'), 3);
        return false;
      }

      if (!/^\w{4,8}$/.test(limitPasswordWrite.limitPasswordWrite)) {
        alert(_l('密码必须为4-8位的英文或数字'), 3);
        return false;
      }
    }

    if (smsVerification && !smsVerificationFiled) {
      alert(_l('请选择手机号字段'), 3);
      return false;
    }

    //缓存设置校验
    if (cacheFieldData.isEnable) {
      const cacheFieldArr = cacheFieldData.cacheField || [];
      const selectedCount = originalControls.filter(item => _.includes(cacheFieldArr, item.controlId)).length;

      if (!cacheFieldArr.length || !selectedCount) {
        alert(_l('已开启本地填写数据缓存，请选择需要缓存的字段'), 3);
        return false;
      }
    }

    //微信设置校验
    if (weChatSetting.isCollectWxInfo && activeTab === 2) {
      if (_.isEmpty(weChatSetting.fieldMaps) || !weChatSetting.fieldMaps[WECHAT_FIELD_KEY.OPEN_ID]) {
        alert(_l('微信OpenID不能为空'), 3);
        return false;
      }

      if (weChatSetting.collectChannel === 2 && !weChatBind.isBind) {
        alert(_l('微信登录必须绑定微信服务号'), 2);
        return false;
      }

      if (weChatSetting.collectChannel === 2 && !weChatBind.appId) {
        alert(_l('请设置服务号'), 2);
        return false;
      }
    }

    if (weChatSetting.collectChannel === 2) {
      weChatSetting.appId = weChatBind.appId || '';
    }

    //功能增强校验
    if (abilityExpand.autoFillField.isAutoFillField) {
      const autoFillFieldArr = abilityExpand.autoFillField.autoFillFields || [];
      const selectedCount = originalControls.filter(item => _.includes(autoFillFieldArr, item.controlId)).length;

      if (!autoFillFieldArr.length || !selectedCount) {
        alert(_l('请选择自动填充字段'), 3);
        return false;
      }
    }

    if (abilityExpand.allowViewChange.isAllowViewChange && abilityExpand.allowViewChange.changeSetting) {
      if (
        abilityExpand.allowViewChange.changeSetting.changeType === 2 &&
        !abilityExpand.allowViewChange.changeSetting.expireTime
      ) {
        alert(_l('请填写修改时效'), 3);
        return false;
      }
    }

    // 微信分享卡片消息
    const shareConfig = safeParse(_.get(extendDatas, 'shareConfig'));

    if (!shareConfig.title) {
      alert(_l('请填写分享标题'), 3);
      return false;
    }

    const afterSubmit = safeParse(_.get(extendDatas, 'afterSubmit'));

    if (afterSubmit.action === 2) {
      const afterSubmitContent = safeParse(afterSubmit.content) || {};
      const isEmptyLink = afterSubmitContent.isControl
        ? !_.get(afterSubmitContent, 'value.controlId')
        : !_.trim(afterSubmitContent.value || '');

      if (!afterSubmit.content || isEmptyLink) {
        alert(_l('请填写跳转链接'), 3);
        return false;
      }
    }

    return true;
  };

  saveSetting = (cb = () => {}) => {
    const {
      activeTab,
      limitWriteFrequencySetting,
      ipControlId,
      browserControlId,
      deviceControlId,
      systemControlId,
      receipt,
      extendSourceId,
      sourceKeys,
      needCaptcha,
      smsVerification,
      smsVerificationFiled,
      smsSignature,
      writeScope,
      linkSwitchTime,
      limitWriteTime,
      limitWriteCount,
      limitPasswordWrite,
      cacheDraft,
      cacheFieldData,
      weChatSetting,
      abilityExpand,
      extendDatas,
    } = this.state;
    const { updateSettings, hideControl, worksheetInfo } = this.props;
    const changesIds = this.getChangedIds();

    if (changesIds && changesIds.length) {
      hideControl(changesIds);
    }

    const setWechatSetting = !weChatSetting.isRequireAuth
      ? Object.assign({}, weChatSetting, { fieldMaps: _.pick(weChatSetting.fieldMaps, [WECHAT_FIELD_KEY.OPEN_ID]) })
      : weChatSetting;
    const newSettings = {
      limitWriteFrequencySetting,
      ipControlId,
      browserControlId,
      deviceControlId,
      systemControlId,
      receipt,
      extendSourceId,
      needCaptcha,
      smsVerification,
      smsVerificationFiled,
      smsSignature,
      extends: sourceKeys,
      writeScope,
      linkSwitchTime,
      limitWriteTime,
      limitWriteCount,
      limitPasswordWrite,
      cacheDraft,
      cacheFieldData,
      weChatSetting: setWechatSetting,
      abilityExpand,
      extendDatas,
    };
    updateSettings(newSettings, isSuccess => {
      if (isSuccess) {
        // 保存成功后，调用分享卡片的保存
        if (this.shareCardSetRef.current && activeTab === 2) {
          const shareCardId = `${worksheetInfo.worksheetId}_${SHARECARDTYPS.PUBLICWORKSHEET}`;
          this.shareCardSetRef.current.onSave(this.shareCardSetRef.current.shareConfigValue || {}, shareCardId);
        }

        cb();
        this.cacheSettings = newSettings;
      }
    });
  };

  handleLinkSettingChange = (stateObj, changeSettingChange = true) => {
    this.setState({ ...stateObj, settingChanged: changeSettingChange || this.state.settingChanged });
  };

  handleUpdateExpandDatas = value => {
    this.setState(state => ({ extendDatas: { ...state.extendDatas, ...value }, settingChanged: true }));
  };

  handleExtensionSaved = settings => {
    this.cacheSettings = { ...this.cacheSettings, ...settings };
    this.setState({
      ..._.pick(settings, SOURCE_FIELD_KEYS),
      sourceKeys: settings.extends,
      extendDatas: settings.extendDatas,
    });
  };

  handleLeave = tabValue => {
    const leave = () => (tabValue ? this.setState({ activeTab: tabValue }) : this.props.onClose());

    if (this.state.activeTab === 3 && this.extensionRef.current) {
      return this.extensionRef.current.finish(leave);
    }

    if ([1, 2].includes(this.state.activeTab) && this.state.settingChanged) {
      this.setState({ confirmDialog: { visible: true, tabValue, isOnClose: !tabValue } });
    } else {
      leave();
    }
  };

  getIframeUrl() {
    const { displayContent, buttonPosition } = this.state;
    const coverPic = displayContent.includes(1) ? '' : `&cover=no`;
    const logo = displayContent.includes(2) ? '' : `&logo=no`;
    const title = displayContent.includes(3) ? '' : `&title=no`;
    const description = displayContent.includes(4) ? '' : `&description=no`;
    return `${this.props.shareUrl}?bg=no&submit=${buttonPosition}${coverPic}${logo}${title}${description}`;
  }

  render() {
    const {
      onClose,
      shareUrl,
      originalControls = [],
      addWorksheetControl,
      controls,
      worksheetSettings,
      worksheetInfo,
    } = this.props;
    const {
      activeTab,
      extendSourceId,
      ipControlId,
      browserControlId,
      deviceControlId,
      systemControlId,
      writeScope,
      weChatSetting = {},
      abilityExpand = {},
      confirmDialog,
      titleFolded,
      extendDatas,
      displayContent,
      buttonPosition,
    } = this.state;
    const linkParamIds = getLinkParams(extendDatas).map(item => item.controlId);

    return (
      <Drawer
        size={640}
        rootClassName="publicConfigSettingDrawer"
        title={_l('发布设置')}
        placement="right"
        open
        push={false}
        closeIcon={<i className="icon-close Font18" />}
        onClose={() => this.handleLeave()}
      >
        <Tabs
          className="headerTab"
          centered
          activeKey={String(activeTab)}
          items={getPublishConfigTabs().map(tab => ({ key: String(tab.value), label: tab.text }))}
          onChange={key => this.handleLeave(Number(key))}
        />
        <div className="settingContent">
          {activeTab === 1 && (
            <React.Fragment>
              <SectionTitle
                title={_l('填写人群')}
                isFolded={titleFolded.writeScope}
                onClick={() => {
                  this.handleLinkSettingChange({
                    titleFolded: Object.assign({}, titleFolded, { writeScope: !titleFolded.writeScope }),
                  });
                }}
              />
              {!titleFolded.writeScope && (
                <div className="mLeft25">
                  {FILL_OBJECT_OPTIONS.map((item, i) => (
                    <Radio
                      key={i}
                      value={item.value}
                      checked={item.value === writeScope}
                      onChange={() =>
                        this.handleLinkSettingChange({
                          writeScope: item.value,
                        })
                      }
                    >
                      <span className="InlineFlex alignItemsCenter">
                        {item.text}
                        <Tooltip placement="bottom" title={item.tip}>
                          <i className="icon icon-help Font16 textTertiary mLeft5"></i>
                        </Tooltip>
                      </span>
                    </Radio>
                  ))}
                </div>
              )}

              <DataCollectionSettings
                projectId={worksheetInfo.projectId}
                data={_.pick(this.state, [
                  'linkSwitchTime',
                  'limitWriteTime',
                  'limitWriteCount',
                  'limitPasswordWrite',
                  'limitWriteFrequencySetting',
                  'timeRange',
                  'titleFolded',
                ])}
                setState={this.handleLinkSettingChange}
              />

              <FillSettings
                data={{
                  ..._.pick(this.state, [
                    'needCaptcha',
                    'smsVerification',
                    'smsVerificationFiled',
                    'smsSignature',
                    'cacheDraft',
                    'cacheFieldData',
                    'extendSourceId',
                    'titleFolded',
                    'weChatSetting',
                    'extendDatas',
                  ]),
                  originalControls: originalControls.filter(control => !linkParamIds.includes(control.controlId)),
                  controls,
                }}
                setState={this.handleLinkSettingChange}
                projectId={worksheetInfo.projectId}
                projectName={worksheetInfo.projectName}
              />

              {!md.global.SysSettings.hideWeixin && (
                <AbilityExpandSettings
                  data={{
                    abilityExpand,
                    originalControls: originalControls.filter(control => !linkParamIds.includes(control.controlId)),
                    writeScope,
                    weChatSetting,
                    extendSourceId,
                    controls,
                    titleFolded,
                  }}
                  setState={this.handleLinkSettingChange}
                />
              )}

              <ReceiptSettings
                titleFolded={titleFolded}
                data={_.get(extendDatas, 'afterSubmit')}
                controls={originalControls}
                setState={this.handleLinkSettingChange}
                handleUpdateExpandDatas={this.handleUpdateExpandDatas}
              />
            </React.Fragment>
          )}
          {activeTab === 2 && (
            <WeChatEnhance
              ref={this.shareCardSetRef}
              worksheetInfo={worksheetInfo}
              data={{
                weChatSetting,
                originalControls,
                writeScope,
                extendSourceId,
                ipControlId,
                browserControlId,
                deviceControlId,
                systemControlId,
                titleFolded,
                boundControlIds: (worksheetSettings.boundControlIds || []).concat(linkParamIds),
              }}
              shareConfig={_.get(extendDatas, 'shareConfig')}
              setState={this.handleLinkSettingChange}
              addWorksheetControl={addWorksheetControl}
              handleUpdateExpandDatas={this.handleUpdateExpandDatas}
              handleSettingChanged={() => this.setState({ settingChanged: true })}
            />
          )}
          {activeTab === 3 && (
            <ExtensionSettings
              ref={this.extensionRef}
              settings={worksheetSettings}
              originalControls={originalControls}
              shareUrl={shareUrl}
              updateSettings={this.props.updateSettings}
              hideControl={this.props.hideControl}
              addWorksheetControl={addWorksheetControl}
              onSaved={this.handleExtensionSaved}
            />
          )}
          {activeTab === 4 && (
            <React.Fragment>
              <H3>{_l('嵌入链接')}</H3>
              <TipBlock color="var(--color-text-secondary)" className="Font14 breakAll">
                {this.getIframeUrl()}
              </TipBlock>
              <div className="mTop16">
                <Button
                  type="primary"
                  onClick={() => {
                    copy(this.getIframeUrl());
                    alert(_l('复制成功'));
                  }}
                >
                  {_l('复制')}
                </Button>
              </div>
              <div className="bold mTop32">{_l('链接设置')}</div>
              <div className="flexRow alignItemsCenter mTop20">
                <div className="mRight24">{_l('显示内容')}</div>
                {DISPLAY_CONTENT_OPTIONS.map((item, index) => (
                  <Checkbox
                    key={index}
                    className="pRight24"
                    checked={displayContent.includes(item.value)}
                    onChange={() => {
                      const checked = displayContent.includes(item.value);
                      this.setState({
                        displayContent: checked
                          ? displayContent.filter(v => v !== item.value)
                          : [...displayContent, item.value],
                      });
                    }}
                  >
                    {item.text}
                  </Checkbox>
                ))}
              </div>
              <div className="flexRow alignItemsCenter mTop20">
                <div className="mRight24">{_l('按钮位置')}</div>
                <Segmented
                  options={BUTTON_POSITION_OPTIONS}
                  value={buttonPosition}
                  onChange={value => this.setState({ buttonPosition: value })}
                />
              </div>
            </React.Fragment>
          )}
        </div>

        {[1, 2].includes(activeTab) && (
          <div className="footer flexRow">
            <div className="flex">
              <Button
                type="primary"
                onClick={() => {
                  if (this.validateConfigData()) {
                    this.saveSetting(() => {
                      onClose();
                      alert(_l('保存成功'));
                    });
                  }
                }}
              >
                {_l('保存设置')}
              </Button>
              <Button color="primary" variant="link" onClick={onClose}>
                {_l('取消')}
              </Button>
            </div>
          </div>
        )}

        {confirmDialog.visible && (
          <Modal
            open
            mask={{ closable: true }}
            keyboard
            title={activeTab === 1 ? _l('是否保存链接设置的更改？') : _l('是否保存微信增强的更改？')}
            cancelText={_l('否')}
            okText={_l('是%25028')}
            closeIcon={
              <Icon
                icon="close"
                className="textTertiary Font22"
                onClick={event => {
                  event.stopPropagation();
                  this.setState({ confirmDialog: { visible: false }, settingChanged: false });
                }}
              />
            }
            onCancel={() => {
              this.resetInitState();
              if (confirmDialog.isOnClose) {
                this.setState({ confirmDialog: { visible: false }, settingChanged: false });
                onClose();
              } else {
                this.setState({
                  activeTab: confirmDialog.tabValue,
                  confirmDialog: { visible: false },
                  settingChanged: false,
                });
              }
            }}
            onOk={() => {
              if (this.validateConfigData()) {
                this.saveSetting(() => {
                  if (confirmDialog.isOnClose) {
                    this.setState({ confirmDialog: { visible: false }, settingChanged: false });
                    onClose();
                    alert(_l('保存成功'));
                  } else {
                    this.setState({
                      activeTab: confirmDialog.tabValue,
                      confirmDialog: { visible: false },
                      settingChanged: false,
                    });
                  }
                });
              } else {
                this.setState({ confirmDialog: { visible: false }, settingChanged: false });
              }
            }}
          >
            <div className="textSecondary">{_l('当前有尚未保存的更改，你在离开页面前是否需要保存这些更改？')}</div>
          </Modal>
        )}
      </Drawer>
    );
  }
}

const mapStateToProps = state => ({
  ..._.pick(state.publicWorksheet, [
    'loading',
    'shareUrl',
    'originalControls',
    'controls',
    'hidedControlIds',
    'worksheetSettings',
    'worksheetInfo',
  ]),
});

const mapDispatchToProps = dispatch => bindActionCreators(actions, dispatch);

export default connect(mapStateToProps, mapDispatchToProps)(PublicConfig);
