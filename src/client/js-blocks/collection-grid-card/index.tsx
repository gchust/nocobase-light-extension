import { mountCollectionGridCard } from './CollectionGridCard';

const { Alert } = ctx.libs.antd;
ctx.render(<Alert type="info" showIcon message={ctx.t('Loading grid card')} />);
await mountCollectionGridCard();
