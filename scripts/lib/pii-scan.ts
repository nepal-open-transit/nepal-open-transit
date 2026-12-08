export type PiiFinding = {
  rule: string;
  message: string;
  path: string;
  match?: string;
};

/** Keys that suggest private identity or financial fields — values are scanned too. */
const SENSITIVE_KEYS = new Set([
  "owner",
  "owner_name",
  "citizenship",
  "citizenship_number",
  "pan",
  "pan_number",
  "kyc",
  "bank",
  "bank_account",
  "account_number",
  "private_phone",
  "mobile_personal",
]);

const NEPAL_MOBILE_RE =
  /(?:\+977[-\s]?)?(?:98|97)\d{8}\b|(?:^|[^\d])0?(?:98|97)\d{8}\b/g;

const CITIZENSHIP_RE = /\b\d{2}-\d{2}-\d{2}-\d{5}\b/g;

const PAN_RE = /\b\d{9}\b/g;

const BANK_ACCOUNT_RE = /\b\d{10,18}\b/g;

const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;

export function scanTextForPii(
  text: string,
  path: string,
  findings: PiiFinding[]
): void {
  for (const m of text.matchAll(NEPAL_MOBILE_RE)) {
    findings.push({
      rule: "nepal_mobile",
      message: "Possible Nepali personal mobile number",
      path,
      match: m[0].trim(),
    });
  }
  for (const m of text.matchAll(CITIZENSHIP_RE)) {
    findings.push({
      rule: "citizenship_number",
      message: "Possible citizenship number pattern",
      path,
      match: m[0],
    });
  }
  for (const m of text.matchAll(EMAIL_RE)) {
    const email = m[0].toLowerCase();
    if (
      email.endsWith("@gmail.com") ||
      email.endsWith("@yahoo.com") ||
      email.endsWith("@hotmail.com") ||
      email.includes("personal")
    ) {
      findings.push({
        rule: "personal_email",
        message: "Possible personal email address",
        path,
        match: m[0],
      });
    }
  }
}

function scanValue(
  value: unknown,
  path: string,
  key: string | undefined,
  findings: PiiFinding[]
): void {
  if (key && SENSITIVE_KEYS.has(key.toLowerCase())) {
    findings.push({
      rule: "sensitive_key",
      message: `Forbidden key for public dataset: ${key}`,
      path,
    });
  }

  if (typeof value === "string") {
    scanTextForPii(value, path, findings);
    if (key && key.toLowerCase() === "pan") {
      for (const m of value.matchAll(PAN_RE)) {
        findings.push({
          rule: "pan_number",
          message: "Possible PAN in pan field",
          path,
          match: m[0],
        });
      }
    }
    if (key && key.toLowerCase().includes("account")) {
      for (const m of value.matchAll(BANK_ACCOUNT_RE)) {
        findings.push({
          rule: "bank_account",
          message: "Possible bank account number",
          path,
          match: m[0],
        });
      }
    }
    return;
  }

  if (Array.isArray(value)) {
    value.forEach((item, i) => scanValue(item, `${path}[${i}]`, undefined, findings));
    return;
  }

  if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      scanValue(v, path ? `${path}.${k}` : k, k, findings);
    }
  }
}

export function scanJsonForPii(data: unknown, rootPath = "$"): PiiFinding[] {
  const findings: PiiFinding[] = [];
  scanValue(data, rootPath, undefined, findings);
  return findings;
}

export function scanRawTextForPii(text: string, path: string): PiiFinding[] {
  const findings: PiiFinding[] = [];
  scanTextForPii(text, path, findings);
  return findings;
}