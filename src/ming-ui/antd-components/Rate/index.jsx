import React, { cloneElement, useMemo, useState } from 'react';
import ConfigProvider from 'antd/es/config-provider';
import Flex from 'antd/es/flex';
import AntdRate from 'antd/es/rate';
import Tooltip from 'antd/es/tooltip';
import PropTypes from 'prop-types';
import styled from 'styled-components';

const RateWrapper = styled(Flex)`
  width: 100%;

  .mdRateText {
    flex: 1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
`;

export default function Rate(props) {
  const {
    count = 5,
    score = 0,
    foregroundColor = 'var(--color-primary)',
    backgroundColor = 'var(--color-border-secondary)',
    callback = () => {},
    disabled = false,
    hover = () => false,
    hideTip,
    character,
    className = '',
    onClick,
    showText = false,
    customTooltips,
    ...restProps
  } = props;
  const [hoverColor, setHoverColor] = useState('');
  const rateProps = { ...restProps };
  delete rateProps.type;
  const ownerHandlesKeyboard = rateProps.keyboard === false && rateProps.tabIndex === -1;
  const currentColor = hoverColor || foregroundColor;
  const value = Number(score) || 0;
  const rateClassName = ['mdRate', className].filter(Boolean).join(' ');
  const tooltips = useMemo(
    () =>
      Array.isArray(customTooltips)
        ? customTooltips
        : Array.from({ length: count }).map((item, index) => String(index + 1)),
    [count, customTooltips],
  );
  const text = tooltips[value - 1] || value;
  const theme = useMemo(
    () => ({
      components: {
        Rate: {
          starColor: currentColor,
          starBg: backgroundColor,
          lineWidthFocus: 0,
          marginXS: 3,
          starHoverScale: 'scale(1)',
        },
      },
    }),
    [backgroundColor, currentColor],
  );

  const renderCharacter = (node, starProps) => {
    // Antd 的 keyboard/tabIndex 只控制根节点，评分项的 Tab 和 Enter 需交回外层导航。
    const item = cloneElement(node, {}, cloneElement(node.props.children, { tabIndex: -1, onKeyDown: undefined }));
    const rendered = rateProps.characterRender ? rateProps.characterRender(item, starProps) : item;
    if (!rendered || disabled || hideTip) return rendered;

    // 自定义 characterRender 会覆盖 Antd 内置 Tooltip，需要在适配后的评分项上补回。
    return <Tooltip title={tooltips[starProps.index]}>{rendered}</Tooltip>;
  };

  const rate = (
    <ConfigProvider theme={theme}>
      <AntdRate
        {...rateProps}
        className={rateClassName}
        count={count}
        value={value}
        disabled={disabled}
        tooltips={disabled || hideTip ? undefined : tooltips}
        character={character}
        {...(ownerHandlesKeyboard && { characterRender: renderCharacter })}
        onChange={callback}
        onClick={event => {
          if (onClick) {
            onClick(event);
          }
        }}
        onHoverChange={index => {
          if (disabled) return;

          setHoverColor(index ? hover(index) || foregroundColor : '');
        }}
      />
    </ConfigProvider>
  );

  if (showText && text && text !== 0) {
    return (
      <RateWrapper className="mdRateWrap" align="center" wrap gap={10}>
        {rate}
        <div className="mdRateText LineHeight16">{text}</div>
      </RateWrapper>
    );
  }

  return rate;
}

Rate.propTypes = {
  foregroundColor: PropTypes.string,
  backgroundColor: PropTypes.string,
  count: PropTypes.number,
  score: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  callback: PropTypes.func,
  disabled: PropTypes.bool,
  hover: PropTypes.func,
  hideTip: PropTypes.bool,
  character: PropTypes.oneOfType([PropTypes.node, PropTypes.func]),
  type: PropTypes.string,
  className: PropTypes.string,
  onClick: PropTypes.func,
  showText: PropTypes.bool,
  customTooltips: PropTypes.arrayOf(PropTypes.string),
};
