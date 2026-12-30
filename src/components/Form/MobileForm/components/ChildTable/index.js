import React from 'react';
import { connect, Provider } from 'react-redux';
import _, { isFunction } from 'lodash';
import DataFormat from 'src/components/Form/core/DataFormat';
import generateStore from 'src/pages/worksheet/components/ChildTable/redux/store';
import { isAppSandboxNotEnabled } from 'src/utils/domain/app/sandbox';
import ChildTable from './ChildTable';
import './style.less';

const ChildTableComp = connect(state => ({
  baseLoading: state.baseLoading,
  base: state.base,
  rows: state.rows,
  lastAction: state.lastAction,
}))(props => {
  const { baseLoading, base = {} } = props;

  if (base.worksheetInfo && isAppSandboxNotEnabled(base.worksheetInfo.resultCode)) {
    return <span style={{ color: 'var(--color-warning-border)' }}>{_l('未开启应用沙盒')}</span>;
  }

  if (baseLoading) {
    return (
      <div
        style={{
          minHeight: 74,
          background: 'var(--color-background-secondary)',
        }}
      ></div>
    );
  }

  return <ChildTable {...props} />;
});
export default class extends React.Component {
  constructor(props) {
    super(props);
    const { appId, worksheetId, recordId, masterData } = props;
    this.store =
      props.control.store ||
      generateStore(props.control, {
        appId,
        initRowIsCreate: props.initRowIsCreate,
        relationWorksheetId: worksheetId,
        recordId,
        masterData,
        DataFormat,
      });
    this.store.init();
    this.bindSubscribe();
  }

  componentDidMount() {
    this.restoreDraftRows();
  }

  // 草稿明细可能在挂载前已预取，也可能稍后才加载完成。每个子表 store 只回填一次，供编辑态主表计算汇总和规则赋值。
  restoreDraftRows() {
    const { from, control, recordId, onChange } = this.props;
    if (from !== 21 || control.formDisabled || this.restoredDraftRows) return;

    const { base, rows, filterControls } = this.store.getState();
    if (!base.loaded || base.recordId !== recordId || !_.isEmpty(filterControls)) return;
    this.restoredDraftRows = true;
    if (rows.length) onChange({ rows }, control.value || {});
  }

  componentDidUpdate() {
    if (this.props.control.store && this.props.control.store !== this.store) {
      this.unsubscribe();
      this.restoredDraftRows = false;
      this.store = this.props.control.store;
      this.store.init();
      this.bindSubscribe();
      this.restoreDraftRows();
    }
  }

  componentWillUnmount() {
    if (isFunction(this.unsubscribe)) {
      this.unsubscribe();
    }
  }

  bindSubscribe() {
    const { onChange = () => {} } = this.props;
    this.unsubscribe = this.store.subscribe(() => {
      const state = this.store.getState();

      if (_.get(state, 'lastAction.type') === 'LOAD_ROWS_COMPLETE') {
        this.store.waitListForLoadRows.forEach(fn => fn());
        this.store.waitListForLoadRows = [];
        this.restoreDraftRows();
        return;
      }

      // realCount 仅为内部统计（未筛选真实总数），rows 未变，不构成数据变更，
      // 不向大表单上报，否则会被当成子表变更误触发记录详情进入编辑态。
      if (_.get(state, 'lastAction.type') === 'SET_REAL_COUNT') {
        return;
      }

      const value = _.get(this.props, 'control.value');
      onChange(
        {
          rows: state.rows,
          lastAction: state.lastAction,
          originRows: state.originRows,
        },
        value,
      );
    });
  }

  render() {
    const { registerCell = () => {} } = this.props;
    return (
      <Provider store={this.store}>
        <ChildTableComp
          {...this.props}
          store={this.store}
          registerCell={ref => {
            registerCell(ref);
            this.store.ref = ref;
          }}
        />
      </Provider>
    );
  }
}
