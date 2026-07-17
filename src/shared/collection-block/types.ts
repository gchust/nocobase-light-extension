export type JsonRecord = Record<string, unknown>;
export type PrimitiveOptionValue = string | number | boolean;
export type FormatterKey = 'text' | 'number' | 'date' | 'boolean' | 'relation' | 'json';
export type SortDirection = 'asc' | 'desc';
export type TemporalMode = 'date' | 'datetime' | 'datetimeNoTz' | 'time';

export type CollectionFieldLike = JsonRecord & {
  name?: string;
  title?: string;
  type?: string;
  interface?: string;
  target?: string;
  hidden?: boolean;
  primaryKey?: boolean;
  autoIncrement?: boolean;
  allowNull?: boolean;
  readonly?: boolean;
  inputable?: boolean;
  defaultValue?: unknown;
  targetCollectionTitleFieldName?: string;
  options?: JsonRecord;
  isAssociationField?: () => boolean;
};

export type CollectionLike = JsonRecord & {
  filterTargetKey?: string | string[];
  titleField?: string;
  options?: JsonRecord;
  getFields?: () => CollectionFieldLike[];
  getFilterByTK?: (record: JsonRecord) => unknown;
};

export type SelectOption = {
  label: string;
  value: PrimitiveOptionValue;
};

export type FieldMeta = {
  name: string;
  title: string;
  type: string;
  interfaceName: string;
  association: boolean;
  primaryKey: boolean;
  autoIncrement: boolean;
  readOnly: boolean;
  required: boolean;
  multiple: boolean;
  formatter: FormatterKey;
  temporalMode?: TemporalMode;
  defaultValue?: unknown;
  targetTitleField?: string;
  options: SelectOption[];
};

export type FieldConfig = {
  field: string;
  scope: string;
  title?: string;
  visible: boolean;
};

export type CollectionRequest = {
  method: 'get';
  params: JsonRecord;
};

export type ResourceLike = {
  setDataSourceKey?: (key: string) => ResourceLike;
  setResourceName?: (name: string) => ResourceLike;
  runAction?: (action: string, options: JsonRecord) => Promise<unknown>;
};

export type MultiRecordResourceLike = ResourceLike;

export type PaginationState = {
  current: number;
  pageSize: number;
  total: number;
  totalKnown: boolean;
};

export type CollectionRequestBuilder = (page: number, pageSize: number) => CollectionRequest;

export type PersistState = {
  scope: string;
  flushScheduled: boolean;
  saving: boolean;
  revision: number;
  savedRevision: number;
  patch: JsonRecord;
};

export type CollectionBlockFlowModel = {
  uid: string;
  setTitle: (title: string) => void;
  flowEngine?: {
    getModel?: (uid: string) => unknown;
  };
  getStepParams: (flowKey: string, stepKey: string) => unknown;
  setStepParams: (flowKey: string, stepKey: string, params: JsonRecord) => void;
  saveStepParams: () => Promise<unknown>;
  __lightExtensionCollectionBlockPersistStates?: Record<string, PersistState>;
};

export type FlowModelLike = CollectionBlockFlowModel;

export type PersistenceContext = {
  message: { error: (message: string) => void };
  runJsSource?: unknown;
  t: (text: string) => string;
};
