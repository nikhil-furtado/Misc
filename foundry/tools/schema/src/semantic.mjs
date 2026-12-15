// Cross-field rules that JSON Schema cannot express. Each function returns a list of
// { path, message } problems (empty when the document is consistent). Messages carry names, never values
// that could be secrets.

/** template.json: option defaults, option references in compose.when, theme default, profile packs. */
export function templateProblems(t) {
  const problems = [];
  const add = (path, message) => problems.push({ path, message });
  const options = t.options ?? {};
  for (const [name, opt] of Object.entries(options)) {
    if (!opt.values.includes(opt.default)) add(`/options/${name}/default`, `default is not one of the declared values of option "${name}"`);
  }
  (t.compose?.when ?? []).forEach((rule, i) => {
    const [name, value] = rule.option.split("=");
    if (!Object.hasOwn(options, name)) add(`/compose/when/${i}/option`, `option "${name}" is not declared in options`);
    else if (!options[name].values.includes(value)) add(`/compose/when/${i}/option`, `value "${value}" is not a declared value of option "${name}"`);
  });
  if (t.themes && !t.themes.allowed.includes(t.themes.default)) add("/themes/default", "default theme is not in themes.allowed");
  if (t.extends !== undefined && t.extends === t.id) add("/extends", "a template cannot extend itself");
  if (t.profiles && options.profile) {
    for (const p of Object.keys(t.profiles)) {
      if (!options.profile.values.includes(p)) add(`/profiles/${p}`, `profile "${p}" is not a value of option "profile"`);
    }
  }
  return problems;
}

/** pins.json: keys sorted (code-unit order) so diffs are minimal and merges deterministic. */
export function pinsProblems(pins) {
  const problems = [];
  for (const eco of Object.keys(pins)) {
    const keys = Object.keys(pins[eco]);
    const sorted = [...keys].sort();
    const at = keys.findIndex((k, i) => k !== sorted[i]);
    if (at >= 0) problems.push({ path: `/${eco}`, message: `keys are not sorted at "${keys[at]}"` });
  }
  return problems;
}
