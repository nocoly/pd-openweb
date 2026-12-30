import React, { Fragment } from 'react';
import _ from 'lodash';
import { Icon } from 'ming-ui';
import { Input, Tooltip } from 'ming-ui/antd-components';

export default class UrlparamsConfig extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      paramsSnapshot: props.urlParams.slice(),
      paramKeys: props.urlParams.map(() => _.uniqueId('url-param-')),
      pendingChanges: [],
    };
  }

  static getDerivedStateFromProps({ urlParams }, { paramsSnapshot, pendingChanges }) {
    const pendingIndex = _.findLastIndex(pendingChanges, change => _.isEqual(change.urlParams, urlParams));

    if (pendingIndex >= 0) {
      return {
        paramsSnapshot: urlParams.slice(),
        paramKeys: pendingChanges[pendingIndex].paramKeys,
        pendingChanges: pendingChanges.slice(pendingIndex + 1),
      };
    }

    if (_.isEqual(paramsSnapshot, urlParams)) return null;

    return {
      paramsSnapshot: urlParams.slice(),
      paramKeys: urlParams.map(() => _.uniqueId('url-param-')),
      pendingChanges: [],
    };
  }

  updateParams = (urlParams, paramKeys) => {
    this.setState(state => ({
      pendingChanges: state.pendingChanges.concat({ urlParams, paramKeys }),
    }));
    this.props.updatePageInfo({ urlParams });
  };

  onAdd = () => {
    this.updateParams(this.props.urlParams.concat(''), this.state.paramKeys.concat(_.uniqueId('url-param-')));
    setTimeout(() => {
      const inputs = document.querySelectorAll('.urlParamsWrap input');
      const input = inputs[inputs.length - 1];
      input && input.focus();
    }, 0);
  };

  onValidate = index => {
    const { urlParams } = this.props;
    const currentValue = urlParams[index];

    if (!currentValue.trim()) {
      alert(_l('参数名不能为空'), 3);
      return;
    }

    if (urlParams.filter(p => p === currentValue).length > 1) {
      alert(_l('参数重复'), 3);
      return;
    }
  };

  render() {
    const { urlParams } = this.props;
    const { paramKeys } = this.state;

    return (
      <Fragment>
        <div className="textPrimary Font14 bold mTop20 mBottom10">{_l('链接参数')}</div>
        <div className="textTertiary Font13 mBottom10">
          {_l(
            '指定参数名，可作为查询字符串附加在自定义页面链接后。在加载页面时可动态获取参数值用于自定义页面的筛选条件。',
          )}
        </div>
        {urlParams.map((value, index) => (
          <div key={paramKeys[index]} className="flexRow alignItemsCenter mBottom10 urlParamsWrap">
            <Input
              placeholder={_l('请输入参数名')}
              value={value}
              maxLength={20}
              onChange={event => {
                const newParams = urlParams.map((p, i) => {
                  return i === index ? event.target.value : p;
                });
                this.updateParams(newParams, paramKeys);
              }}
              onBlur={() => {
                this.onValidate(index);
              }}
            />
            <Tooltip title={_l('删除')} placement="top">
              <Icon
                icon="trash"
                className="textTertiary Font19 pointer"
                onClick={() => {
                  const newParams = urlParams.filter((_, i) => i !== index);
                  this.updateParams(
                    newParams,
                    paramKeys.filter((_, i) => i !== index),
                  );
                }}
              />
            </Tooltip>
          </div>
        ))}
        <div
          className="flexRow alignItemsCenter pointer textTertiary mTop10 hoverText"
          onClick={this.onAdd}
          style={{ width: 'fit-content' }}
        >
          <Icon icon="add" className="Font17" />
          <span>{_l('参数')}</span>
        </div>
      </Fragment>
    );
  }
}
