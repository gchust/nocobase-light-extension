import { mountCollectionTable } from './CollectionTable';

const { Alert } = ctx.libs.antd;
ctx.render(<Alert type="info" showIcon message={ctx.t('Loading table')} />);
await mountCollectionTable();
