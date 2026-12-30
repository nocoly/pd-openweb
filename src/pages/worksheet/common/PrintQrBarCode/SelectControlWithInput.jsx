import React, { useEffect, useRef, useState } from 'react';
import _ from 'lodash';
import { arrayOf, func, number, shape, string } from 'prop-types';
import styled from 'styled-components';
import { Flex, Input, Modal, Popover, Switch, Tooltip } from 'ming-ui/antd-components';
import { FlexCenter, VerticalMiddle } from 'worksheet/components/Basics';
import ControlSelect from 'worksheet/components/ControlSelect';

const Title = styled.div`
  font-size: 13px;
  color: var(--color-text-primary);
  margin: 14px 0 10px;
`;

const MoreButton = styled.button`
  border: none;
  padding: 0;
  background: transparent;
  font-size: 18px;
  color: var(--color-text-tertiary);
  cursor: pointer;
  &:hover,
  &.hap-popover-open {
    color: var(--color-primary);
  }
`;

const FieldOptions = styled(Flex)`
  min-width: 200px;
  padding: 6px;
  color: var(--color-text-primary);
`;

const Con = styled.div`
  height: 36px;
  display: flex;
  &.notAllow {
    cursor: not-allowed;
    .dropdownBtn {
      cursor: not-allowed;
    }
  }
`;

const Content = styled(VerticalMiddle)`
  overflow: hidden;
  display: flex;
  flex: 1;
  padding: 0 8px;
  border: 1px solid var(--color-border-primary);
  border-radius: 3px 0 0 3px;
  i.setName {
    cursor: pointer;
    font-size: 20px;
    margin-right: 10px;
    color: var(--color-text-tertiary);
  }
  .hoverShow {
    display: none;
  }
  &.text {
    cursor: text;
  }
  &:hover {
    .hoverShow {
      display: inline-block;
    }
  }
`;

const Tag = styled.div`
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  margin-right: 6px;
  border-radius: 12px;
  background: #d8eeff;
  color: var(--color-link-hover);
  border: 1px solid var(--color-primary-transparent);
  padding: 0 8px 0 12px;
  font-size: 12px;
  box-sizing: border-box;
  height: 24px;
  line-height: 22px;
  max-width: 100%;
  .controlName {
    max-width: 150px;
  }
  .close {
    color: var(--color-text-tertiary);
    margin-left: 4px;
    cursor: pointer;
  }
`;

const Selected = styled.div`
  flex: 1;
  overflow: hidden;
  .staticValue {
    width: 100%;
  }
`;

const DropdownBtn = styled(FlexCenter)`
  cursor: pointer;
  font-size: 22px;
  color: var(--color-text-disabled);
  width: 36px;
  height: 100%;
  border: 1px solid var(--color-border-primary);
  border-left: none;
  border-radius: 0 3px 3px 0;
`;

function StaticInput(props) {
  const { value, isEditing, onChange, onBlur } = props;
  const inputRef = useRef();
  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isEditing]);
  return isEditing ? (
    <Input
      ref={inputRef}
      className="w100"
      variant="borderless"
      value={value}
      onChange={e => onChange(e.target.value)}
      onBlur={onBlur}
    />
  ) : (
    <div className="staticValue ellipsis">{value}</div>
  );
}

const EditShowNameCon = styled.div`
  .title {
    font-size: 20px;
    font-weight: bold;
    margin-bottom: 10px;
  }
`;

function EditShowName(props) {
  const { name, onCancel, onChange } = props;
  const [value, setValue] = useState(name);
  return (
    <Modal
      open
      mask={{ closable: true }}
      keyboard
      title={_l('重命名')}
      onCancel={onCancel}
      onOk={() => {
        onChange(value);
        onCancel();
      }}
    >
      <EditShowNameCon>
        <Input className="w100" value={value} onChange={event => setValue(event.target.value)} />
      </EditShowNameCon>
    </Modal>
  );
}

export default function SelectControlWithInput(props) {
  const {
    index,
    type = 2,
    forceInLine = false,
    showControlName = false,
    name,
    value,
    disabled,
    className,
    style,
    controls,
    onChange = () => {},
  } = props;
  const [textEditing, setTextEditing] = useState();
  const [editNameVisible, setEditNameVisible] = useState(false);
  const sourceControl = type === 1 && _.find(controls, { controlId: value });

  function update(changes = {}) {
    onChange(
      Object.assign(
        {
          type,
          name,
          value,
          forceInLine,
          showControlName,
        },
        changes,
      ),
    );
  }

  return (
    <React.Fragment>
      <Title className="flexRow alignItemsCenter">
        <span className="flex"> {_l('字段%0', index + 1)}</span>
        <Popover
          trigger="click"
          placement="rightTop"
          content={
            <FieldOptions vertical gap={16}>
              <Flex align="center" justify="space-between" gap={32}>
                <span>{_l('显示字段名称')}</span>
                <Switch
                  size="small"
                  aria-label={_l('显示字段名称')}
                  checked={showControlName}
                  disabled={disabled}
                  onChange={checked => update({ showControlName: checked })}
                />
              </Flex>
              <Flex align="center" justify="space-between" gap={32}>
                <span>{_l('强制单行')}</span>
                <Switch
                  size="small"
                  aria-label={_l('强制单行')}
                  checked={forceInLine}
                  disabled={disabled}
                  onChange={checked => update({ forceInLine: checked })}
                />
              </Flex>
            </FieldOptions>
          }
        >
          <MoreButton type="button" aria-label={_l('更多')} className="icon-more_horiz" disabled={disabled} />
        </Popover>
      </Title>
      <ControlSelect
        disabled={disabled}
        controls={controls}
        isAppendToBody
        offset={[0, 2]}
        popupStyle={{ width: 272 }}
        onChange={newControl => {
          update({
            type: 1,
            value: newControl.controlId,
          });
        }}
      >
        <Con className={className + (disabled ? ' notAllow' : '')} style={style}>
          <Content
            className={type === 2 ? 'text' : ''}
            onClick={e => {
              if (type === 2) {
                setTextEditing(true);
                e.stopPropagation();
              }
            }}
          >
            <Selected>
              {type === 1 && sourceControl && (
                <Tag>
                  <div className="controlName ellipsis" title={name || sourceControl.controlName}>
                    {name || sourceControl.controlName}
                  </div>
                  <i
                    className="icon-close close"
                    onClick={e => {
                      setTextEditing(true);
                      update({
                        type: 2,
                        value: '',
                      });
                      e.stopPropagation();
                    }}
                  ></i>
                </Tag>
              )}
              {type === 2 && (
                <StaticInput
                  value={value}
                  isEditing={textEditing}
                  onChange={newValue => {
                    update({
                      type: 2,
                      value: newValue,
                    });
                  }}
                  onBlur={() => setTextEditing(false)}
                />
              )}
            </Selected>
            {!disabled && type === 1 && (
              <Tooltip title={_l('重命名')}>
                <i
                  className="icon-rename_input setName"
                  onClick={e => {
                    e.stopPropagation();
                    setEditNameVisible(true);
                  }}
                ></i>
              </Tooltip>
            )}
          </Content>
          <Tooltip title={_l('使用动态值')} placement="bottom">
            <DropdownBtn className="dropdownBtn">
              <i className="icon-workflow_other"></i>
            </DropdownBtn>
          </Tooltip>
        </Con>
      </ControlSelect>
      {editNameVisible && (
        <EditShowName
          name={name || _.get(sourceControl, 'controlName') || ''}
          onCancel={() => setEditNameVisible(false)}
          onChange={newName => {
            update({
              name: newName,
            });
          }}
        />
      )}
    </React.Fragment>
  );
}

SelectControlWithInput.propTypes = {
  className: string,
  style: shape({}),
  type: number,
  value: string,
  controls: arrayOf(shape({})),
  onChange: func,
};
