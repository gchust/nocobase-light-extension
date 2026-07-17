import { mountCollectionList } from './CollectionList';

const { Alert } = ctx.libs.antd;
ctx.render(<Alert type="info" showIcon message={ctx.t('Loading list')} />);
await mountCollectionList();
