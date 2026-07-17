const { Alert, Card, Empty, List, Typography } = ctx.libs.antd;
const collectionName = String(ctx.settings?.collectionName || 'users');
const displayField = String(ctx.settings?.displayField || 'username');
const pageSize = Number(ctx.settings?.pageSize || 5);
const toRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

try {
  ctx.initResource('MultiRecordResource');
  const resource = ctx.resource;
  if (!resource.setResourceName || !resource.runAction) {
    throw new Error(ctx.t('Unable to initialize resource'));
  }
  resource.setResourceName(collectionName);
  const result = await resource.runAction('list', {
    method: 'get',
    params: {
      pageSize,
      sort: ['-createdAt'],
    },
  });
  const resultData = toRecord(result).data;
  const rows = Array.isArray(resultData) ? resultData : [];

  ctx.render(
    <Card size="small" title={ctx.t(String(ctx.settings?.title || 'Recent records'))}>
      {rows.length ? (
        <List
          size="small"
          dataSource={rows}
          renderItem={(row) => {
            const record = toRecord(row);
            return (
              <List.Item>
                <Typography.Text>
                  {String(record[displayField] ?? record.name ?? record.id ?? '-')}
                </Typography.Text>
              </List.Item>
            );
          }}
        />
      ) : (
        <Empty description={ctx.t(String(ctx.settings?.emptyText || 'No data'))} />
      )}
    </Card>,
  );
} catch (error) {
  const errorMessage = error instanceof Error ? error.message : String(error);
  ctx.render(
    <Alert
      type="error"
      showIcon
      message={ctx.t('Failed to load data')}
      description={errorMessage}
    />,
  );
}
