import styles from "./radar-personalization.module.css";

export function PreferenceOptions({ name, options, checked }: {
  name: string; options: readonly (readonly [string, string])[]; checked: readonly string[];
}) {
  return <div className={styles.options}>
    {options.map(([value, label]) => <label className={styles.option} key={value}>
      <input type="checkbox" name={name} value={value} defaultChecked={checked.includes(value)} />
      {label}
    </label>)}
  </div>;
}
