import React, { Component, lazy, Suspense } from 'react';
import _ from 'lodash';
import moment from 'moment';
import { Input, Modal, Select } from 'ming-ui/antd-components';
import fixedDataAjax from 'src/api/fixedData';
import projectController from 'src/api/project';
import { getDateToEn } from 'src/utils/domain/control/date';
import { DATE_SHOW_TYPES } from 'src/utils/domain/control/setting';
import OrgNameMultipleLanguages from '../../../components/OrgNameMultipleLanguages';
import './common.less';

const ShowFormatDialog = lazy(() =>
  import('src/pages/widgetConfig/widgetSetting/components/WidgetHighSetting/ControlSetting/DateConfig').then(
    module => ({
      default: module.ShowFormatDialog,
    }),
  ),
);

const checkFuncs = {
  companyDisplayName: companyDisplayName => {
    if (!companyDisplayName.trim()) {
      return {
        msg: _l('企业简称不能为空'),
      };
    }
  },
  companyName: companyName => {
    if (!companyName.trim()) {
      return {
        msg: _l('企业全称不能为空'),
      };
    }
  },
};

export default class SetInfoDialog extends Component {
  constructor(props) {
    super(props);
    this.state = {
      visible: true,
      companyDisplayName: this.props.companyDisplayName,
      companyName: this.props.companyName,
      errors: {},
      industryId: this.props.industryId,
      geographyId: this.props.geographyId,
      currentTimeZone: undefined,
      langType: window.getCurrentLangCode(),
      geoCountryRegionCode: props.geoCountryRegionCode,
      timeZone: props.timeZone,
      dateFormat: props.dateFormat || 'YYYY-MM-DD',
      showDateFormatDialog: false,
      saving: false,
      timeZones: [],
      regionConfigInfo: [],
      country: [],
    };
    this.requestPending = false;
    this.searchRequest = null;
  }

  componentDidMount() {
    this.getRegionConfigInfos();
    this.getTimeZones();
  }

  // 获取时区数据
  getTimeZones() {
    const timeZones = [];
    fixedDataAjax.loadTimeZones().then(res => {
      Object.keys(res).forEach(key => {
        timeZones.push({ label: res[key], value: parseInt(key) });
      });
      this.setState({ timeZones: timeZones.sort((a, b) => a.value - b.value) });
    });
  }

  // 获取国家和地区数据
  getRegionConfigInfos(keywords) {
    if (this.searchRequest && this.searchRequest.abort) {
      this.searchRequest.abort();
    }

    this.searchRequest = fixedDataAjax.getCitysByParentID({
      langType: window.getCurrentLangCode(),
      layer: 0,
      keywords,
    });
    this.searchRequest.then(res => {
      const data = _.get(res, 'citys', []).map(l => ({ ...l, label: l.name, value: l.id }));

      this.setState({
        country: !keywords ? data : this.state.country,
        searchResultCountry: keywords ? data : [],
      });
    });
  }

  // 更改国家和地区自动获取并更改对应的时区
  getRegionConfigInfo(code) {
    fixedDataAjax
      .getRegionConfigInfos({
        code: code,
      })
      .then(res => {
        this.setState({
          regionConfigInfo: this.state.regionConfigInfo.concat(res),
          timeZone: res.timezone,
          geoCountryRegionCode: code,
        });
      });
  }

  // 名称设置
  handleFieldBlur(field) {
    let { errors = {} } = this.state;
    const value = this.state[field];
    const checkResult = checkFuncs[field](value);

    if (checkResult) {
      errors[field] = checkResult;
      this.setState({
        errors: errors,
      });
    }

    fixedDataAjax.checkSensitive({ content: value }).then(res => {
      if (res) {
        this.setState({
          errors: { ...errors, [field]: _l('输入内容包含敏感词，请重新填写') },
        });
      }
    });
  }

  handleFieldInput(field, e) {
    this.setState({
      [field]: e.target.value,
    });
  }

  clearError(field) {
    const { errors } = this.state;
    delete errors[field];
    this.setState({ errors });
  }

  renderOrgName = () => {
    const { errors, companyDisplayName, companyName } = this.state;
    return (
      <div className="org-name-form">
        <div className="formGroup">
          <span className="formLabel">
            {_l('名称')}
            <span className="TxtMiddle Red">*</span>
          </span>
          <div className="formDescribe">{_l('用于账单和发票抬头，请确保准确')}</div>
          <Input
            type="text"
            className="formControl"
            status={errors.companyName?.msg ? 'error' : undefined}
            value={companyName}
            onChange={this.handleFieldInput.bind(this, 'companyName')}
            onBlur={this.handleFieldBlur.bind(this, 'companyName')}
            onFocus={this.clearError.bind(this, 'companyName')}
          />
          {!!_.get(errors, 'companyName.msg') && <div className="Block Red errorBox">{errors.companyName.msg}</div>}
        </div>
        <div className="formGroup">
          <span className="formLabel">
            {_l('简称')}
            <span className="TxtMiddle Red">*</span>
          </span>
          <div className="formDescribe">{_l('用于网站页头的显示，请尽量简短')}</div>
          <Input
            type="text"
            className="formControl"
            status={errors.companyDisplayName?.msg ? 'error' : undefined}
            value={companyDisplayName}
            onChange={this.handleFieldInput.bind(this, 'companyDisplayName')}
            onBlur={this.handleFieldBlur.bind(this, 'companyDisplayName')}
            onFocus={this.clearError.bind(this, 'companyDisplayName')}
            suffix={
              <OrgNameMultipleLanguages
                projectId={this.props.projectId}
                type={0}
                currentLangName={companyDisplayName}
                updateName={data =>
                  this.props.updateValue({ companyDisplayName: _.get(data, 'data[0].value'), visibleType: 1 })
                }
              />
            }
          />
          {!!_.get(errors, 'companyDisplayName.msg') && (
            <div className="Block Red errorBox">{errors.companyDisplayName.msg}</div>
          )}
        </div>
      </div>
    );
  };

  // 公共
  handleFieldSubmit() {
    if (this.requestPending) return;

    if (this.state.errors && _.keys(this.state.errors).length) {
      return;
    }

    const {
      companyDisplayName,
      companyName,
      industryId,
      geographyId,
      geoCountryRegionCode,
      timeZone,
      dateFormat,
      timeZones,
      country,
    } = this.state;
    this.requestPending = true;
    this.setState({ saving: true });
    return Promise.all([
      fixedDataAjax.checkSensitive({ content: companyDisplayName }),
      fixedDataAjax.checkSensitive({ content: companyName }),
    ])
      .then(results => {
        if (!results.find(result => result)) {
          const { projectId } = this.props;

          return projectController
            .setProjectInfo({
              companyName,
              companyDisplayName,
              industryId,
              geographyId,
              projectId,
              geoCountryRegionCode,
              timeZone: String(timeZone),
              dateFormat,
            })
            .then(data => {
              if (data == 0) {
                alert(_l('保存失败'), 2);
              } else if (data == 1) {
                const timeZoneName = (_.find(timeZones, v => v.value === +timeZone) || {}).label;
                const geoCountryRegionName = (_.find(country, v => v.value === geoCountryRegionCode) || {}).label;

                this.props.updateValue({
                  companyDisplayName,
                  companyName,
                  industryId,
                  geographyId,
                  geoCountryRegionCode,
                  timeZone,
                  dateFormat,
                  timeZoneName,
                  geoCountryRegionName,
                });
                const project = md.global.Account.projects.find(l => l.projectId === projectId);
                project.geoCountryRegionCode = geoCountryRegionCode;
                project.timeZone = timeZone;
                alert(_l('保存成功'));
              } else if (data == 3) {
                alert(_l('您输入的信息含有禁用词汇'), 3);
              }
            });
        } else {
          alert(_l('输入内容包含敏感词，请重新填写'), 3);
        }
      })
      .finally(() => {
        this.requestPending = false;
        this.setState({ saving: false });
      });
  }

  onChangRegionCode = code => {
    const info = this.state.regionConfigInfo.find(l => l.code === code);

    if (info) {
      this.setState({ geoCountryRegionCode: code, timeZone: info.timezone });
    } else {
      this.getRegionConfigInfo(code);
    }
  };

  onSearch = _.debounce(() => {
    const { keywords } = this.state;
    this.getRegionConfigInfos(keywords);
  }, 500);

  renderPreferences = () => {
    const {
      geoCountryRegionCode,
      country = [],
      timeZone,
      timeZones,
      dateFormat,
      keywords,
      searchResultCountry = [],
    } = this.state;
    const currentCountry = _.find(country, v => v.id === geoCountryRegionCode) || {};
    const isCustomDateFormat = !DATE_SHOW_TYPES.some(item => item.format === dateFormat);
    const dateFormatOptions = DATE_SHOW_TYPES.map(({ format, text }) => ({
      value: format,
      label: `${moment().format(format)}${text ? `（${text}）` : ''}`,
    }));

    return (
      <div className="org-preferences">
        <div className="formGroup">
          <span className="formLabel">{_l('国家和地区')}</span>
          <div className="formDescribe">{_l('作为应用中地区、金额和手机号字段的默认国家、区号和货币类型')}</div>
          <Select
            className="w100"
            value={geoCountryRegionCode}
            options={keywords ? searchResultCountry : country}
            showPopupSearch
            filterOption={false}
            labelRender={() => <span title={currentCountry.label}>{currentCountry.label}</span>}
            onSearch={keywords => this.setState({ keywords }, this.onSearch)}
            onChange={this.onChangRegionCode}
            notFoundContent={!!keywords && _.isEmpty(searchResultCountry) ? _l('暂无搜索结果') : _l('无数据')}
          />
        </div>
        <div className="formGroup">
          <span className="formLabel">{_l('时区')}</span>
          <div className="formDescribe">{_l('作为应用的默认时区')}</div>
          <Select
            className="w100"
            value={parseInt(timeZone)}
            options={timeZones}
            showPopupSearch
            optionFilterProp="label"
            labelRender={({ label }) => <span title={label}>{label}</span>}
            onChange={value => this.setState({ timeZone: value })}
          />
        </div>
        <div className="formGroup">
          <span className="formLabel">{_l('日期格式')}</span>
          <div className="formDescribe LineHeight20">
            {_l('作为平台默认日期格式，支持应用内（日期字段、表单系统时间）及打印导出')}
          </div>
          <Select
            className="w100"
            value={isCustomDateFormat ? 'custom' : dateFormat}
            options={dateFormatOptions.concat({ value: 'custom', label: _l('自定义') })}
            labelRender={({ label }) => (isCustomDateFormat ? `${_l('自定义')}（${getDateToEn(dateFormat)}）` : label)}
            onSelect={value => {
              if (value === 'custom') {
                this.setState({ showDateFormatDialog: true });
              } else {
                this.setState({ dateFormat: value });
              }
            }}
          />
        </div>
      </div>
    );
  };

  hideDialog() {
    this.setState(
      {
        visible: false,
      },
      () => {
        this.props.updateValue({ visibleType: 0 });
      },
    );
  }

  render() {
    const { visible, dateFormat, showDateFormatDialog, saving } = this.state;
    return (
      <Modal
        open={visible}
        title={<span className="Font17 Bold">{_l('修改组织信息')}</span>}
        cancelText={_l('取消')}
        okText={_l('确定')}
        confirmLoading={saving}
        width={480}
        mask={{ closable: false }}
        keyboard
        onCancel={() => {
          this.hideDialog();
        }}
        onOk={() => this.handleFieldSubmit()}
      >
        {this.renderOrgName()}
        {this.renderPreferences()}
        {showDateFormatDialog && (
          <Suspense fallback={null}>
            <ShowFormatDialog
              type={15}
              showformat={dateFormat}
              onClose={() => this.setState({ showDateFormatDialog: false })}
              onOk={value => this.setState({ dateFormat: value, showDateFormatDialog: false })}
            />
          </Suspense>
        )}
      </Modal>
    );
  }
}
