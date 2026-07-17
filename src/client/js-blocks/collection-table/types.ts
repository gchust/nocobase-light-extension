export type JsonRecord = Record<string, unknown>;
export type FormatterKey = 'auto' | 'text' | 'number' | 'date' | 'boolean' | 'relation' | 'json';
export type ColumnConfig = {
  field: string;
  scope: string;
  title?: string;
  width: number;
  visible: boolean;
  formatter: FormatterKey;
};
export type SortConfig = { field: string; dir: 'asc' | 'desc'; scope?: string };
export type CollectionFieldLike = JsonRecord & {
  name?: string;
  title?: string;
  type?: string;
  interface?: string;
  target?: string;
  hidden?: boolean;
  options?: JsonRecord;
  isAssociationField?: () => boolean;
};
export type CollectionLike = JsonRecord & {
  filterTargetKey?: string | string[];
  titleField?: string;
  options?: JsonRecord;
  getFields?: () => CollectionFieldLike[];
};
export type FieldMeta = {
  name: string;
  title: string;
  type: string;
  interfaceName: string;
  association: boolean;
  defaultFormatter: FormatterKey;
};
export type MultiRecordResourceLike = {
  setDataSourceKey?: (key: string) => MultiRecordResourceLike;
  setResourceName?: (name: string) => MultiRecordResourceLike;
  runAction?: (action: string, options: JsonRecord) => Promise<unknown>;
};
export type PaginationState = {
  current: number;
  pageSize: number;
  total: number;
  totalKnown: boolean;
};
export type PersistState = {
  scope: string;
  flushScheduled: boolean;
  saving: boolean;
  revision: number;
  savedRevision: number;
  patch: JsonRecord;
};
export type TableFlowModel = {
  uid: string;
  setTitle: (title: string) => void;
  flowEngine?: {
    getModel?: (uid: string) => unknown;
  };
  getStepParams: (flowKey: string, stepKey: string) => unknown;
  setStepParams: (flowKey: string, stepKey: string, params: JsonRecord) => void;
  saveStepParams: () => Promise<unknown>;
  __lightExtensionCollectionTablePersistState?: PersistState;
};
export type TableRuntimeContext = {
  flowSettingsEnabled?: unknown;
  dataSourceManager?: {
    getCollection?: (dataSourceKey: string, collectionName: string) => CollectionLike | undefined;
  };
};
export type PersistenceContext = {
  message: { error: (message: string) => void };
  runJsSource?: unknown;
  t: (text: string) => string;
};
