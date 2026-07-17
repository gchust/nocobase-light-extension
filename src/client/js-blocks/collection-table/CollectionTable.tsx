import { createColumnHeaderCell } from './ColumnHeaderCell';
import { createColumnInteractions } from './column-interactions';
import { createTableSettingsPersistence } from './persistence';
import { createTableCellRenderer } from './TableCell';
import { useCollectionTableData } from './useCollectionTableData';
import {
  getCollectionString,
  getFieldMetas,
  isRecord,
  normalizeAntdSort,
  normalizeColumns,
  normalizeSort,
  readProperty,
  sameJson,
  toNonEmptyString,
  toPositiveInteger,
} from './table-utils';
import type {
  ColumnConfig,
  FormatterKey,
  JsonRecord,
  MultiRecordResourceLike,
  SortConfig,
  TableFlowModel,
  TableRuntimeContext,
} from './types';

async function runCollectionTable() {
  const React = ctx.libs.React;
  const {
    Alert,
    Button,
    Checkbox,
    Popover,
    Select,
    Space,
    Table,
    Tag,
    theme,
    Tooltip,
    Typography,
  } = ctx.libs.antd;
  const { HolderOutlined, ReloadOutlined, SettingOutlined } = ctx.libs.antdIcons;
  const dayjs = ctx.libs.dayjs;
  const settings = ctx.settings;
  const dataSourceKey = toNonEmptyString(settings.dataSourceKey) || 'main';
  const collectionName = toNonEmptyString(settings.collectionName);
  const tableDataScope = dataSourceKey + ':' + (collectionName || '');
  const runtimeContext = ctx as unknown as TableRuntimeContext;
  const configurable = Boolean(runtimeContext.flowSettingsEnabled);
  const pageSize = toPositiveInteger(settings.pageSize, 20, 5, 200);
  const tableHeight = toPositiveInteger(settings.height, 480, 240, 1200);
  const maxInitialColumns = toPositiveInteger(settings.maxInitialColumns, 8, 1, 20);
  const flowModel = ctx.model as unknown as TableFlowModel;
  flowModel.setTitle(collectionName ? ctx.t('JS Table') + ': ' + collectionName : ctx.t('JS Table'));
  const scheduleSettingsPatch = createTableSettingsPersistence({ configurable, ctx, flowModel, settings });
  const renderCellValue = createTableCellRenderer({
    React,
    Tag,
    Typography,
    dayjs,
    locale: ctx.locale,
    t: (text) => ctx.t(text),
  });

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

  const dataSourceManager = runtimeContext.dataSourceManager;
  const collection = dataSourceManager?.getCollection?.(dataSourceKey, collectionName);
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

  const fields = getFieldMetas(collection, (text) => ctx.t(text));
  if (!fields.length) {
    ctx.render(<Alert type="warning" showIcon message={ctx.t('No fields are available for this collection')} />);
    return;
  }

  const primaryKeyValue = readProperty(collection, 'filterTargetKey');
  const primaryKeys = (Array.isArray(primaryKeyValue) ? primaryKeyValue : [primaryKeyValue]).flatMap((value) => {
    const key = toNonEmptyString(value);
    return key ? [key] : [];
  });
  if (!primaryKeys.length) primaryKeys.push('id');
  const titleField = getCollectionString(collection, 'titleField');
  const fieldMap = new Map(fields.map((field) => [field.name, field]));
  const headerIdPrefix = 'light-extension-table-' + flowModel.uid.replace(/[^A-Za-z0-9_-]/g, '-');
  const headerIdByField = new Map(fields.map((field, index) => [field.name, headerIdPrefix + '-' + index]));
  const headerFieldById = new Map(Array.from(headerIdByField, ([fieldName, id]) => [id, fieldName]));
  const initialColumns = normalizeColumns(
    fields,
    settings.columns,
    primaryKeys,
    titleField,
    tableDataScope,
    maxInitialColumns,
  );
  const initialSort = normalizeSort(settings.sort, fieldMap, tableDataScope);
  const resource = ctx.makeResource('MultiRecordResource') as unknown as MultiRecordResourceLike;
  resource.setDataSourceKey?.(dataSourceKey);
  resource.setResourceName?.(collectionName);

  const formatterOptions = [
    { label: ctx.t('Automatic'), value: 'auto' },
    { label: ctx.t('Text'), value: 'text' },
    { label: ctx.t('Number'), value: 'number' },
    { label: ctx.t('Date and time'), value: 'date' },
    { label: ctx.t('Boolean'), value: 'boolean' },
    { label: ctx.t('Relation'), value: 'relation' },
    { label: ctx.t('JSON'), value: 'json' },
  ];
  const getColumnTitle = (column: ColumnConfig): string =>
    column.title || fieldMap.get(column.field)?.title || column.field;
  const tableTitle = toNonEmptyString(settings.title);

  const CollectionTable = () => {
    const { token } = theme.useToken();
    const tokenRef = React.useRef(token);
    tokenRef.current = token;
    const resizeCleanupRef = React.useRef<(() => void) | null>(null);
    const dragFieldRef = React.useRef<string | null>(null);
    const columnsRef = React.useRef<ColumnConfig[]>(initialColumns);
    const sortRef = React.useRef<SortConfig[]>(initialSort);
    const [columns, setColumns] = React.useState<ColumnConfig[]>(initialColumns);
    const [sort, setSort] = React.useState<SortConfig[]>(initialSort);

    const syncColumns = (nextColumns: ColumnConfig[]) => {
      columnsRef.current = nextColumns;
      setColumns(nextColumns);
    };
    const syncSort = (nextSort: SortConfig[]) => {
      sortRef.current = nextSort;
      setSort(nextSort);
    };
    const {
      loadRows,
      loading,
      mountedRef,
      pagination,
      paginationRef,
      rows,
      runtimeError,
      syncPagination,
    } = useCollectionTableData({
      React,
      fieldMap,
      initialColumns,
      initialSort,
      pageSize,
      primaryKeys,
      resource,
      t: (text) => ctx.t(text),
    });

    const { beginColumnResize, moveColumn, moveColumnByOffset, resizeColumnByKeyboard } = React.useMemo(
      () =>
        createColumnInteractions({
          columnsRef,
          configurable,
          mountedRef,
          resizeCleanupRef,
          scheduleSettingsPatch,
          syncColumns,
        }),
      [],
    );
    const HeaderCell = React.useMemo(
      () =>
        createColumnHeaderCell({
          React,
          HolderOutlined,
          Tooltip,
          beginColumnResize,
          columnsRef,
          configurable,
          dragFieldRef,
          getColumnTitle: (fieldName) =>
            getColumnTitle({
              field: fieldName,
              scope: tableDataScope,
              width: 160,
              visible: true,
              formatter: 'auto',
            }),
          headerFieldById,
          moveColumn,
          moveColumnByOffset,
          resizeColumnByKeyboard,
          t: (text) => ctx.t(text),
          tokenRef,
        }),
      [],
    );

    React.useEffect(
      () => () => {
        resizeCleanupRef.current?.();
        resizeCleanupRef.current = null;
      },
      [],
    );

    const toggleColumn = (fieldName: string, visible: boolean) => {
      if (!visible && columnsRef.current.filter((column) => column.visible).length <= 1) {
        ctx.message.warning(ctx.t('Keep at least one visible column'));
        return;
      }
      const nextColumns = columnsRef.current.map((column) =>
        column.field === fieldName ? { ...column, visible } : column,
      );
      const hidesSortedColumn = !visible && sortRef.current.some((item) => item.field === fieldName);
      const nextSort = hidesSortedColumn ? [] : sortRef.current;
      syncColumns(nextColumns);
      if (hidesSortedColumn) syncSort(nextSort);
      scheduleSettingsPatch({ columns: nextColumns, ...(hidesSortedColumn ? { sort: nextSort } : {}) });
      if (visible || hidesSortedColumn) {
        loadRows(paginationRef.current.current, paginationRef.current.pageSize, nextSort, nextColumns);
      }
    };

    const changeFormatter = (fieldName: string, formatter: FormatterKey) => {
      const nextColumns = columnsRef.current.map((column) =>
        column.field === fieldName ? { ...column, formatter } : column,
      );
      syncColumns(nextColumns);
      scheduleSettingsPatch({ columns: nextColumns });
    };

    const handleTableChange = (paginationValue: unknown, _filters: unknown, sorterValue: unknown) => {
      const paginationRecord = isRecord(paginationValue) ? paginationValue : {};
      const nextPageSize = toPositiveInteger(
        paginationRecord.pageSize,
        paginationRef.current.pageSize,
        5,
        200,
      );
      const nextSort = normalizeAntdSort(sorterValue, fieldMap, tableDataScope);
      const sortChanged = !sameJson(sortRef.current, nextSort);
      const nextPage = sortChanged
        ? 1
        : toPositiveInteger(paginationRecord.current, paginationRef.current.current, 1, Number.MAX_SAFE_INTEGER);
      const patch: JsonRecord = {};
      if (sortChanged) patch.sort = nextSort;
      if (nextPageSize !== paginationRef.current.pageSize) patch.pageSize = nextPageSize;
      if (Object.keys(patch).length) scheduleSettingsPatch(patch);

      syncSort(nextSort);
      syncPagination({
        current: nextPage,
        pageSize: nextPageSize,
        total: paginationRef.current.total,
        totalKnown: paginationRef.current.totalKnown,
      });
      loadRows(nextPage, nextPageSize, nextSort, columnsRef.current);
    };

    const refreshTable = () => {
      loadRows(
        paginationRef.current.current,
        paginationRef.current.pageSize,
        sortRef.current,
        columnsRef.current,
      );
    };

    const antdColumns = columns
      .filter((column) => column.visible)
      .flatMap((column) => {
        const field = fieldMap.get(column.field);
        if (!field) return [];
        const effectiveFormatter = column.formatter === 'auto' ? field.defaultFormatter : column.formatter;
        const activeSort = sort.find((item) => item.field === column.field);
        const align: 'left' | 'right' = effectiveFormatter === 'number' ? 'right' : 'left';
        const sortOrder: 'ascend' | 'descend' | null = activeSort
          ? activeSort.dir === 'desc'
            ? 'descend'
            : 'ascend'
          : null;
        return [
          {
            title: getColumnTitle(column),
            dataIndex: column.field,
            key: column.field,
            width: column.width,
            align,
            ellipsis: true,
            sorter: !field.association,
            sortOrder,
            render: (value: unknown) => renderCellValue(column, field, value),
            ...(configurable
              ? {
                  onHeaderCell: () => ({
                    id: headerIdByField.get(column.field),
                  }),
                }
              : {}),
          },
        ];
      });

    const getRowKey = (record: JsonRecord): string => {
      const parts = primaryKeys.flatMap((key) => {
        const value = record[key];
        return value === undefined || value === null || value === '' ? [] : [String(value)];
      });
      if (parts.length) return parts.join('|');
      try {
        return JSON.stringify(record);
      } catch {
        return Object.keys(record)
          .sort()
          .map((key) => key + ':' + String(record[key]))
          .join('|');
      }
    };

    const columnChooser = (
      <div style={{ maxHeight: 360, minWidth: 360, overflow: 'auto', padding: 4 }}>
        <Space direction="vertical" size={8} style={{ width: '100%' }}>
          {columns.map((column) => (
            <div
              key={column.field}
              style={{
                alignItems: 'center',
                display: 'grid',
                gap: 8,
                gridTemplateColumns: 'minmax(180px, 1fr) 120px',
              }}
            >
              <Checkbox
                checked={column.visible}
                onChange={(event) => toggleColumn(column.field, event.target.checked)}
              >
                <Typography.Text title={column.field}>{getColumnTitle(column)}</Typography.Text>
              </Checkbox>
              <Select
                aria-label={ctx.t('Column format') + ': ' + getColumnTitle(column)}
                size="small"
                options={formatterOptions}
                value={column.formatter}
                onChange={(value) => changeFormatter(column.field, value as FormatterKey)}
              />
            </div>
          ))}
        </Space>
      </div>
    );

    const totalColumnWidth = antdColumns.reduce(
      (total: number, column: JsonRecord) => total + toPositiveInteger(column.width, 160, 60, 1000),
      0,
    );

    return (
      <div>
        <Space
          wrap
          style={{
            display: 'flex',
            justifyContent: tableTitle ? 'space-between' : 'flex-end',
            marginBottom: token.marginSM,
          }}
        >
          {tableTitle ? (
            <Typography.Title level={5} style={{ margin: 0 }}>
              {ctx.t(tableTitle)}
            </Typography.Title>
          ) : null}
          <Space>
            {configurable && settings.showColumnManager !== false ? (
              <Popover content={columnChooser} placement="bottomRight" trigger="click">
                <Button icon={<SettingOutlined />}>
                  {ctx.t('Columns')}
                </Button>
              </Popover>
            ) : null}
            <Button icon={<ReloadOutlined />} loading={loading} onClick={refreshTable}>
              {ctx.t('Refresh')}
            </Button>
          </Space>
        </Space>
        {runtimeError ? (
          <Alert
            closable
            type="error"
            showIcon
            message={ctx.t('Failed to load data')}
            description={runtimeError}
            style={{ marginBottom: token.marginSM }}
          />
        ) : null}
        <Table
          components={configurable ? { header: { cell: HeaderCell } } : undefined}
          columns={antdColumns}
          dataSource={rows}
          loading={loading}
          locale={{ emptyText: ctx.t(String(settings.emptyText || 'No data')) }}
          onChange={handleTableChange}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            pageSizeOptions: [10, 20, 50, 100],
            showSizeChanger: true,
            ...(pagination.totalKnown
              ? {
                  showTotal: (total: number) => ctx.t('Total') + ' ' + total + ' ' + ctx.t('items'),
                }
              : {}),
          }}
          rowKey={getRowKey}
          scroll={{ x: Math.max(800, totalColumnWidth), y: tableHeight }}
          showSorterTooltip={{ target: 'sorter-icon' }}
          size="middle"
          tableLayout="fixed"
        />
      </div>
    );
  };

  ctx.render(<CollectionTable />);
}

export async function mountCollectionTable() {
  try {
    await runCollectionTable();
  } catch (error) {
    const { Alert } = ctx.libs.antd;
    const message = error instanceof Error ? error.message : String(error);
    ctx.render(<Alert type="error" showIcon message={ctx.t('Failed to initialize table')} description={message} />);
  }
}
