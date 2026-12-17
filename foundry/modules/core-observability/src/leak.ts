// A test helper: fail when any of `secrets` appears in `output`, in any form a log would carry it (raw, JSON-escaped,
// URL-encoded, base64). The failure names the secret's position in the list and the form, never the value.

function formsOf(secret: string): { form: string; text: string }[] {
  const out = [{ form: "raw", text: secret }, { form: "json", text: JSON.stringify(secret).slice(1, -1) }, { form: "url", text: encodeURIComponent(secret) }];
  try {
    const b64 = btoa(String.fromCharCode(...new TextEncoder().encode(secret)));
    out.push({ form: "base64", text: b64.replace(/=+$/, "") });
  } catch { /* not encodable: no base64 form to look for */ }
  return out.filter((f, i) => f.text.length > 0 && out.findIndex((g) => g.text === f.text) === i);
}

/** Throws if a secret (each at least 4 characters) appears in `output` (a string, or anything JSON-serialisable). */
export function assertNoLeak(output: unknown, secrets: readonly string[]): void {
  const text = typeof output === "string" ? output : JSON.stringify(output) ?? "";
  secrets.forEach((secret, i) => {
    if (typeof secret !== "string" || secret.length < 4) throw new Error(`assertNoLeak: secret #${i} is shorter than 4 characters`);
    for (const f of formsOf(secret)) {
      if (text.includes(f.text)) throw new Error(`assertNoLeak: secret #${i} leaked (${f.form} form)`);
    }
  });
}
