import React from 'react';
import DrawerFooter from 'src/pages/FormSet/components/DrawerFooter';

export default function CustomButtonFooter({ state, hasChanged, onCancel, onSave }) {
  const { saveLoading, name, isErrer } = state;
  const disabled = saveLoading || !hasChanged || !name?.trim() || isErrer;

  return <DrawerFooter wide saveLoading={saveLoading} disabled={disabled} onCancel={onCancel} handleSave={onSave} />;
}
