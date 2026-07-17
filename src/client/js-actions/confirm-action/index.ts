const { Modal } = ctx.libs.antd;
const confirmed = await new Promise<boolean>((resolve) => {
  Modal.confirm({
    title: ctx.t(String(ctx.settings?.title || 'Confirm action')),
    content: ctx.t(String(ctx.settings?.content || 'Continue with this action?')),
    okText: ctx.t(String(ctx.settings?.confirmText || 'Continue')),
    cancelText: ctx.t(String(ctx.settings?.cancelText || 'Cancel')),
    onOk: () => resolve(true),
    onCancel: () => resolve(false),
  });
});

if (!confirmed) {
  return;
}

ctx.message.success(ctx.t(String(ctx.settings?.successMessage || 'Action confirmed')));
