import { get } from 'lodash';
import RegExpValidator from 'src/utils/domain/validation/expression';
import { getUploadError } from 'src/utils/services/file/uploadError';
import { getToken } from 'src/utils/services/request/authenticated';

export default class UploadAdapter {
  // tokenArgs 是上传凭证上下文，options.bucket 可覆盖默认存储类型。
  constructor(loader, tokenArgs, options = {}) {
    this.loader = loader;
    this.tokenArgs = tokenArgs;
    this.options = options;
  }

  upload() {
    return new Promise((resolve, reject) => {
      this._initRequest();
      this._initListeners(resolve, reject);
      this._sendRequest(resolve, reject);
    });
  }

  abort() {
    if (this.xhr) {
      this.xhr.abort();
    }
  }

  _initRequest() {
    const xhr = (this.xhr = new XMLHttpRequest());

    xhr.open('POST', md.global.FileStoreConfig.uploadHost, true);
  }

  _initListeners(resolve, reject) {
    const xhr = this.xhr;
    const loader = this.loader;
    const genericErrorText = "Couldn't upload file:" + ` ${loader.file.name}.`;

    xhr.addEventListener('error', () => reject(genericErrorText));
    xhr.addEventListener('abort', () => reject());

    if (xhr.upload) {
      xhr.upload.addEventListener('progress', evt => {
        if (evt.lengthComputable) {
          loader.uploadTotal = evt.total;
          loader.uploaded = evt.loaded;
        }
      });
    }
  }

  _sendRequest(resolve, reject) {
    const data = new FormData();
    this.loader.file.then(result => {
      let fileExt = `.${RegExpValidator.getExtOfFileName(result.name)}`;
      let isPic = RegExpValidator.fileIsPicture(fileExt);
      this.url = '';
      getToken([{ bucket: get(this, 'options.bucket') || (isPic ? 4 : 2), ext: fileExt }], 9, this.tokenArgs).then(
        res => {
          data.append('token', res[0].uptoken);
          data.append('file', result);
          data.append('key', res[0].key);
          data.append('x:serverName', res[0].serverName);
          data.append('x:filePath', res[0].key.replace(res[0].fileName, ''));
          data.append('x:fileName', res[0].fileName);
          data.append(
            'x:originalFileName',
            encodeURIComponent(
              res[0].fileName.indexOf('.') > -1 ? res[0].fileName.split('.').slice(0, -1).join('.') : res[0].fileName,
            ),
          );
          var fileExt = '.' + RegExpValidator.getExtOfFileName(res[0].fileName);
          data.append('x:fileExt', fileExt);
          this.url = res[0].url || (res[0].serverName && res[0].key ? res[0].serverName + res[0].key : '');
          this.xhr.send(data);
        },
      );
      this.xhr.addEventListener('load', () => {
        const response = safeParse(this.xhr.responseText, 'object');
        const uploadError = getUploadError(response, result.name);

        if (!this.xhr.responseText || !response || uploadError || this.xhr.status >= 400 || response.error) {
          return reject(uploadError?.message || response?.error?.message || _l('上传失败，请稍后再试。'));
        }

        resolve({
          default: this.url,
        });
        this.url = '';
      });
    });
  }
}
