import type { JsonRecord, PersistState, PersistenceContext, TableFlowModel } from './types';
import { cloneJson, isRecord, sameJson, toNonEmptyString } from './table-utils';

type CreateTableSettingsPersistenceOptions = {
  configurable: boolean;
  ctx: PersistenceContext;
  flowModel: TableFlowModel;
  settings: JsonRecord;
};

export const createTableSettingsPersistence = ({
  configurable,
  ctx,
  flowModel,
  settings,
}: CreateTableSettingsPersistenceOptions) => {
  const getSourceIdentity = (runJs: JsonRecord): string => {
    const sourceBinding = isRecord(runJs.sourceBinding) ? runJs.sourceBinding : {};
    return [runJs.sourceMode, sourceBinding.type, sourceBinding.repoId, sourceBinding.entryId, sourceBinding.kind]
      .map((value) => String(value || ''))
      .join(':');
  };
  const buildPersistScope = (runJs: JsonRecord, runSettings: JsonRecord): string =>
    [
      toNonEmptyString(runSettings.dataSourceKey) || 'main',
      toNonEmptyString(runSettings.collectionName) || '',
      getSourceIdentity(runJs),
    ].join('|');
  const initialRunJsValue = flowModel.getStepParams('jsSettings', 'runJs');
  const initialRunJs = isRecord(initialRunJsValue) ? initialRunJsValue : {};
  const initialSourceInfo: JsonRecord = isRecord(ctx.runJsSource) ? ctx.runJsSource : {};
  const runJsForScope = isRecord(initialRunJs.sourceBinding)
    ? initialRunJs
    : {
        ...initialRunJs,
        sourceMode: initialRunJs.sourceMode || initialSourceInfo.sourceMode,
        sourceBinding: initialSourceInfo.sourceBinding,
      };
  const persistScope = buildPersistScope(runJsForScope, settings);

  const getPersistState = (): PersistState => {
    const current = flowModel.__lightExtensionCollectionTablePersistState;
    if (!current || current.scope !== persistScope) {
      flowModel.__lightExtensionCollectionTablePersistState = {
        scope: persistScope,
        flushScheduled: false,
        saving: false,
        revision: 0,
        savedRevision: 0,
        patch: {},
      };
    }
    return flowModel.__lightExtensionCollectionTablePersistState;
  };
  const persistState = getPersistState();

  const isCurrentPersistState = (state: PersistState): boolean =>
    flowModel.__lightExtensionCollectionTablePersistState === state;
  const isFlowModelActive = (): boolean => {
    const getModel = flowModel.flowEngine?.getModel;
    return typeof getModel !== 'function' || flowModel.flowEngine?.getModel?.(flowModel.uid) === flowModel;
  };
  const saveStableStepParams = async () => {
    await flowModel.saveStepParams();
    while (isFlowModelActive()) {
      const beforeSave = cloneJson(flowModel.getStepParams('jsSettings', 'runJs'));
      await flowModel.saveStepParams();
      const afterSave = flowModel.getStepParams('jsSettings', 'runJs');
      if (sameJson(beforeSave, afterSave)) return;
    }
  };

  const reportPersistError = (error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    ctx.message.error(ctx.t('Failed to save table configuration') + ': ' + message);
  };

  const flushSettingsPatch = async (state: PersistState) => {
    if (
      !isCurrentPersistState(state) ||
      !isFlowModelActive() ||
      state.saving ||
      state.savedRevision >= state.revision
    ) {
      return;
    }
    state.saving = true;
    let failed = false;

    try {
      while (isCurrentPersistState(state) && isFlowModelActive() && state.savedRevision < state.revision) {
        const targetRevision = state.revision;
        const patch = cloneJson(state.patch);
        const runJsValue = flowModel.getStepParams('jsSettings', 'runJs');
        const runJs = isRecord(runJsValue) ? runJsValue : {};
        const currentSettings = isRecord(runJs.settings) ? runJs.settings : {};
        const currentScope = buildPersistScope(runJs, currentSettings);
        if (currentScope !== state.scope) {
          state.savedRevision = state.revision;
          state.patch = {};
          break;
        }
        const nextSettings = { ...currentSettings, ...patch };

        if (!sameJson(currentSettings, nextSettings)) {
          flowModel.setStepParams('jsSettings', 'runJs', { settings: nextSettings });
          await saveStableStepParams();
          if (!isCurrentPersistState(state) || !isFlowModelActive()) break;
          const latestRunJsValue = flowModel.getStepParams('jsSettings', 'runJs');
          const latestRunJs = isRecord(latestRunJsValue) ? latestRunJsValue : {};
          const latestSettings = isRecord(latestRunJs.settings) ? latestRunJs.settings : {};
          if (buildPersistScope(latestRunJs, latestSettings) !== state.scope) break;
        }
        state.savedRevision = targetRevision;
      }
      state.patch = {};
    } catch (error) {
      failed = true;
      reportPersistError(error);
    } finally {
      state.saving = false;
      if (!failed && isCurrentPersistState(state) && isFlowModelActive() && state.savedRevision < state.revision) {
        flushSettingsPatch(state).catch(reportPersistError);
      }
    }
  };

  return (patch: JsonRecord) => {
    if (!configurable || !isCurrentPersistState(persistState) || !isFlowModelActive()) return;
    const state = persistState;
    state.patch = { ...state.patch, ...cloneJson(patch) };
    state.revision += 1;
    if (state.flushScheduled) return;
    state.flushScheduled = true;
    Promise.resolve()
      .then(() => {
        state.flushScheduled = false;
        return flushSettingsPatch(state);
      })
      .catch(reportPersistError);
  };
};
