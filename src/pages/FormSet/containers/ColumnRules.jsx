import React from 'react';
import { connect } from 'react-redux';
import { bindActionCreators } from 'redux';
import { LoadDiv } from 'ming-ui';
import ColumnRulesCon from '../components/columnRules/ColumnRulesCon';
import { TAB_TYPES } from '../components/columnRules/config';
import * as columnRules from '../components/columnRules/redux/actions/columnRules';

class ColumnRules extends React.Component {
  componentDidMount() {
    const { loadColumnRules } = this.props;
    loadColumnRules(this.props);
  }

  componentDidUpdate(prevProps) {
    const { formSet, ruleId, updateActiveTab, worksheetInfo } = this.props;
    const targetChanged = prevProps.ruleId !== ruleId;
    if (targetChanged) this.locatedRuleId = null;

    if (!ruleId) {
      if (targetChanged && formSet.activeTab !== TAB_TYPES.NORMAL_RULE) updateActiveTab(TAB_TYPES.NORMAL_RULE);
      return;
    }

    if (formSet.loading || formSet.worksheetId !== worksheetInfo.worksheetId || this.locatedRuleId === ruleId) return;

    const rule = formSet.columnRulesListData.find(item => item.ruleId === ruleId);
    if (!rule || !Object.values(TAB_TYPES).includes(rule.type)) return;

    this.locatedRuleId = ruleId;
    if (formSet.activeTab !== rule.type) updateActiveTab(rule.type);
  }

  render() {
    const { formSet } = this.props;
    return (
      <React.Fragment>
        {formSet.loading ? (
          <LoadDiv />
        ) : (
          <div className="displayRulesCon">
            <ColumnRulesCon {...this.props} />
          </div>
        )}
      </React.Fragment>
    );
  }
}
const mapStateToProps = state => ({
  formSet: state.formSet,
});
const mapDispatchToProps = dispatch => bindActionCreators(columnRules, dispatch);

export default connect(mapStateToProps, mapDispatchToProps)(ColumnRules);
