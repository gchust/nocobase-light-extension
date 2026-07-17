import type { FieldConfig, FieldMeta, JsonRecord } from './types';

type CreateFieldManagerOptions = {
  React: typeof ctx.libs.React;
  antd?: typeof ctx.libs.antd;
  antdIcons?: typeof ctx.libs.antdIcons;
  configurable?: boolean;
  scheduleSettingsPatch?: (patch: JsonRecord) => void;
  settingKey?: string;
  t: (text: string) => string;
  Button?: typeof ctx.libs.antd.Button;
  Checkbox?: typeof ctx.libs.antd.Checkbox;
  Popover?: typeof ctx.libs.antd.Popover;
  Space?: typeof ctx.libs.antd.Space;
  Typography?: typeof ctx.libs.antd.Typography;
  ArrowDownOutlined?: typeof ctx.libs.antdIcons.ArrowDownOutlined;
  ArrowUpOutlined?: typeof ctx.libs.antdIcons.ArrowUpOutlined;
  DownOutlined?: typeof ctx.libs.antdIcons.DownOutlined;
  SettingOutlined?: typeof ctx.libs.antdIcons.SettingOutlined;
  UpOutlined?: typeof ctx.libs.antdIcons.UpOutlined;
};

type FieldManagerProps = {
  fields: FieldConfig[];
  fieldMap: Map<string, FieldMeta>;
  onChange: (fields: FieldConfig[]) => void;
};

export const createFieldManager = (options: CreateFieldManagerOptions) => {
  const { React, settingKey = 'fields', t } = options;
  const Button = options.antd?.Button || options.Button;
  const Checkbox = options.antd?.Checkbox || options.Checkbox;
  const Popover = options.antd?.Popover || options.Popover;
  const Space = options.antd?.Space || options.Space;
  const Typography = options.antd?.Typography || options.Typography;
  const DownIcon = options.antdIcons?.DownOutlined || options.DownOutlined || options.ArrowDownOutlined;
  const SettingIcon = options.antdIcons?.SettingOutlined || options.SettingOutlined;
  const UpIcon = options.antdIcons?.UpOutlined || options.UpOutlined || options.ArrowUpOutlined;
  const configurable = options.configurable !== false;

  const FieldManager = ({ fields, fieldMap, onChange }: FieldManagerProps) => {
    if (!configurable || !Checkbox || !Space || !Typography) return null;

    const commit = (nextFields: FieldConfig[]) => {
      onChange(nextFields);
      options.scheduleSettingsPatch?.({ [settingKey]: nextFields });
    };
    const setVisible = (fieldName: string, visible: boolean) => {
      const current = fields.find((field) => field.field === fieldName);
      const visibleCount = fields.filter((field) => field.visible).length;
      if (current?.visible && !visible && visibleCount <= 1) return;
      commit(fields.map((field) => (field.field === fieldName ? { ...field, visible } : field)));
    };
    const move = (index: number, offset: -1 | 1) => {
      const targetIndex = index + offset;
      if (targetIndex < 0 || targetIndex >= fields.length) return;
      const nextFields = [...fields];
      const [moved] = nextFields.splice(index, 1);
      if (!moved) return;
      nextFields.splice(targetIndex, 0, moved);
      commit(nextFields);
    };

    const visibleCount = fields.filter((field) => field.visible).length;
    const content = (
      <Space direction="vertical" size={4} style={{ minWidth: 260, maxHeight: 360, overflowY: 'auto' }}>
        {fields.map((field, index) => {
          const title = fieldMap.get(field.field)?.title || field.field;
          const isLastVisibleField = field.visible && visibleCount <= 1;
          return (
            <div
              key={field.field}
              style={{ alignItems: 'center', display: 'flex', gap: 6, justifyContent: 'space-between' }}
            >
              <Checkbox
                checked={field.visible}
                disabled={isLastVisibleField}
                onChange={(event) => setVisible(field.field, event.target.checked)}
              >
                <Typography.Text ellipsis={{ tooltip: title }} style={{ maxWidth: 150 }}>
                  {title}
                </Typography.Text>
              </Checkbox>
              <Space.Compact>
                {Button ? (
                  <>
                    <Button
                      aria-label={t('Move field up') + ': ' + title}
                      disabled={index === 0}
                      icon={UpIcon ? <UpIcon /> : undefined}
                      size="small"
                      type="text"
                      onClick={() => move(index, -1)}
                    >
                      {UpIcon ? null : '↑'}
                    </Button>
                    <Button
                      aria-label={t('Move field down') + ': ' + title}
                      disabled={index === fields.length - 1}
                      icon={DownIcon ? <DownIcon /> : undefined}
                      size="small"
                      type="text"
                      onClick={() => move(index, 1)}
                    >
                      {DownIcon ? null : '↓'}
                    </Button>
                  </>
                ) : (
                  <>
                    <button
                      aria-label={t('Move field up') + ': ' + title}
                      disabled={index === 0}
                      type="button"
                      onClick={() => move(index, -1)}
                    >
                      ↑
                    </button>
                    <button
                      aria-label={t('Move field down') + ': ' + title}
                      disabled={index === fields.length - 1}
                      type="button"
                      onClick={() => move(index, 1)}
                    >
                      ↓
                    </button>
                  </>
                )}
              </Space.Compact>
            </div>
          );
        })}
      </Space>
    );

    return Button && Popover ? (
      <Popover content={content} placement="bottomRight" trigger="click">
        <Button icon={SettingIcon ? <SettingIcon /> : undefined}>{t('Fields')}</Button>
      </Popover>
    ) : content;
  };

  return FieldManager;
};
