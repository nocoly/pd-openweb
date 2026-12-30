import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import cx from 'classnames';
import _ from 'lodash';
import PropTypes from 'prop-types';
import styled from 'styled-components';
import { Icon } from 'ming-ui';
import { Rate } from 'ming-ui/antd-components';
import { getScoreDisplayConfig } from 'src/utils/domain/control/score';
import { useWidgetEvent } from '../../../core/useFormEventManager';

const RangeWrapper = styled.div`
  .scoreRate > li:nth-child(${props => props.$activeIndex}) {
    ${props =>
      props.$activeIndex
        ? `outline: 2px dashed var(--color-primary-focus-outer);
        outline-offset: 1px;
        transition:
          outline-offset 0s,
          outline 0s;`
        : ''}
  }
`;

const Range = props => {
  const { disabled, value = 0, onChange, advancedSetting = {}, enumDefault, formItemId } = props;
  const maxCount = (advancedSetting || {}).max || (enumDefault === 1 ? 5 : 10);
  const [activeIndex, setActiveIndex] = useState(0);
  const eventPropsRef = useRef({ value, maxCount, onChange, activeIndex });
  const score = parseInt(value) || 0;
  const { count, icon, foregroundColor, hover, customTooltips, showText } = getScoreDisplayConfig(props, score);

  useEffect(() => {
    eventPropsRef.current = { value, maxCount, onChange, activeIndex };
  }, [value, maxCount, onChange, activeIndex]);

  useWidgetEvent(
    formItemId,
    useCallback(data => {
      const { triggerType } = data;
      const { value, maxCount, onChange, activeIndex } = eventPropsRef.current;

      switch (triggerType) {
        case 'trigger_tab_enter':
          setActiveIndex(1);
          break;
        case 'ArrowRight':
          setActiveIndex(prevIndex => Math.min(prevIndex + 1, maxCount));
          break;
        case 'ArrowLeft':
          setActiveIndex(prevIndex => Math.max(prevIndex - 1, 1));
          break;
        case 'Enter':
          onChange((parseInt(value || '0') === activeIndex ? 0 : activeIndex).toString());
          break;
        case 'trigger_tab_leave':
          setActiveIndex(0);
          break;
        default:
          break;
      }
    }, []),
  );

  return (
    <RangeWrapper
      className={cx('customFormControlBox customFormButton flexRow customFormControlScore', {
        controlDisabled: disabled,
      })}
      $activeIndex={activeIndex}
    >
      <Rate
        className="scoreRate"
        count={count}
        foregroundColor={foregroundColor}
        hover={hover}
        {...(customTooltips && { customTooltips })}
        showText={showText}
        score={score}
        character={<Icon className="Font24" icon={icon} />}
        backgroundColor="var(--color-text-disabled)"
        disabled={disabled}
        callback={onChange}
        keyboard={false}
        tabIndex={-1}
      />
    </RangeWrapper>
  );
};

Range.propTypes = {
  disabled: PropTypes.bool,
  value: PropTypes.any,
  enumDefault: PropTypes.number,
  onChange: PropTypes.func,
};

export default memo(Range, (prevProps, nextProps) => {
  return _.isEqual(_.pick(prevProps, ['value', 'disabled']), _.pick(nextProps, ['value', 'disabled']));
});
