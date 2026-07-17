const { Tag } = ctx.libs.antd;
const resolvedRecord = await ctx.getVar('ctx.record');
const record =
  resolvedRecord && typeof resolvedRecord === 'object' && !Array.isArray(resolvedRecord)
    ? (resolvedRecord as Record<string, unknown>)
    : {};
const fieldName = String(ctx.settings?.fieldName || 'status');
const status = String(record?.[fieldName] ?? ctx.settings?.emptyText ?? ctx.t('Unknown'));
const activeValue = String(ctx.settings?.activeValue || 'active');
const warningValue = String(ctx.settings?.warningValue || 'pending');
const color =
  status === activeValue
    ? String(ctx.settings?.activeColor || '#52c41a')
    : status === warningValue
      ? String(ctx.settings?.warningColor || '#faad14')
      : String(ctx.settings?.fallbackColor || '#8c8c8c');

ctx.render(<Tag color={color}>{ctx.t(status)}</Tag>);
