import React from 'react';
import DocumentTitle from 'mobile/components/DocumentTitle';
import { CUSTOM_PAGE_IFRAME_ALLOW, insertPortal } from 'src/pages/customPage/util';
import { normalizeComputeWebsiteUrl } from 'src/utils/domain/compute/websiteUrl';

export default function ComputePage({ urlTemplate, pageTitle }) {
  let url = '';

  try {
    url = normalizeComputeWebsiteUrl(urlTemplate);
  } catch {
    // 非法地址与暂未发布的页面一样，不创建 iframe。
  }

  return (
    <div className="h100 w100">
      <DocumentTitle title={pageTitle || _l('自定义页面')} />
      {url ? (
        <iframe
          title={pageTitle || _l('自定义页面')}
          className="w100 h100"
          style={{ border: 'none' }}
          allow={CUSTOM_PAGE_IFRAME_ALLOW}
          allowFullScreen
          src={insertPortal(url)}
        />
      ) : (
        <div className="flexRow justifyContentCenter alignItemsCenter h100 textSecondary">
          {_l('无法获取网站应用地址')}
        </div>
      )}
    </div>
  );
}
