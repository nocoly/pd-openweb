// 解析附件导出报告链接，保留 key 大小写并移除查询参数和 hash。
export function getAttachmentExportReportKey(href) {
  const route = 'exportattachmentserrorpage/';
  const index = (href || '').toLocaleLowerCase().indexOf(route);
  return index > -1 ? href.slice(index + route.length).split(/[/?#]/)[0] : '';
}
