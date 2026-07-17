import { isRecord, toPositiveInteger } from './table-utils';
import type {
  ColumnConfig,
  FieldMeta,
  JsonRecord,
  MultiRecordResourceLike,
  PaginationState,
  SortConfig,
} from './types';

type UseCollectionTableDataOptions = {
  React: typeof ctx.libs.React;
  fieldMap: Map<string, FieldMeta>;
  initialColumns: ColumnConfig[];
  initialSort: SortConfig[];
  pageSize: number;
  primaryKeys: string[];
  resource: MultiRecordResourceLike;
  t: typeof ctx.t;
};

export const useCollectionTableData = ({
  React,
  fieldMap,
  initialColumns,
  initialSort,
  pageSize,
  primaryKeys,
  resource,
  t,
}: UseCollectionTableDataOptions) => {
  const mountedRef = React.useRef(true);
  const requestRevisionRef = React.useRef(0);
  const paginationRef = React.useRef<PaginationState>({
    current: 1,
    pageSize,
    total: 0,
    totalKnown: false,
  });
  const [pagination, setPagination] = React.useState<PaginationState>({
    current: 1,
    pageSize,
    total: 0,
    totalKnown: false,
  });
  const [rows, setRows] = React.useState<JsonRecord[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [runtimeError, setRuntimeError] = React.useState<string | null>(null);

  const syncPagination = (nextPagination: PaginationState) => {
    paginationRef.current = nextPagination;
    setPagination(nextPagination);
  };

  const loadRows = async (
    nextPage: number,
    nextPageSize: number,
    nextSort: SortConfig[],
    nextColumns: ColumnConfig[],
  ) => {
    const requestRevision = requestRevisionRef.current + 1;
    requestRevisionRef.current = requestRevision;
    if (mountedRef.current) {
      setLoading(true);
      setRuntimeError(null);
    }

    const visibleFields = nextColumns
      .filter((column) => column.visible)
      .map((column) => fieldMap.get(column.field))
      .filter((field): field is FieldMeta => Boolean(field));
    const scalarFields = Array.from(
      new Set([...primaryKeys, ...visibleFields.filter((field) => !field.association).map((field) => field.name)]),
    );
    const appends = visibleFields.filter((field) => field.association).map((field) => field.name);
    const requestSort = nextSort.map((item) => (item.dir === 'desc' ? '-' + item.field : item.field));
    const requestParams: JsonRecord = {
      page: nextPage,
      pageSize: nextPageSize,
      fields: scalarFields,
    };
    if (appends.length) requestParams.appends = appends;
    if (requestSort.length) requestParams.sort = requestSort;

    if (typeof resource.runAction !== 'function') {
      if (mountedRef.current) {
        setRuntimeError(t('Unable to initialize collection resource'));
        setLoading(false);
      }
      return;
    }

    try {
      const result = await resource.runAction('list', { method: 'get', params: requestParams });
      if (!mountedRef.current || requestRevisionRef.current !== requestRevision) return;
      const resultRecord = isRecord(result) ? result : {};
      const nextRows = Array.isArray(resultRecord.data) ? resultRecord.data.filter(isRecord) : [];
      const meta = isRecord(resultRecord.meta) ? resultRecord.meta : {};
      const currentPage = toPositiveInteger(meta.page, nextPage, 1, Number.MAX_SAFE_INTEGER);
      const countValue = Number(meta.count);
      const hasCount = Number.isFinite(countValue) && countValue >= 0;
      const totalPageValue = Number(meta.totalPage);
      const hasTotalPage = Number.isFinite(totalPageValue) && totalPageValue >= 1;
      const hasNext = meta.hasNext === true;
      const totalPage = hasTotalPage
        ? toPositiveInteger(totalPageValue, currentPage, 1, Number.MAX_SAFE_INTEGER)
        : currentPage;
      const inferredTotal = hasTotalPage
        ? Math.max(
            nextRows.length,
            (totalPage - 1) * nextPageSize + (currentPage === totalPage ? nextRows.length : nextPageSize),
          )
        : (currentPage - 1) * nextPageSize + nextRows.length + (hasNext ? 1 : 0);
      const total = hasCount ? Math.round(countValue) : inferredTotal;

      setRows(nextRows);
      syncPagination({
        current: currentPage,
        pageSize: nextPageSize,
        total,
        totalKnown: hasCount,
      });
    } catch (error) {
      if (!mountedRef.current || requestRevisionRef.current !== requestRevision) return;
      setRuntimeError(error instanceof Error ? error.message : String(error));
    } finally {
      if (mountedRef.current && requestRevisionRef.current === requestRevision) setLoading(false);
    }
  };

  React.useEffect(() => {
    mountedRef.current = true;
    loadRows(1, pageSize, initialSort, initialColumns);
    return () => {
      mountedRef.current = false;
      requestRevisionRef.current += 1;
    };
  }, []);

  return { loadRows, loading, mountedRef, pagination, paginationRef, rows, runtimeError, syncPagination };
};
