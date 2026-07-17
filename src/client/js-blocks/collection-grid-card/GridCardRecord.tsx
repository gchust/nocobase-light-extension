import { DisplayValue } from '../../../shared/collection-block/DisplayValue';
import type { FieldMeta, JsonRecord } from '../../../shared/collection-block/types';

export const GridCardRecord = ({
  fields,
  record,
  titleField,
}: {
  fields: FieldMeta[];
  record: JsonRecord;
  titleField?: string;
}) => {
  const { Card, Descriptions } = ctx.libs.antd;
  const titleItem = titleField ? fields.find((field) => field.name === titleField) : undefined;
  const detailFields = titleItem ? fields.filter((field) => field.name !== titleField) : fields;
  const title = titleItem ? <DisplayValue field={titleItem} value={record[titleItem.name]} /> : undefined;
  const items = detailFields.map((field) => ({
    key: field.name,
    label: field.title || field.name,
    children: <DisplayValue field={field} value={record[field.name]} />,
  }));

  return (
    <Card size="small" title={title} style={{ height: '100%', width: '100%' }}>
      {items.length ? <Descriptions size="small" column={1} items={items} /> : null}
    </Card>
  );
};
