import sheetAjax from 'src/api/worksheet';
import { downloadBlob } from 'src/utils/platform/browser/download';

export async function downloadImportTemplate(worksheetId, templateId) {
  let template;

  try {
    const data = await sheetAjax.getImportTemplates({ worksheetId });
    template = data?.templates?.find(item => item.id === templateId);
  } catch {
    // 统一 API 已展示服务端错误。
    return;
  }

  if (!template?.downloadUrl) {
    alert(_l('导入模板不存在或已停用'), 2);
    return;
  }

  try {
    const response = await fetch(template.downloadUrl);
    if (!response.ok) throw new Error('Failed to download import template');
    downloadBlob(await response.blob(), template.fileName);
  } catch {
    alert(_l('下载失败'), 2);
  }
}
