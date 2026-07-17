import { toPositiveInteger } from './table-utils';
import type { ColumnConfig, JsonRecord } from './types';

type RefLike<T> = { current: T };
type ColumnResizeStartEvent = {
  clientX: number;
  preventDefault: () => void;
  stopPropagation: () => void;
};
type CreateColumnInteractionsOptions = {
  columnsRef: RefLike<ColumnConfig[]>;
  configurable: boolean;
  mountedRef: RefLike<boolean>;
  resizeCleanupRef: RefLike<(() => void) | null>;
  scheduleSettingsPatch: (patch: JsonRecord) => void;
  syncColumns: (columns: ColumnConfig[]) => void;
};

export const createColumnInteractions = ({
  columnsRef,
  configurable,
  mountedRef,
  resizeCleanupRef,
  scheduleSettingsPatch,
  syncColumns,
}: CreateColumnInteractionsOptions) => {
  const moveColumn = (sourceField: string, targetField: string) => {
    if (!configurable || sourceField === targetField) return;
    const currentColumns = columnsRef.current;
    const sourceIndex = currentColumns.findIndex((column) => column.field === sourceField);
    const targetIndex = currentColumns.findIndex((column) => column.field === targetField);
    if (sourceIndex < 0 || targetIndex < 0) return;
    const nextColumns = [...currentColumns];
    const [movedColumn] = nextColumns.splice(sourceIndex, 1);
    if (!movedColumn) return;
    nextColumns.splice(targetIndex, 0, movedColumn);
    syncColumns(nextColumns);
    scheduleSettingsPatch({ columns: nextColumns });
  };

  const moveColumnByOffset = (fieldName: string, offset: -1 | 1) => {
    const visibleColumns = columnsRef.current.filter((column) => column.visible);
    const sourceIndex = visibleColumns.findIndex((column) => column.field === fieldName);
    const target = visibleColumns[sourceIndex + offset];
    if (sourceIndex < 0 || !target) return;
    moveColumn(fieldName, target.field);
  };

  const resizeColumnByKeyboard = (fieldName: string, delta: number) => {
    const nextColumns = columnsRef.current.map((column) =>
      column.field === fieldName
        ? { ...column, width: toPositiveInteger(column.width + delta, column.width, 60, 1000) }
        : column,
    );
    syncColumns(nextColumns);
    scheduleSettingsPatch({ columns: nextColumns });
  };

  const beginColumnResize = (event: ColumnResizeStartEvent, fieldName: string) => {
    if (!configurable) return;
    const currentColumn = columnsRef.current.find((column) => column.field === fieldName);
    if (!currentColumn) return;
    event.preventDefault();
    event.stopPropagation();
    resizeCleanupRef.current?.();

    const startX = event.clientX;
    const startWidth = currentColumn.width;
    const previousCursor = document.body.style.cursor;
    const previousUserSelect = document.body.style.userSelect;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    let nextWidth = startWidth;
    let animationFrame: number | null = null;

    const applyWidth = () => {
      animationFrame = null;
      const nextColumns = columnsRef.current.map((column) =>
        column.field === fieldName ? { ...column, width: nextWidth } : column,
      );
      syncColumns(nextColumns);
    };
    const restoreBodyStyle = () => {
      document.body.style.cursor = previousCursor;
      document.body.style.userSelect = previousUserSelect;
    };
    const onPointerMove = (moveEvent: PointerEvent) => {
      nextWidth = toPositiveInteger(startWidth + moveEvent.clientX - startX, startWidth, 60, 1000);
      if (animationFrame === null) animationFrame = window.requestAnimationFrame(applyWidth);
    };
    const removeListeners = () => {
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerup', finishResize);
      document.removeEventListener('pointercancel', cancelResize);
      if (animationFrame !== null) {
        window.cancelAnimationFrame(animationFrame);
        animationFrame = null;
      }
      restoreBodyStyle();
    };
    const finishResize = () => {
      removeListeners();
      applyWidth();
      resizeCleanupRef.current = null;
      scheduleSettingsPatch({ columns: columnsRef.current });
    };
    const cancelResize = () => {
      removeListeners();
      resizeCleanupRef.current = null;
      if (!mountedRef.current) return;
      const restoredColumns = columnsRef.current.map((column) =>
        column.field === fieldName ? { ...column, width: startWidth } : column,
      );
      syncColumns(restoredColumns);
    };

    document.addEventListener('pointermove', onPointerMove);
    document.addEventListener('pointerup', finishResize);
    document.addEventListener('pointercancel', cancelResize);
    resizeCleanupRef.current = cancelResize;
  };

  return { beginColumnResize, moveColumn, moveColumnByOffset, resizeColumnByKeyboard };
};
