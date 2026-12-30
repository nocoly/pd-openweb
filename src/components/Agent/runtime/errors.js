// 流式请求失败的错误归一（匿名链路解析后端 JSON 错误体；由 ChatPanel 原样迁出）。
import { readField, stringValue } from '../valueUtils';

// SSE错误优先读结构化data；兼容旧匿名链路把{errorCode,errorMessage}放在message里的格式。
function getAnonStreamError(error) {
  const body = (error && error.data) || safeParse((error && error.message) || '', 'object');
  const errorCode = stringValue(readField(body, 'errorCode')) || '';
  const message = stringValue(readField(body, 'errorMessage'));

  if (!errorCode && !message) return null;

  return { errorCode, message: message || error.message || _l('Agent 请求失败') };
}

export function getStreamFailureError(error, anonymous) {
  if (anonymous || (error && (error.isAgentStreamError || error.data))) {
    const anonError = getAnonStreamError(error);

    if (anonError) return anonError;
  }

  return { errorCode: '', message: (error && error.message) || _l('Agent 请求失败') };
}
