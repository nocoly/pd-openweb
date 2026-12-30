import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import _ from 'lodash';
import sheetAjax from 'src/api/worksheet';
import process from 'src/pages/workflow/api/process';
import { filterData } from 'src/pages/FormSet/components/columnRules/config';
import { getCurrentProject } from 'src/utils/services/project';
import { createEditorState, editorReducer, hasActionChanged, isDuplicateButtonName } from '../editorState';
import { saveCustomButton } from '../saveCustomButton';

const EMPTY_CONTROLS = [];

export default function useCustomButtonEditor(props) {
  const [storedState, dispatch] = useReducer(editorReducer, props, createEditorState);
  const processRequestRef = useRef(null);
  const relationRequestRef = useRef(null);
  const isMountedRef = useRef(false);
  const previousButtonDataRef = useRef();
  const setState = useCallback(value => dispatch({ type: 'patch', value }), []);
  const currentSheetControls = _.get(props.currentSheetInfo, 'template.controls') || EMPTY_CONTROLS;

  const requestProcess = useCallback(
    ({ callback, force, triggerId, editorState }) => {
      const { clickType, workflowType } = editorState;
      if (!triggerId || !props.worksheetId || !(clickType === 1 || workflowType === 1 || force)) return;

      processRequestRef.current?.abort?.();
      const request = process.getProcessByTriggerId({ appId: props.worksheetId, triggerId });
      processRequestRef.current = request;
      request
        .then(response => {
          if (!isMountedRef.current || processRequestRef.current !== request) return;
          const data = response[0] || {};
          setState({ workflowId: data.id, flowName: data.name, flowEnabled: data.enabled });
          callback?.(data.id);
        })
        .catch(() => {});
    },
    [props.worksheetId, setState],
  );

  const getProcessByTriggerId = useCallback(
    (callback, force, triggerId = storedState.btnId) =>
      requestProcess({ callback, force, triggerId, editorState: storedState }),
    [requestProcess, storedState],
  );

  const getRelationControl = useCallback(
    id => {
      relationRequestRef.current?.abort?.();
      const { dataSource = '' } = currentSheetControls.find(control => control.controlId === id) || {};

      if (!id || !dataSource) {
        setState({ relationControls: [], relationWorksheetInfo: {} });
        return;
      }

      const request = sheetAjax.getWorksheetInfo({
        worksheetId: dataSource,
        getTemplate: true,
        getViews: true,
        relationWorksheetId: props.worksheetId,
      });
      relationRequestRef.current = request;
      request
        .then(data => {
          if (!isMountedRef.current || relationRequestRef.current !== request) return;
          setState({ relationControls: data.template.controls, relationWorksheetInfo: data });
        })
        .catch(() => {});
    },
    [currentSheetControls, props.worksheetId, setState],
  );

  const updateRelationControl = useCallback(
    relationControl => {
      setState({ relationControl });
      getRelationControl(relationControl);
    },
    [getRelationControl, setState],
  );

  useEffect(() => {
    const nextButtonData = props.btnDataInfo || {};
    const isFirstRun = previousButtonDataRef.current === undefined;
    if (!isFirstRun && _.isEqual(previousButtonDataRef.current, nextButtonData)) return;

    const nextState = createEditorState(props);
    previousButtonDataRef.current = nextButtonData;
    if (!isFirstRun) dispatch({ type: 'reset', value: nextState });
    getRelationControl(nextState.relationControl);
    requestProcess({ triggerId: nextState.btnId, editorState: nextState });
  }, [getRelationControl, props, requestProcess]);

  useEffect(() => {
    isMountedRef.current = true;
    $('.hap-radio-wrapper').attr('title', '');
    return () => {
      isMountedRef.current = false;
      previousButtonDataRef.current = undefined;
      processRequestRef.current?.abort?.();
      relationRequestRef.current?.abort?.();
    };
  }, []);

  const state = useMemo(
    () => ({
      ...storedState,
      filterItemTexts: filterData(props.columns, storedState.filters, false, [], '', {
        dateFormat: getCurrentProject(props.projectId).dateFormat,
      }),
    }),
    [props.columns, props.projectId, storedState],
  );
  const onNameChange = useCallback(
    name => setState({ name, isErrer: isDuplicateButtonName(name, storedState.btnId, props.btnList) }),
    [props.btnList, setState, storedState.btnId],
  );
  const handleSave = useCallback(
    () => saveCustomButton({ state, props, setState, getProcessByTriggerId }),
    [getProcessByTriggerId, props, setState, state],
  );

  return {
    state,
    setState,
    onNameChange,
    getProcessByTriggerId,
    getRelationControl,
    updateRelationControl,
    handleSave,
    hasChanged: hasActionChanged(state),
  };
}
