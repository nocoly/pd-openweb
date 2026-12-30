import _ from 'lodash';
import reportRequestAjax from '../api/report';
import reportConfigAjax from '../api/reportConfig';
import worksheetAjax from 'src/api/worksheet';
import { redefineComplexControl } from 'src/utils/domain/control/normalization';
import { DATE_SHOW_TYPES } from 'src/utils/domain/control/setting';
import { WIDGETS_TO_API_TYPE_ENUM } from 'src/utils/domain/control/widgetTypes';
import { reportTypes } from 'src/utils/domain/statistics/reportTypes';
import { VIEW_DISPLAY_TYPE } from 'src/utils/domain/worksheet/constants';
import { formatValuesOfOriginConditions } from 'src/utils/domain/worksheet/filterValue';
import { pathCompletion } from 'src/utils/platform/navigation/path';
import { getFilledRequestParams } from 'src/utils/platform/navigation/query';
import { getTranslateInfo } from 'src/utils/services/app';
import { getCurrentProject } from 'src/utils/services/project';
import { replaceControlsTranslateInfo } from 'src/utils/services/translation/app';
import { filterSankeySorts, getSankeyLevels } from '../Charts/SankeyChart/config';
import { normalizeTreemapReport } from '../Charts/TreemapChart/config';
import { isAreaControl, isNumberControl, isTimeControl } from '../common/controlUtils';
import {
  filterAreaParticleSizeDropdownData,
  filterDisableParticleSizeTypes,
  getNewReport,
  isXAxisControl,
} from '../common/reportConfigUtils';
import { fillValueMap } from '../common/reportDataUtils';
import { filterTimeParticleSizeDropdownData } from '../common/timeUtils';
import {
  buildPreviewReportRequest,
  buildPublishedReportRequest,
  getReportConfigLoadTarget,
  normalizeReportConfigResult,
  normalizeReportDataResult,
  REPORT_LOAD_TARGET,
} from './reportLoadModel';

export const changeBase = data => {
  return dispatch => {
    dispatch({
      type: 'CHANGE_STATISTICS_BASE',
      data: data,
    });
  };
};

let reportConfigDetailRequest = null;
let reportConfigDetailRequestId = 0;

const abortRequest = request => {
  if (request) {
    request.abort();
  }
};

const dispatchReportLoad = (dispatch, target, worksheetId) => {
  return target === REPORT_LOAD_TARGET.WORKSHEET_INFO
    ? dispatch(getWorksheetInfo(worksheetId))
    : dispatch(getReportData());
};

const dispatchReportRequestFailure = (dispatch, error) => {
  const { errorCode } = error || {};

  dispatch({
    type: 'CHANGE_STATISTICS_REPORT_DATA',
    data: { status: errorCode >= 500 ? -3 : 0 },
  });

  if (errorCode === 1) {
    return;
  }

  dispatch({
    type: 'CHANGE_STATISTICS_LOADING',
    data: false,
  });
  dispatch({
    type: 'CHANGE_STATISTICS_DETAIL_LOADING',
    data: false,
  });
};

export const getReportConfigDetail = (options, callback) => {
  return (dispatch, getState) => {
    const requestId = ++reportConfigDetailRequestId;
    const { reportId, reportType, appId, customPageConfig = {} } = options;
    const { currentReport: oldReport, base } = getState().statistics;
    const { viewId, permissions, pageId, appType, settingVisible, scopeVisible } = base;
    const isPublicShare = _.get(window, 'shareState.shareId') || window.shareAuthor;
    const loadTarget = getReportConfigLoadTarget({
      permissions,
      isPublicShare,
      reportType,
      settingVisible,
      scopeVisible,
    });

    if (reportType) {
      dispatch({
        type: 'CHANGE_STATISTICS_LOADING',
        data: true,
      });
    }

    abortRequest(reportConfigDetailRequest);
    reportConfigDetailRequest = null;

    if (!permissions || !settingVisible) {
      return dispatchReportLoad(dispatch, loadTarget, appId);
    }

    if (!reportType) {
      dispatch({
        type: 'CHANGE_STATISTICS_DETAIL_LOADING',
        data: true,
      });
    }

    const request = reportConfigAjax.getReportConfigDetail({
      reportId,
      reportType,
      appId,
      pageId,
      appType: appId ? appType : undefined,
    });
    reportConfigDetailRequest = request;

    return request.then(
      result => {
        if (requestId !== reportConfigDetailRequestId) {
          return;
        }

        reportConfigDetailRequest = null;
        const { currentReport, axisControls } = normalizeReportConfigResult({
          reportId,
          result,
          // 只有切换图表类型时沿用当前配置，进入编辑时使用完整配置。
          oldReport: reportType ? oldReport : {},
          customPageConfig,
          viewId,
          translationAppId: _.get(window, 'appInfo.id'),
        });

        if (reportId) {
          dispatch({
            type: 'CHANGE_STATISTICS_BASE',
            data: { appType: result.appType },
          });
        }

        dispatch({
          type: 'CHANGE_STATISTICS_CURRENT_REPORT',
          data: currentReport,
        });
        dispatch({
          type: 'CHANGE_STATISTICS_AXIS_CONTROLS',
          data: axisControls,
        });

        if (callback) {
          callback();
          return;
        }

        return dispatchReportLoad(dispatch, loadTarget, result.appId);
      },
      error => {
        if (requestId !== reportConfigDetailRequestId) {
          return;
        }

        reportConfigDetailRequest = null;
        dispatchReportRequestFailure(dispatch, error);
      },
    );
  };
};

let reportDataRequest = null;
let reportDataRequestId = 0;

export const getReportData = ({ reload = false } = {}) => {
  return (dispatch, getState) => {
    const requestId = ++reportDataRequestId;
    const statistics = getState().statistics;
    const { base, currentReport, reportData } = statistics;
    const { permissions, report, pageId, settingVisible, sheetVisible, filters, filtersGroup, linkageFiltersGroup } =
      base;
    const reportConfig = getNewReport(statistics);

    const handleSuccess = result => {
      if (requestId !== reportDataRequestId) {
        return;
      }

      reportDataRequest = null;
      const normalizedData = normalizeReportDataResult({
        result,
        reportId: report ? report.id : null,
        pageId,
        permissions,
        settingVisible,
        currentReport,
      });

      dispatch({
        type: 'CHANGE_STATISTICS_CURRENT_REPORT',
        data: normalizedData.currentReport,
      });
      dispatch({
        type: 'CHANGE_STATISTICS_REPORT_DATA',
        data: normalizedData.reportData,
      });
      dispatch({
        type: 'CHANGE_STATISTICS_LOADING',
        data: false,
      });
      dispatch({
        type: 'CHANGE_STATISTICS_DETAIL_LOADING',
        data: false,
      });
    };

    const handleFailure = error => {
      if (requestId !== reportDataRequestId) {
        return;
      }

      reportDataRequest = null;
      dispatchReportRequestFailure(dispatch, error);
    };

    dispatch({
      type: 'CHANGE_STATISTICS_LOADING',
      data: true,
    });
    abortRequest(reportDataRequest);
    reportDataRequest = null;

    let request;

    if (settingVisible) {
      if (!reportConfig.reportType) {
        handleFailure();
        return;
      }

      request = reportConfigAjax.getData(buildPreviewReportRequest(reportConfig));
    } else {
      if (!report) {
        handleFailure();
        return;
      }

      const params = buildPublishedReportRequest({
        reportId: report.id,
        pageId,
        reload,
        reportConfig,
        reportDataLoaded: !_.isEmpty(reportData),
        filters,
        filtersGroup,
        linkageFiltersGroup,
        queryParams: getFilledRequestParams({}),
      });

      request = reportRequestAjax.getData(params);
    }

    reportDataRequest = request;
    const requestPromise = request.then(handleSuccess, handleFailure);

    if (sheetVisible && settingVisible) {
      dispatch(
        changeBase({
          reportSingleCacheId: null,
          apkId: null,
        }),
      );
      dispatch(getTableData());
    }

    return requestPromise;
  };
};

let tableDataRequest = null;
let tableDataRequestId = 0;

export const getTableData = () => {
  return (dispatch, getState) => {
    const requestId = ++tableDataRequestId;
    const { base, reportData } = getState().statistics;
    const { report, pageId, settingVisible, filters, filtersGroup, linkageFiltersGroup } = base;
    const data = getNewReport(getState().statistics);

    dispatch({
      type: 'CHANGE_STATISTICS_TABLE_DATA',
      data: {},
    });

    if (tableDataRequest) {
      tableDataRequest.abort();
    }

    const formatYaxisList = data => {
      const { yaxisList = [] } = data;
      const leftYaxisList = reportData.yaxisList || [];
      const rightYaxisList = _.get(reportData, ['rightY', 'yaxisList']) || [];

      if (yaxisList.length > 1) {
        yaxisList.forEach(item => {
          const isRight = _.find(rightYaxisList, { controlId: item.controlId });
          const { magnitude, ydot, suffix, dot } = isRight ? rightYaxisList[0] : leftYaxisList[0];
          item.magnitude = magnitude;
          item.ydot = ydot;
          item.suffix = suffix;
          item.dot = dot;
        });
      }

      return data;
    };

    if (settingVisible) {
      tableDataRequest = reportConfigAjax.getTableData(buildPreviewReportRequest(data));
      tableDataRequest
        .then(result => {
          if (requestId !== tableDataRequestId) {
            return;
          }

          if (!result.style) {
            result.style = {};
          }

          if (!result.valueMap) {
            result.valueMap = {};
          }

          dispatch({
            type: 'CHANGE_STATISTICS_TABLE_DATA',
            data: fillValueMap(formatYaxisList(result), data.pageId),
          });
        })
        .catch(_.noop);
    } else {
      if (!report) return;

      const { filter = {}, sorts, country, reportType } = data;
      const { particleSizeType } = data.xaxes || {};
      const params = {
        reportId: report.id,
        pageId,
        version: data.version,
        reload: true,
        filters: [],
      };

      if (!_.isEmpty(filters)) {
        params.filters.push(filters);
      }

      if (!_.isEmpty(filter.filterControls)) {
        params.filters.push(filter.filterControls);
      }

      if (!_.isEmpty(filtersGroup)) {
        params.filters.push(filtersGroup);
      }

      if (!_.isEmpty(linkageFiltersGroup)) {
        params.filters.push(linkageFiltersGroup);
      }

      if (reportType !== reportTypes.CountryLayer) {
        params.particleSizeType = particleSizeType;
      }

      if (!_.isEmpty(reportData)) {
        Object.assign(params, {
          filterRangeId: filter.filterRangeId,
          rangeType: filter.rangeType,
          rangeValue: filter.rangeValue,
          today: filter.today,
          dynamicFilter: filter.dynamicFilter,
          sorts,
        });
      }

      if (!_.isEmpty(country)) {
        Object.assign(params, {
          filterCode: country.drillFilterCode,
          particleSizeType: country.drillParticleSizeType,
        });
      }

      tableDataRequest = reportRequestAjax.getTableData(params);
      tableDataRequest
        .then(result => {
          if (requestId !== tableDataRequestId) {
            return;
          }

          if (!result.style) {
            result.style = {};
          }

          if (!result.valueMap) {
            result.valueMap = {};
          }

          dispatch({
            type: 'CHANGE_STATISTICS_TABLE_DATA',
            data: fillValueMap(formatYaxisList(result), params.pageId),
          });
        })
        .catch(_.noop);
    }
  };
};

export const getReportSingleCacheId = data => {
  return (dispatch, getState) => {
    const { base, worksheetInfo, currentReport } = getState().statistics;
    const { report, sheetId, filters = [], filtersGroup = [], linkageFiltersGroup = [] } = base;
    const worksheetId = currentReport.appId || sheetId || worksheetInfo.worksheetId;
    const {
      viewId,
      filterControls = [],
      filterRangeId,
      rangeType,
      rangeValue,
      dynamicFilter,
      today = false,
      customRangeValue,
    } = currentReport.filter || {};
    const { drillParticleSizeType } = currentReport.country || {};
    const { isPersonal, match, contrastType } = data;

    if (!report) return;

    if (!isPersonal) {
      dispatch({
        type: 'CHANGE_STATISTICS_REPORTSINGLECACHE_LOADING',
        data: true,
      });
    }

    reportRequestAjax
      .getReportSingleCacheId({
        isPersonal,
        match,
        contrastType,
        reportId: report.id,
        particleSizeType: drillParticleSizeType,
        appId: worksheetId,
        filters: [[...filters], [...filterControls], [...filtersGroup], [...linkageFiltersGroup]].filter(_ => _.length),
        filterRangeId,
        rangeType,
        rangeValue,
        dynamicFilter,
        today,
        customRangeValue,
      })
      .then(result => {
        if (!result.id) return;
        if (isPersonal) {
          window.open(pathCompletion(`/worksheet/${worksheetId}/view/${viewId}?chartId=${result.id}`));
        } else {
          dispatch(
            changeBase({
              reportSingleCacheId: result.id,
              apkId: result.apkId,
            }),
          );
          if (!isPersonal) {
            dispatch({
              type: 'CHANGE_STATISTICS_REPORTSINGLECACHE_LOADING',
              data: false,
            });
          }
        }
      });
  };
};

export const requestOriginalData = data => {
  return (dispatch, getState) => {
    const { worksheetInfo, currentReport, reportData } = getState().statistics;
    const { filter = {} } = currentReport;
    const style = currentReport.style || {};
    const viewDataType = style.viewDataType || 1;
    const { viewId } = filter;
    const view = _.find(worksheetInfo.views, { viewId });
    const reportFilter = reportData.filter || {};
    const viewType =
      view?.viewType ?? filter.viewType ?? (reportFilter.viewId === viewId ? reportFilter.viewType : undefined);
    const openInView = viewDataType === 2 && viewId && String(viewType) === VIEW_DISPLAY_TYPE.sheet;

    if (!openInView) {
      dispatch(
        changeBase({
          sheetVisible: true,
          match: data.match,
        }),
      );
    }

    dispatch(getReportSingleCacheId(openInView ? { ...data, isPersonal: true } : data));
  };
};

let worksheetInfoRequest = null;
let worksheetFilterByIdRequest = null;
let worksheetInfoRequestId = 0;

export const getWorksheetInfo = worksheetId => {
  return (dispatch, getState) => {
    const requestId = ++worksheetInfoRequestId;
    const { currentReport } = getState().statistics;
    const { filter } = currentReport;
    const filterId = _.get(filter, 'filterId');

    dispatch({
      type: 'CHANGE_STATISTICS_DETAIL_LOADING',
      data: true,
    });

    if (worksheetInfoRequest) {
      worksheetInfoRequest.abort();
    }

    if (worksheetFilterByIdRequest) {
      worksheetFilterByIdRequest.abort();
    }

    if (!worksheetId) {
      dispatch({
        type: 'CHANGE_STATISTICS_DETAIL_LOADING',
        data: false,
      });
      dispatch(getReportData());
      return;
    }

    worksheetInfoRequest = worksheetAjax.getWorksheetInfo({
      worksheetId,
      getTemplate: true,
      getViews: true,
      getSwitchPermit: true,
    });

    worksheetInfoRequest
      .then(worksheetResult => {
        if (requestId !== worksheetInfoRequestId) {
          return;
        }

        const setSheetRun = () => {
          if (requestId !== worksheetInfoRequestId) {
            return;
          }

          const controls = _.get(worksheetResult, ['template', 'controls']) || [];
          const translatedControls = controls.length
            ? replaceControlsTranslateInfo(worksheetResult.appId, worksheetId, controls)
            : controls;

          dispatch({
            type: 'CHANGE_STATISTICS_WORKSHEET_INFO',
            data: {
              worksheetId,
              ..._.pick(worksheetResult, ['appId', 'projectId', 'resultCode', 'switches']),
              name: getTranslateInfo(worksheetResult.appId, null, worksheetId).name || worksheetResult.name,
              views: (worksheetResult.views || []).map(item => {
                return {
                  ...item,
                  name: getTranslateInfo(worksheetResult.appId, null, item.viewId).name || item.name,
                };
              }),
              columns: translatedControls.map(item => redefineComplexControl(item)),
            },
          });
          dispatch(getReportData());
          dispatch({
            type: 'CHANGE_STATISTICS_DETAIL_LOADING',
            data: false,
          });
        };

        if (filterId) {
          worksheetFilterByIdRequest = worksheetAjax.getWorksheetFilterById({ filterId });
          worksheetFilterByIdRequest.then(filterResult => {
            if (requestId !== worksheetInfoRequestId) {
              return;
            }

            if (filterResult) {
              const newCurrentReport = {
                ...currentReport,
                filter: {
                  ...filter,
                  filterControls: formatValuesOfOriginConditions(filterResult.items),
                },
              };
              dispatch({
                type: 'CHANGE_STATISTICS_CURRENT_REPORT',
                data: newCurrentReport,
              });
              dispatch({
                type: 'CHANGE_STATISTICS_FILTER_ITEM',
                data: filterResult.items,
              });
            }

            setSheetRun();
          }, setSheetRun);
        } else {
          setSheetRun();
        }
      })
      .catch(error => {
        if (requestId !== worksheetInfoRequestId) {
          return;
        }

        dispatch({
          type: 'CHANGE_STATISTICS_WORKSHEET_INFO',
          data: {
            worksheetId,
            views: [],
            columns: [],
            resultCode: error.errorCode,
            errorMessage: error.errorMessage,
          },
        });
        dispatch(getReportData());
        dispatch({
          type: 'CHANGE_STATISTICS_DETAIL_LOADING',
          data: false,
        });
      });
  };
};

export const changeFilterItem = data => {
  return dispatch => {
    dispatch({
      type: 'CHANGE_STATISTICS_FILTER_ITEM',
      data,
    });
  };
};

export const changeCurrentReport = (data, isRequest) => {
  return (dispatch, getState) => {
    const { currentReport } = getState().statistics;
    const nextReport = { ...currentReport, ...data };
    dispatch({
      type: 'CHANGE_STATISTICS_CURRENT_REPORT',
      data: nextReport.reportType === reportTypes.TreemapChart ? normalizeTreemapReport(nextReport) : nextReport,
    });
    if (isRequest) {
      dispatch(getReportData());
    }
  };
};

export const closeCurrentReport = () => {
  return dispatch => {
    dispatch({
      type: 'CHANGE_STATISTICS_CURRENT_REPORT',
      data: {},
    });
  };
};

export const changeSheetId = activeSheetId => {
  return dispatch => {
    dispatch({
      type: 'CHANGE_STATISTICS_DETAIL_LOADING',
      data: true,
    });
    dispatch({
      type: 'CHANGE_STATISTICS_LOADING',
      data: true,
    });
    dispatch({
      type: 'CHANGE_STATISTICS_CURRENT_REPORT',
      data: {},
    });
    dispatch({
      type: 'CHANGE_STATISTICS_REPORT_DATA',
      data: {},
    });
    dispatch({
      type: 'CHANGE_STATISTICS_FILTER_ITEM',
      data: [],
    });
    dispatch(
      getReportConfigDetail({
        appId: activeSheetId,
        reportType: null,
        reportId: null,
      }),
    );
  };
};

export const changeControlCheckbox = (event, item) => {
  return (dispatch, getState) => {
    const { currentReport, base } = getState().statistics;
    const { reportType, xaxes, yaxisList, rightY, split, pivotTable, config = {} } = currentReport;
    const targetList = _.get(config, 'targetList') || [];
    const rightYaxisList = _.get(rightY, ['yaxisList']) || [];
    const rightSplit = _.get(rightY, ['split']);
    const lines = _.get(pivotTable, ['lines']) || [];
    const columns = _.get(pivotTable, ['columns']) || [];
    const { checked } = event.target;

    if (reportType === reportTypes.SankeyChart) {
      if (checked) {
        dispatch(isNumberControl(item.type) ? addYaxisList(item) : addSankeyLevel(item));
      } else {
        const levels = getSankeyLevels(currentReport);
        if (levels.some(level => level.controlId === item.controlId))
          dispatch(changeSankeyLevels(levels.filter(level => level.controlId !== item.controlId)));
        if (yaxisList.some(axis => axis.controlId === item.controlId)) dispatch(removeYaxisList(item.controlId));
      }

      return;
    }

    if (checked) {
      if (!base.report) return;

      const isNumber = isNumberControl(item.type);
      const isSplit = [reportTypes.BarChart, reportTypes.LineChart, reportTypes.DualAxes].includes(reportType);

      if ([reportTypes.TreemapChart, reportTypes.WaterfallChart].includes(reportType)) {
        if (isNumber) dispatch(addYaxisList(item));
        else if (!xaxes.controlId) dispatch(addXaxes(item));
        else
          alert(
            reportType === reportTypes.WaterfallChart
              ? _l('类别轴仅支持添加一个维度')
              : _l('色块标签仅支持添加一个维度'),
            2,
          );
        return;
      }

      if (reportType === reportTypes.RoseChart) {
        if (isNumber) {
          dispatch(addYaxisList(item));
        } else if (!xaxes.controlId) {
          dispatch(addXaxes(item));
        } else if (!split.controlId) {
          dispatch(changeSplit(item));
        } else {
          alert(_l('玫瑰图仅支持一个角度维度和一个分组字段'), 2);
        }

        return;
      }

      if (reportType === reportTypes.BidirectionalBarChart && isNumber) {
        if (!yaxisList.length) {
          dispatch(addYaxisList(item));
        } else if (!rightYaxisList.length) {
          dispatch(addRightYaxisList(item));
        } else {
          alert(_l('方向1和方向2仅支持添加一个数值'), 2);
        }

        return;
      }

      if (reportType === reportTypes.PivotTable) {
        if (isNumber) {
          dispatch(addYaxisList(item));
          return;
        }

        if (lines.length <= columns.length) {
          dispatch(addLines(item));
        } else {
          dispatch(addColumns(item));
        }

        return;
      }

      if (reportType === reportTypes.DualAxes) {
        if (isNumber) {
          if (yaxisList.length && split.controlId && rightSplit && _.isEmpty(rightSplit.controlId)) {
            dispatch(addRightYaxisList(item));
            return;
          }

          if (_.isEmpty(split.controlId)) {
            if (yaxisList.length <= rightYaxisList.length) {
              dispatch(addYaxisList(item));
            } else {
              dispatch(addRightYaxisList(item));
            }

            return;
          }
        }

        if (yaxisList.length === 1) {
          if (isSplit && _.isEmpty(split.controlId)) {
            dispatch(changeSplit(item));
            return;
          }
        }

        if (rightYaxisList.length === 1) {
          if (isSplit && rightSplit && _.isEmpty(rightSplit.controlId)) {
            dispatch(changeRightSplit(item));
            return;
          }
        }

        dispatch(
          getReportConfigDetail(
            {
              reportId: base.report.id,
              appId: base.sheetId,
              reportType: reportTypes.PivotTable,
            },
            () => {
              if (split.controlId) {
                dispatch(addLines(split, false));
              }

              if (rightSplit && rightSplit.controlId) {
                dispatch(addColumns(rightSplit));
              }

              rightYaxisList.forEach(item => {
                dispatch(addYaxisList(item));
              });
              if (isNumber) {
                dispatch(addYaxisList(item));
              } else {
                dispatch(addColumns(item));
              }
            },
          ),
        );
        return;
      }

      if (reportType === reportTypes.NumberChart && yaxisList.length) {
        if (isNumber) {
          dispatch(addYaxisList(item));
          return;
        } else {
          dispatch(
            getReportConfigDetail(
              {
                reportId: base.report.id,
                appId: base.sheetId,
                reportType: reportTypes.BarChart,
              },
              () => {
                dispatch(addXaxes(item));
              },
            ),
          );
          return;
        }
      }

      if (
        [reportTypes.PieChart, reportTypes.FunnelChart, reportTypes.WordCloudChart, reportTypes.CountryLayer].includes(
          reportType,
        )
      ) {
        if (_.isEmpty(xaxes.controlId) && !isNumber) {
          dispatch(addXaxes(item));
          return;
        }

        if ((yaxisList.length && xaxes.controlId) || yaxisList.length >= 1) {
          dispatch(
            getReportConfigDetail(
              {
                reportId: base.report.id,
                appId: base.sheetId,
                reportType: reportTypes.PivotTable,
              },
              () => {
                isNumber ? dispatch(addYaxisList(item)) : dispatch(addColumns(item));
              },
            ),
          );
          return;
        }
      }

      if ([reportTypes.GaugeChart, reportTypes.ProgressChart].includes(reportType)) {
        dispatch(
          getReportConfigDetail(
            {
              reportId: base.report.id,
              appId: base.sheetId,
              reportType: reportTypes.PivotTable,
            },
            () => {
              isNumber ? dispatch(addYaxisList(item)) : dispatch(addColumns(item));
            },
          ),
        );
        return;
      }

      if (_.isEmpty(xaxes.controlId) && !isNumber) {
        if (
          ([reportTypes.CountryLayer].includes(reportType) && !isAreaControl(item.type)) ||
          ([reportTypes.RadarChart, reportTypes.FunnelChart].includes(reportType) && isTimeControl(item.type)) ||
          !isXAxisControl(item.type)
        ) {
          dispatch(
            getReportConfigDetail(
              {
                reportId: base.report.id,
                appId: base.sheetId,
                reportType: reportTypes.BarChart,
              },
              () => {
                dispatch(addXaxes(item));
              },
            ),
          );
        } else {
          dispatch(addXaxes(item));
        }

        if (!reportType) {
          dispatch(
            getReportConfigDetail({
              reportId: base.report.id,
              appId: base.sheetId,
              reportType: reportTypes.BarChart,
            }),
          );
        }
      }

      if (xaxes.controlId && !isNumber) {
        if (yaxisList.length > 1) {
          dispatch(
            getReportConfigDetail(
              {
                reportId: base.report.id,
                appId: base.sheetId,
                reportType: reportTypes.DualAxes,
              },
              () => {
                dispatch(changeSplit(item, false));
                dispatch(changeYaxisList({ yaxisList: [yaxisList[0]] }, false));
                dispatch(changeRightYaxisList({ yaxisList: [yaxisList[1]] }));
              },
            ),
          );
          return;
        }

        if (yaxisList.length) {
          if (isSplit && _.isEmpty(split.controlId)) {
            dispatch(changeSplit(item));
            return;
          }
        }

        dispatch(
          getReportConfigDetail(
            {
              reportId: base.report.id,
              appId: base.sheetId,
              reportType: reportTypes.PivotTable,
            },
            () => {
              if (split.controlId) {
                dispatch(addLines(split, false));
              }

              dispatch(addColumns(item));
            },
          ),
        );
      }

      if (isNumber) {
        if (split.controlId) {
          dispatch(
            getReportConfigDetail(
              {
                reportId: base.report.id,
                appId: base.sheetId,
                reportType: reportTypes.DualAxes,
              },
              () => {
                dispatch(changeSplit(split, false));
                dispatch(addRightYaxisList(item));
              },
            ),
          );
          return;
        }

        dispatch(addYaxisList(item));
        if (!reportType) {
          dispatch(
            getReportConfigDetail({
              reportId: base.report.id,
              appId: base.sheetId,
              reportType: reportTypes.NumberChart,
            }),
          );
        }
      }
    } else {
      if (item.controlId === xaxes.controlId) {
        dispatch(removeXaxes());
      }

      if (_.find(yaxisList, { controlId: item.controlId })) {
        dispatch(removeYaxisList(item.controlId));
      }

      if (_.find(rightYaxisList, { controlId: item.controlId })) {
        dispatch(removeRightYaxisList(item.controlId));
      }

      if (split && item.controlId === split.controlId) {
        dispatch(changeSplit({ controlId: null, particleSizeType: 0 }));
      }

      if (rightSplit && item.controlId === rightSplit.controlId) {
        dispatch(changeRightSplit({ controlId: null, particleSizeType: 0 }));
      }

      if (item.controlId === _.get(config, 'min.controlId')) {
        dispatch(changeConfig({ min: null }));
      }

      if (item.controlId === _.get(config, 'max.controlId')) {
        dispatch(changeConfig({ max: null }));
      }

      if (_.find(targetList, { controlId: item.controlId })) {
        const index = _.findIndex(targetList, { controlId: item.controlId });
        dispatch(removeTargetValueAxis(index));
      }

      const lineItem = _.find(lines, { controlId: item.controlId });
      const columnItem = _.find(columns, { controlId: item.controlId });

      if (lineItem) {
        dispatch(removeLines(lineItem));
      }

      if (columnItem) {
        dispatch(removeColumns(columnItem));
      }
    }
  };
};

export const changeSankeyLevels = levels => (dispatch, getState) => {
  const { currentReport } = getState().statistics;
  const sankey = { ...currentReport.sankey, levels };
  dispatch(changeCurrentReport({ sankey, sorts: filterSankeySorts({ ...currentReport, sankey }) }, true));
};

export const addSankeyLevel = control => (dispatch, getState) => {
  const levels = getSankeyLevels(getState().statistics.currentReport);
  if (levels.length >= 4) return alert(_l('节点类别最多添加4个字段'), 2);
  if (levels.some(level => level.controlId === control.controlId)) return alert(_l('不允许添加重复字段'), 2);
  if (!isXAxisControl(control.type)) return alert(_l('不支持此字段作为节点类别'), 2);
  const isTime = isTimeControl(control.type);
  const particleSizeType = isTime
    ? filterTimeParticleSizeDropdownData(control.advancedSetting?.showtype, control.type)[0]?.value || 1
    : isAreaControl(control.type)
      ? filterAreaParticleSizeDropdownData(control)[0]?.value || 1
      : 0;
  dispatch(
    changeSankeyLevels([
      ...levels,
      {
        controlId: control.controlId,
        controlName: control.controlName,
        controlType: control.type,
        particleSizeType,
        showFormat: isTime ? '0' : undefined,
        rename: '',
        xaxisEmpty: false,
        xaxisEmptyType: 0,
        displayMode: 'text',
      },
    ]),
  );
};

export const removeXaxes = () => {
  return (dispatch, getState) => {
    const { currentReport } = getState().statistics;
    const { xaxes, sorts, reportType } = currentReport;
    const id = xaxes.particleSizeType ? `${xaxes.controlId}-${xaxes.particleSizeType}` : xaxes.controlId;
    const data = {
      xaxes: {
        ...xaxes,
        controlId: null,
        controlName: null,
        controlType: null,
        emptyType: 0,
        particleSizeType: 0,
        xaxisEmpty: false,
        displayMode: 'text',
      },
      sorts: sorts.filter(item => _.findKey(item) !== id),
    };

    if (reportType === reportTypes.FunnelChart) {
      data.displaySetup = {
        ...currentReport.displaySetup,
        showOptionIds: [],
      };
    }

    dispatch(changeCurrentReport(data, true));
  };
};

export const addXaxes = (control, isRequest = true) => {
  return (dispatch, getState) => {
    const { currentReport, worksheetInfo } = getState().statistics;
    const { xaxes, split, displaySetup, reportType } = currentReport;
    const isTime = isTimeControl(control.type);
    const isArea = isAreaControl(control.type);
    const showtype = _.get(control, 'advancedSetting.showtype');

    const data = {
      xaxes: {
        ...xaxes,
        controlId: control.controlId,
        controlName: control.controlName,
        controlType: control.type,
        particleSizeType: (function () {
          if (isTime) {
            return 1;
          }

          if (isArea) {
            const splitParticleSizeType = split.particleSizeType;
            const dropdownData = filterAreaParticleSizeDropdownData(control).filter(
              item => item.value !== splitParticleSizeType,
            );
            return _.get(dropdownData[0], 'value');
          }

          return 0;
        })(),
        emptyType: 0,
        showFormat: isTime ? '0' : undefined,
        xaxisEmpty: false,
      },
      displaySetup: {
        ...displaySetup,
        xdisplay: {
          ...displaySetup.xdisplay,
          title: reportType === reportTypes.ScatterChart ? displaySetup.xdisplay.title : control.controlName,
        },
        showRowList: control.type === 40 ? false : displaySetup.showRowList,
      },
    };

    if (isTime && showtype === '4') {
      data.xaxes.particleSizeType = 3;
    }

    if (isTime && showtype === '5') {
      data.xaxes.particleSizeType = 5;
    }

    if (control.type === WIDGETS_TO_API_TYPE_ENUM.TIME) {
      data.xaxes.particleSizeType = 6;
    }

    if (isTime && data.xaxes.particleSizeType === 1) {
      const { dateFormat } = getCurrentProject(worksheetInfo?.projectId);
      data.xaxes.showFormat = DATE_SHOW_TYPES.find(item => item.format === dateFormat)?.value || dateFormat || '0';
    }

    if (isArea) {
      data.country = {
        filterCode: '',
        filterCodeName: '',
        municipality: false,
        particleSizeType: 1,
      };
    }

    dispatch(changeCurrentReport(data, isRequest));
  };
};

export const addValueAxis = (key, control, isRequest = true) => {
  return (dispatch, getState) => {
    const { currentReport } = getState().statistics;
    const { advancedSetting = {} } = control;
    const isPercent = advancedSetting.numshow === '1';
    const isNumber = isNumberControl(control.type, false);
    const { config = {} } = currentReport;
    const data = {
      config: {
        ...config,
        [key]: {
          controlId: control.controlId,
          controlName: control.controlName,
          controlType: control.type,
          magnitude: isPercent ? 7 : 0,
          roundType: 2,
          dotFormat: '1',
          suffix: isPercent ? '%' : '',
          ydot: isPercent ? 0 : 2,
          showNumber: true,
          percent: {
            enable: false,
            type: 2,
            dot: '2',
            dotFormat: '1',
            roundType: 2,
          },
          normType: isNumber ? 1 : 5,
          emptyShowType: 0,
          dot: control.dot,
          rename: '',
          value: undefined,
        },
      },
    };
    dispatch(changeCurrentReport(data, isRequest));
  };
};

export const addTargetValueAxis = (index, control) => {
  return (dispatch, getState) => {
    const { currentReport } = getState().statistics;
    const { advancedSetting = {} } = control;
    const isPercent = advancedSetting.numshow === '1';
    const isNumber = isNumberControl(control.type, false);
    const { config = {} } = currentReport;
    const targetList = config.targetList || [];
    const data = {
      controlId: control.controlId,
      controlName: control.controlName,
      controlType: control.type,
      magnitude: isPercent ? 7 : 0,
      roundType: 2,
      dotFormat: '1',
      suffix: isPercent ? '%' : '',
      ydot: isPercent ? 0 : 2,
      showNumber: true,
      percent: {
        enable: false,
        type: 2,
        dot: '2',
        dotFormat: '1',
        roundType: 2,
      },
      normType: isNumber ? 1 : 5,
      emptyShowType: 0,
      dot: control.dot,
      rename: '',
    };
    const newTargetList = [...targetList];

    newTargetList[index] = data;
    dispatch(
      changeConfig({
        targetList: newTargetList,
      }),
    );
  };
};

export const removeTargetValueAxis = index => {
  return (dispatch, getState) => {
    const { currentReport } = getState().statistics;
    const { targetList = [] } = currentReport.config || {};
    const newTargetList = [...targetList];

    newTargetList[index] = null;
    dispatch(
      changeConfig({
        targetList: newTargetList,
      }),
    );
  };
};

export const changeConfig = (data, isRequest = true) => {
  return (dispatch, getState) => {
    const { currentReport } = getState().statistics;
    const config = {
      ...currentReport.config,
      ...data,
    };
    dispatch(changeCurrentReport({ config }, isRequest));
  };
};

export const addYaxisList = (data, isRequest = true) => {
  return (dispatch, getState) => {
    const { currentReport } = getState().statistics;
    const { yaxisList = [], reportType, pivotTable } = currentReport;

    if (
      [reportTypes.RoseChart, reportTypes.SankeyChart, reportTypes.TreemapChart, reportTypes.WaterfallChart].includes(
        reportType,
      )
    ) {
      if (yaxisList.length) {
        alert(
          reportType === reportTypes.TreemapChart
            ? _l('色块大小仅支持添加一个数值')
            : reportType === reportTypes.WaterfallChart
              ? _l('值轴仅支持添加一个数值')
              : reportType === reportTypes.SankeyChart
                ? _l('节点高度仅支持添加一个数值')
                : _l('半径仅支持添加一个数值'),
          2,
        );
        return;
      }

      if (
        !isNumberControl(data.type) &&
        !(reportType === reportTypes.RoseChart && data.type === WIDGETS_TO_API_TYPE_ENUM.SCORE)
      ) {
        alert(
          reportType === reportTypes.RoseChart
            ? _l('只允许添加记录数量、数值、公式和等级字段')
            : _l('只允许添加记录数量、数值和公式字段'),
          2,
        );
        return;
      }
    }

    const firstYAxis = reportType !== reportTypes.PivotTable && yaxisList[0];
    const { advancedSetting = {} } = data;
    const isPercent = advancedSetting.numshow === '1';
    const isNumber = isNumberControl(data.type, false);
    const defaultMagnitude = reportType === reportTypes.PivotTable ? 1 : 0;
    const axis = {
      controlId: data.controlId,
      controlName: data.controlName,
      controlType: data.type,
      magnitude: firstYAxis ? firstYAxis.magnitude : isPercent ? 7 : defaultMagnitude,
      roundType: firstYAxis ? firstYAxis.roundType : 2,
      dotFormat: firstYAxis ? firstYAxis.dotFormat : '1',
      suffix: firstYAxis ? firstYAxis.suffix : isPercent ? '%' : '',
      ydot: firstYAxis ? firstYAxis.ydot : isPercent ? 0 : 2,
      fixType: firstYAxis ? firstYAxis.fixType : 0,
      showNumber: true,
      hide: false,
      percent: {
        enable: false,
        type: 2,
        dot: '2',
        dotFormat: '1',
        roundType: 2,
      },
      normType: isNumber ? 1 : 5,
      emptyShowType: 0,
      dot: data.dot,
      rename: '',
      advancedSetting,
    };
    const newYaxisList = yaxisList.concat(axis);

    if (reportType === reportTypes.PivotTable) {
      const { lineSummary, columnSummary } = pivotTable;
      const sumData = {
        controlId: data.controlId,
        name: '',
        sum: 0,
        type: 1,
      };
      const columnControlList = columnSummary.controlList || [];
      const lineControlList = lineSummary.controlList || [];
      dispatch(
        changeYaxisList(
          {
            pivotTable: {
              ...pivotTable,
              columnSummary: {
                ...columnSummary,
                controlList: columnControlList.concat(sumData),
              },
              lineSummary: {
                ...lineSummary,
                controlList: lineControlList.concat(sumData),
              },
            },
            yaxisList: newYaxisList,
          },
          isRequest,
        ),
      );
    } else {
      dispatch(changeYaxisList({ yaxisList: newYaxisList }, isRequest));
    }
  };
};

export const addIndexYaxisList = (data, index, isRequest = true) => {
  return (dispatch, getState) => {
    const { currentReport } = getState().statistics;
    const { reportType, yaxisList, displaySetup, summary } = currentReport;
    const firstYAxis = _.isEmpty(yaxisList[0]) ? null : yaxisList[0];
    const { advancedSetting = {} } = data;
    const isPercent = advancedSetting.numshow === '1';
    const isNumber = isNumberControl(data.type, false);
    const axis = {
      controlId: data.controlId,
      controlName: data.controlName,
      controlType: data.type,
      magnitude: firstYAxis ? firstYAxis.magnitude : isPercent ? 7 : 0,
      roundType: firstYAxis ? firstYAxis.roundType : 2,
      dotFormat: firstYAxis ? firstYAxis.dotFormat : '1',
      suffix: firstYAxis ? firstYAxis.suffix : isPercent ? '%' : '',
      ydot: firstYAxis ? firstYAxis.ydot : isPercent ? 0 : 2,
      fixType: firstYAxis ? firstYAxis.fixType : 0,
      showNumber: true,
      percent: {
        enable: false,
        type: 2,
        dot: '2',
        dotFormat: '1',
        roundType: 2,
      },
      normType: isNumber ? 1 : 5,
      emptyShowType: 0,
      dot: data.dot,
      rename: '',
      advancedSetting,
    };
    let newDisplaySetup = displaySetup;
    let newSummary = summary;

    if (index === 0) {
      newDisplaySetup = {
        ...newDisplaySetup,
        xdisplay: {
          ...newDisplaySetup.xdisplay,
          title: data.controlName,
        },
      };
      if (reportType === reportTypes.WorldMap) {
        newSummary = {
          ...newSummary,
          controlId: axis.controlId,
        };
      }
    }

    if (index === 1) {
      newDisplaySetup = {
        ...newDisplaySetup,
        ydisplay: {
          ...newDisplaySetup.ydisplay,
          title: data.controlName,
        },
      };
    }

    const newYaxisList = [...yaxisList];

    newYaxisList[index] = axis;
    dispatch(
      changeYaxisList(
        {
          yaxisList: newYaxisList,
          displaySetup: newDisplaySetup,
          summary: newSummary,
        },
        isRequest,
      ),
    );
  };
};

export const changeYaxisList = (data, isRequest = true) => {
  return (dispatch, getState) => {
    const { currentReport } = getState().statistics;
    const { reportType, displaySetup: currentDisplaySetup, split = {} } = currentReport;
    const { yaxisList = [], sorts = [], displaySetup = currentDisplaySetup } = data;

    if (!displaySetup) return;
    const title = yaxisList.length ? _.get(yaxisList[0], 'controlName') : null;
    const newData =
      reportType === reportTypes.TopChart
        ? {
            ...data,
            sorts: sorts.length ? sorts : yaxisList.length ? [{ [yaxisList[0].controlId]: 2 }] : [],
          }
        : data;

    dispatch(
      changeCurrentReport(
        {
          ...newData,
          displaySetup: {
            ...displaySetup,
            ydisplay: {
              ...displaySetup.ydisplay,
              title: reportType === reportTypes.ScatterChart ? displaySetup.ydisplay.title : title,
            },
            isPerPile: yaxisList.length > 1 || split.controlId ? displaySetup.isPerPile : false,
            isPile: yaxisList.length > 1 || split.controlId ? displaySetup.isPile : false,
          },
        },
        isRequest,
      ),
    );
  };
};

export const removeYaxisList = id => {
  return (dispatch, getState) => {
    const { currentReport } = getState().statistics;
    const { yaxisList, split, sorts, reportType, pivotTable, summary, config = {} } = currentReport;
    const newYaxisList = yaxisList.filter(item => item.controlId !== id);
    const data = {
      yaxisList: newYaxisList,
      split: {
        ...split,
        controlId: newYaxisList.length ? split.controlId : '',
      },
      sorts: sorts.filter(item => _.findKey(item) !== id),
    };

    if (reportType === reportTypes.PivotTable) {
      const { lineSummary, columnSummary } = pivotTable;
      const columnControlList = columnSummary.controlList || [];
      const lineControlList = lineSummary.controlList || [];
      data.pivotTable = {
        ...pivotTable,
        columnSummary: {
          ...columnSummary,
          controlList: columnControlList.filter(item => item.controlId !== id),
        },
        lineSummary: {
          ...lineSummary,
          controlList: lineControlList.filter(item => item.controlId !== id),
        },
      };
    }

    if (id === summary.controlId) {
      data.summary = {
        ...summary,
        controlId: '',
      };
    }

    if (reportType === reportTypes.ProgressChart) {
      const targetList = config.targetList || [];
      const index = _.findIndex(yaxisList, { controlId: id });
      data.config = {
        ...config,
        targetList: targetList.filter((_, i) => i !== index),
      };
    }

    if (
      [reportTypes.BarChart, reportTypes.LineChart, reportTypes.DualAxes, reportTypes.NumberChart].includes(reportType)
    ) {
      const controlList = summary.controlList || [];
      const newControlList = controlList.filter(item => item.controlId !== id);
      data.summary = {
        ...summary,
        controlList: newControlList,
      };
      if (reportType === reportTypes.NumberChart) {
        data.displaySetup = {
          ...currentReport.displaySetup,
          showTotal: !!(summary.all || newControlList.length),
        };
      }
    }

    dispatch(changeYaxisList(data));
  };
};

export const changeSplit = (data, isRequest = true) => {
  return (dispatch, getState) => {
    const { currentReport } = getState().statistics;
    const { xaxes, sorts, split } = currentReport;
    const deleteId = split.controlId
      ? split.particleSizeType
        ? `${split.controlId}-${split.particleSizeType}`
        : split.controlId
      : null;
    const param = {
      splitId: null,
      split: {
        ...split,
        ...data,
      },
    };

    if (data.controlId) {
      param.split.controlId = data.controlId;
      param.split.controlName = data.controlName;
      param.split.controlType = data.type;
      const isTime = isTimeControl(data.type);
      const isArea = isAreaControl(data.type);

      if (isTime) {
        if (data.type === WIDGETS_TO_API_TYPE_ENUM.TIME) {
          param.split.particleSizeType = 11;
        } else {
          param.split.particleSizeType = 10;
        }
      }

      if (isArea) {
        const xaxesParticleSizeType = xaxes.particleSizeType;
        const dropdownData = filterAreaParticleSizeDropdownData(data).filter(
          item => item.value !== xaxesParticleSizeType,
        );
        param.split.particleSizeType = _.get(dropdownData[0], 'value');
      }
    }

    if (deleteId) {
      param.sorts = sorts.filter(item => _.findKey(item) !== deleteId);
    }

    dispatch(changeCurrentReport(param, isRequest));
  };
};

export const addRightYaxisList = (data, isRequest = true) => {
  return (dispatch, getState) => {
    const { currentReport } = getState().statistics;
    const { rightY } = currentReport;
    const { yaxisList } = rightY;
    const { advancedSetting = {} } = data;
    const isNumber = isNumberControl(data.type, false);
    const isPercent = advancedSetting.numshow === '1';
    const firstYAxis = yaxisList[0];
    const axis = {
      controlId: data.controlId,
      controlName: data.controlName,
      controlType: data.type,
      magnitude: firstYAxis ? firstYAxis.magnitude : isPercent ? 7 : 0,
      roundType: firstYAxis ? firstYAxis.roundType : 2,
      dotFormat: firstYAxis ? firstYAxis.dotFormat : '1',
      suffix: firstYAxis ? firstYAxis.suffix : isPercent ? '%' : '',
      ydot: firstYAxis ? firstYAxis.ydot : isPercent ? 0 : 2,
      fixType: firstYAxis ? firstYAxis.fixType : 0,
      showNumber: true,
      percent: {
        enable: false,
        type: 2,
        dot: '2',
        dotFormat: '1',
        roundType: 2,
      },
      normType: isNumber ? 1 : 5,
      emptyShowType: 0,
      dot: data.dot,
      rename: '',
      advancedSetting,
    };
    const newYaxisList = yaxisList.concat(axis);
    dispatch(changeRightYaxisList({ yaxisList: newYaxisList }, isRequest));
  };
};

export const changeRightYaxisList = (data, isRequest = true) => {
  return (dispatch, getState) => {
    const { currentReport } = getState().statistics;
    const { rightY } = currentReport;
    const { yaxisList, split, sorts, summary = rightY.summary } = data;
    const title = yaxisList.length ? yaxisList[0].controlName : null;
    dispatch(
      changeCurrentReport(
        {
          sorts: sorts ? sorts : currentReport.sorts,
          rightY: {
            ...rightY,
            yaxisList,
            summary,
            split: split ? split : rightY.split,
            display: {
              ...rightY.display,
              ydisplay: {
                ...rightY.display.ydisplay,
                title,
              },
            },
          },
        },
        isRequest,
      ),
    );
  };
};

export const removeRightYaxisList = id => {
  return (dispatch, getState) => {
    const { currentReport } = getState().statistics;
    const { sorts, rightY, reportType } = currentReport;
    const { yaxisList, split, summary } = rightY;
    const newYaxisList = yaxisList.filter(item => item.controlId !== id);
    const data = {
      yaxisList: newYaxisList,
      split: {
        ...split,
        controlId: newYaxisList.length ? split.controlId : '',
      },
      sorts: sorts.filter(item => _.findKey(item) !== id),
    };

    if ([reportTypes.BarChart, reportTypes.LineChart, reportTypes.DualAxes].includes(reportType)) {
      const controlList = summary.controlList ?? [];
      data.summary = {
        ...summary,
        controlList: controlList.filter(item => item.controlId !== id),
      };
    }

    dispatch(changeRightYaxisList(data));
  };
};

export const changeRightSplit = (data, isRequest = true) => {
  return (dispatch, getState) => {
    const { currentReport } = getState().statistics;
    const { sorts, rightY } = currentReport;
    const split = rightY.split;
    const deleteId = split.controlId
      ? split.particleSizeType
        ? `${split.controlId}-${split.particleSizeType}`
        : split.controlId
      : null;
    const param = {
      rightY: {
        ...rightY,
        splitId: null,
        split: {
          ...split,
          ...data,
        },
      },
    };

    if (deleteId) {
      param.sorts = sorts.filter(item => _.findKey(item) !== deleteId);
    }

    dispatch(changeCurrentReport(param, isRequest));
  };
};

export const addLines = (data, isRequest = true) => {
  return (dispatch, getState) => {
    const { currentReport, worksheetInfo } = getState().statistics;
    const { pivotTable } = currentReport;
    const { lines, columns } = pivotTable;
    const isTime = isTimeControl(data.type);
    const isArea = isAreaControl(data.type);
    const showtype = _.get(data, 'advancedSetting.showtype');
    const axis = {
      controlId: data.controlId,
      controlName: data.controlName,
      controlType: data.type,
    };

    if (isTime || isArea) {
      const disableParticleSizeTypes = [...lines, ...columns]
        .filter(item => item.particleSizeType)
        .map(item => `${item.controlId}-${item.particleSizeType}`);
      const dropdownData = isTime
        ? filterTimeParticleSizeDropdownData(showtype, data.type)
        : filterAreaParticleSizeDropdownData(data);
      const newDisableParticleSizeTypes = filterDisableParticleSizeTypes(data.controlId, disableParticleSizeTypes);
      const allowTypes = dropdownData
        .map(item => item.value)
        .filter(item => !newDisableParticleSizeTypes.includes(item));

      if (allowTypes.length) {
        axis.particleSizeType = allowTypes[0];
      } else {
        alert(_l('不允许添加重复粒度'), 2);
        return;
      }
    }

    if (isTime && axis.particleSizeType === 1) {
      const { dateFormat } = getCurrentProject(worksheetInfo?.projectId);
      axis.showFormat = DATE_SHOW_TYPES.find(item => item.format === dateFormat)?.value || dateFormat || '0';
    }

    dispatch(
      changeCurrentReport(
        {
          pivotTable: {
            ...currentReport.pivotTable,
            lines: lines.concat(axis),
          },
        },
        isRequest,
      ),
    );
  };
};

export const removeLines = ({ controlId, particleSizeType }) => {
  return (dispatch, getState) => {
    const { currentReport } = getState().statistics;
    const { pivotTable, sorts } = currentReport;
    const { lines } = pivotTable;
    const id = particleSizeType ? `${controlId}-${particleSizeType}` : controlId;
    const list = lines.filter(item => {
      if (item.particleSizeType) {
        return item.controlId == controlId ? item.particleSizeType !== particleSizeType : true;
      } else {
        return item.controlId !== controlId;
      }
    });
    dispatch(
      changeCurrentReport(
        {
          pivotTable: {
            ...pivotTable,
            lines: list,
          },
          sorts: sorts.filter(item => _.findKey(item) !== id),
        },
        true,
      ),
    );
  };
};

export const addColumns = (data, isRequest = true) => {
  return (dispatch, getState) => {
    const { currentReport, worksheetInfo } = getState().statistics;
    const { pivotTable } = currentReport;
    const { lines, columns } = pivotTable;
    const isTime = isTimeControl(data.type);
    const isArea = isAreaControl(data.type);
    const showtype = _.get(data, 'advancedSetting.showtype');
    const axis = {
      controlId: data.controlId,
      controlName: data.controlName,
      controlType: data.type,
    };

    if (isTime || isArea) {
      const disableParticleSizeTypes = [...lines, ...columns]
        .filter(item => item.particleSizeType)
        .map(item => `${item.controlId}-${item.particleSizeType}`);
      const dropdownData = isTime
        ? filterTimeParticleSizeDropdownData(showtype, data.type)
        : filterAreaParticleSizeDropdownData(data);
      const newDisableParticleSizeTypes = filterDisableParticleSizeTypes(data.controlId, disableParticleSizeTypes);
      const allowTypes = dropdownData
        .map(item => item.value)
        .filter(item => !newDisableParticleSizeTypes.includes(item));

      if (allowTypes.length) {
        axis.particleSizeType = allowTypes[0];
      } else {
        alert(_l('不允许添加重复粒度'), 2);
        return;
      }
    }

    if (isTime && axis.particleSizeType === 1) {
      const { dateFormat } = getCurrentProject(worksheetInfo?.projectId);
      axis.showFormat = DATE_SHOW_TYPES.find(item => item.format === dateFormat)?.value || dateFormat || '0';
    }

    dispatch(
      changeCurrentReport(
        {
          pivotTable: {
            ...currentReport.pivotTable,
            columns: columns.concat(axis),
          },
        },
        isRequest,
      ),
    );
  };
};

export const removeColumns = ({ controlId, particleSizeType }) => {
  return (dispatch, getState) => {
    const { currentReport } = getState().statistics;
    const { pivotTable, sorts } = currentReport;
    const { columns } = pivotTable;
    const id = particleSizeType ? `${controlId}-${particleSizeType}` : controlId;
    const list = columns.filter(item => {
      if (item.particleSizeType) {
        return item.controlId == controlId ? item.particleSizeType !== particleSizeType : true;
      } else {
        return item.controlId !== controlId;
      }
    });
    dispatch(
      changeCurrentReport(
        {
          pivotTable: {
            ...pivotTable,
            columns: list,
          },
          sorts: sorts.filter(item => _.findKey(item) !== id),
        },
        true,
      ),
    );
  };
};

export const changeDirection = value => {
  return (dispatch, getState) => {
    const { direction, reportData } = getState().statistics;
    const style = reportData.style || {};
    const newDirection = value ? value : direction === 'vertical' ? 'horizontal' : 'vertical';
    sessionStorage.setItem('chartSheetDirection', newDirection);
    dispatch({
      type: 'CHANGE_STATISTICS_DIRECTION',
      data: newDirection,
    });
    if (newDirection === 'vertical' && style.pivotTableColumnFreeze) {
      dispatch(getReportData());
    }
  };
};

export const destroy = () => {
  reportConfigDetailRequestId += 1;
  reportDataRequestId += 1;
  tableDataRequestId += 1;
  worksheetInfoRequestId += 1;

  if (reportConfigDetailRequest) {
    reportConfigDetailRequest.abort();
  }

  if (reportDataRequest) {
    reportDataRequest.abort();
  }

  if (tableDataRequest) {
    tableDataRequest.abort();
  }

  if (worksheetInfoRequest) {
    worksheetInfoRequest.abort();
  }

  if (worksheetFilterByIdRequest) {
    worksheetFilterByIdRequest.abort();
  }

  return dispatch => {
    dispatch({
      type: 'CHANGE_STATISTICS_RESET',
      data: null,
    });
  };
};
