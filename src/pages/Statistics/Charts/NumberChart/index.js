import React, { Component } from 'react';
import cx from 'classnames';
import _ from 'lodash';
import { Icon, SvgIcon } from 'ming-ui';
import { Col, Dropdown, Row, Tooltip } from 'ming-ui/antd-components';
import { toFixed } from 'src/utils/domain/control/number';
import { browserIsMobile } from 'src/utils/platform/browser/device';
import { isFormatNumber, isTimeControl } from '../../common/controlUtils';
import { formatContrastTypes } from '../../common/timeUtils';
import {
  loadPresetImage,
  normalizePresetImageIndex,
} from '../../components/ChartStyle/components/BgPicker/presetImages';
import { getDefaultNumberChartStyle, getSizeTypes } from '../../enum';
import { chartContextMenuProps, getChartContextMenuItems } from '../ChartContextMenu';
import { formatrChartValue, getStyleColor } from '../common';
import { NumberChartContent, Wrap } from './styled';
import { fillMap, formatData, getControlMinAndMax, getSummaryItems, replaceColor } from './transform';

const isMobile = browserIsMobile();

export { replaceColor };

export default class extends Component {
  constructor(props) {
    super(props);
    this.state = {
      dropdownVisible: false,
      offset: {},
      param: null,
      linkageMatch: null,
      isLinkageMatch: false,
      presetBgImage: null,
      presetBgImageIndex: null,
    };
  }
  componentDidMount() {
    this.updatePresetBgImage();
    this.updateNumberHeader();
  }
  componentDidUpdate(prevProps) {
    if (this.getPresetBgImageIndex(prevProps) !== this.getPresetBgImageIndex(this.props)) {
      this.updatePresetBgImage();
    }

    if (
      _.get(prevProps, 'reportData.displaySetup.showTitle') !== _.get(this.props, 'reportData.displaySetup.showTitle')
    ) {
      this.updateNumberHeader();
    }
  }
  componentWillUnmount() {
    this.isUnmounted = true;
  }
  getPresetBgImageIndex = props => {
    const { reportData = {} } = props;
    const { xaxes = {}, yaxisList = [], style = {} } = reportData;
    const { numberChartStyle = {} } = style;
    const { bgStyleValue, bgImageIndex } = numberChartStyle;
    const oneNumber = !xaxes.controlId && yaxisList.length === 1;

    return oneNumber && bgStyleValue === 'image' ? normalizePresetImageIndex(bgImageIndex) : null;
  };
  updatePresetBgImage = () => {
    const presetBgImageIndex = this.getPresetBgImageIndex(this.props);
    const loadId = (this.presetBgImageLoadId || 0) + 1;
    this.presetBgImageLoadId = loadId;

    if (!presetBgImageIndex) {
      if (this.state.presetBgImage || this.state.presetBgImageIndex) {
        this.setState({
          presetBgImage: null,
          presetBgImageIndex: null,
        });
      }

      return;
    }

    loadPresetImage(presetBgImageIndex)
      .then(presetBgImage => {
        if (this.isUnmounted || loadId !== this.presetBgImageLoadId) {
          return;
        }

        this.setState({
          presetBgImage,
          presetBgImageIndex,
        });
      })
      .catch(() => {
        if (this.isUnmounted || loadId !== this.presetBgImageLoadId) {
          return;
        }

        this.setState({
          presetBgImage: null,
          presetBgImageIndex,
        });
      });
  };
  updateNumberHeader = () => {
    const { sourceType, isThumbnail } = this.props;
    const { reportId, xaxes, yaxisList, displaySetup } = this.props.reportData;
    const el = document.querySelector(`.statisticsCard-${reportId}`);
    const parentElement = _.get(el, 'parentElement.parentElement');

    if (!isThumbnail) {
      return;
    }

    if (yaxisList.length === 1 && !xaxes.controlId && sourceType && !isMobile) {
      if (parentElement) {
        el.classList.add('hideNumberChartName');
        el.classList.add('hideChartHeader');
      }
    } else {
      if (parentElement && displaySetup.showTitle) {
        el.classList.remove('hideNumberChartName');
        el.classList.remove('hideChartHeader');
      }
    }
  };
  getParentNode() {
    const { isThumbnail, reportData } = this.props;
    const { reportId } = reportData;
    return isThumbnail
      ? document.querySelector(isMobile ? `.statisticsCard-${reportId}` : `.statisticsCard-${reportId} .content`)
      : document.querySelector(`.ChartDialog .chart .flex`);
  }
  getControlName = id => {
    const { yaxisList } = this.props.reportData;
    const control = _.find(yaxisList, { controlId: id }) || {};
    return control.rename || control.controlName;
  };
  handleClick = (event, data = {}) => {
    const { xaxes, appId, reportId, name, reportType, style, displaySetup, map } = this.props.reportData;
    const param = {};
    const linkageMatch = {
      sheetId: appId,
      reportId,
      reportName: name,
      reportType,
      filters: [],
    };
    this.isViewOriginalData = displaySetup.showRowList && this.props.isViewOriginalData;
    this.isLinkageData =
      this.props.isLinkageData &&
      !(_.isArray(style.autoLinkageChartObjectIds) && style.autoLinkageChartObjectIds.length === 0) &&
      xaxes.controlId;
    if (data.isTotal || _.isEmpty(map)) {
      return;
    }

    if (xaxes.cid) {
      const { originalId } = data;
      const isNumber = isFormatNumber(xaxes.controlType);
      param[xaxes.cid] = isNumber && originalId ? Number(originalId) : originalId;
      linkageMatch.value = originalId;
      linkageMatch.filters.push({
        controlId: xaxes.controlId,
        values: [param[xaxes.cid]],
        controlName: xaxes.controlName,
        controlValue: data.name,
        type: xaxes.controlType,
        control: xaxes,
      });
    }

    if (_.isArray(style.autoLinkageChartObjectIds) && style.autoLinkageChartObjectIds.length) {
      linkageMatch.onlyChartIds = style.autoLinkageChartObjectIds;
    }

    const isAll = this.isViewOriginalData && this.isLinkageData;
    const { x, y } = this.getParentNode().getBoundingClientRect();
    this.setState(
      {
        dropdownVisible: isAll,
        offset: {
          x: event.pageX - x + (isMobile ? -100 : 0),
          y: event.pageY - y,
        },
        match: param,
        linkageMatch,
      },
      () => {
        if (!isAll && this.isViewOriginalData) {
          this.handleRequestOriginalData();
        }

        if (!isAll && this.isLinkageData) {
          this.handleAutoLinkage();
        }
      },
    );
  };
  handleRequestOriginalData = () => {
    const { isThumbnail } = this.props;
    const { match } = this.state;
    const data = {
      isPersonal: false,
      match,
    };
    this.setState({ dropdownVisible: false });
    if (isThumbnail) {
      this.props.onOpenChartDialog(data);
    } else {
      this.props.requestOriginalData(data);
    }
  };
  handleAutoLinkage = () => {
    const { linkageMatch } = this.state;
    this.props.onUpdateLinkageFiltersGroup(linkageMatch);
    this.setState({
      dropdownVisible: false,
      isLinkageMatch: true,
    });
  };
  getBgStyles = () => {
    const { themeColor, reportData } = this.props;
    const { numberChartStyle = {} } = reportData.style;
    const { bgStyleValue, fillType = 1 } = numberChartStyle;

    if (bgStyleValue === 'color') {
      const { bgColor = '#fff' } = numberChartStyle;
      const { iconColor } = replaceColor({ iconColor: bgColor }, {}, themeColor);
      return { backgroundColor: iconColor };
    }

    if (bgStyleValue === 'gradient') {
      const { gradient } = numberChartStyle;
      return { background: `linear-gradient(${gradient})` };
    }

    if (bgStyleValue === 'image') {
      const { bgImageIndex } = numberChartStyle;
      const { presetBgImage, presetBgImageIndex } = this.state;
      const src = normalizePresetImageIndex(bgImageIndex) === presetBgImageIndex ? presetBgImage : null;

      if (!src) {
        return {};
      }

      return {
        backgroundImage: `url(${src})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      };
    }

    if (bgStyleValue === 'custom' && fillType === 1) {
      const { displaySetup } = reportData;
      const previewUrl = displaySetup.previewUrl || displaySetup.imageUrl;
      return {
        backgroundImage: `url(${previewUrl})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      };
    }

    return {};
  };
  renderBgImage = () => {
    const { reportData } = this.props;
    const { numberChartStyle = {} } = reportData.style;
    const { bgStyleValue, fillType = 1 } = numberChartStyle;

    if (bgStyleValue === 'custom' && fillType === 3) {
      const { displaySetup } = reportData;
      const previewUrl = displaySetup.previewUrl || displaySetup.imageUrl;
      return previewUrl ? <img src={previewUrl} className="w100 h100 Absolute" /> : null;
    }

    return null;
  };
  renderContrast({ value, contrastValue, name, controlId, isContrastValue }) {
    const { filter, displaySetup = {}, style, yaxisList } = this.props.reportData;
    const { ignoreToday } = filter;
    const percentage = ((value - contrastValue) / contrastValue) * 100;
    const positiveNumber = percentage >= 0;
    const { numberChartStyle = {} } = style;
    const { contrastValueShowPercent = true, contrastValueShowNumber = false, contrastValueDot = 2 } = numberChartStyle;
    const contrastColor = _.isUndefined(numberChartStyle.contrastColor)
      ? style.contrastColor
      : numberChartStyle.contrastColor;
    const isEquality = value && contrastValue ? value === contrastValue : false;
    const { text: tipsText } =
      formatContrastTypes(filter).filter(
        item =>
          item.value === displaySetup.contrastType && (item.ignoreToday ? ignoreToday === item.ignoreToday : true),
      )[0] || {};

    if (!_.isNumber(contrastValue)) {
      return null;
    }

    return (
      <div className="w100 flexRow textWrap flexWrap contrastWrap Font14">
        <div className="mRight5 textSecondary">
          {name}
          {isContrastValue && tipsText && ` (${tipsText})`}
        </div>
        {contrastValue && percentage ? (
          <Tooltip title={contrastValue} styles={{ body: { textAlign: 'center' } }}>
            <div className={`${positiveNumber ? (contrastColor ? 'Red' : 'Green') : contrastColor ? 'Green' : 'Red'}`}>
              <div className="valignWrapper flexRow alignItemsCenter justifyContentCenter flexWrap">
                {isEquality ? null : (
                  <Icon className="mRight3" icon={`${positiveNumber ? 'worksheet_rise' : 'worksheet_fall'}`} />
                )}
                {contrastValueShowPercent && (
                  <span className={cx('bold mRight5', { textSecondary: isEquality })}>
                    {`${toFixed(Math.abs(percentage), contrastValueDot)}%`}
                  </span>
                )}
                {contrastValueShowNumber && (
                  <span className={cx('bold', { textSecondary: isEquality })}>
                    {contrastValueShowPercent
                      ? `(${formatrChartValue(value - contrastValue, false, yaxisList, controlId)})`
                      : formatrChartValue(value - contrastValue, false, yaxisList, controlId)}
                  </span>
                )}
              </div>
            </div>
          </Tooltip>
        ) : (
          <span className="textPrimary range">{contrastValue ? 0 : '- -'}</span>
        )}
      </div>
    );
  }
  renderMapItem(data, controlMinAndMax, span) {
    const { isLinkageMatch } = this.state;
    const {
      linkageMatch,
      isViewOriginalData,
      reportData,
      themeColor,
      customPageConfig = {},
      layoutType,
      isThumbnail,
    } = this.props;
    const { pageStyleType = 'light' } = customPageConfig;
    const defaultNumberChartStyle = getDefaultNumberChartStyle();
    const sizeTypes = getSizeTypes();
    const mobileFontSize = isMobile || layoutType === 'mobile' ? this.props.mobileFontSize : 0;
    const { xaxes, yaxisList, style, filter, displaySetup, desc } = reportData;
    const { controlId, name, value, lastContrastValue, contrastValue, minorList = [], descVisible } = data;
    const newYaxisList = yaxisList.map(data => {
      return {
        ...data,
        emptyShowType: data.emptyShowType === 0 ? 1 : data.emptyShowType,
      };
    });
    const hideVisible = xaxes.controlId && yaxisList.length === 1;
    const formatrValue = formatrChartValue(value, false, hideVisible ? yaxisList : newYaxisList, controlId);
    const { numberChartStyle = defaultNumberChartStyle } = style;
    const {
      iconVisible,
      textAlign = 'center',
      icon,
      iconColor,
      shape,
      fontSize = 28,
      fontColor,
      titleColor,
      lastContrastText,
      contrastText,
    } = replaceColor(numberChartStyle, customPageConfig, themeColor);
    const newFontSize = mobileFontSize || fontSize;
    const titleFontSize = mobileFontSize
      ? mobileFontSize - 5
      : _.get(_.find(sizeTypes, { value: fontSize }), 'titleValue') || 15;
    const contrastTypes = formatContrastTypes(filter);
    const oneNumber = !xaxes.controlId && yaxisList.length === 1;
    const rule = _.get(displaySetup.colorRules[0], 'dataBarRule') || {};
    const getFontColor = !_.isEmpty(rule)
      ? getStyleColor({
          value: rule.controlId ? _.get(_.find(minorList, { controlId: rule.controlId }), 'value') || value : value,
          controlMinAndMax,
          rule,
          controlId: rule.controlId || yaxisList[0].controlId,
        })
      : (() => {
          if (numberChartStyle.bgStyleValue && oneNumber) {
            return fontColor;
          }

          return pageStyleType === 'dark' && !isThumbnail ? themeColor : fontColor;
        })();
    const getTitleColor = (() => {
      if (numberChartStyle.bgStyleValue && oneNumber) {
        return titleColor;
      }

      return undefined;
    })();
    const isOpacity = !_.isEmpty(linkageMatch) && isLinkageMatch ? linkageMatch.value !== data.originalId : false;
    return (
      <Col span={span} onClick={event => (!oneNumber ? this.handleClick(event, data) : _.noop())}>
        <div
          style={{ opacity: isOpacity ? 0.3 : undefined }}
          className={cx(`wrap-${textAlign}`, {
            oneNumber,
            hover: displaySetup.showRowList && isViewOriginalData && !isMobile,
          })}
        >
          {iconVisible && oneNumber && (
            <div
              className={cx('svgIconWrap valignWrapper justifyContentCenter', shape, `svgIconSize${newFontSize}`)}
              style={{ backgroundColor: iconColor }}
            >
              <SvgIcon url={`${md.global.FileStoreConfig.pubHost}/customIcon/${icon}.svg`} fill="#fff" size={32} />
            </div>
          )}
          <NumberChartContent className={cx('flex', `numberChartAlign-${textAlign}`)} $fontSize={newFontSize}>
            <Tooltip
              title={value.toLocaleString() == formatrValue ? null : value.toLocaleString()}
              styles={{ body: { textAlign: 'center' } }}
            >
              <div className="contentWrapper textWrap flexColumn">
                {name && (oneNumber ? displaySetup.showTitle : true) && (
                  <div className="flexRow valignWrapper w100 mBottom2">
                    <div className="flex ellipsis name" style={{ fontSize: titleFontSize, color: getTitleColor }}>
                      {name}
                    </div>
                    {descVisible && desc && (
                      <Tooltip title={desc} placement="bottom">
                        <Icon icon="info" className="Font18 pointer textTertiary mLeft7 mRight7 InlineBlock mTop2" />
                      </Tooltip>
                    )}
                  </div>
                )}
                <div className="flexRow">
                  <div className="ellipsis count" style={{ color: getFontColor }}>
                    {formatrValue || 0}
                  </div>
                </div>
              </div>
            </Tooltip>
            <div className="w100 subTextWrap">
              {this.renderContrast({
                value,
                contrastValue: lastContrastValue,
                name: lastContrastText || _l('环比'),
                controlId: data.controlId,
              })}
              {(!!contrastTypes.length || [4, 8, 11, 21].includes(filter.rangeType)) &&
                this.renderContrast({
                  value,
                  contrastValue,
                  name: contrastText || _l('同比'),
                  controlId: data.controlId,
                  isContrastValue: true,
                })}
              {minorList.map(data => (
                <div key={data.controlId} className="w100 flexRow textWrap minorWrap Font14">
                  <div className="mRight5 textSecondary name">{data.name}</div>
                  <div>{formatrChartValue(data.value, false, newYaxisList, data.controlId)}</div>
                </div>
              ))}
            </div>
          </NumberChartContent>
        </div>
      </Col>
    );
  }
  handleMenuClick = ({ key }) => {
    if (key === 'autoLinkage') {
      this.handleAutoLinkage();
    }

    if (key === 'viewOriginalData') {
      this.handleRequestOriginalData();
    }
  };
  render() {
    const { mobileCount = 1, layoutType, reportData, sourceType, isThumbnail } = this.props;
    const {
      name,
      xaxes,
      map,
      contrast = [],
      contrastMap = [],
      displaySetup = {},
      summary,
      yaxisList,
      style,
    } = reportData;
    const { numberChartStyle = {} } = style;
    const { dropdownVisible, offset } = this.state;
    const isTime = isTimeControl(xaxes.controlType);
    const list = xaxes.controlId
      ? formatData({ map, contrast, contrastMap, displaySetup, yaxisList, isTime })
      : fillMap(map, contrast, contrastMap);
    const oneNumber = !xaxes.controlId && yaxisList.length === 1;
    const defaultColumnCount = oneNumber ? 1 : numberChartStyle.columnCount || 4;
    const columnCount = isMobile || layoutType === 'mobile' ? mobileCount : defaultColumnCount;
    const showTotal = displaySetup.showTotal && xaxes.controlId;
    const summaryItems = showTotal && list.length ? getSummaryItems({ summary, yaxisList, displaySetup }) : [];
    const count = list.length + summaryItems.length;
    const newColumnCount = columnCount > count ? count : columnCount;
    const span = Math.ceil(24 / newColumnCount);
    const controlMinAndMax = getControlMinAndMax(map);
    return (
      <Wrap
        className={cx(
          'numberChart flexRow h100 Relative',
          `verticalAlign-${numberChartStyle.allowScroll ? 'top' : 'center'}`,
          { oneNumberWrap: oneNumber && !isThumbnail },
        )}
        $columnCount={newColumnCount}
        $bgStyleValue={oneNumber ? numberChartStyle.bgStyleValue : undefined}
        onClick={event => (oneNumber ? this.handleClick(event, list[0]) : _.noop())}
        style={oneNumber ? this.getBgStyles() : {}}
      >
        {oneNumber && this.renderBgImage()}
        <Row gutter={[8, 0]}>
          {summaryItems.map(data => (
            <React.Fragment key={data.controlId ? `summary-${data.controlId}` : 'summary-all'}>
              {this.renderMapItem(data, controlMinAndMax, span)}
            </React.Fragment>
          ))}
          {xaxes.controlId
            ? list.map(data => this.renderMapItem(data, controlMinAndMax, span))
            : list.map((data, index) =>
                this.renderMapItem(
                  {
                    controlId: data.c_id,
                    value: _.get(data, 'value[0].v') || 0,
                    name: isMobile
                      ? list.length === 1
                        ? null
                        : this.getControlName(data.c_id)
                      : sourceType && list.length === 1
                        ? name
                        : this.getControlName(data.c_id),
                    descVisible: !isMobile && sourceType && list.length === 1,
                    lastContrastValue: _.get(contrast[index], 'value[0].v') || (displaySetup.contrast ? 0 : null),
                    contrastValue: _.get(contrastMap[index], 'value[0].v') || (displaySetup.contrastType ? 0 : null),
                  },
                  controlMinAndMax,
                  span,
                ),
              )}
          {!list.length &&
            this.renderMapItem(
              {
                value: 0,
                name: isMobile ? null : name,
                descVisible: sourceType,
                lastContrastValue: displaySetup.contrast ? 0 : null,
                contrastValue: displaySetup.contrastType ? 0 : null,
              },
              controlMinAndMax,
              24,
            )}
        </Row>
        <Dropdown
          open={dropdownVisible}
          onOpenChange={dropdownVisible => {
            this.setState({ dropdownVisible });
          }}
          trigger={['click']}
          placement="bottomLeft"
          menu={{
            ...chartContextMenuProps,
            items: getChartContextMenuItems(),
            onClick: this.handleMenuClick,
          }}
        >
          <div className="Absolute" style={{ left: offset.x, top: offset.y }}></div>
        </Dropdown>
      </Wrap>
    );
  }
}
