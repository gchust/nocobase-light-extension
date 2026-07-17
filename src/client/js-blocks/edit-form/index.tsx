import { mountEditForm } from './EditForm';

const { Alert } = ctx.libs.antd;
ctx.render(<Alert type="info" showIcon message={ctx.t('Loading edit form')} />);
await mountEditForm();
