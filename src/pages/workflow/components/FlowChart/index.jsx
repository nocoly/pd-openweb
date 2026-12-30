import React, { Component, createRef, Fragment, memo } from 'react';
import { Popup } from 'antd-mobile';
import cx from 'classnames';
import domtoimage from 'dom-to-image';
import { saveAs } from 'file-saver';
import _ from 'lodash';
import moment from 'moment';
import { arrayOf, object, string } from 'prop-types';
import styled from 'styled-components';
import { Icon, LoadDiv } from 'ming-ui';
import { Modal, Tooltip } from 'ming-ui/antd-components';
import flowNode from '../../api/flowNode';
import iconFontUrl from 'src/common/mdcss/iconfont/iconfont.woff2';
import { browserIsMobile } from 'src/utils/platform/browser/device';
import { getTranslateInfo } from 'src/utils/services/app';
import nodeModules from '../../WorkflowSettings/EditFlow/nodeModules';
import { NODE_TYPE } from '../../WorkflowSettings/enum';
import { getSameLevelIds } from '../../WorkflowSettings/utils';
import {
  END_ID,
  getExecutionStatus,
  getFlowLines,
  getReturnRoutes,
  GOTO_LINE_GAP,
  measureFlowChart,
  normalizeFlowExecution,
} from './executionPaths';
import '../../WorkflowSettings/EditFlow/index.less';
import './index.less';

const Start = styled.div`
  padding: 0 0 32px 0 !important;
  .flexRow {
    height: 40px;
    background: var(--color-background-primary);
    box-shadow: var(--shadow-sm);
    border-radius: 20px;
    padding: 0 30px 0 5px;
    position: relative;
    span {
      width: 30px;
      height: 30px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #4159db;
      margin-right: 10px;
      border-radius: 50%;
      color: var(--color-white);
      font-size: 20px;
    }
  }
`;

const End = styled.div`
  height: 40px;
  line-height: 40px;
  background: var(--color-background-primary);
  box-shadow: 0 1px 4px 1px rgba(0, 0, 0, 0.12);
  border-radius: 20px;
  position: relative;
  padding: 0 30px;
`;

const Legend = styled.div`
  margin-left: 12px;
  font-size: 12px;
  .legendLine {
    width: 12px;
    height: 3px;
    margin-right: 8px;
  }
`;

async function getIconFontDataUrl() {
  if (iconFontUrl.startsWith('data:')) return iconFontUrl;

  const response = await fetch(iconFontUrl);
  if (!response.ok) throw new Error('Unable to load the flow chart icon font');
  const font = await response.blob();

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(font);
  });
}

export class FlowChart extends Component {
  static propTypes = {
    appId: string.isRequired,
    processId: string.isRequired,
    instanceId: string.isRequired,
    selectNodeId: string,
    currentNodeIds: arrayOf(string),
    works: arrayOf(object),
    processName: string,
  };

  state = {
    scale: 100,
    parentId: '',
    startEventId: '',
    flowNodeMap: {},
    execIds: [],
    execPendingIds: [],
    predictedGotoIds: new Set(),
    lines: [],
    canvasWidth: 0,
    canvasHeight: 0,
    execLineComplete: false,
    downloading: false,
  };

  chartRef = createRef();
  viewportRef = createRef();

  downloadChart = async () => {
    const content = this.chartRef.current;
    if (!content || !this.state.execLineComplete || this.state.downloading) return;

    const filename = `${this.props.processName || _l('流转图')}_${moment().format('YYYYMMDDHHmm')}.png`;
    this.setState({ downloading: true });
    let fontStyle;

    try {
      const fontDataUrl = await getIconFontDataUrl();
      if (this.chartRef.current !== content) return;

      // CDN 样式表无法通过 CSSOM 读取，将图标字体随流转图一起克隆到导出图片。
      fontStyle = content.ownerDocument.createElement('style');
      fontStyle.textContent = `@font-face { font-family: MD_Icon; src: url("${fontDataUrl}") format("woff2"); }`;
      content.appendChild(fontStyle);
      // 仅停用页面上的临时样式表，克隆会保留其字体定义。
      if (fontStyle.sheet) fontStyle.sheet.disabled = true;

      const paddingTop = 24;
      const blob = await domtoimage.toBlob(content, {
        width: Math.max(content.offsetWidth, content.scrollWidth),
        height: Math.max(content.offsetHeight, content.scrollHeight) + paddingTop,
        bgcolor: getComputedStyle(content).getPropertyValue('--color-background-secondary').trim(),
        filter: node => !node.classList?.contains('flowChartLineMotion'),
        // 克隆时 SVG 的计算位置已固定，整体平移留白，避免 padding 只推移卡片。
        style: { transform: `translateY(${paddingTop}px)`, margin: '0', boxSizing: 'border-box' },
      });
      if (!blob) throw new Error('Empty flow chart image');
      saveAs(blob, filename);
    } catch {
      alert(_l('下载失败，请稍后重试'), 2);
    } finally {
      fontStyle?.remove();
      if (this.chartRef.current) this.setState({ downloading: false });
    }
  };

  componentDidMount() {
    const { processId, instanceId } = this.props;

    flowNode.get({ processId, instanceId }).then(result => {
      this.setState({
        parentId: result.parentId,
        startEventId: result.startEventId,
        flowNodeMap: result.flowNodeMap,
        ...normalizeFlowExecution(result),
      });
    });
  }

  componentDidUpdate(prevProps, prevState) {
    const content = this.chartRef.current;
    if (!content) return;

    if (!prevState.execLineComplete && this.state.execLineComplete) {
      const viewport = this.viewportRef.current;
      viewport.scrollLeft = (viewport.scrollWidth - viewport.clientWidth) / 2;
    }

    if (prevState.flowNodeMap !== this.state.flowNodeMap) {
      this.updateExecutionLines();
      this.fullDisplay();

      if (typeof ResizeObserver !== 'undefined') {
        this.lineObserver?.disconnect();
        this.lineObserver = new ResizeObserver(this.updateExecutionLines);
        this.lineObserver.observe(content);
      }
    } else if (
      prevProps.selectNodeId !== this.props.selectNodeId ||
      prevProps.currentNodeIds !== this.props.currentNodeIds ||
      prevProps.works !== this.props.works ||
      prevState.scale !== this.state.scale
    ) {
      this.updateExecutionLines();
    }
  }

  componentWillUnmount() {
    this.lineObserver?.disconnect();
  }

  updateExecutionLines = () => {
    const content = this.chartRef.current;
    if (!content) return;

    const { startEventId, flowNodeMap, execIds, execPendingIds, predictedGotoIds } = this.state;
    const status = getExecutionStatus(execIds, execPendingIds, this.props.currentNodeIds);
    const bounds = measureFlowChart(content, status, this.props.selectNodeId);
    if (!bounds) return;

    const lines = getFlowLines({
      nodes: flowNodeMap,
      startId: startEventId,
      status,
      predictedGotoIds,
      workNodeIds: this.props.works?.map(work => work?.flowNode?.id),
      ...bounds,
    });
    const canvasWidth = Math.max(content.offsetWidth, content.scrollWidth);
    const canvasHeight = Math.max(content.offsetHeight, content.scrollHeight);

    if (
      !this.state.execLineComplete ||
      this.state.canvasWidth !== canvasWidth ||
      this.state.canvasHeight !== canvasHeight ||
      !_.isEqual(this.state.lines, lines)
    ) {
      this.setState({ lines, canvasWidth, canvasHeight, execLineComplete: true });
    }
  };

  /**
   * 渲染节点卡片
   */
  renderNode = ({ processId, data, firstId, excludeFirstId = false }) => {
    const { parentId } = this.state;
    const { appId } = this.props;
    return getSameLevelIds(data, firstId, excludeFirstId).map(id => {
      const item = data[id];

      if (
        !item ||
        !_.includes([NODE_TYPE.BRANCH, NODE_TYPE.APPROVAL, NODE_TYPE.WRITE, NODE_TYPE.CC, NODE_TYPE.GOTO], item.typeId)
      )
        return null;

      const props = {
        processId,
        data,
        item: {
          ...item,
          name: getTranslateInfo(appId, parentId, item.id).nodename || item.name,
        },
        disabled: true,
        renderNode: this.renderNode,
      };

      const NodeComponent = nodeModules[item.typeId];

      return <NodeComponent key={id} {...props} />;
    });
  };

  /**
   * 完整显示
   */
  fullDisplay = () => {
    const content = this.chartRef.current;
    const viewport = this.viewportRef.current;
    if (!content || !viewport?.clientHeight) return;

    const top = parseFloat(getComputedStyle(content.parentElement).marginTop) || 0;
    const height = Math.max(content.offsetHeight, content.scrollHeight);
    const scale = _.clamp(Math.floor(((viewport.clientHeight - top) / height) * 10) * 10, 50, 100);
    if (scale !== this.state.scale) this.setState({ scale });
  };

  render() {
    const { processId, currentNodeIds = [] } = this.props;
    const {
      scale,
      startEventId,
      flowNodeMap,
      execIds,
      execPendingIds,
      lines,
      canvasWidth,
      canvasHeight,
      execLineComplete,
      downloading,
    } = this.state;
    const zoom = scale / 100;
    const isMobile = browserIsMobile();
    const returnRoutes = getReturnRoutes(flowNodeMap, getExecutionStatus(execIds, execPendingIds, currentNodeIds));
    const returnPadding = returnRoutes.length
      ? 100 + Math.max(...returnRoutes.map(route => route.lane)) * GOTO_LINE_GAP
      : 0;

    return (
      <div ref={this.viewportRef} className="workflowEdit flexRow workflowEditRelease flex flowChartViewport">
        {!startEventId ? (
          <LoadDiv />
        ) : (
          <div
            className="flowChartStage"
            style={{
              width: canvasWidth ? Math.ceil(canvasWidth * zoom) : undefined,
              height: canvasHeight ? Math.ceil(canvasHeight * zoom) : undefined,
            }}
          >
            <div
              ref={this.chartRef}
              className="workflowEditContent"
              style={{ transform: `scale(${zoom})`, paddingInline: returnPadding || undefined }}
            >
              <div className="flexColumn">
                <Start className="workflowBox" data-id={startEventId}>
                  <div className="flexRow alignItemsCenter Font14 bold textPrimary">
                    <span>
                      <Icon type="approval" />
                    </span>
                    {_l('流程开始')}
                  </div>
                </Start>
              </div>
              {this.renderNode({ processId, data: flowNodeMap, firstId: startEventId, excludeFirstId: true })}
              <div className="flexColumn">
                <div className="workflowBox pTop0 mBottom20" data-id={END_ID}>
                  <End
                    className={cx(
                      'Font14 bold',
                      execPendingIds.length || currentNodeIds.length ? 'textDisabled' : 'textSecondary',
                    )}
                  >
                    <div>{_l('结束')}</div>
                  </End>
                </div>
              </div>
              <svg className="flowChartLines" aria-hidden="true">
                {lines.map(({ status, path, arrow, length }, index) => {
                  const cycleLength = Math.ceil(length) + 56;

                  return (
                    <g key={index} data-line-status={status}>
                      <path d={path} />
                      {status === 'executed' && length > 0 && (
                        <path
                          className="flowChartLineMotion"
                          d={path}
                          style={{
                            '--flow-chart-motion-cycle': `${cycleLength}px`,
                            '--flow-chart-motion-gap': `${cycleLength - 17}px`,
                            animationDuration: `${cycleLength / 72}s`,
                            animationDelay: `${(index % 6) * 0.18}s`,
                          }}
                        />
                      )}
                      {arrow && <path d={arrow} />}
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
        )}

        <div className={cx('workflowEditBtn', { mobile: isMobile })}>
          <Tooltip title={isMobile ? '' : _l('缩小')}>
            <span>
              <i
                className={cx('icon-minus', { hoverColorPrimary: !isMobile }, { disabled: scale === 50 })}
                onClick={() => scale > 50 && this.setState({ scale: scale - 10 })}
              />
            </span>
          </Tooltip>
          <span className="Font14 mRight8 TxtCenter" style={{ width: 40 }}>
            {scale}%
          </span>
          <Tooltip title={isMobile ? '' : _l('放大')}>
            <span>
              <i
                className={cx('icon-add', { hoverColorPrimary: !isMobile }, { disabled: scale === 100 })}
                onClick={() => scale < 100 && this.setState({ scale: scale + 10 })}
              />
            </span>
          </Tooltip>

          <Tooltip title={isMobile ? '' : _l('适应高度')}>
            <span>
              <i
                className={cx('icon-settings_overscan', { hoverColorPrimary: !isMobile })}
                onClick={this.fullDisplay}
              />
            </span>
          </Tooltip>

          {!isMobile && (
            <Fragment>
              <Tooltip title={_l('下载')}>
                <span>
                  <i
                    className={cx('icon-download hoverColorPrimary', {
                      disabled: !startEventId || !execLineComplete || downloading,
                    })}
                    onClick={this.downloadChart}
                  />
                </span>
              </Tooltip>
              <span className="workflowEditBtnLine" />

              <Legend className="flexRow alignItemsCenter">
                <div className="legendLine" style={{ background: 'var(--color-primary)' }} />
                <div>{_l('已执行')}</div>
              </Legend>
              <Legend className="flexRow alignItemsCenter mLeft20">
                <div className="legendLine" style={{ background: 'var(--color-text-placeholder)' }} />
                <div>{_l('待执行')}</div>
              </Legend>
            </Fragment>
          )}
        </div>
      </div>
    );
  }
}

export default memo(
  ({ appId, processId, instanceId, selectNodeId, currentNodeIds, works, processName, onClose = () => {} }) => {
    return (
      <Modal
        open
        className="flowChartModal"
        title={_l('流转图')}
        styles={{
          header: {
            borderBottom: '1px solid var(--color-border-secondary)',
            padding: '15px 24px',
            marginBottom: 0,
          },
          container: {
            padding: 0,
          },
        }}
        type="fixed"
        width={window.outerWidth - 60}
        onCancel={onClose}
      >
        <FlowChart
          appId={appId}
          processId={processId}
          instanceId={instanceId}
          selectNodeId={selectNodeId}
          currentNodeIds={currentNodeIds}
          works={works}
          processName={processName}
        />
      </Modal>
    );
  },
);

export const MobileFlowChart = memo(
  ({ appId, processId, instanceId, selectNodeId, currentNodeIds, works, processName, onClose = () => {} }) => {
    return (
      <Popup className="flowChartModal mobileModal full" onClose={onClose} visible={true}>
        <Icon className="textSecondary Font22 pointer mobileClose" icon="cancel" onClick={onClose} />
        <FlowChart
          appId={appId}
          processId={processId}
          instanceId={instanceId}
          selectNodeId={selectNodeId}
          currentNodeIds={currentNodeIds}
          works={works}
          processName={processName}
        />
      </Popup>
    );
  },
);
