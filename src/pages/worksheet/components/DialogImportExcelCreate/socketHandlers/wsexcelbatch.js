import { Notification } from 'ming-ui/antd-components';

export const wsexcelbatchSocketInit = ({ openImportErrorModal }) => {
  const { socket } = window.IM || {};
  if (!socket) return;
  const handleImport = ({ sheetCount, id, addCount, errorCount }) => {
    Notification.close(id);
    Notification.success({
      title: _l('表数据导入完成'),
      description: _l('共导入%0张表，总计%1行数据', sheetCount, addCount),
      btnText: errorCount ? _l('查看错误报告') : '',
      onBtnClick: () => {
        openImportErrorModal({ fileKey: id, isBatch: true });
      },
    });
  };

  socket.on('wsexcelbatch', handleImport);
  return () => socket.off('wsexcelbatch', handleImport);
};
