import React, { useCallback, useRef, useState } from 'react';
import { Modal } from 'ming-ui/antd-components';
import useFunctionWrapComponent from 'ming-ui/hooks/useFunctionWrapComponent';
import { generateRandomPassword } from 'src/utils/core/string';
import './index.less';

const TENCENT_CAPTCHA_SCRIPT_URL = 'https://turing.captcha.qcloud.com/TJCaptcha.js';
const LANG_MAPS = {
  'zh-Hans': 'zh-cn',
  'zh-Hant': 'zh-hk',
  ja: 'en',
  en: 'en',
};

let tencentCaptchaLoaderPromise;

function loadTencentCaptcha() {
  if (window.TencentCaptcha) return Promise.resolve(window.TencentCaptcha);

  if (!tencentCaptchaLoaderPromise) {
    tencentCaptchaLoaderPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');

      script.src = TENCENT_CAPTCHA_SCRIPT_URL;
      script.onload = () => resolve(window.TencentCaptcha);
      script.onerror = () => {
        tencentCaptchaLoaderPromise = undefined;
        reject(new Error('Failed to load TencentCaptcha'));
      };

      document.head.appendChild(script);
    });
  }

  return tencentCaptchaLoaderPromise;
}

const getImageUrl = randstr =>
  `${__api_server__.main}code/CreateVerifyCodeImage?width=320&height=130&fontSize=30&randstr=${randstr}&${Math.random()}`;

const getCaptchaModalProps = props => ({ ...props, onCaptchaCancel: props.onCancel });

export function CaptchaModal(props) {
  const { callback = () => {}, onCaptchaCancel = () => {}, onClose } = props;
  const [randstr] = useState(() => generateRandomPassword(16));
  const [imageUrl, setImageUrl] = useState(() => getImageUrl(randstr));
  const [value, setValue] = useState('');
  const submittedRef = useRef(false);

  const handleCancel = () => {
    onCaptchaCancel();
    onClose();
  };

  const handleOk = () => {
    if (submittedRef.current) return;

    const ticket = value.trim();

    if (!ticket) {
      alert(_l('请输入验证码'), 3);
      return;
    }

    submittedRef.current = true;
    callback({ ret: 0, ticket, randstr });
    onClose();
  };

  return (
    <Modal
      open={props.visible}
      closable={false}
      onCancel={handleCancel}
      onOk={handleOk}
      title={_l('请输入验证码')}
      width={368}
    >
      <input
        type="text"
        className="captchaInput"
        autoFocus
        placeholder={_l('不区分大小写')}
        value={value}
        onChange={event => setValue(event.target.value)}
        onKeyDown={event => {
          if (event.key !== 'Enter' || event.repeat || event.defaultPrevented || event.nativeEvent.isComposing) return;
          event.preventDefault();
          event.stopPropagation();
          handleOk();
        }}
      />
      <div className="captchaImg">
        <img src={imageUrl} />
      </div>
      <div className="mTop10">
        <span className="colorPrimary hoverColorPrimaryDark pointer" onClick={() => setImageUrl(getImageUrl(randstr))}>
          {_l('看不清，换一张')}
        </span>
      </div>
    </Modal>
  );
}

export function useCaptcha() {
  const { open: openImageCaptcha, holder } = useFunctionWrapComponent(CaptchaModal, getCaptchaModalProps);
  const open = useCallback(
    ({ callback = () => {}, onCancel = () => {} } = {}) => {
      if (md.global.getCaptchaType() === 1) {
        openImageCaptcha({ callback, onCancel });
        return;
      }

      loadTencentCaptcha()
        .then(TencentCaptcha => {
          new TencentCaptcha(md.global.Config.CaptchaAppId.toString(), callback, {
            needFeedBack: false,
            userLanguage: LANG_MAPS[window.getCurrentLang()],
          }).show();
        })
        .catch(() => {
          alert(_l('加载失败，请刷新重试'), 2);
          onCancel();
        });
    },
    [openImageCaptcha],
  );

  return { open, holder };
}
