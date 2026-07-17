import type { FieldMeta } from './types';

type FormFieldProps = {
  disabled?: boolean;
  field: FieldMeta;
};

type CreateFormFieldRendererOptions = {
  React: typeof ctx.libs.React;
  Form: typeof ctx.libs.antd.Form;
  Input: typeof ctx.libs.antd.Input;
  InputNumber: typeof ctx.libs.antd.InputNumber;
  Select: typeof ctx.libs.antd.Select;
  Switch: typeof ctx.libs.antd.Switch;
  DatePicker: typeof ctx.libs.antd.DatePicker;
  TimePicker: typeof ctx.libs.antd.TimePicker;
  t: (text: string) => string;
};

const toTemporalPickerValue = (
  value: unknown,
  field: FieldMeta,
  dayjs: typeof ctx.libs.dayjs,
): unknown => {
  if (value === null || value === undefined || value === '') return null;
  const candidate =
    field.temporalMode === 'time' && typeof value === 'string' && !value.includes('T')
      ? dayjs('1970-01-01T' + value)
      : dayjs(value as string | number | Date);
  return candidate?.isValid?.() ? candidate : null;
};

export const createFormFieldRenderer = (options: CreateFormFieldRendererOptions) => {
  const { React, DatePicker, Input, InputNumber, Select, Switch, TimePicker } = options;
  return (field: FieldMeta, disabled = false) => {
    if (field.formatter === 'boolean') {
      return <Switch aria-label={field.title} disabled={disabled} />;
    }
    if (field.options.length) {
      return (
        <Select
          aria-label={field.title}
          allowClear={!field.required}
          disabled={disabled}
          mode={field.multiple ? 'multiple' : undefined}
          options={field.options}
          optionFilterProp="label"
          showSearch
        />
      );
    }
    if (field.formatter === 'number') {
      return <InputNumber aria-label={field.title} disabled={disabled} style={{ width: '100%' }} />;
    }
    if (field.formatter === 'date') {
      if (field.temporalMode === 'time') {
        return <TimePicker aria-label={field.title} disabled={disabled} format="HH:mm:ss" style={{ width: '100%' }} />;
      }
      return (
        <DatePicker
          aria-label={field.title}
          disabled={disabled}
          format={field.temporalMode === 'date' ? 'YYYY-MM-DD' : 'YYYY-MM-DD HH:mm:ss'}
          showTime={field.temporalMode !== 'date'}
          style={{ width: '100%' }}
        />
      );
    }
    if (field.formatter === 'json') {
      return <Input.TextArea aria-label={field.title} autoSize={{ minRows: 3, maxRows: 8 }} disabled={disabled} />;
    }
    const signature = (field.interfaceName + ' ' + field.type).toLowerCase();
    if (
      signature.includes('textarea') ||
      signature.includes('richtext') ||
      signature.includes('markdown') ||
      field.type === 'text'
    ) {
      return <Input.TextArea aria-label={field.title} autoSize={{ minRows: 2, maxRows: 6 }} disabled={disabled} />;
    }
    return <Input aria-label={field.title} disabled={disabled} />;
  };
};

export const FormField = ({ disabled, field }: FormFieldProps) => {
  const React = ctx.libs.React;
  const { DatePicker, Form, Input, InputNumber, Select, Switch, TimePicker } = ctx.libs.antd;
  const dayjs = ctx.libs.dayjs;
  const renderField = createFormFieldRenderer({
    React,
    DatePicker,
    Form,
    Input,
    InputNumber,
    Select,
    Switch,
    TimePicker,
    t: (text) => ctx.t(text),
  });
  const rules = field.required ? [{ required: true, message: ctx.t('This field is required') }] : undefined;
  const itemProps = {
    label: field.title,
    name: field.name,
    rules,
  };

  if (field.formatter === 'boolean') {
    return (
      <Form.Item {...itemProps} valuePropName="checked">
        {renderField(field, disabled)}
      </Form.Item>
    );
  }
  if (field.options.length) {
    return (
      <Form.Item {...itemProps}>
        {renderField(field, disabled)}
      </Form.Item>
    );
  }
  if (field.formatter === 'number') {
    return (
      <Form.Item {...itemProps}>
        {renderField(field, disabled)}
      </Form.Item>
    );
  }
  if (field.formatter === 'date') {
    return (
      <Form.Item
        {...itemProps}
        getValueProps={(value: unknown) => ({ value: toTemporalPickerValue(value, field, dayjs) })}
      >
        {renderField(field, disabled)}
      </Form.Item>
    );
  }
  if (field.formatter === 'json') {
    return (
      <Form.Item
        {...itemProps}
        getValueProps={(value: unknown) => ({
          value: typeof value === 'string' ? value : value === undefined ? '' : JSON.stringify(value, null, 2),
        })}
      >
        {renderField(field, disabled)}
      </Form.Item>
    );
  }
  const signature = (field.interfaceName + ' ' + field.type).toLowerCase();
  if (signature.includes('textarea') || signature.includes('richtext') || signature.includes('markdown') || field.type === 'text') {
    return (
      <Form.Item {...itemProps}>
        {renderField(field, disabled)}
      </Form.Item>
    );
  }
  return (
    <Form.Item {...itemProps}>
      {renderField(field, disabled)}
    </Form.Item>
  );
};
