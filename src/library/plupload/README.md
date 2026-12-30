# 上传错误回调契约

`Error(up, error, errTip)` 参数顺序及原始 `error.code`、`status`、`response` 保持不变。识别到上传接口业务码时，上传器负责提示并增加 `error.uploadErrorHandled` 和 `error.uploadErrorMessage`。调用方仅跳过重复提示，仍执行状态恢复、文件清理等失败逻辑；内联错误可继续使用 `errTip`。
