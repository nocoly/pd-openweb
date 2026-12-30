import React, { Component } from 'react';
import { Button } from 'ming-ui/antd-components';
import { SelectGroup } from 'ming-ui/functions/quickSelectGroup';
import postAjax from 'src/api/post';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';
import './style.less';

function getInitialValue(scope) {
  const shareGroupIds = (scope?.shareGroups || []).map(group => group.groupId);
  const shareProjectIds = (scope?.shareProjects || []).map(project => project.projectId);
  return {
    shareGroupIds,
    shareProjectIds,
    radioProjectIds: [],
    isMe: !!scope && !shareGroupIds.length && !shareProjectIds.length,
  };
}

export class EditShareScopeContent extends Component {
  state = {
    value: getInitialValue(this.props.options.scope),
    saving: false,
  };
  saving = false;

  changeScope = value => {
    if (this.saving) return;
    this.setState({ value });
  };

  save = async () => {
    if (this.saving) return;
    const { value } = this.state;
    const { options, callback, onClose } = this.props;
    const scope = {
      shareGroupIds: value.shareGroupIds || [],
      shareProjectIds: value.shareProjectIds || [],
      radioProjectIds: value.radioProjectIds || [],
    };

    if (!value.isMe && !scope.shareGroupIds.length && !scope.shareProjectIds.length && !scope.radioProjectIds.length) {
      alert(_l('请选择分享范围'), 3);
      return;
    }

    this.saving = true;
    this.setState({ saving: true });
    try {
      const data = await postAjax.editPostShareScope({ postId: options.postID, scope });
      alert(_l('操作成功'));
      callback?.(data.scope);
    } catch (error) {
      alertIfNotUnauthorized(error, _l('操作失败'), 2);
    } finally {
      onClose();
    }
  };

  render() {
    const { options, onClose } = this.props;
    const { value, saving } = this.state;
    const count = (value.shareGroupIds || []).length + (value.shareProjectIds || []).length;
    return (
      <div className="editShareScope">
        <SelectGroup
          projectId={options.isMy ? undefined : options.projectIds?.[0]}
          filterDisabledGroup
          value={value}
          showType={2}
          onChange={this.changeScope}
        />
        <div className="editShareScopeActions">
          <Button disabled={saving} onClick={onClose}>
            {_l('取消')}
          </Button>
          <Button type="primary" loading={saving} onClick={this.save}>
            {_l('保存')}
            {count > 0 ? ` (${count})` : ''}
          </Button>
        </div>
      </div>
    );
  }
}

export default function editShareScope(options, callback, openConfirm) {
  const modal = openConfirm({
    width: 460,
    title: _l('选择分享范围'),
    footer: null,
    wrapClassName: 'editShareScopeConfirm',
    content: <EditShareScopeContent options={options} callback={callback} onClose={() => modal.destroy()} />,
  });
  return { modal };
}
