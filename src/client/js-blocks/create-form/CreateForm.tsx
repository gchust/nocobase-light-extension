import { createFieldManager } from '../../../shared/collection-block/FieldManager';
import { FormField } from '../../../shared/collection-block/FormField';
import {
  getCollectionFields,
  getPrimaryKeys,
  getTitleField,
  getVisibleFields,
  getWritableFields,
  normalizeFieldConfigs,
  normalizeFormValues,
  prepareCreateFormRecord,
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

async function runCreateForm() {
  const React = ctx.libs.React;
  const antd = ctx.libs.antd;
  const {
    Alert,
    Button,
    Form,
    Space,
    Spin,
    Typography,
    theme,
  } = antd;
  const antdIcons = ctx.libs.antdIcons;
  const { SaveOutlined, UndoOutlined } = antdIcons;
  const settings = ctx.settings as JsonRecord;
  const dataSourceKey = toNonEmptyString(settings.dataSourceKey) || 'main';
  const collectionName = toNonEmptyString(settings.collectionName);
  const formColumns = toPositiveInteger(settings.columns, 2, 1, 4);
  const maxInitialFields = toPositiveInteger(settings.maxInitialFields, 8, 1, 30);
  const flowModel = ctx.model as unknown as CollectionBlockFlowModel;
  const runtimeContext = ctx as unknown as CollectionRuntimeContext;
  const configurable = Boolean(runtimeContext.flowSettingsEnabled);
  flowModel.setTitle(collectionName ? ctx.t('JS Add Form') + ': ' + collectionName : ctx.t('JS Add Form'));

  if (!collectionName) {
    ctx.render(
      <Alert
        type="info"
        showIcon
        message={ctx.t('Select a collection')}
        description={ctx.t('Open the block settings and choose the collection used by this form.')}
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

  const collectionFields = getCollectionFields(collection, (text: string) => ctx.t(text));
  const primaryKeys = getPrimaryKeys(collection);
  const fields = getWritableFields(collectionFields, primaryKeys);
  if (!fields.length) {
    ctx.render(<Alert type="warning" showIcon message={ctx.t('No editable fields are available')} />);
    return;
  }

  const titleField = getTitleField(collection);
  const fieldMap = new Map(fields.map((field: FieldMeta) => [field.name, field]));
  const fieldScope = dataSourceKey + ':' + collectionName + ':create';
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
    blockKey: 'create-form',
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

  const CreateFormView = () => {
    const { token } = theme.useToken();
    const [form] = Form.useForm();
    const fieldConfigsRef = React.useRef<FieldConfig[]>(initialFieldConfigs);
    const [fieldConfigs, setFieldConfigs] = React.useState<FieldConfig[]>(initialFieldConfigs);
    const [submitting, setSubmitting] = React.useState(false);
    const [runtimeError, setRuntimeError] = React.useState<string | null>(null);
    const visibleFields = React.useMemo(
      () => getVisibleFields(fieldConfigs, fieldMap),
      [fieldConfigs],
    );

    const syncFieldConfigs = (nextConfigs: FieldConfig[]) => {
      fieldConfigsRef.current = nextConfigs;
      setFieldConfigs(nextConfigs);
    };

    const resetForm = () => {
      const nextFields = getVisibleFields(fieldConfigsRef.current, fieldMap);
      form.resetFields();
      form.setFieldsValue(prepareCreateFormRecord(nextFields, primaryKeys));
      setRuntimeError(null);
    };

    const submitForm = async (values: JsonRecord) => {
      if (typeof resource.runAction !== 'function') {
        setRuntimeError(ctx.t('Unable to initialize collection resource'));
        return;
      }
      setSubmitting(true);
      setRuntimeError(null);
      try {
        const currentFields = getVisibleFields(fieldConfigsRef.current, fieldMap);
        const normalizedValues = normalizeFormValues(values, currentFields, primaryKeys);
        const result = await resource.runAction('create', { data: normalizedValues });
        unwrapActionData(result);
        ctx.message.success(ctx.t('Record created successfully'));
        resetForm();
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        setRuntimeError(message);
      } finally {
        setSubmitting(false);
      }
    };

    const contentTitle = toNonEmptyString(settings.title);
    const initialValues = prepareCreateFormRecord(visibleFields, primaryKeys);

    return (
      <Spin spinning={submitting}>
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
          {configurable && settings.showFieldManager !== false ? (
            <FieldManager fields={fieldConfigs} fieldMap={fieldMap} onChange={syncFieldConfigs} />
          ) : null}
        </Space>
        {runtimeError ? (
          <Alert
            closable
            type="error"
            showIcon
            message={ctx.t('Failed to create record')}
            description={runtimeError}
            style={{ marginBottom: token.marginSM }}
            onClose={() => setRuntimeError(null)}
          />
        ) : null}
        <Form form={form} layout="vertical" initialValues={initialValues} requiredMark onFinish={submitForm}>
          <div
            style={{
              display: 'grid',
              columnGap: token.marginLG,
              gridTemplateColumns: 'repeat(' + formColumns + ', minmax(0, 1fr))',
            }}
          >
            {visibleFields.map((field: FieldMeta) => (
              <FormField key={field.name} field={field} />
            ))}
          </div>
          <Space style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button icon={<UndoOutlined />} disabled={submitting} onClick={resetForm}>
              {ctx.t('Reset')}
            </Button>
            <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={submitting}>
              {ctx.t('Submit')}
            </Button>
          </Space>
        </Form>
      </Spin>
    );
  };

  ctx.render(<CreateFormView />);
}

export async function mountCreateForm() {
  try {
    await runCreateForm();
  } catch (error) {
    const { Alert } = ctx.libs.antd;
    const message = error instanceof Error ? error.message : String(error);
    ctx.render(
      <Alert type="error" showIcon message={ctx.t('Failed to initialize add form')} description={message} />,
    );
  }
}
