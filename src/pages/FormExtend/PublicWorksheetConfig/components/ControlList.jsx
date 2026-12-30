import React, { useState } from 'react';
import cx from 'classnames';
import _ from 'lodash';
import styled from 'styled-components';
import { Icon } from 'ming-ui';
import { Checkbox, Tooltip } from 'ming-ui/antd-components';

const Wrapper = styled.div`
  .expandIcon {
    position: absolute;
    top: 0px;
    right: 0;
    color: var(--color-text-tertiary);
    font-size: 18px;
    cursor: pointer;
    &:hover {
      color: var(--color-primary);
    }
  }
  .sectionLiCon::before {
    content: '';
    width: 9px;
    height: 100%;
    border: none;
    border-left: 1px solid var(--color-border-secondary);
    border-bottom: 1px solid var(--color-border-secondary);
    position: absolute;
    display: inline-block;
    left: 7px;
    top: -9px;
  }
`;

const PermissionTip = styled.div`
  font-weight: normal;
  ul {
    color: inherit;
    padding-inline-start: 1.5em;
  }
  li {
    list-style: disc;
  }
`;

export default function ({ controls, hidedControlIds, disabledControlIds, onAdd = () => {}, onHide = () => {} }) {
  const [expandIds, setExpandIds] = useState([]);

  const renderControlList = (list, filterSection = true) => {
    return (
      <Wrapper>
        {list
          .filter(c => (!c.sectionId || !filterSection) && !disabledControlIds.includes(c.controlId))
          .map(c => {
            const isExpand = _.includes(expandIds, c.controlId);
            let isCheck = !hidedControlIds.includes(c.controlId);
            let sectionList = [];

            if (c.type === 52) {
              sectionList = controls.filter(
                item => item.sectionId === c.controlId && !disabledControlIds.includes(item.controlId),
              );
              if (sectionList.length) {
                isCheck = sectionList.some(item => !hidedControlIds.includes(item.controlId));
                if (isCheck && hidedControlIds.includes(c.controlId)) {
                  //标签页内字段全选中，将标签页显示
                  onAdd([c]);
                }
              }
            }

            return (
              <div key={c.controlId} className={cx('Relative', { mLeft25: !!c.sectionId })}>
                <Checkbox
                  className="mTop12"
                  checked={isCheck}
                  onChange={() => {
                    if (isCheck) {
                      onHide(c.controlId);
                    } else {
                      if (c.type === 52) {
                        const updateControls = sectionList.concat([c]);
                        onAdd(updateControls);
                      } else {
                        const updateControls = [c];

                        if (c.sectionId) {
                          const tabControl = controls.filter(item => item.controlId === c.sectionId)[0] || {};
                          const showTabSectionList = controls.filter(
                            item =>
                              item.sectionId === tabControl.controlId && !hidedControlIds.includes(item.controlId),
                          );

                          if (!showTabSectionList.length) {
                            //勾选标签页内第一个字段，则勾选标签页
                            updateControls.push(tabControl);
                          }
                        }

                        onAdd(updateControls);
                      }
                    }
                  }}
                >
                  {c.controlName || _l('未命名')}
                </Checkbox>
                {c.type === 29 && c.advancedSetting?.searchrange === '0' && (
                  <Tooltip
                    placement="bottomLeft"
                    arrow={false}
                    maxWidth={300}
                    title={
                      <PermissionTip>
                        {_l('当前字段的选择范围为【有权限的记录】，在公开表单中填写时仍受权限限制：')}
                        <ul>
                          <li>
                            <strong>{_l('填写人群为“公开”：')}</strong>
                            {_l('此字段不可用（如需公开选择，请前往编辑表单中将选择范围改为“所有记录”）；')}
                          </li>
                          <li>
                            <strong>{_l('填写人群为“平台用户”或“组织内成员”（需登录后填写）：')}</strong>
                            {_l('按填写人的实际权限选择。')}
                          </li>
                        </ul>
                      </PermissionTip>
                    }
                  >
                    <Icon icon="error1" className="Font16 textWarning" />
                  </Tooltip>
                )}
                {c.type === 52 && (
                  <div>
                    <Icon
                      icon={isExpand ? 'expand_less' : 'expand_more'}
                      className="expandIcon"
                      onClick={() =>
                        setExpandIds(
                          isExpand ? expandIds.filter(item => item !== c.controlId) : expandIds.concat([c.controlId]),
                        )
                      }
                    />
                    {isExpand && !!sectionList.length && (
                      <div className="Relative sectionLiCon">{renderControlList(sectionList, false)}</div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
      </Wrapper>
    );
  };

  return renderControlList(controls);
}
