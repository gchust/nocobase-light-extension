import { isRecord, valueToText } from './collection-utils';
import type { FieldConfig, FieldMeta } from './types';

type DisplayValueProps = {
  field: FieldMeta;
  value: unknown;
};

type CreateDisplayValueRendererOptions = {
  React: typeof ctx.libs.React;
  Tag: typeof ctx.libs.antd.Tag;
  Typography: typeof ctx.libs.antd.Typography;
  dayjs: typeof ctx.libs.dayjs;
  locale: string;
  t: (text: string) => string;
};

export const createDisplayValueRenderer = ({
  React,
  Tag,
  Typography,
  dayjs,
  locale,
  t,
}: CreateDisplayValueRendererOptions) => (_config: FieldConfig, field: FieldMeta, value: unknown) => {
  if (value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0)) {
    return <Typography.Text type="secondary">-</Typography.Text>;
  }
  const optionValueToText = (candidate: unknown): string => {
    const option = field.options.find(
      (item) => Object.is(item.value, candidate) || String(item.value) === String(candidate),
    );
    return option?.label || valueToText(candidate);
  };
  const relationValueToText = (candidate: unknown): string => {
    if (isRecord(candidate) && field.targetTitleField && candidate[field.targetTitleField] !== undefined) {
      return valueToText(candidate[field.targetTitleField]);
    }
    return valueToText(candidate);
  };
  const optionText = field.options.length
    ? (Array.isArray(value) ? value : [value]).map(optionValueToText).join(', ')
    : undefined;
  const relationText = field.association
    ? (Array.isArray(value) ? value : [value]).map(relationValueToText).join(', ')
    : undefined;
  if (field.formatter === 'boolean') {
    const checked =
      value === true || value === 1 || value === '1' || (typeof value === 'string' && value.toLowerCase() === 'true');
    return <Tag color={checked ? 'success' : 'default'}>{optionText || (checked ? t('Yes') : t('No'))}</Tag>;
  }

  let text = optionText || relationText || valueToText(value);
  if (!optionText && !relationText && field.formatter === 'number') {
    const numberValue = typeof value === 'number' ? value : Number(value);
    text = Number.isFinite(numberValue) ? new Intl.NumberFormat(locale).format(numberValue) : '-';
  } else if (!optionText && !relationText && field.formatter === 'date') {
    if (field.temporalMode === 'time' && typeof value === 'string') {
      text = value;
    } else {
      const dateValue = dayjs(value as string | number | Date);
      const format =
        field.temporalMode === 'date'
          ? 'YYYY-MM-DD'
          : field.temporalMode === 'datetimeNoTz'
            ? 'YYYY-MM-DD HH:mm:ss'
            : field.temporalMode === 'time'
              ? 'HH:mm:ss'
              : 'YYYY-MM-DD HH:mm';
      text = dateValue?.isValid?.() ? dateValue.format(format) : '-';
    }
  } else if (!optionText && !relationText && field.formatter === 'json') {
    try {
      text = JSON.stringify(value);
    } catch {
      text = isRecord(value) ? valueToText(value) : String(value);
    }
  }

  return (
    <Typography.Text
      code={field.formatter === 'json'}
      ellipsis={{ tooltip: text }}
      style={{ display: 'block', maxWidth: '100%' }}
    >
      {text}
    </Typography.Text>
  );
};

export const DisplayValue = ({ field, value }: DisplayValueProps) => {
  const React = ctx.libs.React;
  const renderValue = createDisplayValueRenderer({
    React,
    Tag: ctx.libs.antd.Tag,
    Typography: ctx.libs.antd.Typography,
    dayjs: ctx.libs.dayjs,
    locale: ctx.locale,
    t: (text) => ctx.t(text),
  });
  return renderValue({ field: field.name, scope: '', visible: true }, field, value);
};
