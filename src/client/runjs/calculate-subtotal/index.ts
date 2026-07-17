const resolvedValues = await ctx.getVar('ctx.formValues');
const values =
  resolvedValues && typeof resolvedValues === 'object' && !Array.isArray(resolvedValues)
    ? (resolvedValues as Record<string, unknown>)
    : {};
const quantity = Number(values?.[String(ctx.settings?.quantityField || 'quantity')] || 0);
const unitPrice = Number(values?.[String(ctx.settings?.unitPriceField || 'unitPrice')] || 0);
const precision = Number(ctx.settings?.precision ?? 2);

return Number((quantity * unitPrice).toFixed(precision));
