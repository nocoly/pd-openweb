import React, { Fragment, useEffect, useRef, useState } from 'react';
import { connect } from 'react-redux';
import { bindActionCreators } from 'redux';
import 'react-grid-layout/css/styles.css';
import cx from 'classnames';
import _ from 'lodash';
import styled from 'styled-components';
import ErrorBoundary from 'ming-ui/components/ErrorBoundary';
import { getEnumType, getLayout, getMaxLayoutHeight } from 'src/utils/domain/customPage/model';
import { APP_ROLE_TYPE } from 'src/utils/domain/worksheet/constants';
import { COLUMN_HEIGHT } from '../../config';
import * as actions from '../../redux/action';
import MobileGridLayout from '../MobileGridLayout';
import DesktopGridLayout from './DesktopGridLayout';
import WidgetDeleteDialogs from './WidgetDeleteDialogs';
import WidgetDisplay from './WidgetDisplay';
import WidgetTools from './WidgetTools';
import WidthProvider from './widthProvider';

const AutoWidthGridLayout = WidthProvider(DesktopGridLayout);

export const LayoutContent = styled.div`
  &.resizableWrap&.resizing {
    border: 1px solid var(--adm-color-primary);
    > .widgetContent > div > div.layoutInfo,
    > .widgetContent > div > div > div.layoutInfo {
      display: block;
    }
  }
  &.resizableWrap-tabs,
  &.resizableWrap-card {
    & > .react-resizable-handle {
      cursor: ew-resize !important;
    }
  }
  &:hover {
    z-index: 1;
    > .widgetContentTools {
      visibility: visible;
    }
  }
  &[richText-offset-top] {
    top: 25px;
  }
  .widgetContentTools.show {
    display: flex !important;
    visibility: visible !important;
  }
  .widgetContentTools {
    &.card,
    &.tabs {
      display: none;
    }
  }
  .widgetContentTools,
  &.resizing .widgetContentTools {
    visibility: hidden;
  }
  .widgetContent {
    position: absolute;
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    background-color: var(--color-background-primary);
    border-radius: 6px;
    overflow: auto;
    transition: box-shadow 0.2s;
    // box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
    &.richText {
      overflow: inherit;
      background: transparent !important;
      .editorNull {
        border: none;
      }
    }
    &.analysis,
    &.carousel {
      overflow: hidden;
    }
    &.filter {
      justify-content: center;
      padding: 0 10px;
    }
    &.view.widgetIsDark {
      .SingleViewHeader {
        border-color: transparent;
      }
      .customWidgetIframe {
        border: none;
      }
    }
    &.filter.mobile {
      background-color: transparent;
      box-shadow: none;
      padding: 0;
      + span.react-resizable-handle {
        display: none;
      }
    }
    &.tabs,
    &.card,
    &.image,
    &.subsection {
      background: transparent !important;
      > div,
      .image {
        padding: 0;
      }
    }
    &.card {
      box-shadow: none !important;
      .card {
        border-radius: 0 !important;
        background-color: transparent !important;
      }
      > div {
        padding: 0;
      }
    }
    &:hover {
      // box-shadow: 0 2px 6px 0px rgba(0, 0, 0, 0.20);
    }
    &.haveTitle {
      height: calc(100% - 40px);
    }
    .g2-tooltip {
      position: fixed !important;
      z-index: 10 !important;
    }
  }
  .iframeNoneEvent iframe {
    pointer-events: none;
  }
  .componentTitle {
    color: var(--title-color);
    width: 100%;
    height: 32px;
    line-height: 32px;
    margin-bottom: 8px;
    font-size: 16px;
    input {
      height: 32px;
      line-height: 32px;
      background: transparent;
      min-width: 60px;
      max-width: 100%;
      width: 100%;
      box-sizing: border-box;
      transition: width 0.2s;
      padding-right: 16px;
    }
  }
  .titleSign {
    width: 5px;
    height: 24px;
    margin: 0 10px 0 0;
    border-radius: 3px;
  }
  .componentsWrap {
    padding: 0 0 4px 0;
    height: 100%;
  }
  .react-resizable-handle {
    z-index: 1;
  }
`;

export const LAYOUT_CONFIG = {
  web: {
    rowHeight: COLUMN_HEIGHT,
    margin: [10, 10],
    cols: 48,
  },
  mobile: {
    rowHeight: 40,
    margin: [10, 10],
    cols: 2,
  },
};

function WidgetContent(props) {
  const {
    layoutType = 'web',
    ids = {},
    editable = true,
    sheetListVisible = false,
    updateLayout = _.noop,
    addRecord = _.noop,
    editingWidget = {},
    config = {},
    setWidget = _.noop,
    isFullscreen = false,
    adjustScreen,
    gridContainerRef,
    widgetIsDark,
    apk,
    isCharge,
    appPkg,
  } = props;
  const components = props.components.filter(c => !c.sectionId);
  const [gridHeight, setGridHeight] = useState(0);
  const fitHeight = layoutType === 'web' && adjustScreen;
  const displayRefs = useRef({});

  useEffect(() => {
    if (!fitHeight) return;
    const observer = new ResizeObserver(([entry]) => setGridHeight(entry.contentRect.height));
    observer.observe(gridContainerRef.current);
    return () => observer.disconnect();
  }, [fitHeight, gridContainerRef]);

  const gridConfig = LAYOUT_CONFIG[layoutType];
  const rows = fitHeight && getMaxLayoutHeight(components);
  const gap = gridConfig.margin[1];
  const rowHeight = rows > 0 && gridHeight > 0 ? (gridHeight - gap) / rows - gap : gridConfig.rowHeight;

  const handleLayoutChange = layouts => {
    setTimeout(() => updateLayout({ layouts, layoutType, components, adjustScreen }));
  };

  const layout = getLayout(components, layoutType);
  const Layout = layoutType === 'mobile' ? MobileGridLayout : AutoWidthGridLayout;
  const Wrapper = editable ? WidgetDeleteDialogs : Fragment;

  return (
    <Wrapper>
      <Layout
        adjustScreen={adjustScreen}
        className="layout"
        sheetListVisible={sheetListVisible}
        isDraggable={editable}
        isResizable={editable}
        isFullscreen={isFullscreen}
        layoutType={layoutType}
        draggableCancel=".disableDrag,.chartWrapper .drag,.hap-modal-wrap"
        onResizeStart={() => {
          document.body.classList.add('pageNoSelect');
        }}
        onResizeStop={(layout, oldItem = {}) => {
          document.body.classList.remove('pageNoSelect');
          const index = _.findIndex(layout, { i: oldItem.i });
          const getData = _.get(displayRefs.current[index], ['getData']);

          if (getData && typeof getData === 'function') {
            getData();
          }
        }}
        layout={layout}
        onResize={layoutType === 'mobile' ? handleLayoutChange : undefined}
        onLayoutChange={handleLayoutChange}
        {...gridConfig}
        rowHeight={rowHeight}
      >
        {components.map((widget, index) => {
          const { id, type } = widget;
          const { titleVisible } = widget[layoutType] || {};
          const enumType = getEnumType(type);
          const iconColor = appPkg.iconColor || apk.iconColor;
          const isTransparent = enumType === 'analysis' && _.get(widget, 'config.showType') === 1;
          const widgetConfig = {
            ...config,
            originWidgetBgColor: config.widgetBgColor,
            widgetBgColor: isTransparent ? 'transparent' : config.widgetBgColor,
          };
          return (
            <LayoutContent
              key={`${id || index}`}
              data-widget-id={id || widget.uuid}
              className={cx('resizableWrap', `resizableWrap-${enumType}`)}
            >
              <WidgetTools
                ids={ids}
                enumType={enumType}
                editable={editable}
                layoutType={layoutType}
                iconColor={iconColor}
                components={components}
                widget={widget}
                setWidget={setWidget}
                getChartData={() => {
                  const { state } = displayRefs.current[index] || {};
                  return _.get(state, 'reportData') || {};
                }}
                setChartData={data => {
                  const chartRef = displayRefs.current[index];

                  if (chartRef) {
                    chartRef.handleChangeReportData(data);
                  }
                }}
              />
              <div
                className={cx('widgetContent', enumType, layoutType, {
                  haveTitle: titleVisible,
                  iframeNoneEvent: enumType === 'embedUrl' && editable,
                  widgetIsDark,
                })}
                style={{
                  backgroundColor: widgetConfig.widgetBgColor,
                }}
              >
                <WidgetDisplay
                  widget={widget}
                  setWidget={setWidget}
                  editingWidget={editingWidget}
                  ids={ids}
                  isCharge={isCharge && !(appPkg.isLock || appPkg.permissionType === APP_ROLE_TYPE.RUNNER_ROLE)}
                  config={widgetConfig}
                  themeColor={iconColor}
                  isLock={appPkg.isLock}
                  permissionType={appPkg.permissionType}
                  projectId={appPkg.projectId || apk.projectId}
                  ref={el => {
                    displayRefs.current[index] = el;
                  }}
                  editable={editable}
                  layoutType={layoutType}
                  isFullscreen={isFullscreen}
                  addRecord={addRecord}
                />
              </div>
            </LayoutContent>
          );
        })}
      </Layout>
    </Wrapper>
  );
}

export default ErrorBoundary.wrap(
  connect(
    state => ({
      sheetListVisible: state.sheetList.isUnfold,
      isCharge: state.sheet.isCharge || state.appPkg.permissionType === 2,
      appPkg: state.appPkg,
    }),
    dispatch => bindActionCreators(actions, dispatch),
  )(WidgetContent),
);
