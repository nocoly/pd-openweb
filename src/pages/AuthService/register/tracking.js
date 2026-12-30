const WEBSITE_HOST = 'www.mingdao.com';
const GA4_DESTINATION = 'G-BK5RWW3ZR3';
const FORM_ID = 'sign_up';
const METHODS = new Set(['phone', 'email', 'wechat', 'qq', 'sso']);
const THIRD_PARTY_METHOD = new Map([
  ['1', 'wechat'],
  ['2', 'qq'],
  ['5', 'sso'],
]);
const STEP_NUMBERS = new Map([
  ['verification_code_sent', 1],
  ['account_created', 2],
]);
const ERROR_STEPS = new Set(['send_verification_code', 'create_account']);
const LOCAL_ERROR_CODES = new Set(['validation_failed', 'request_failed']);

function getReferrerOrigin() {
  try {
    const { origin, protocol } = new URL(document.referrer);
    return /^https?:$/.test(protocol) ? origin + '/' : '';
  } catch {
    return '';
  }
}

function getErrorCode(code) {
  if (LOCAL_ERROR_CODES.has(code)) return code;
  return /^-?\d{1,4}$/.test(typeof code === 'string' || typeof code === 'number' ? code : '')
    ? String(code)
    : 'unknown';
}

export function createRegistrationTracker() {
  if (
    location.hostname !== WEBSITE_HOST ||
    !/^\/register(?:\.htm)?\/?$/i.test(location.pathname) ||
    window.isMingDaoApp ||
    window.isMiniProgram
  ) {
    return;
  }

  const search = new URLSearchParams(location.search);
  if (search.get('confirmation') || (search.get('type') && search.get('type') !== 'register')) return;

  const pageLocation = location.origin + location.pathname;
  const pageReferrer = getReferrerOrigin();
  const thirdPartyMethod = search.get('unionId') && search.get('state') && THIRD_PARTY_METHOD.get(search.get('tpType'));
  const entryPoint = thirdPartyMethod ? 'third_party' : pageReferrer === location.origin + '/' ? 'website' : 'direct';
  const once = new Set();
  let selectedMethod;

  const send = (event, params) => {
    try {
      window.gtag?.('event', event, {
        send_to: GA4_DESTINATION,
        page_location: pageLocation,
        page_referrer: pageReferrer,
        ...params,
      });
    } catch {
      // 统计脚本不可用时照常注册。
    }
  };

  const sendOnce = (key, event, params) => {
    if (once.has(key)) return;
    once.add(key);
    send(event, params);
  };

  const selectMethod = method => {
    method = thirdPartyMethod || method;

    if (!METHODS.has(method) || method === selectedMethod) return;
    selectedMethod = method;
    send('select_sign_up_method', { method });
  };

  return {
    view() {
      sendOnce('view', 'view_sign_up', { entry_point: entryPoint, product: 'hap' });
      if (thirdPartyMethod) selectMethod(thirdPartyMethod);
    },
    start() {
      sendOnce('start', 'form_start', { form_id: FORM_ID });
    },
    selectMethod,
    completeStep(step) {
      const stepNumber = STEP_NUMBERS.get(step);
      if (!stepNumber) return;
      sendOnce(step, 'sign_up_step_complete', { step_name: step, step_number: stepNumber });
    },
    submit() {
      send('form_submit', { form_id: FORM_ID });
    },
    error(step, code) {
      if (!ERROR_STEPS.has(step)) return;
      send('sign_up_error', { step_name: step, error_code: getErrorCode(code) });
    },
  };
}
