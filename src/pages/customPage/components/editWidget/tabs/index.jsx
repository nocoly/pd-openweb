import React, { Fragment, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { connect } from 'react-redux';
import { bindActionCreators } from 'redux';
import GridLayout from 'react-grid-layout';
import cx from 'classnames';
import _ from 'lodash';
import styled from 'styled-components';
import { LoadDiv } from 'ming-ui';
import { defaultTitleStyles, replaceTitleStyle } from 'src/pages/customPage/components/ConfigSideWrap/util';
import { updateComponents, updatePageInfo } from 'src/pages/customPage/redux/action';
import { getEnumType, getLayout } from 'src/utils/domain/customPage/model';
import { getTranslateInfo } from 'src/utils/services/app';
import { LAYOUT_CONFIG, LayoutContent } from '../../WidgetContent';
import DesktopGridLayout from '../../WidgetContent/DesktopGridLayout';
import WidgetTools from '../../WidgetContent/WidgetTools';
import { getContainerHeightRows, normalizeContainerLayouts, updateContainerLayouts } from './containerLayout';

const ContentWrap = styled.div`
  &.cardWrap {
    &.cardStyleWrap,
    &.editableWrap,
    &.lucencyStyleWrap {
      .tabsHeader {
        top: 2px;
      }
      .cardsHeader {
        padding-top: 5px;
      }
    }
  }
  &.cardStyleWrap {
    border-radius: 6px;
    border: 1px solid var(--widget-color, #fff);
    background-color: var(--widget-color, #fff);
    .tabsHeader {
      position: relative;
      top: -1px;
      &::after {
        content: '';
        position: absolute;
        left: 0;
        bottom: -1px;
        width: 100%;
        height: 1px;
        background: var(--bg-color, var(--color-border-secondary));
      }
    }
  }
  &.editableWrap {
    border-radius: 6px;
    border: 1px dashed var(--border-color);
    .tabsHeader {
      position: relative;
      &::after {
        content: '';
        position: absolute;
        left: 0;
        bottom: -1px;
        width: 100%;
        height: 0;
        border-bottom: 1px dashed var(--border-color);
      }
    }
  }
  &.activeWrap {
    border-color: var(--color-primary);
    .bodyContent .widgetContentTools {
      display: none;
    }
    // overflow: hidden;
  }
  .tabsHeader {
    padding: 0 12px 0;
    margin: 0 0 5px 0;
    overflow-x: auto;
    overflow-y: hidden;
    .tab {
      color: var(--widget-title-color);
      padding: 12px 10px 6px;
      margin-right: 10px;
      white-space: pre;
      &.active,
      &:hover {
        position: relative;
        margin-bottom: 3px;
        &::after {
          content: '';
          position: absolute;
          left: 0;
          bottom: -3px;
          width: 100%;
          height: 3px;
          background: var(--app-primary-color) !important;
        }
      }
      &.active {
        color: var(--app-primary-color);
        &::after {
          opacity: 1 !important;
        }
      }
      &:hover {
        &::after {
          opacity: 0.4;
        }
      }
    }
    .cardName {
      color: var(--widget-title-color);
    }
  }
  .cardsHeader {
    margin: 0;
    padding-top: 12px;
    &::after {
      content: none !important;
    }
  }
  .tabsBody {
    position: relative;
    .overflowHidden {
      overflow: hidden;
    }
    .overflowYAuto {
      overflow-y: auto;
    }
    .bodyContent {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
    }
  }
  .cardNoSelect .cardDragLine {
    display: block;
  }
  .widgetContent {
    &.richText > .flex {
      height: 100%;
    }
    &.view {
      overflow: hidden;
    }
    &.solidBorder {
      border: 1px solid var(--bg-color, var(--color-border-secondary));
    }
    &.dashedBorder {
      border: 1px dashed var(--bg-color, var(--color-border-secondary));
    }
  }
`;

const createLoadableWidgetDisplay = loader => lazy(loader);

const LoadableMobileWidgetDisplay = createLoadableWidgetDisplay(() => import('mobile/CustomPage/WidgetDisplay'));
const LoadableWidgetDisplay = createLoadableWidgetDisplay(() => import('../../WidgetContent/WidgetDisplay'));

export const Tabs = props => {
  const { ids, editable, themeColor, adjustScreen = false, isMobile, widget, setWidget, addRecord } = props;
  const { layoutType, components, customPageConfig = {}, activeContainerInfo = {}, updateComponents } = props;
  const { type, componentConfig = {}, config = {} } = widget;
  const { name, tabs = [], showType = 1, showBorder = true, showName = true } = componentConfig;

  const objectId = _.get(config, 'objectId');

  const historyTab =
    _.find(tabs, {
      id: localStorage.getItem(`${objectId}-tab-active`),
    }) || tabs[0];
  const [currentTab, setCurrentTab] = useState(_.get(historyTab, 'id'));
  const isDark = customPageConfig.pageStyleType === 'dark';
  const titleStyles = customPageConfig.titleStyles || defaultTitleStyles;
  const isTabs = type === 9 || type === 'tabs';
  const isMobileLayout = isMobile || layoutType === 'mobile';
  const Layout = isMobileLayout ? GridLayout : DesktopGridLayout;
  const tabComponents = useMemo(
    () =>
      components
        .filter(c => c.sectionId === objectId && (isTabs ? c.tabId === currentTab : true))
        .filter(c => (isMobileLayout ? _.get(c, 'mobile.visible') : true)),
    [components, objectId, isTabs, currentTab, isMobileLayout],
  );
  const displayRefs = useRef({});
  const elementRef = useRef(null);
  const [{ width, height, chromeHeight }, setContainerSize] = useState({ width: 0, height: 0, chromeHeight: null });
  const gridConfig = LAYOUT_CONFIG[layoutType];
  // 渲染和高度回写共用压紧后的布局，避免历史空位或新增组件的 Infinity 影响计算。
  const layout = useMemo(
    () => normalizeContainerLayouts(getLayout(tabComponents, layoutType), gridConfig.cols),
    [tabComponents, layoutType, gridConfig.cols],
  );
  const rows = Math.max(0, ...layout.map(item => item.y + item.h));
  // 默认上下内边距与网格间距相同，共占 rows + 1 段间距。
  const rowHeight =
    adjustScreen && height > 0 && rows > 0
      ? Math.max(0, (height - (rows + 1) * gridConfig.margin[1]) / rows)
      : gridConfig.rowHeight;
  const WidgetDisplay = isMobile ? LoadableMobileWidgetDisplay : LoadableWidgetDisplay;
  const translateInfo = getTranslateInfo(ids.appId, ids.worksheetId, widget.id);
  useEffect(() => {
    if (
      !_.find(tabs, {
        id: currentTab,
      })
    ) {
      setCurrentTab(_.get(tabs[0], 'id'));
    }
  }, [tabs]);
  useEffect(() => {
    if (isTabs) {
      const filterComponents = components.filter(c => c.type === 6);

      if (isMobile) {
        props.updateLoadFilterComponentCount(filterComponents.length);
      } else {
        props.updatePageInfo({
          loadFilterComponentCount: filterComponents.length,
        });
      }
    }
  }, [currentTab]);
  useEffect(() => {
    const element = elementRef.current;
    const container = element?.closest('.resizableWrap') || element?.parentElement;

    const handleResize = () => {
      if (!element || !container) return;

      const nextWidth = element.clientWidth;
      const nextHeight = element.clientHeight;
      const nextChromeHeight =
        nextWidth > 0 && container.offsetHeight > 0
          ? Math.max(0, Math.round(container.getBoundingClientRect().height - element.getBoundingClientRect().height))
          : null;

      setContainerSize(previous =>
        previous.width === nextWidth && previous.height === nextHeight && previous.chromeHeight === nextChromeHeight
          ? previous
          : { width: nextWidth, height: nextHeight, chromeHeight: nextChromeHeight },
      );
    };

    const resizeObserver = new ResizeObserver(handleResize);

    if (element) {
      resizeObserver.observe(element);
    }

    if (container) {
      resizeObserver.observe(container);
    }

    return () => {
      resizeObserver.disconnect();
    };
  }, []);

  const handleLayoutChange = useCallback(
    layouts => {
      const gridConfig = LAYOUT_CONFIG[layoutType];
      const heightRows = getContainerHeightRows(layouts, gridConfig.rowHeight, gridConfig.margin[1], chromeHeight);
      const nextComponents = updateContainerLayouts({
        components,
        widget,
        tabComponents,
        layouts,
        layoutType,
        heightRows,
      });

      if (nextComponents !== components) updateComponents(nextComponents);
    },
    [components, widget, tabComponents, layoutType, chromeHeight, updateComponents],
  );

  useEffect(() => {
    if (chromeHeight === null) return;

    handleLayoutChange(layout);
  }, [chromeHeight, layout, handleLayoutChange]);

  const renderGrid = () => {
    if (width > 0) {
      const clientWidth = width - 10;
      const cols = 48;
      const colWidth = clientWidth / cols;
      return (
        <Fragment>
          {Array.from({
            length: cols,
          }).map((_, index) => {
            const stripeWidth = colWidth - 10;
            const offset = stripeWidth * index + 10 + index * 10;
            return (
              <div
                key={index}
                className="cardDragLine dragLine"
                style={{
                  width: stripeWidth,
                  left: offset,
                }}
              ></div>
            );
          })}
        </Fragment>
      );
    } else {
      return null;
    }
  };

  return (
    <ContentWrap
      className={cx('flexColumn h100', {
        cardWrap: !isTabs,
        cardStyleWrap: showType === 2,
        lucencyStyleWrap: !editable && showType === 1,
        editableWrap: editable && showType === 1,
        activeWrap: editable && activeContainerInfo.sectionId === objectId,
      })}
      style={{
        '--app-primary-color': themeColor,
        '--border-color': isDark ? '#e6e6e633' : '#bdbdbd',
        '--hover-bg-color': isDark ? '#f5f5f533' : '#f5f5f5',
      }}
    >
      <div
        className={cx('tabsHeader flexRow', {
          cardsHeader: !isTabs,
          hide: !isTabs && !showName,
          justifyContentCenter: titleStyles.textAlign === 'center',
        })}
      >
        {tabs.length ? (
          tabs.map(tab => (
            <div
              key={tab.id}
              className={cx('tab disableDrag Font15 bold pointer', `tab-${tab.id}`, {
                active: tab.id === currentTab,
              })}
              onClick={() => {
                setCurrentTab(tab.id);
                safeLocalStorageSetItem(`${objectId}-tab-active`, tab.id);
              }}
            >
              {translateInfo[tab.id] || tab.name}
            </div>
          ))
        ) : (
          <div className="cardName" style={{ ...replaceTitleStyle(titleStyles, themeColor) }}>
            {translateInfo.name || name}
          </div>
        )}
      </div>
      <div
        className={cx('tabsBody flex', {
          overflowYAuto: adjustScreen ? true : isMobileLayout,
          // overflowHidden: adjustScreen ? false : !isMobileLayout,
          disableDrag: isTabs || (!isTabs && showName),
        })}
        ref={elementRef}
      >
        {!tabComponents.length && editable && (
          <div className="flexRow alignItemsCenter justifyContentCenter w100 h100 Font15 textSecondary">
            {_l('添加或移动组件')}
          </div>
        )}
        <div className="bodyContent">
          <Layout
            className="layout"
            layout={layout}
            isDraggable={editable}
            isResizable={editable}
            draggableCancel=".childrenDisableDrag,.chartWrapper .drag,.hap-modal-wrap"
            onResizeStart={() => {
              elementRef.current.classList.add('cardNoSelect');
            }}
            onResize={handleLayoutChange}
            onResizeStop={(layout, oldItem = {}) => {
              elementRef.current.classList.remove('cardNoSelect');

              const index = _.findIndex(layout, {
                i: oldItem.i,
              });

              const getData = _.get(displayRefs.current[index], ['getData']);

              if (getData && typeof getData === 'function') {
                getData();
              }
            }}
            onLayoutChange={handleLayoutChange}
            {...gridConfig}
            width={width}
            rowHeight={rowHeight}
          >
            {tabComponents.map((widget, index) => {
              const { type } = widget;
              const { titleVisible } = false;
              const enumType = getEnumType(type);
              const isTransparent = enumType === 'analysis' && _.get(widget, 'config.showType') === 1;
              const widgetConfig = {
                ...customPageConfig,
                originWidgetBgColor: customPageConfig.widgetBgColor,
                widgetBgColor: isTransparent ? 'transparent' : customPageConfig.widgetBgColor,
              };
              return (
                <LayoutContent
                  key={widget.id || index}
                  data-widget-id={widget.id || widget.uuid}
                  className={cx('resizableWrap', {
                    disableDrag: !isTabs,
                  })}
                >
                  <WidgetTools
                    ids={ids}
                    enumType={enumType}
                    editable={editable}
                    layoutType={layoutType}
                    iconColor={themeColor}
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
                      solidBorder: showType === 2 && showBorder,
                      dashedBorder: showType === 2 && !showBorder && editable,
                    })}
                    style={{
                      backgroundColor: widgetConfig.widgetBgColor,
                    }}
                  >
                    <div
                      className="flex"
                      style={{
                        height: 'inherit',
                      }}
                    >
                      {isMobile ? (
                        <Suspense fallback={<LoadDiv className="mTop10" />}>
                          <WidgetDisplay
                            ids={ids}
                            widget={widget}
                            pageConfig={widgetConfig}
                            pageComponents={components}
                            componentType={enumType}
                            apk={props.apk}
                            adjustScreen={adjustScreen}
                            updateComponents={updateComponents}
                            addRecord={addRecord}
                          />
                        </Suspense>
                      ) : (
                        <Suspense fallback={<LoadDiv className="mTop10" />}>
                          <WidgetDisplay
                            ids={ids}
                            widget={widget}
                            setWidget={setWidget}
                            editingWidget={props.editingWidget}
                            isCharge={props.isCharge}
                            config={widgetConfig}
                            themeColor={themeColor}
                            isLock={props.isLock}
                            permissionType={props.permissionType}
                            projectId={props.projectId}
                            editable={editable}
                            layoutType={layoutType}
                            isFullscreen={false}
                            ref={el => {
                              displayRefs.current[index] = el;
                            }}
                            addRecord={addRecord}
                          />
                        </Suspense>
                      )}
                    </div>
                  </div>
                </LayoutContent>
              );
            })}
          </Layout>
          {editable && renderGrid()}
        </div>
      </div>
    </ContentWrap>
  );
};

export default connect(
  state => ({
    activeContainerInfo: state.customPage.activeContainerInfo,
    components: state.customPage.components,
    adjustScreen: state.customPage.adjustScreen,
  }),
  dispatch =>
    bindActionCreators(
      {
        updateComponents,
        updatePageInfo,
      },
      dispatch,
    ),
)(Tabs);
