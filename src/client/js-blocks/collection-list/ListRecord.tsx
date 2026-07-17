import { DisplayValue } from '../../../shared/collection-block/DisplayValue';
import type { FieldMeta, JsonRecord } from '../../../shared/collection-block/types';

export const ListRecord = ({ fields, record }: { fields: FieldMeta[]; record: JsonRecord }) => {
  const { Descriptions } = ctx.libs.antd;
  const items = fields.map((field) => ({
    key: field.name,
    label: field.title || field.name,
    children: <DisplayValue field={field} value={record[field.name]} />,
  }));

  return <Descriptions size="small" column={1} items={items} />;
};
