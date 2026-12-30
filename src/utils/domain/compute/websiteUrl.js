import RegExpValidator from '../validation/expression';

export function normalizeComputeWebsiteUrl(value) {
  if (value == null) return '';
  if (typeof value !== 'string') throw new Error('Invalid Compute website URL');

  const url = value.trim();
  if (!url) return '';
  if (!/^https?:\/\//i.test(url) || !RegExpValidator.isUrlRequest(url)) {
    throw new Error('Invalid Compute website URL');
  }

  return url;
}
