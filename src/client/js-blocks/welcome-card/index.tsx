const { Card, Space, Tag, Typography } = ctx.libs.antd;
const dayjs = ctx.libs.dayjs;
const user = ctx.user ?? ctx.auth?.user ?? null;
const displayName = String(user?.nickname ?? user?.username ?? ctx.t('Anonymous'));
const title = ctx.t(String(ctx.settings?.title || 'Welcome'));
const description = ctx.t(
  String(ctx.settings?.description || 'Build reusable UI with light extensions.'),
);
const accentColor = String(ctx.settings?.accentColor || '#1677ff');

ctx.render(
  <Card size="small" style={{ borderTop: `3px solid ${accentColor}` }}>
    <Space direction="vertical" size={4}>
      <Space wrap>
        <Typography.Title level={4} style={{ margin: 0 }}>
          {title}, {displayName}
        </Typography.Title>
        <Tag color={accentColor}>{ctx.t('Light extension')}</Tag>
      </Space>
      <Typography.Text type="secondary">{description}</Typography.Text>
      {ctx.settings?.showTimestamp !== false ? (
        <Typography.Text type="secondary">{dayjs().format('YYYY-MM-DD HH:mm')}</Typography.Text>
      ) : null}
    </Space>
  </Card>,
);
