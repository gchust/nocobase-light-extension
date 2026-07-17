const { Card, Statistic } = ctx.libs.antd;
const resolvedValues = await ctx.getVar('ctx.formValues');
const values =
  resolvedValues && typeof resolvedValues === 'object' && !Array.isArray(resolvedValues)
    ? (resolvedValues as Record<string, unknown>)
    : {};
const quantityField = String(ctx.settings?.quantityField || 'quantity');
const unitPriceField = String(ctx.settings?.unitPriceField || 'unitPrice');
const quantity = Number(values?.[quantityField] || 0);
const unitPrice = Number(values?.[unitPriceField] || 0);

if (ctx.settings?.hideWhenEmpty === true && !quantity && !unitPrice) {
  ctx.render(null);
  return;
}

ctx.render(
  <Card size="small">
    <Statistic
      title={ctx.t('Calculated total')}
      value={quantity * unitPrice}
      precision={Number(ctx.settings?.precision ?? 2)}
      prefix={String(ctx.settings?.currency || 'USD')}
    />
  </Card>,
);
