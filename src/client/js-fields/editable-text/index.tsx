const { Input } = ctx.libs.antd;
const useState = (
  ctx.libs.React as {
    useState(initialValue: string): [string, (nextValue: string) => void];
  }
).useState;
const initialValue = ctx.getValue?.() ?? ctx.value;

function EditableText() {
  const [value, setValue] = useState(initialValue == null ? '' : String(initialValue));
  const updateValue = (nextValue: string) => {
    setValue(nextValue);
    ctx.setValue?.(nextValue);
  };

  return (
    <Input
      allowClear={ctx.settings?.allowClear !== false}
      value={value}
      maxLength={Number(ctx.settings?.maxLength ?? 80)}
      placeholder={ctx.t(String(ctx.settings?.placeholder || 'Enter a value'))}
      onChange={(event) => updateValue(event.target.value)}
      onBlur={(event) => {
        if (ctx.settings?.trimOnBlur !== false) {
          updateValue(event.target.value.trim());
        }
      }}
    />
  );
}

ctx.render(<EditableText />);
