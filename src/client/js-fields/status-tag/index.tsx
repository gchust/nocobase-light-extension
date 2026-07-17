const { Tag } = ctx.libs.antd;
const rawValue = ctx.getValue?.() ?? ctx.value;
const status =
  rawValue == null || String(rawValue).trim() === ''
    ? String(ctx.settings?.emptyText || ctx.t('Unknown'))
    : String(rawValue);
const activeValue = String(ctx.settings?.activeValue || 'active');
const warningValue = String(ctx.settings?.warningValue || 'pending');
const color =
  status === activeValue
    ? String(ctx.settings?.activeColor || '#52c41a')
    : status === warningValue
      ? String(ctx.settings?.warningColor || '#faad14')
      : String(ctx.settings?.fallbackColor || '#8c8c8c');

ctx.render(<Tag color={color}>{ctx.t(status)}</Tag>);
