import React from 'react';
import _ from 'lodash';
import { Icon } from 'ming-ui';
import { Rate } from 'ming-ui/antd-components';
import { getScoreDisplayConfig } from 'src/utils/domain/control/score';

const SCORE_RATE_STYLE = { fontSize: 'inherit' };

export default function ScoreDisplay({ data }) {
  let score = 0;
  const source = _.get(data, ['advancedSetting', 'defsource']);

  if (source) {
    try {
      const value = JSON.parse(source) || [];
      score = (value[0] || { staticValue: 0 }).staticValue;
    } catch (error) {
      console.log(error);
    }
  }

  score = +score || 0;
  const { count, icon, foregroundColor, hover, customTooltips, showText } = getScoreDisplayConfig(data, score);

  return (
    <Rate
      className="scoreRate"
      style={SCORE_RATE_STYLE}
      count={count}
      foregroundColor={foregroundColor}
      hover={hover}
      {...(customTooltips && { customTooltips })}
      showText={showText}
      disabled
      backgroundColor="var(--color-text-disabled)"
      score={score}
      character={<Icon className="Font18" icon={icon} />}
    />
  );
}
