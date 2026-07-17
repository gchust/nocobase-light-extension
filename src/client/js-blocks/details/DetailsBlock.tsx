import { DisplayValue } from '../../../shared/collection-block/DisplayValue';
import { createFieldManager } from '../../../shared/collection-block/FieldManager';
import {
  buildCollectionRequest,
  getCollectionFields,
  getPrimaryKeys,
  getTitleField,
  getVisibleFields,
  normalizeFieldConfigs,
  resolveRecordId,
  toNonEmptyString,
  toPositiveInteger,
  unwrapActionData,
} from '../../../shared/collection-block/collection-utils';
import { createCollectionBlockSettingsPersistence } from '../../../shared/collection-block/settings-persistence';
import type {
  CollectionBlockFlowModel,
  CollectionLike,
  FieldConfig,
  FieldMeta,
  JsonRecord,
  ResourceLike,
} from '../../../shared/collection-block/types';

type CollectionRuntimeContext = {
  flowSettingsEnabled?: unknown;
  dataSourceManager?: {
    getCollection?: (dataSourceKey: string, collectionName: string) => CollectionLike | undefined;
  };
};

const hasRecordId = (value: unknown): boolean => value !== undefined && value !== null && value !== '';

async function runDetailsBlock() {
  const React = ctx.libs.React;
  const antd = ctx.libs.antd;
  const {
    Alert,
    Button,
    Descriptions,
    Empty,
    Space,
    Spin,
    Typography,
    theme,
  } = antd;
  const antdIcons = ctx.libs.antdIcons;
  const { ReloadOutlined } = antdIcons;
  const settings = ctx.settings as JsonRecord;
  const dataSourceKey = toNonEmptyString(settings.dataSourceKey) || 'main';
  const collectionName = toNonEmptyString(settings.collectionName);
  const descriptionColumns = toPositiveInteger(settings.columns, 2, 1, 4);
  const maxInitialFields = toPositiveInteger(settings.maxInitialFields, 10, 1, 40);
  const flowModel = ctx.model as unknown as CollectionBlockFlowModel;
  const runtimeContext = ctx as unknown as CollectionRuntimeContext;
  const configurable = Boolean(runtimeContext.flowSettingsEnabled);
  flowModel.setTitle(collectionName ? ctx.t('JS Details') + ': ' + collectionName : ctx.t('JS Details'));

  if (!collectionName) {
    ctx.render(
      <Alert
        type="info"
        showIcon
        message={ctx.t('Select a collection')}
        description={ctx.t('Open the block settings and choose the collection to display.')}
      />,
    );
    return;
  }

  const collection = runtimeContext.dataSourceManager?.getCollection?.(dataSourceKey, collectionName);
  if (!collection) {
    ctx.render(
      <Alert
        type="error"
        showIcon
        message={ctx.t('Collection not found')}
        description={collectionName}
      />,
    );
    return;
  }

  const recordId = resolveRecordId(settings.recordId, collection, ctx.record as JsonRecord | undefined);
  if (!hasRecordId(recordId)) {
    ctx.render(
      <Alert
        type="info"
        showIcon
        message={ctx.t('Select a record')}
        description={ctx.t('Configure a record ID or render this block in a record context.')}
      />,
    );
    return;
  }

  const fields = getCollectionFields(collection, (text: string) => ctx.t(text));
  if (!fields.length) {
    ctx.render(<Alert type="warning" showIcon message={ctx.t('No fields are available for this collection')} />);
    return;
  }

  const primaryKeys = getPrimaryKeys(collection);
  const titleField = getTitleField(collection);
  const fieldMap = new Map(fields.map((field: FieldMeta) => [field.name, field]));
  const fieldScope = dataSourceKey + ':' + collectionName + ':details';
  const initialFieldConfigs = normalizeFieldConfigs(
    fields,
    settings.fields,
    primaryKeys,
    titleField,
    fieldScope,
    maxInitialFields,
  );
  const resource = ctx.makeResource('SingleRecordResource') as unknown as ResourceLike;
  resource.setDataSourceKey?.(dataSourceKey);
  resource.setResourceName?.(collectionName);
  const scheduleSettingsPatch = createCollectionBlockSettingsPersistence({
    blockKey: 'details',
    configurable,
    ctx,
    flowModel,
    settings,
  });
  const FieldManager = createFieldManager({
    React,
    antd,
    antdIcons,
    configurable,
    scheduleSettingsPatch,
    t: (text: string) => ctx.t(text),
  });

  const DetailsView = () => {
    const { token } = theme.useToken();
    const mountedRef = React.useRef(true);
    const requestRevisionRef = React.useRef(0);
    const fieldConfigsRef = React.useRef<FieldConfig[]>(initialFieldConfigs);
    const [fieldConfigs, setFieldConfigs] = React.useState<FieldConfig[]>(initialFieldConfigs);
    const [record, setRecord] = React.useState<JsonRecord | null>(null);
    const [loading, setLoading] = React.useState(false);
    const [runtimeError, setRuntimeError] = React.useState<string | null>(null);
    const visibleFields = React.useMemo(
      () => getVisibleFields(fieldConfigs, fieldMap),
      [fieldConfigs],
    );
    const loadRecord = async (nextConfigs: FieldConfig[]) => {
      if (typeof resource.runAction !== 'function') {
        setRuntimeError(ctx.t('Unable to initialize collection resource'));
        return;
      }
      const requestRevision = requestRevisionRef.current + 1;
      requestRevisionRef.current = requestRevision;
      if (mountedRef.current) {
        setLoading(true);
        setRuntimeError(null);
      }
      try {
        const request = buildCollectionRequest({
          page: 1,
          pageSize: 1,
          fieldConfigs: nextConfigs,
          fieldMap,
          primaryKeys,
          sortField: titleField || primaryKeys[0],
          sortDirection: 'asc',
        });
        const result = await resource.runAction('get', {
          method: request.method,
          params: { ...request.params, filterByTk: recordId },
        });
        if (!mountedRef.current || requestRevisionRef.current !== requestRevision) return;
        const nextRecord = unwrapActionData(result) as JsonRecord | null | undefined;
        if (!nextRecord || typeof nextRecord !== 'object' || Array.isArray(nextRecord)) {
          setRecord(null);
          setRuntimeError(ctx.t('Record not found'));
          return;
        }
        setRecord(nextRecord);
      } catch (error) {
        if (!mountedRef.current || requestRevisionRef.current !== requestRevision) return;
        setRuntimeError(error instanceof Error ? error.message : String(error));
      } finally {
        if (mountedRef.current && requestRevisionRef.current === requestRevision) setLoading(false);
      }
    };

    React.useEffect(() => {
      mountedRef.current = true;
      loadRecord(fieldConfigsRef.current);
      return () => {
        mountedRef.current = false;
        requestRevisionRef.current += 1;
      };
    }, []);

    const syncFieldConfigs = (nextConfigs: FieldConfig[]) => {
      fieldConfigsRef.current = nextConfigs;
      setFieldConfigs(nextConfigs);
      loadRecord(nextConfigs);
    };

    const refreshRecord = async () => {
      await loadRecord(fieldConfigsRef.current);
    };

    const contentTitle = toNonEmptyString(settings.title);

    return (
      <Spin spinning={loading}>
        <Space
          wrap
          style={{
            display: 'flex',
            justifyContent: contentTitle ? 'space-between' : 'flex-end',
            marginBottom: token.marginSM,
          }}
        >
          {contentTitle ? (
            <Typography.Title level={5} style={{ margin: 0 }}>
              {ctx.t(contentTitle)}
            </Typography.Title>
          ) : null}
          <Space wrap>
            {configurable && settings.showFieldManager !== false ? (
              <FieldManager fields={fieldConfigs} fieldMap={fieldMap} onChange={syncFieldConfigs} />
            ) : null}
            <Button icon={<ReloadOutlined />} loading={loading} onClick={refreshRecord}>
              {ctx.t('Refresh')}
            </Button>
          </Space>
        </Space>
        {runtimeError ? (
          <Alert
            closable
            type="error"
            showIcon
            message={ctx.t('Failed to load record')}
            description={runtimeError}
            style={{ marginBottom: token.marginSM }}
            onClose={() => setRuntimeError(null)}
          />
        ) : null}
        {!loading && !record ? (
          <Empty description={ctx.t(String(settings.emptyText || 'No data'))} />
        ) : record ? (
          <Descriptions bordered size="small" column={descriptionColumns}>
            {visibleFields.map((field: FieldMeta) => (
              <Descriptions.Item key={field.name} label={field.title || field.name}>
                <DisplayValue field={field} value={record[field.name]} />
              </Descriptions.Item>
            ))}
          </Descriptions>
        ) : null}
      </Spin>
    );
  };

  ctx.render(<DetailsView />);
}

export async function mountDetailsBlock() {
  try {
    await runDetailsBlock();
  } catch (error) {
    const { Alert } = ctx.libs.antd;
    const message = error instanceof Error ? error.message : String(error);
    ctx.render(
      <Alert type="error" showIcon message={ctx.t('Failed to initialize details')} description={message} />,
    );
  }
}
