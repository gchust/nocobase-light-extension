import { mountDetailsBlock } from './DetailsBlock';

const { Alert } = ctx.libs.antd;
ctx.render(<Alert type="info" showIcon message={ctx.t('Loading details')} />);
await mountDetailsBlock();
