import React, { Component, Fragment } from 'react';
import { List } from 'antd-mobile';
import _ from 'lodash';
import PropTypes from 'prop-types';
import { Radio } from 'ming-ui/antd-components';
import { PopupWrapper, SearchBar } from 'ming-ui/antd-mobile-components';
import { MAX_OPTIONS_COUNT } from 'src/utils/domain/control/config';
import PopupOtherInput from './OtherInput/PopupOtherInput';
import './MobileCheckbox.less';

export default class MobileRadio extends Component {
  static propTypes = {
    disabled: PropTypes.bool,
    allowAdd: PropTypes.bool,
    callback: PropTypes.func,
    data: PropTypes.array,
    value: PropTypes.any,
    otherValue: PropTypes.string,
    otherHint: PropTypes.string,
    renderText: PropTypes.any,
  };

  static defaultProps = {
    disabled: false,
    allowAdd: false,
    callback: () => {},
    data: [],
    value: [],
    otherValue: '',
    otherHint: '',
  };

  state = {
    visible: false,
    keywords: '',
    selectedOther: false,
    otherValue: '',
  };

  onChange(key) {
    const { callback } = this.props;
    this.setState({ visible: false, keywords: '' });
    callback(key);
  }

  onClose = () => {
    this.setState({ visible: false });
  };

  handleOtherConfirm = () => {
    const otherValue = this.state.otherValue.trim();
    this.onChange(otherValue ? `other:${otherValue}` : 'other');
  };

  render() {
    const { disabled, allowAdd, children, value, renderText, controlName, delOptions = [], otherHint } = this.props;
    let { data } = this.props;
    const { visible, keywords, selectedOther, otherValue } = this.state;
    data = data.filter(item => !item.isDeleted && !item.hide);
    const canAddOption = data.length < MAX_OPTIONS_COUNT;

    return (
      <Fragment>
        <span
          onClick={() =>
            !disabled &&
            this.setState({
              visible: true,
              selectedOther: _.some(value, item => item.key === 'other'),
              otherValue: this.props.otherValue || '',
            })
          }
        >
          {children ||
            data
              .filter(item => _.some(value, v => _.isEqual(v, item)))
              .map(item => {
                return (
                  <span key={item.key} className="ellipsis Font15">
                    {item.value}
                  </span>
                );
              })}
        </span>

        <PopupWrapper
          className="mobileCheckboxDialog"
          bodyClassName="heightPopupBody40"
          visible={visible}
          title={controlName}
          onClose={this.onClose}
          onClear={() => this.onChange('')}
          onConfirm={selectedOther ? this.handleOtherConfirm : undefined}
        >
          <div className="flexColumn h100">
            <SearchBar
              placeholder={allowAdd ? _l('搜索或添加选项') : _l('搜索')}
              onSearch={keywords => this.setState({ keywords })}
            />
            <List className="flex" style={{ overflow: 'auto' }}>
              {data
                .filter(
                  item =>
                    `${item.value || ''}|${item.pinYin || ''}`.search(
                      new RegExp(keywords.trim().replace(/([,.+?:()*[\]^$|{}\\-])/g, '\\$1'), 'i'),
                    ) !== -1,
                )
                .map(item => {
                  const isOther = item.key === 'other';
                  const checked = selectedOther ? isOther : _.some(value, v => _.isEqual(v, item));

                  return (
                    <List.Item
                      key={item.key}
                      arrowIcon={false}
                      onClick={() => {
                        if (isOther) {
                          this.setState({ selectedOther: true });
                        } else {
                          this.onChange(item.key);
                        }
                      }}
                    >
                      <div className="flexColumn">
                        <div className="flexRow" style={{ alignItems: 'center' }}>
                          <Radio checked={checked} />
                          <span className="ellipsis Font16 flex mRight15">
                            {renderText ? renderText(item) : item.value}
                          </span>
                        </div>
                        {isOther && selectedOther && (
                          <PopupOtherInput
                            value={otherValue}
                            placeholder={otherHint}
                            onChange={otherValue => this.setState({ otherValue })}
                          />
                        )}
                      </div>
                    </List.Item>
                  );
                })}

              {!!keywords.length && allowAdd && !data.find(item => item.value === keywords) && canAddOption && (
                <List.Item
                  arrowIcon={false}
                  onClick={() => {
                    if (!_.trim(keywords)) return;
                    const opt = _.find(delOptions, v => v.value === keywords);
                    if (opt) return alert(_l('不得与已有选项（包括回收站）重复'), 2);
                    this.onChange(`add_${keywords}`);
                  }}
                >
                  <span className="ellipsis colorPrimary Font15">{_l('添加新的选项：') + keywords}</span>
                </List.Item>
              )}
            </List>
          </div>
        </PopupWrapper>
      </Fragment>
    );
  }
}
