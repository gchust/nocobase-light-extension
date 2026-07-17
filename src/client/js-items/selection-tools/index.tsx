const { Button, Space } = ctx.libs.antd;
const { ReloadOutlined } = ctx.libs.antdIcons;

const inspect = () => {
  const rows = ctx.resource?.getSelectedRows?.() || [];
  if (!rows.length) {
    ctx.message.warning(ctx.t(String(ctx.settings?.noSelectionMessage || 'Please select records')));
    return;
  }
  ctx.message.info(ctx.t('Selected {{count}} rows', { count: rows.length }));
};

const refresh = async () => {
  if (!ctx.resource?.refresh) {
    ctx.message.warning(ctx.t('No resource to refresh'));
    return;
  }
  await ctx.resource.refresh();
  ctx.message.success(ctx.t(String(ctx.settings?.refreshedMessage || 'Resource refreshed')));
};

ctx.render(
  <Space.Compact>
    <Button onClick={inspect}>
      {ctx.t(String(ctx.settings?.inspectLabel || 'Inspect selection'))}
    </Button>
    <Button icon={<ReloadOutlined />} onClick={refresh}>
      {ctx.t(String(ctx.settings?.refreshLabel || 'Refresh'))}
    </Button>
  </Space.Compact>,
);
