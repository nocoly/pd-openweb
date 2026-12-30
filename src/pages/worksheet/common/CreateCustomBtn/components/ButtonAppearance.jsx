import React from 'react';
import cx from 'classnames';
import { ColorPicker, Icon, SvgIcon } from 'ming-ui';
import { Input, Popover } from 'ming-ui/antd-components';
import { getButtonColor } from 'src/utils/domain/control/style';
import { COLORS, ICONS } from '../config';

const isColorTransparent = color => color.length === 9 && color.slice(-2) === '00';

export default function ButtonAppearance({
  color,
  icon,
  iconUrl,
  desc,
  showCustomIcon,
  projectId,
  openDialogSelectIcon,
  onChange,
}) {
  return (
    <React.Fragment>
      <div className="flexRow">
        <div className="flex">
          <div className="mTop32 customBtnIconBox">
            <h5 className="textPrimary Bold Font13">{_l('图标')}</h5>
            <Popover
              trigger="click"
              placement="bottomLeft"
              noPadding
              open={showCustomIcon}
              onOpenChange={visible => onChange({ showCustomIcon: visible })}
              content={
                <ul className="buttonTrigger">
                  {ICONS.map(item => (
                    <li
                      key={item || 'empty'}
                      className={cx('buttonSetLi iconLi Hand InlineBlock TxtCenter TxtTop', {
                        current: item === icon && !!item,
                        Font20: !item,
                      })}
                      onClick={() => onChange({ icon: item, iconUrl: '' })}
                    >
                      <Icon icon={!item ? 'block' : item} />
                    </li>
                  ))}
                  <div className="flexRow justifyContentRight mTop4">
                    <span
                      className="moreIcon Hand flexRow alignItemsCenter"
                      onClick={() => {
                        onChange({ showCustomIcon: false });
                        openDialogSelectIcon({
                          hideColor: true,
                          hideInput: true,
                          projectId,
                          icon: icon.replace(/_svg$/, ''),
                          iconColor: 'var(--color-primary)',
                          onModify: ({ icon: selectedIcon, iconUrl: selectedIconUrl }) =>
                            onChange({ icon: `${selectedIcon}_svg`, iconUrl: selectedIconUrl }),
                        });
                      }}
                    >
                      {_l('更多图标')} <Icon icon="navigate_next" className="Font18" />
                    </span>
                  </div>
                </ul>
              }
            >
              <div className="conBox flexRow alignItemsCenter Hand mTop10 Height36 bgPrimary">
                <div className="flex flexRow alignItemsCenter mLeft5">
                  {!!iconUrl && !!icon && icon.endsWith('_svg') ? (
                    <SvgIcon url={iconUrl} fill="var(--color-text-tertiary)" size={18} />
                  ) : (
                    <Icon
                      type={icon || 'block'}
                      className={cx('Font18', { textPlaceholder: !icon, textTertiary: !!icon, Font20: !icon })}
                    />
                  )}
                </div>
                <div className="op">
                  <Icon type="expand_more" className="textTertiary Font18 mLeft8" />
                </div>
              </div>
            </Popover>
          </div>
        </div>
        <div className="mLeft12">
          <div className="mTop32 customBtnColorBox">
            <h5 className="textPrimary Bold Font13">{_l('颜色')}</h5>
            <ColorPicker
              isPopupBody
              value={color}
              sysColor
              defaultColors={COLORS}
              onChange={value => onChange({ color: isColorTransparent(value) ? 'transparent' : value })}
            >
              <div className="conBox flexRow alignItemsCenter Hand mTop10 Height36 bgPrimary">
                <div
                  className="colorCon flex TxtCenter TxtMiddle Font18"
                  style={{
                    backgroundColor: color,
                    color:
                      color === 'transparent' || isColorTransparent(color)
                        ? 'var(--color-text-title)'
                        : getButtonColor(color).color,
                  }}
                >
                  A
                </div>
                <div className="op">
                  <Icon type="expand_more" className="textTertiary Font18 mLeft8 " />
                </div>
              </div>
            </ColorPicker>
          </div>
        </div>
      </div>
      <div className="customBtnIconBox">
        <h5 className="textPrimary pTop16 Font13">{_l('按钮说明')}</h5>
        <div className="mTop10">
          <Input
            value={desc}
            placeholder={_l('请输入按钮说明')}
            onChange={event => onChange({ desc: event.target.value })}
            className="w100"
          />
        </div>
      </div>
    </React.Fragment>
  );
}
