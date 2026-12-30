import React, { memo } from 'react';
import PropTypes from 'prop-types';
import styled from 'styled-components';
import { Icon } from 'ming-ui';
import { Rate } from 'ming-ui/antd-mobile-components';
import { getScoreDisplayConfig } from 'src/utils/domain/control/score';

const RangeWrap = styled.div`
  display: flex;
  align-items: center;
  min-height: 37px;

  .mdMobileRate {
    --star-size: 24px;
    flex: ${props => (props.$editable ? '1 1 0%' : '0 0 auto')};
    min-width: 0;
  }

  .adm-rate-box {
    ${props => (props.$editable ? 'flex: 1;' : '')}
  }

  .scoreText {
    flex: 1;
    min-width: 0;
    margin-left: 10px;
  }
`;

const Range = props => {
  const { disabled, value = 0, formDisabled, renderAsRecordInfo, onChange } = props;
  const editable = !disabled && !formDisabled;
  const showText = disabled || (formDisabled && !renderAsRecordInfo);
  const score = parseInt(value, 10) || 0;
  const scoreConfig = getScoreDisplayConfig(props, score);

  return (
    <RangeWrap
      $editable={editable}
      onTouchStart={event => {
        if (editable) event.stopPropagation();
      }}
    >
      <Rate
        count={scoreConfig.count}
        value={score}
        disabled={!editable}
        character={<Icon icon={scoreConfig.icon} />}
        foregroundColor={scoreConfig.foregroundColor}
        onChange={onChange}
      />
      {showText && scoreConfig.showText && <div className="scoreText LineHeight16 ellipsis">{scoreConfig.text}</div>}
    </RangeWrap>
  );
};

Range.propTypes = {
  disabled: PropTypes.bool,
  value: PropTypes.any,
  enumDefault: PropTypes.number,
  onChange: PropTypes.func,
  triggerCustomEvent: PropTypes.func,
  formDisabled: PropTypes.bool,
  renderAsRecordInfo: PropTypes.bool,
};

export default memo(Range);
