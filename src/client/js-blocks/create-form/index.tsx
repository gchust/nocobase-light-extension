import { mountCreateForm } from './CreateForm';

const { Alert } = ctx.libs.antd;
ctx.render(<Alert type="info" showIcon message={ctx.t('Loading add form')} />);
await mountCreateForm();
