import { isRecord, toNonEmptyString } from './table-utils';
import type { ColumnConfig, JsonRecord } from './types';

type RefLike<T> = { current: T };
type CreateColumnHeaderCellOptions = {
  React: typeof ctx.libs.React;
  HolderOutlined: typeof ctx.libs.antdIcons.HolderOutlined;
  Tooltip: typeof ctx.libs.antd.Tooltip;
  beginColumnResize: (
    event: { clientX: number; preventDefault: () => void; stopPropagation: () => void },
    fieldName: string,
  ) => void;
  columnsRef: RefLike<ColumnConfig[]>;
  configurable: boolean;
  dragFieldRef: RefLike<string | null>;
  getColumnTitle: (fieldName: string) => string;
  headerFieldById: Map<string, string>;
  moveColumn: (sourceField: string, targetField: string) => void;
  moveColumnByOffset: (fieldName: string, offset: -1 | 1) => void;
  resizeColumnByKeyboard: (fieldName: string, delta: number) => void;
  t: typeof ctx.t;
  tokenRef: RefLike<{ colorTextQuaternary?: unknown }>;
};

export const createColumnHeaderCell = ({
  React,
  HolderOutlined,
  Tooltip,
  beginColumnResize,
  columnsRef,
  configurable,
  dragFieldRef,
  getColumnTitle,
  headerFieldById,
  moveColumn,
  moveColumnByOffset,
  resizeColumnByKeyboard,
  t,
  tokenRef,
}: CreateColumnHeaderCellOptions) => {
  const ColumnHeaderCell = (props: JsonRecord) => {
    const fieldName = headerFieldById.get(toNonEmptyString(props.id) || '');
    const children = props.children;
    const style = isRecord(props.style) ? props.style : {};
    const paddingLeft =
      typeof style.paddingLeft === 'number' || typeof style.paddingLeft === 'string' ? style.paddingLeft : undefined;
    const rest = { ...props };
    delete rest.children;
    delete rest.style;
    const columnTitle = fieldName ? getColumnTitle(fieldName) : '';
    const dragLabel = t('Drag column') + (columnTitle ? ': ' + columnTitle : '');
    const resizeLabel = t('Resize column') + (columnTitle ? ': ' + columnTitle : '');

    return (
      <th
        {...rest}
        data-column-field={fieldName}
        style={{
          ...style,
          paddingLeft: configurable && fieldName ? 36 : paddingLeft,
          position: 'relative',
        }}
        onDragOver={(dragEvent) => {
          if (!configurable || !fieldName) return;
          dragEvent.preventDefault();
          dragEvent.dataTransfer.dropEffect = 'move';
        }}
        onDrop={(dropEvent) => {
          if (!configurable || !fieldName) return;
          dropEvent.preventDefault();
          dropEvent.stopPropagation();
          const sourceField = dragFieldRef.current || dropEvent.dataTransfer.getData('text/plain');
          dragFieldRef.current = null;
          if (sourceField) moveColumn(sourceField, fieldName);
        }}
      >
        {children as never}
        {configurable && fieldName ? (
          <>
            <Tooltip title={dragLabel}>
              <span
                role="button"
                aria-label={dragLabel}
                data-column-drag-handle={fieldName}
                draggable
                tabIndex={0}
                style={{
                  alignItems: 'center',
                  color: String(tokenRef.current.colorTextQuaternary || '#8c8c8c'),
                  cursor: 'grab',
                  display: 'inline-flex',
                  height: 24,
                  justifyContent: 'center',
                  left: 8,
                  position: 'absolute',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  width: 20,
                  zIndex: 2,
                }}
                onClick={(clickEvent) => clickEvent.stopPropagation()}
                onDragStart={(dragEvent) => {
                  dragFieldRef.current = fieldName;
                  dragEvent.dataTransfer.effectAllowed = 'move';
                  dragEvent.dataTransfer.setData('text/plain', fieldName);
                  dragEvent.stopPropagation();
                }}
                onDragEnd={() => {
                  dragFieldRef.current = null;
                }}
                onKeyDown={(keyEvent) => {
                  keyEvent.stopPropagation();
                  if (keyEvent.key !== 'ArrowLeft' && keyEvent.key !== 'ArrowRight') return;
                  keyEvent.preventDefault();
                  moveColumnByOffset(fieldName, keyEvent.key === 'ArrowLeft' ? -1 : 1);
                }}
              >
                <HolderOutlined />
              </span>
            </Tooltip>
            <Tooltip title={resizeLabel}>
              <span
                role="separator"
                aria-label={resizeLabel}
                aria-orientation="vertical"
                aria-valuemin={60}
                aria-valuemax={1000}
                aria-valuenow={columnsRef.current.find((column) => column.field === fieldName)?.width || 160}
                data-column-resize-handle={fieldName}
                tabIndex={0}
                style={{
                  bottom: 0,
                  cursor: 'col-resize',
                  position: 'absolute',
                  right: -4,
                  top: 0,
                  width: 8,
                  zIndex: 3,
                }}
                onClick={(clickEvent) => clickEvent.stopPropagation()}
                onPointerDown={(pointerEvent) => beginColumnResize(pointerEvent, fieldName)}
                onKeyDown={(keyEvent) => {
                  keyEvent.stopPropagation();
                  if (keyEvent.key !== 'ArrowLeft' && keyEvent.key !== 'ArrowRight') return;
                  keyEvent.preventDefault();
                  resizeColumnByKeyboard(fieldName, keyEvent.key === 'ArrowLeft' ? -10 : 10);
                }}
              />
            </Tooltip>
          </>
        ) : null}
      </th>
    );
  };

  return ColumnHeaderCell;
};
