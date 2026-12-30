import React, { cloneElement, useMemo, useState } from 'react';
import { Popover } from 'ming-ui/antd-components';
import DialCodePanel from 'ming-ui/components/PhoneNumberInput/DialCodeSelect/DialCodePanel';
import { buildCountryOptions } from 'ming-ui/components/PhoneNumberInput/DialCodeSelect/utils';

const POPOVER_STYLES = { container: { overflow: 'hidden' } };

function EnabledDialCodePopover({
  children,
  code,
  preferredCountries,
  onlyCountries,
  locale,
  onSelectCode,
  getPopupContainer,
}) {
  const [open, setOpen] = useState(false);
  const countryOptions = useMemo(
    () => buildCountryOptions({ preferredCountries, onlyCountries, locale }),
    [preferredCountries, onlyCountries, locale],
  );

  return (
    <Popover
      content={
        <DialCodePanel
          inPopover
          countryOptions={countryOptions}
          code={code}
          preferredCountries={preferredCountries}
          locale={locale}
          onSelectCode={nextCode => {
            setOpen(false);
            onSelectCode(nextCode);
          }}
          onClose={() => setOpen(false)}
        />
      }
      open={open}
      onOpenChange={setOpen}
      trigger="click"
      placement="bottomLeft"
      noPadding
      styles={POPOVER_STYLES}
      getPopupContainer={getPopupContainer}
    >
      {cloneElement(children, {
        'aria-expanded': open,
        onKeyDown: event => {
          children.props.onKeyDown?.(event);
          if (event.defaultPrevented) return;
          if (event.key === 'Escape') setOpen(false);
          if (['Enter', ' '].includes(event.key)) {
            event.preventDefault();
            setOpen(value => !value);
          }
        },
      })}
    </Popover>
  );
}

export default function DialCodePopover({ disabled, children, ...props }) {
  return disabled ? (
    cloneElement(children, { 'aria-expanded': false })
  ) : (
    <EnabledDialCodePopover {...props}>{children}</EnabledDialCodePopover>
  );
}
