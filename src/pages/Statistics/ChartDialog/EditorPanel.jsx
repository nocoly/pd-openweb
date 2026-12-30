import React, { Component } from 'react';
import { HTML5Backend } from 'react-dnd-html5-backend-latest';
import { DndProvider } from 'react-dnd-latest';
import cx from 'classnames';
import _ from 'lodash';
import { Icon, ScrollView } from 'ming-ui';
import { Tabs, Tooltip } from 'ming-ui/antd-components';
import { withOpeners } from 'ming-ui/hooks/useFunctionWrapComponent';
import { useBuriedUpgradeVersionDialog } from 'src/components/upgradeVersion';
import store from 'src/redux/configureStore';
import { getFeatureStatus } from 'src/utils/services/project';
import { getChartNavigationItems, isChartAnalysisVisible } from '../common/chartRegistry';
import ChartAnalyse from '../components/ChartAnalyse';
import ChartSetting from '../components/ChartSetting';
import ChartStyle from '../components/ChartStyle';
import DataSource from '../components/DataSource';

class EditorPanel extends Component {
  renderCharts() {
    const { geoCountryRegionCode, projectId, currentReport, changeCurrentReport, onUpdateReportType } = this.props;
    const { reportType, displaySetup } = currentReport;
    const chartNavigationItems = getChartNavigationItems({ geoCountryRegionCode });
    return (
      <div className="charts flexRow pLeft20 pRight20">
        {chartNavigationItems.map(item => (
          <Tooltip title={item.name} key={`${item.type}-${item.showChartType || 'default'}`}>
            <div
              onClick={() => {
                if (item.feature && getFeatureStatus(projectId, item.feature) === '2') {
                  this.props.openUpgradeVersion(projectId, item.feature);
                  return;
                }

                if (item.showChartType) {
                  changeCurrentReport({
                    displaySetup: { ...displaySetup, showChartType: item.showChartType },
                  });
                }

                onUpdateReportType(item.type);
              }}
              className={cx('chartItem', {
                active:
                  reportType === item.type &&
                  (!item.showChartType || displaySetup.showChartType === item.showChartType),
              })}
            >
              <Icon icon={item.icon} />
            </div>
          </Tooltip>
        ))}
      </div>
    );
  }

  renderSetting() {
    const {
      chartIsUnfold,
      projectId,
      reportData,
      currentReport,
      sourceType,
      themeColor,
      customPageConfig = {},
      reportId,
      onToggleChartUnfold,
    } = this.props;
    const { reportType } = currentReport;
    const analyseVisible = isChartAnalysisVisible(reportType, currentReport);

    if (!chartIsUnfold) {
      return (
        <div className="setting flexColumn small">
          <div className="pAll20">
            <div className="flexColumn valignWrapper mTop9 mBottom20">
              <Icon className="textTertiary Font18 pointer" icon="arrow-left-border" onClick={onToggleChartUnfold} />
              <div className="Font18 Bold flex AllBreak mTop15">{_l('图表')}</div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="setting flexColumn">
        <div className="flexColumn pTop20 pBottom20 h100">
          <div className="flexRow valignWrapper mTop4 mBottom20 pLeft20 pRight20">
            <div className="Font18 Bold flex">{_l('图表')}</div>
            <Icon className="textTertiary Font18 pointer" icon="arrow-right-border" onClick={onToggleChartUnfold} />
          </div>
          <ScrollView className="flex">
            {this.renderCharts()}
            <Tabs
              className="chartTabs pLeft20 pRight20"
              defaultActiveKey="setting"
              items={[
                {
                  key: 'setting',
                  label: _l('配置'),
                  children: <ChartSetting projectId={projectId} sourceType={sourceType} />,
                },
                {
                  key: 'style',
                  label: _l('样式'),
                  disabled: reportData.status <= 0,
                  children: (
                    <ChartStyle
                      projectId={projectId}
                      sourceType={sourceType}
                      themeColor={themeColor || _.get(store.getState(), 'appPkg.iconColor')}
                      customPageConfig={customPageConfig}
                    />
                  ),
                },
                ...(analyseVisible
                  ? [
                      {
                        key: 'analyse',
                        label: _l('分析'),
                        disabled: reportData.status <= 0,
                        children: <ChartAnalyse sourceType={sourceType} reportId={reportId} />,
                      },
                    ]
                  : []),
              ]}
            />
          </ScrollView>
        </div>
      </div>
    );
  }

  render() {
    const {
      dataIsUnfold,
      permissionType,
      ownerId,
      appId,
      projectId,
      sourceType,
      onChangeDataIsUnfold,
      onChangeSheetId,
    } = this.props;
    return (
      <div className="ChartDialogSetting flexRow h100">
        <DndProvider key="statistics" context={window} backend={HTML5Backend}>
          <DataSource
            dataIsUnfold={dataIsUnfold}
            permissionType={permissionType}
            ownerId={ownerId}
            appId={appId}
            projectId={projectId}
            sourceType={sourceType}
            onChangeDataIsUnfold={onChangeDataIsUnfold}
            onChangeSheetId={onChangeSheetId}
          />
          {this.renderSetting()}
        </DndProvider>
      </div>
    );
  }
}

export default withOpeners(EditorPanel, { openUpgradeVersion: useBuriedUpgradeVersionDialog });
