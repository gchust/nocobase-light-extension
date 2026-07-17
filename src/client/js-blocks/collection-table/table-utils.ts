import type {
  CollectionLike,
  ColumnConfig,
  FieldMeta,
  FormatterKey,
  JsonRecord,
  SortConfig,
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

export const readProperty = (value: unknown, key: string): unknown => {
  if (!value || typeof value !== 'object') return undefined;
  const record = value as JsonRecord;
  if (record[key] !== undefined) return record[key];
  return isRecord(record.options) ? record.options[key] : undefined;
};

export const toNonEmptyString = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() ? value.trim() : undefined;

export const toPositiveInteger = (value: unknown, fallback: number, min: number, max: number): number => {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? Math.min(max, Math.max(min, Math.round(parsed))) : fallback;
};

export const sameJson = (left: unknown, right: unknown): boolean => JSON.stringify(left) === JSON.stringify(right);

export const formatterKeys = new Set<FormatterKey>([
  'auto',
  'text',
  'number',
  'date',
  'boolean',
  'relation',
  'json',
]);

const resolveDefaultFormatter = (type: string, interfaceName: string, association: boolean): FormatterKey => {
  if (association) return 'relation';
  const signature = (interfaceName + ' ' + type).toLowerCase();
  if (signature.includes('bool')) return 'boolean';
  if (signature.includes('date') || signature.includes('time')) return 'date';
  if (/integer|number|decimal|double|float|percent/.test(signature)) return 'number';
  if (signature.includes('json')) return 'json';
  return 'text';
};

export const getFieldMetas = (collection: CollectionLike, translate: (text: string) => string): FieldMeta[] => {
  const fields = typeof collection.getFields === 'function' ? collection.getFields() : [];
  return fields.flatMap((field) => {
    const name = toNonEmptyString(readProperty(field, 'name'));
    const type = toNonEmptyString(readProperty(field, 'type')) || '';
    const interfaceName = toNonEmptyString(readProperty(field, 'interface'));
    if (
      !name ||
      !interfaceName ||
      readProperty(field, 'hidden') === true ||
      (interfaceName + ' ' + type).toLowerCase().includes('password')
    ) {
      return [];
    }
    const target = toNonEmptyString(readProperty(field, 'target'));
    const associationTypes = ['belongsTo', 'belongsToMany', 'belongsToArray', 'hasOne', 'hasMany'];
    const association =
      (typeof field.isAssociationField === 'function' && field.isAssociationField()) ||
      Boolean(target) ||
      associationTypes.includes(type);
    const title = translate(String(readProperty(field, 'title') || name));
    return [
      {
        name,
        title,
        type,
        interfaceName,
        association,
        defaultFormatter: resolveDefaultFormatter(type, interfaceName, association),
      },
    ];
  });
};

export const normalizeColumns = (
  fields: FieldMeta[],
  rawColumns: unknown,
  primaryKeys: string[],
  titleField: string | undefined,
  expectedScope: string,
  maxInitialColumns: number,
): ColumnConfig[] => {
  const fieldMap = new Map(fields.map((field) => [field.name, field]));
  const savedColumns = Array.isArray(rawColumns) ? rawColumns : [];
  const output: ColumnConfig[] = [];
  const used = new Set<string>();

  for (const rawColumn of savedColumns) {
    if (!isRecord(rawColumn)) continue;
    const savedScope = toNonEmptyString(rawColumn.scope);
    if (savedScope && savedScope !== expectedScope) continue;
    const fieldName = toNonEmptyString(rawColumn.field);
    const field = fieldName ? fieldMap.get(fieldName) : undefined;
    if (!field || used.has(field.name)) continue;
    const formatter = formatterKeys.has(rawColumn.formatter as FormatterKey)
      ? (rawColumn.formatter as FormatterKey)
      : 'auto';
    output.push({
      field: field.name,
      scope: expectedScope,
      title: toNonEmptyString(rawColumn.title),
      width: toPositiveInteger(rawColumn.width, 160, 60, 1000),
      visible: rawColumn.visible !== false,
      formatter,
    });
    used.add(field.name);
  }

  const preferredNames = [...primaryKeys, titleField].filter(
    (name, index, values): name is string => Boolean(name) && values.indexOf(name) === index,
  );
  const orderedFields = [
    ...preferredNames.map((name) => fieldMap.get(name)).filter((field): field is FieldMeta => Boolean(field)),
    ...fields.filter((field) => !preferredNames.includes(field.name)),
  ];
  const hasSavedColumns = output.length > 0;

  for (const field of orderedFields) {
    if (used.has(field.name)) continue;
    output.push({
      field: field.name,
      scope: expectedScope,
      width: 160,
      visible: !hasSavedColumns && output.length < maxInitialColumns,
      formatter: 'auto',
    });
    used.add(field.name);
  }

  return output;
};

export const normalizeSort = (
  value: unknown,
  fields: Map<string, FieldMeta>,
  expectedScope?: string,
): SortConfig[] => {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!isRecord(item)) return [];
    const savedScope = toNonEmptyString(item.scope);
    if (expectedScope && savedScope && savedScope !== expectedScope) return [];
    const field = toNonEmptyString(item.field);
    const dir = item.dir === 'desc' ? 'desc' : 'asc';
    return field && fields.has(field) ? [{ field, dir, ...(expectedScope ? { scope: expectedScope } : {}) }] : [];
  });
};

export const normalizeAntdSort = (
  value: unknown,
  fields: Map<string, FieldMeta>,
  expectedScope: string,
): SortConfig[] => {
  const items = Array.isArray(value) ? value : [value];
  return items
    .flatMap((item) => {
      if (!isRecord(item) || (item.order !== 'ascend' && item.order !== 'descend')) return [];
      const rawField = Array.isArray(item.field) ? item.field.join('.') : item.columnKey ?? item.field;
      const field = toNonEmptyString(rawField);
      if (!field || !fields.has(field)) return [];
      return [{ field, dir: item.order === 'descend' ? 'desc' : 'asc', scope: expectedScope } as SortConfig];
    })
    .slice(0, 1);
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

export const getCollectionString = (collection: CollectionLike, key: string): string | undefined =>
  toNonEmptyString(readProperty(collection, key));
