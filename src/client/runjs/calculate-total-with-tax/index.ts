const resolvedValues = await ctx.getVar('ctx.formValues');
const values =
  resolvedValues && typeof resolvedValues === 'object' && !Array.isArray(resolvedValues)
    ? (resolvedValues as Record<string, unknown>)
    : {};
const subtotal = Number(values?.[String(ctx.settings?.subtotalField || 'subtotal')] || 0);
const taxRate = Number(values?.[String(ctx.settings?.taxRateField || 'taxRate')] || 0);
const precision = Number(ctx.settings?.precision ?? 2);

return Number((subtotal + subtotal * taxRate).toFixed(precision));
