import { has, isPlainObject, toPairs } from 'lodash';
import { v4 as uuid } from 'uuid';

const computeError = (message, details) => Object.assign(new Error(message), { errorMessage: message }, details);

const invalidResponse = (status, cause) => {
  const message =
    cause instanceof SyntaxError && [502, 503, 504].includes(status)
      ? _l('Compute 服务暂时不可用，请稍后重试')
      : _l('Compute 服务响应格式错误');
  return computeError(message, { code: 'invalid_response', status, cause });
};

const getApiBaseUrl = () => {
  // 本地联调优先走开发代理，部署后从站点配置取地址。
  const server =
    __api_server__.compute?.trim() ||
    md.global.Config?.ComputeApiUrl?.trim() ||
    md.global.Config?.ComputeWebUrl?.trim();
  if (!server) throw computeError(_l('未配置 Compute 服务地址'), { code: 'missing_server' });
  return server.replace(/\/+$/, '') + '/api';
};

const decodeResponse = (response, result) => {
  // Compute 约定 success 与 error_code === 1 一致，成功时 data 可以为 null。
  const valid =
    Number.isInteger(result?.error_code) &&
    result.success === (result.error_code === 1) &&
    typeof result.error_msg === 'string' &&
    has(result, 'data');

  if (valid) {
    if (result.success && response.ok) return result.data;
    if (!result.success && (result.data === null || isPlainObject(result.data))) {
      throw computeError(result.error_msg || _l('Compute 请求失败'), {
        status: response.status,
        errorCode: result.error_code,
        code: result.data?.reason,
        data: result.data,
      });
    }
  }

  throw invalidResponse(response.status);
};

const send = async (url, init, { abortController, timeout = 30000 }, { acceptsFile, rawJson }) => {
  const signal = abortController?.signal;
  // 超时只中止本次请求，调用方的 controller 可能同时用于其他请求。
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) abort();
  else signal?.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(abort, timeout);
  let response;
  let result;

  try {
    response = await fetch(url, {
      ...init,
      credentials: 'include',
      cache: 'no-store',
      signal: controller.signal,
    });
    if (
      acceptsFile &&
      response.ok &&
      response.headers.get('Content-Type')?.split(';')[0] === 'application/octet-stream'
    ) {
      return await response.blob();
    }

    result = await response.json();
  } catch (cause) {
    if (signal?.aborted) throw cause;
    if (controller.signal.aborted)
      throw computeError(_l('Compute 请求超时'), { status: response?.status, code: 'timeout', cause });
    if (cause.name === 'AbortError') throw cause;
    if (cause instanceof SyntaxError) throw invalidResponse(response?.status, cause);

    throw computeError(_l('网络连接失败，请重试'), { status: response?.status, code: 'network_error', cause });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }

  return rawJson && response.ok ? result : decodeResponse(response, result);
};

const request = async ({ path, method = 'GET', query, body, acceptsFile, rawJson }, options = {}) => {
  const isWrite = method !== 'GET';
  const headers = new Headers(options.headers);
  const init = { method, headers };

  try {
    const search = new URLSearchParams(toPairs(query).filter(([, value]) => value != null)).toString();
    const url = getApiBaseUrl() + path + (search ? `?${search}` : '');

    if (body !== undefined) {
      headers.set('Content-Type', 'application/json');
      init.body = JSON.stringify(body);
    }

    // 同一写操作重试时，调用方可传回上次的幂等键。
    if (isWrite && !headers.get('Idempotency-Key')) headers.set('Idempotency-Key', uuid());

    return await send(url, init, options, { acceptsFile, rawJson });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    if (isWrite) error.requestKey = headers.get('Idempotency-Key');
    if (!options.silent) alert(error.message, 2);
    throw error;
  }
};

export default request;
