const resource = ctx.resource;

if (!resource?.refresh) {
  ctx.message.warning(ctx.t(String(ctx.settings?.unavailableMessage || 'No resource to refresh')));
  return;
}

await resource.refresh();
if (ctx.settings?.notifySuccess !== false) {
  ctx.message.success(ctx.t(String(ctx.settings?.successMessage || 'Resource refreshed')));
}
