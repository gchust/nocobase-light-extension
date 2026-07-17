import { cloneJson, isRecord, sameJson, toNonEmptyString } from './collection-utils';
import type { CollectionBlockFlowModel, JsonRecord, PersistState, PersistenceContext } from './types';

type CreateCollectionBlockSettingsPersistenceOptions = {
  blockKey: string;
  configurable: boolean;
  ctx: PersistenceContext;
  flowModel: CollectionBlockFlowModel;
  settings: JsonRecord;
};

export const createCollectionBlockSettingsPersistence = ({
  blockKey,
  configurable,
  ctx,
  flowModel,
  settings,
}: CreateCollectionBlockSettingsPersistenceOptions) => {
  const getSourceIdentity = (runJs: JsonRecord): string => {
    const sourceBinding = isRecord(runJs.sourceBinding) ? runJs.sourceBinding : {};
    return [runJs.sourceMode, sourceBinding.type, sourceBinding.repoId, sourceBinding.entryId, sourceBinding.kind]
      .map((value) => String(value || ''))
      .join(':');
  };
  const buildPersistScope = (runJs: JsonRecord, runSettings: JsonRecord): string =>
    [
      blockKey,
      toNonEmptyString(runSettings.dataSourceKey) || 'main',
      toNonEmptyString(runSettings.collectionName) || '',
      getSourceIdentity(runJs),
    ].join('|');
  const initialRunJsValue = flowModel.getStepParams('jsSettings', 'runJs');
  const initialRunJs = isRecord(initialRunJsValue) ? initialRunJsValue : {};
  const sourceInfo = isRecord(ctx.runJsSource) ? ctx.runJsSource : {};
  const runJsForScope = isRecord(initialRunJs.sourceBinding)
    ? initialRunJs
    : {
        ...initialRunJs,
        sourceMode: initialRunJs.sourceMode || sourceInfo.sourceMode,
        sourceBinding: sourceInfo.sourceBinding,
      };
  const persistScope = buildPersistScope(runJsForScope, settings);

  const getStateMap = (): Record<string, PersistState> => {
    if (!flowModel.__lightExtensionCollectionBlockPersistStates) {
      flowModel.__lightExtensionCollectionBlockPersistStates = {};
    }
    return flowModel.__lightExtensionCollectionBlockPersistStates;
  };
  const getPersistState = (): PersistState => {
    const stateMap = getStateMap();
    const current = stateMap[blockKey];
    if (!current || current.scope !== persistScope) {
      stateMap[blockKey] = {
        scope: persistScope,
        flushScheduled: false,
        saving: false,
        revision: 0,
        savedRevision: 0,
        patch: {},
      };
    }
    return stateMap[blockKey];
  };
  const persistState = getPersistState();

  const isCurrentState = (state: PersistState): boolean => getStateMap()[blockKey] === state;
  const isFlowModelActive = (): boolean => {
    const getModel = flowModel.flowEngine?.getModel;
    return typeof getModel !== 'function' || getModel(flowModel.uid) === flowModel;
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
  const reportError = (error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    ctx.message.error(ctx.t('Failed to save block configuration') + ': ' + message);
  };

  const flushPatch = async (state: PersistState) => {
    if (!isCurrentState(state) || !isFlowModelActive() || state.saving || state.savedRevision >= state.revision) {
      return;
    }
    state.saving = true;
    let failed = false;
    try {
      while (isCurrentState(state) && isFlowModelActive() && state.savedRevision < state.revision) {
        const targetRevision = state.revision;
        const patch = cloneJson(state.patch);
        const runJsValue = flowModel.getStepParams('jsSettings', 'runJs');
        const runJs = isRecord(runJsValue) ? runJsValue : {};
        const currentSettings = isRecord(runJs.settings) ? runJs.settings : {};
        if (buildPersistScope(runJs, currentSettings) !== state.scope) {
          state.savedRevision = state.revision;
          state.patch = {};
          break;
        }
        const nextSettings = { ...currentSettings, ...patch };
        if (!sameJson(currentSettings, nextSettings)) {
          flowModel.setStepParams('jsSettings', 'runJs', { settings: nextSettings });
          await saveStableStepParams();
          if (!isCurrentState(state) || !isFlowModelActive()) break;
        }
        state.savedRevision = targetRevision;
      }
      state.patch = {};
    } catch (error) {
      failed = true;
      reportError(error);
    } finally {
      state.saving = false;
      if (!failed && isCurrentState(state) && isFlowModelActive() && state.savedRevision < state.revision) {
        flushPatch(state).catch(reportError);
      }
    }
  };

  return (patch: JsonRecord) => {
    if (!configurable || !isCurrentState(persistState) || !isFlowModelActive()) return;
    persistState.patch = { ...persistState.patch, ...cloneJson(patch) };
    persistState.revision += 1;
    if (persistState.flushScheduled) return;
    persistState.flushScheduled = true;
    Promise.resolve()
      .then(() => {
        persistState.flushScheduled = false;
        return flushPatch(persistState);
      })
      .catch(reportError);
  };
};
