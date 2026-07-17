const { Space, Typography } = ctx.libs.antd;
const resolvedRecord = await ctx.getVar('ctx.record');
const record =
  resolvedRecord && typeof resolvedRecord === 'object' && !Array.isArray(resolvedRecord)
    ? (resolvedRecord as Record<string, unknown>)
    : {};
const primary = record?.[String(ctx.settings?.primaryField || 'title')];
const secondary = record?.[String(ctx.settings?.secondaryField || 'name')];
const parts = [primary, secondary]
  .filter((value) => value != null && String(value).trim() !== '')
  .map(String);
const text = parts.join(String(ctx.settings?.separator || ' · ')) || String(ctx.settings?.emptyText || '-');

ctx.render(
  <Space size={6}>
    <Typography.Text type="secondary">{ctx.t('Summary')}</Typography.Text>
    <Typography.Text ellipsis={{ tooltip: text }}>{text}</Typography.Text>
  </Space>,
);
