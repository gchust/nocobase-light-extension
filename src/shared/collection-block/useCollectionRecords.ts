import { isRecord, toPositiveInteger } from './collection-utils';
import type {
  CollectionRequestBuilder,
  JsonRecord,
  MultiRecordResourceLike,
  PaginationState,
} from './types';

type UseCollectionRecordsOptions = {
  React: typeof ctx.libs.React;
  resource: MultiRecordResourceLike;
  buildRequest: CollectionRequestBuilder;
  pageSize: number;
  t: (text: string) => string;
};

export const useCollectionRecords = ({
  React,
  resource,
  buildRequest,
  pageSize,
  t,
}: UseCollectionRecordsOptions) => {
  const mountedRef = React.useRef(true);
  const requestRevisionRef = React.useRef(0);
  const paginationRef = React.useRef<PaginationState>({
    current: 1,
    pageSize,
    total: 0,
    totalKnown: false,
  });
  const [pagination, setPagination] = React.useState<PaginationState>(paginationRef.current);
  const [rows, setRows] = React.useState<JsonRecord[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [runtimeError, setRuntimeError] = React.useState<string | null>(null);

  const syncPagination = (nextPagination: PaginationState) => {
    paginationRef.current = nextPagination;
    setPagination(nextPagination);
  };

  const loadRecords = async (nextPage: number, nextPageSize: number) => {
    const requestRevision = requestRevisionRef.current + 1;
    requestRevisionRef.current = requestRevision;
    if (mountedRef.current) {
      setLoading(true);
      setRuntimeError(null);
    }
    if (typeof resource.runAction !== 'function') {
      if (mountedRef.current) {
        setRuntimeError(t('Unable to initialize collection resource'));
        setLoading(false);
      }
      return;
    }

    try {
      const result = await resource.runAction('list', buildRequest(nextPage, nextPageSize));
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

  const refresh = async () => {
    await loadRecords(paginationRef.current.current, paginationRef.current.pageSize);
  };

  React.useEffect(() => {
    mountedRef.current = true;
    loadRecords(1, pageSize);
    return () => {
      mountedRef.current = false;
      requestRevisionRef.current += 1;
    };
  }, []);

  return {
    loadRecords,
    loadRows: loadRecords,
    loading,
    mountedRef,
    pagination,
    paginationRef,
    refresh,
    rows,
    runtimeError,
    syncPagination,
  };
};
