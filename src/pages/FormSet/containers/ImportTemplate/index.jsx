import React, { useCallback, useEffect, useRef, useState } from 'react';
import cx from 'classnames';
import { Icon, LoadDiv, SortableList } from 'ming-ui';
import { Button, Modal, Switch } from 'ming-ui/antd-components';
import sheetAjax from 'src/api/worksheet';
import ConfigControl from 'src/pages/worksheet/common/WorksheetBody/ImportDataFromExcel/ConfigControl';
import { downloadImportTemplate } from 'src/pages/worksheet/common/WorksheetBody/ImportDataFromExcel/downloadImportTemplate';
import ImportConfig from 'src/pages/worksheet/common/WorksheetBody/ImportDataFromExcel/ImportConfig';
import ImportExcel from 'src/pages/worksheet/common/WorksheetBody/ImportDataFromExcel/ImportExcel';
import './style.less';

export default function ImportTemplate({ worksheetId, worksheetInfo = {}, loading }) {
  const [modal, contextHolder] = Modal.useModal();
  const [data, setData] = useState(null);
  const [step, setStep] = useState('');
  const [editing, setEditing] = useState(null);
  const [preview, setPreview] = useState([]);
  const [fileInfo, setFileInfo] = useState({});
  const [selectRow, setSelectRow] = useState(null);
  const [importSheetInfo, setImportSheetInfo] = useState(null);
  const [saving, setSaving] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [sorting, setSorting] = useState(false);
  const [deletingIds, setDeletingIds] = useState([]);
  const switchPending = useRef(false);
  const sortPending = useRef(false);
  const deletePending = useRef(new Set());
  const savePending = useRef(false);

  const reload = useCallback(() => sheetAjax.getImportTemplates({ worksheetId }).then(setData), [worksheetId]);

  useEffect(() => {
    reload().catch(() => setData({ templates: [], onlyTemplateImport: false }));
  }, [reload]);

  const close = () => {
    setStep('');
    setEditing(null);
    setPreview([]);
    setFileInfo({});
    setSelectRow(null);
    setImportSheetInfo(null);
  };

  const edit = template => {
    setEditing(template);
    setFileInfo({ fileName: template.fileName, fileKey: template.fileKey, fileSize: template.fileSize });
    setSelectRow({
      rowNumber: template.titleNumber,
      cells: template.headers.map((value, columnNumber) => ({ value, columnNumber })),
    });
    setImportSheetInfo({
      sheetNumber: template.sheetNumber,
      sheetName: template.sheetName,
      rows: [
        {
          rowNumber: template.titleNumber,
          cells: template.headers.map((value, columnNumber) => ({ value, columnNumber })),
        },
      ],
    });
    setStep('mapping');
  };

  const save = async payload => {
    if (savePending.current) return;
    savePending.current = true;
    setSaving(true);
    try {
      await sheetAjax.saveImportTemplate(payload);
      await reload();
      close();
      alert(_l('保存成功'));
    } catch {
      // 统一 API 已展示服务端错误。
    } finally {
      savePending.current = false;
      setSaving(false);
    }
  };

  const templates = data?.templates || [];
  const enabledCount = templates.filter(item => item.enabled).length;

  const changeOnlyTemplateImport = async checked => {
    if (!data || switchPending.current) return;
    if (checked && !enabledCount) {
      alert(_l('请先创建并启用至少一个导入模板'), 2);
      return;
    }

    const previous = data.onlyTemplateImport;
    switchPending.current = true;
    setSwitching(true);
    setData(current => ({ ...current, onlyTemplateImport: checked }));
    try {
      const onlyTemplateImport = await sheetAjax.setOnlyTemplateImport({
        worksheetId,
        appId: worksheetInfo.appId,
        onlyTemplateImport: checked,
      });
      // 接口返回写入后的开关值，关闭时的 false 也是成功。
      setData(current => ({ ...current, onlyTemplateImport }));
    } catch {
      setData(current => ({ ...current, onlyTemplateImport: previous }));
      // 统一 API 已展示服务端错误。
    } finally {
      switchPending.current = false;
      setSwitching(false);
    }
  };

  const sortTemplates = async newItems => {
    if (sortPending.current || deletePending.current.size || saving) return;
    const previous = templates;
    sortPending.current = true;
    // SortableList 已在拖动时换位，先完成拖拽结束事件，再更新保存状态。
    await Promise.resolve();
    setSorting(true);
    try {
      const result = await sheetAjax.sortImportTemplates({
        worksheetId,
        appId: worksheetInfo.appId,
        templateIds: newItems.map(item => item.id),
      });

      setData(current => ({ ...current, templates: result === false ? [...previous] : newItems }));
      if (result === false) alert(_l('移动失败'), 2);
    } catch {
      setData(current => ({ ...current, templates: [...previous] }));
      // 统一 API 已展示服务端错误。
    } finally {
      sortPending.current = false;
      setSorting(false);
    }
  };

  const deleteTemplate = template => {
    if (sortPending.current || deletePending.current.has(template.id)) return;
    modal.confirm({
      title: <span className="Red textError">{_l('删除模板')}</span>,
      content: _l('删除后将无法恢复'),
      okButtonProps: { danger: true },
      onOk: async () => {
        if (deletePending.current.has(template.id)) return;
        deletePending.current.add(template.id);
        setDeletingIds(ids => [...ids, template.id]);
        try {
          const result = await sheetAjax.deleteImportTemplate({
            worksheetId,
            appId: worksheetInfo.appId,
            templateId: template.id,
          });

          if (!result) {
            alert(_l('删除失败'), 2);
            throw new Error('Failed to delete import template');
          }

          setData(current => ({ ...current, templates: current.templates.filter(item => item.id !== template.id) }));
        } finally {
          deletePending.current.delete(template.id);
          setDeletingIds(ids => ids.filter(id => id !== template.id));
        }
      },
    });
  };

  if (loading) return <LoadDiv />;

  return (
    <div className="importTemplateSettings">
      {contextHolder}
      <h5 className="Font17 Bold textPrimary">{_l('导入模板')}</h5>
      <p className="textTertiary mTop12">
        {_l('上传 Excel 文件，保存字段映射和导入配置，供用户导入时复用，并设置是否允许用户修改')}
      </p>

      <div className="templateOnlySwitch">
        <div>
          <div className="Bold">{_l('仅允许模板导入')}</div>
          <div className="textTertiary mTop8">{_l('开启后，普通用户只能使用已启用的模板导入表数据')}</div>
        </div>
        <Switch
          checked={!!data?.onlyTemplateImport}
          loading={switching}
          disabled={!data}
          onChange={changeOnlyTemplateImport}
        />
      </div>

      <div className="templateListTitle">
        <strong className="Font15">{_l('模板列表')}</strong>
        <Button type="primary" shape="round" icon={<Icon icon="plus" />} onClick={() => setStep('upload')}>
          {_l('新建模板')}
        </Button>
      </div>
      {!data ? (
        <LoadDiv />
      ) : !templates.length ? (
        <div className="templateEmpty">
          <Icon icon="worksheet_import" className="icon" />
          <div>{_l('暂无导入模板')}</div>
        </div>
      ) : (
        <div className="templateTable">
          <div className="templateTableHeader">
            <span />
            <span>{_l('名称')}</span>
            <span>{_l('允许修改导入配置')}</span>
            <span>{_l('操作')}</span>
          </div>
          <SortableList
            useDragHandle
            items={templates}
            itemKey="id"
            canDrag={!sorting && !deletingIds.length && !saving}
            onSortEnd={sortTemplates}
            renderItem={({ item: template, DragHandle }) => (
              <div className="templateTableRow">
                <DragHandle>
                  <Icon className="Font15 textTertiary hoverColorPrimary" icon="drag" />
                </DragHandle>
                <span className="overflow_ellipsis" title={template.name}>
                  {template.name}
                </span>
                <span className={cx({ templateConfigAllowed: template.allowEditConfig })}>
                  {template.allowEditConfig ? _l('允许') : _l('不允许')}
                </span>
                <span className="templateActions">
                  <a onClick={() => edit(template)}>{_l('编辑')}</a>
                  <a
                    aria-disabled={sorting || deletingIds.includes(template.id)}
                    onClick={() => deleteTemplate(template)}
                  >
                    {_l('删除')}
                  </a>
                  <a onClick={() => downloadImportTemplate(worksheetId, template.id)}>{_l('下载模板')}</a>
                </span>
              </div>
            )}
          />
        </div>
      )}

      {step === 'upload' && (
        <ImportExcel
          isTemplateFile
          worksheetId={worksheetId}
          hideUploadExcel={(result, info) => {
            if (!result) return close();
            setPreview(result.filter(item => item.rows?.length));
            setFileInfo(info);
            setStep('sheet');
          }}
        />
      )}
      {step === 'sheet' && (
        <ImportConfig
          isTemplateFile
          fileList={preview}
          fileName={fileInfo.fileName}
          hideImportConfig={close}
          nextStep={(row, sheet) => {
            setSelectRow(row);
            setImportSheetInfo(sheet);
            setStep('mapping');
          }}
        />
      )}
      {step === 'mapping' && selectRow && importSheetInfo && (
        <ConfigControl
          isCharge
          appId={worksheetInfo.appId}
          worksheetId={worksheetId}
          filePath={fileInfo.filePath}
          fileName={fileInfo.fileName}
          fileKey={fileInfo.fileKey}
          fileSize={fileInfo.fileSize}
          selectRow={selectRow}
          importSheetInfo={importSheetInfo}
          template={editing}
          templateSaving={saving}
          onTemplateSave={save}
          onCancel={close}
          onPrevious={() => (editing ? close() : setStep('sheet'))}
        />
      )}
    </div>
  );
}
