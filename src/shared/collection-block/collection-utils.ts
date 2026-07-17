import type {
  CollectionFieldLike,
  CollectionLike,
  CollectionRequest,
  FieldConfig,
  FieldMeta,
  FormatterKey,
  JsonRecord,
  PrimitiveOptionValue,
  SelectOption,
  SortDirection,
  TemporalMode,
} from './types';

export const isRecord = (value: unknown): value is JsonRecord =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

export const cloneJson = <T,>(value: T): T => {
  try {
    return JSON.parse(JSON.stringify(value)) as T;
  } catch {
    return value;
  }
};

export const sameJson = (left: unknown, right: unknown): boolean => JSON.stringify(left) === JSON.stringify(right);

export const readProperty = (value: unknown, key: string): unknown => {
  if (!isRecord(value)) return undefined;
  if (value[key] !== undefined) return value[key];
  return isRecord(value.options) ? value.options[key] : undefined;
};

export const toNonEmptyString = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() ? value.trim() : undefined;

export const toPositiveInteger = (value: unknown, fallback: number, min: number, max: number): number => {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? Math.min(max, Math.max(min, Math.round(parsed))) : fallback;
};

const associationTypes = new Set(['belongsTo', 'belongsToMany', 'belongsToArray', 'hasOne', 'hasMany']);
const readOnlyInterfaceNames = new Set([
  'createdAt',
  'createdBy',
  'formula',
  'sequence',
  'updatedAt',
  'updatedBy',
]);

const resolveFormatter = (type: string, interfaceName: string, association: boolean): FormatterKey => {
  if (association) return 'relation';
  const signature = (interfaceName + ' ' + type).toLowerCase();
  if (signature.includes('bool') || signature.includes('checkbox') || signature.includes('switch')) return 'boolean';
  if (signature.includes('date') || signature.includes('time')) return 'date';
  if (/integer|number|decimal|double|float|percent/.test(signature)) return 'number';
  if (signature.includes('json')) return 'json';
  return 'text';
};

const resolveTemporalMode = (type: string, interfaceName: string): TemporalMode | undefined => {
  const normalizedInterface = interfaceName.toLowerCase();
  const normalizedType = type.toLowerCase();
  if (normalizedInterface === 'time' || normalizedType === 'time') return 'time';
  if (normalizedInterface === 'date' || normalizedType === 'date') return 'date';
  if (normalizedInterface === 'datetimenotz') return 'datetimeNoTz';
  if (
    normalizedInterface.includes('datetime') ||
    normalizedInterface.includes('timestamp') ||
    normalizedType.includes('datetime') ||
    normalizedType.includes('timestamp')
  ) {
    return 'datetime';
  }
  return undefined;
};

const toPrimitiveOptionValue = (value: unknown): PrimitiveOptionValue | undefined =>
  typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? value : undefined;

const normalizeSelectOptions = (field: CollectionFieldLike): SelectOption[] => {
  const rawOptions = readProperty(field, 'enum');
  if (!Array.isArray(rawOptions)) return [];
  return rawOptions.flatMap((item) => {
    if (isRecord(item)) {
      const value = toPrimitiveOptionValue(item.value);
      if (value === undefined) return [];
      return [{ label: String(item.label ?? item.title ?? value), value }];
    }
    const value = toPrimitiveOptionValue(item);
    return value === undefined ? [] : [{ label: String(value), value }];
  });
};

const isAssociationField = (field: CollectionFieldLike, type: string): boolean =>
  (typeof field.isAssociationField === 'function' && field.isAssociationField()) ||
  Boolean(toNonEmptyString(readProperty(field, 'target'))) ||
  associationTypes.has(type);

export const getCollectionFields = (
  collection: CollectionLike,
  translate: (text: string) => string,
): FieldMeta[] => {
  const fields = typeof collection.getFields === 'function' ? collection.getFields() : [];
  return fields.flatMap((field) => {
    const name = toNonEmptyString(readProperty(field, 'name'));
    const interfaceName = toNonEmptyString(readProperty(field, 'interface'));
    const type = toNonEmptyString(readProperty(field, 'type')) || '';
    const signature = (interfaceName + ' ' + type).toLowerCase();
    if (!name || !interfaceName || readProperty(field, 'hidden') === true || signature.includes('password')) {
      return [];
    }
    const association = isAssociationField(field, type);
    const primaryKey = readProperty(field, 'primaryKey') === true;
    const autoIncrement = readProperty(field, 'autoIncrement') === true;
    const readOnly =
      readProperty(field, 'readonly') === true ||
      readProperty(field, 'readOnly') === true ||
      readProperty(field, 'disabled') === true ||
      readProperty(field, 'inputable') === false ||
      readOnlyInterfaceNames.has(interfaceName) ||
      ['context', 'virtual'].includes(type);
    const allowNull = readProperty(field, 'allowNull');
    const required = readProperty(field, 'required') === true || allowNull === false;
    const multiple =
      type === 'array' ||
      type === 'set' ||
      interfaceName.toLowerCase().includes('multiple') ||
      interfaceName.toLowerCase().includes('checkboxgroup');
    return [
      {
        name,
        title: translate(String(readProperty(field, 'title') || name)),
        type,
        interfaceName,
        association,
        primaryKey,
        autoIncrement,
        readOnly,
        required,
        multiple,
        formatter: resolveFormatter(type, interfaceName, association),
        temporalMode: resolveTemporalMode(type, interfaceName),
        defaultValue: cloneJson(readProperty(field, 'defaultValue')),
        targetTitleField: toNonEmptyString(readProperty(field, 'targetCollectionTitleFieldName')),
        options: normalizeSelectOptions(field),
      },
    ];
  });
};

export const getWritableFields = (fields: FieldMeta[], primaryKeys: string[] = []): FieldMeta[] => {
  const primaryKeySet = new Set(primaryKeys);
  return fields.filter(
    (field) =>
      !field.association &&
      !field.primaryKey &&
      !primaryKeySet.has(field.name) &&
      !field.autoIncrement &&
      !field.readOnly,
  );
};

export const getPrimaryKeys = (collection: CollectionLike): string[] => {
  const rawValue = readProperty(collection, 'filterTargetKey');
  const keys = (Array.isArray(rawValue) ? rawValue : [rawValue]).flatMap((value) => {
    const key = toNonEmptyString(value);
    return key ? [key] : [];
  });
  return keys.length ? Array.from(new Set(keys)) : ['id'];
};

export const getCollectionString = (collection: CollectionLike, key: string): string | undefined =>
  toNonEmptyString(readProperty(collection, key));

export const getTitleField = (collection: CollectionLike): string | undefined =>
  getCollectionString(collection, 'titleField');

export const getVisibleFields = (
  fieldConfigs: FieldConfig[],
  fieldMap: Map<string, FieldMeta>,
): FieldMeta[] =>
  fieldConfigs
    .filter((config) => config.visible)
    .map((config) => fieldMap.get(config.field))
    .filter((field): field is FieldMeta => Boolean(field));

export const normalizeFieldConfigs = (
  fields: FieldMeta[],
  rawConfigs: unknown,
  primaryKeys: string[],
  titleField: string | undefined,
  scope: string,
  maxInitial: number,
): FieldConfig[] => {
  const fieldMap = new Map(fields.map((field) => [field.name, field]));
  const output: FieldConfig[] = [];
  const used = new Set<string>();
  const savedConfigs = Array.isArray(rawConfigs) ? rawConfigs : [];

  for (const rawConfig of savedConfigs) {
    if (!isRecord(rawConfig)) continue;
    const savedScope = toNonEmptyString(rawConfig.scope);
    if (savedScope && savedScope !== scope) continue;
    const fieldName = toNonEmptyString(rawConfig.field);
    if (!fieldName || !fieldMap.has(fieldName) || used.has(fieldName)) continue;
    output.push({ field: fieldName, scope, visible: rawConfig.visible !== false });
    used.add(fieldName);
  }

  const preferredNames = [...primaryKeys, titleField].filter(
    (name, index, names): name is string => Boolean(name) && names.indexOf(name) === index,
  );
  const orderedFields = [
    ...preferredNames.map((name) => fieldMap.get(name)).filter((field): field is FieldMeta => Boolean(field)),
    ...fields.filter((field) => !preferredNames.includes(field.name)),
  ];
  const hasSavedConfigs = output.length > 0;

  for (const field of orderedFields) {
    if (used.has(field.name)) continue;
    output.push({
      field: field.name,
      scope,
      visible: !hasSavedConfigs && output.length < Math.max(1, maxInitial),
    });
    used.add(field.name);
  }

  if (output.length && !output.some((config) => config.visible)) {
    output[0] = { ...output[0], visible: true };
  }

  return output;
};

export const buildCollectionRequest = ({
  page,
  pageSize,
  fieldConfigs,
  fieldMap,
  primaryKeys,
  sortField,
  sortDirection,
}: {
  page: number;
  pageSize: number;
  fieldConfigs: FieldConfig[];
  fieldMap: Map<string, FieldMeta>;
  primaryKeys: string[];
  sortField?: string;
  sortDirection?: SortDirection;
}): CollectionRequest => {
  const visibleFields = getVisibleFields(fieldConfigs, fieldMap);
  const fields = Array.from(
    new Set([...primaryKeys, ...visibleFields.filter((field) => !field.association).map((field) => field.name)]),
  );
  const appends = Array.from(
    new Set(visibleFields.filter((field) => field.association).map((field) => field.name)),
  );
  const params: JsonRecord = { page, pageSize, fields };
  if (appends.length) params.appends = appends;
  if (sortField && fieldMap.has(sortField)) {
    params.sort = [sortDirection === 'desc' ? '-' + sortField : sortField];
  }
  return { method: 'get', params };
};

const isConfiguredRecordId = (value: unknown): boolean =>
  value !== undefined && value !== null && (typeof value !== 'string' || Boolean(value.trim()));

export const resolveRecordId = (
  configuredValue: unknown,
  collection: CollectionLike,
  record: unknown,
): unknown => {
  if (isConfiguredRecordId(configuredValue)) return configuredValue;
  if (!isRecord(record)) return undefined;
  if (typeof collection.getFilterByTK === 'function') {
    const filterByTk = collection.getFilterByTK(record);
    if (isConfiguredRecordId(filterByTk)) return filterByTk;
  }
  const primaryKeys = getPrimaryKeys(collection);
  if (primaryKeys.length === 1) return record[primaryKeys[0]];
  const output: JsonRecord = {};
  for (const key of primaryKeys) {
    if (record[key] === undefined) return undefined;
    output[key] = record[key];
  }
  return output;
};

export const unwrapActionData = (result: unknown): unknown => (isRecord(result) && 'data' in result ? result.data : result);

export const prepareFormRecord = (
  record: unknown,
  fields: FieldMeta[],
  primaryKeys: string[] = [],
): JsonRecord => {
  if (!isRecord(record)) return {};
  const output: JsonRecord = {};
  for (const field of getWritableFields(fields, primaryKeys)) {
    const value = record[field.name];
    if (value === undefined) continue;
    output[field.name] = cloneJson(value);
  }
  return output;
};

export const prepareCreateFormRecord = (fields: FieldMeta[], primaryKeys: string[] = []): JsonRecord => {
  const output: JsonRecord = {};
  for (const field of getWritableFields(fields, primaryKeys)) {
    if (field.defaultValue === undefined) continue;
    output[field.name] = cloneJson(field.defaultValue);
  }
  return output;
};

const normalizeTemporalValue = (value: unknown, field: FieldMeta): unknown => {
  if (!value || typeof value !== 'object') return value;
  const candidate = value as { format?: (format: string) => string; toISOString?: () => string };
  if (field.temporalMode === 'time' && typeof candidate.format === 'function') {
    return candidate.format('HH:mm:ss');
  }
  if (field.temporalMode === 'date' && typeof candidate.format === 'function') {
    return candidate.format('YYYY-MM-DD');
  }
  if (field.temporalMode === 'datetimeNoTz' && typeof candidate.format === 'function') {
    return candidate.format('YYYY-MM-DD HH:mm:ss');
  }
  return typeof candidate.toISOString === 'function' ? candidate.toISOString() : value;
};

export const normalizeFormValues = (
  values: unknown,
  fields: FieldMeta[],
  primaryKeys: string[] = [],
): JsonRecord => {
  if (!isRecord(values)) return {};
  const output: JsonRecord = {};
  for (const field of getWritableFields(fields, primaryKeys)) {
    if (values[field.name] === undefined) continue;
    const value = values[field.name];
    if (field.formatter === 'date') {
      output[field.name] = normalizeTemporalValue(value, field);
      continue;
    }
    if (field.formatter === 'json' && typeof value === 'string') {
      try {
        output[field.name] = value.trim() ? JSON.parse(value) : null;
      } catch {
        output[field.name] = value;
      }
      continue;
    }
    output[field.name] = cloneJson(value);
  }
  return output;
};

export const valueToText = (value: unknown): string => {
  if (value === null || value === undefined || value === '') return '-';
  if (Array.isArray(value)) return value.map(valueToText).join(', ');
  if (isRecord(value)) {
    const candidate = value.title ?? value.name ?? value.nickname ?? value.username ?? value.id;
    return candidate === undefined ? JSON.stringify(value) : valueToText(candidate);
  }
  return String(value);
};
