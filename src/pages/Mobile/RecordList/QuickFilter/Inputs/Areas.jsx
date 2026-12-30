import React, { useRef } from 'react';
import _ from 'lodash';
import styled from 'styled-components';
import { CityPicker, Icon } from 'ming-ui';

const AreaCon = styled.div`
  position: relative;
  display: flex;
  flex-wrap: wrap;
  gap: 10px 8px;
  padding-right: ${props => (props.$isMultiple ? '0' : '24px')};
  .singleAreaPicker {
    position: absolute;
    top: 0;
    right: 0;
  }
  .addBtn {
    display: inline-block;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    background: var(--color-background-secondary);
    text-align: center;
    line-height: 26px;
    font-size: 16px;
    color: var(--color-text-tertiary);
  }
  .rightArrow {
    position: absolute;
    right: 0;
    line-height: 26px;
    font-size: 16px;
    color: var(--color-text-placeholder);
  }
`;
const AreaItem = styled.span`
  max-width: 100%;
  display: inline-flex;
  align-items: center;
  gap: 18px;
  box-sizing: border-box;
  height: 28px;
  background: var(--color-background-secondary);
  border-radius: 14px;
  padding: 0 12px 0 8px;
  line-height: 28px;
  overflow: hidden;
  .userAvatar {
    width: 28px;
    height: 28px;
    border-radius: 50%;
  }
  .userName {
    min-width: 0;
    white-space: nowrap;
    text-overflow: ellipsis;
    overflow: hidden;
  }
  > .icon {
    flex-shrink: 0;
    line-height: 1;
  }
`;

export default function Areas(props) {
  const { values = [], control, isMultiple, onChange = () => {}, projectId } = props;
  const { chooserange = 'CN', commcountries } = control.advancedSetting;
  const tempArea = useRef();

  const deleteCurrentArea = item => {
    onChange({ values: values.filter(v => v.id !== item.id) });
  };

  return (
    <div className="controlWrapper">
      <div className="Font14 bold mBottom15 controlName">{control.controlName}</div>
      <AreaCon $isMultiple={isMultiple}>
        {values.map(item => (
          <AreaItem key={item.id}>
            <span className="userName 12">{item.name}</span>
            <Icon icon="close" onClick={() => deleteCurrentArea(item)} />
          </AreaItem>
        ))}
        {((!isMultiple && _.isEmpty(values)) || isMultiple) && (
          <CityPicker
            showTitle={false}
            level={control.enumDefault2}
            chooserange={chooserange}
            commcountries={commcountries}
            showConfirmBtn={true}
            projectId={projectId}
            callback={area => {
              if (_.last(area)) {
                tempArea.current = {
                  name: area.map(c => c.name).join('/'),
                  id: _.last(area).id,
                };
              }
            }}
            onClear={() => {
              tempArea.current = null;
              onChange({ values: [] });
            }}
            handleClose={() => {
              if (tempArea.current) {
                onChange({ values: isMultiple ? _.uniqBy([...values, tempArea.current], 'id') : [tempArea.current] });
              }
            }}
          >
            <span className="addBtn">
              <Icon icon="add" />
            </span>
          </CityPicker>
        )}
        {!isMultiple && !_.isEmpty(values) && (
          <CityPicker
            showTitle={false}
            className="singleAreaPicker"
            level={control.enumDefault2}
            chooserange={chooserange}
            commcountries={commcountries}
            showConfirmBtn={true}
            projectId={projectId}
            callback={area => {
              if (_.last(area)) {
                tempArea.current = {
                  name: area.map(c => c.name).join('/'),
                  id: _.last(area).id,
                };
              }
            }}
            onClear={() => {
              tempArea.current = {};
              onChange({ values: [] });
            }}
            handleClose={() => {
              if (tempArea.current) {
                onChange({ values: isMultiple ? _.uniqBy([...values, tempArea.current], 'id') : [tempArea.current] });
              }
            }}
          >
            <Icon icon="arrow-right-border" className="rightArrow" />
          </CityPicker>
        )}
      </AreaCon>
    </div>
  );
}
