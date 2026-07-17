import { valueToText } from './table-utils';
import type { ColumnConfig, FieldMeta } from './types';

type CreateTableCellRendererOptions = {
  React: typeof ctx.libs.React;
  Tag: typeof ctx.libs.antd.Tag;
  Typography: typeof ctx.libs.antd.Typography;
  dayjs: typeof ctx.libs.dayjs;
  locale: typeof ctx.locale;
  t: typeof ctx.t;
};

export const createTableCellRenderer = ({
  React,
  Tag,
  Typography,
  dayjs,
  locale,
  t,
}: CreateTableCellRendererOptions) => {
  return (config: ColumnConfig, field: FieldMeta, value: unknown) => {
    const formatter = config.formatter === 'auto' ? field.defaultFormatter : config.formatter;
    if (value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0)) {
      return <Typography.Text type="secondary">-</Typography.Text>;
    }
    if (formatter === 'boolean') {
      const checked =
        value === true || value === 1 || value === '1' || (typeof value === 'string' && value.toLowerCase() === 'true');
      return <Tag color={checked ? 'success' : 'default'}>{checked ? t('Yes') : t('No')}</Tag>;
    }

    let text = valueToText(value);
    if (formatter === 'number') {
      const numberValue = typeof value === 'number' ? value : Number(value);
      text = Number.isFinite(numberValue) ? new Intl.NumberFormat(locale).format(numberValue) : '-';
    } else if (formatter === 'date') {
      const dateValue = value === null || value === undefined ? null : dayjs(value as string | number | Date);
      text = dateValue?.isValid?.() ? dateValue.format('YYYY-MM-DD HH:mm') : '-';
    } else if (formatter === 'json') {
      try {
        text = value === undefined ? '-' : JSON.stringify(value);
      } catch {
        text = valueToText(value);
      }
    }

    return (
      <Typography.Text
        code={formatter === 'json'}
        ellipsis={{ tooltip: text }}
        style={{ display: 'block', maxWidth: '100%' }}
      >
        {text}
      </Typography.Text>
    );
  };
};
