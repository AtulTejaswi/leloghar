// Checks that the design kit stays on-system (UI Improvement Plan, Phase 2).
// Fails on: hard-coded hex colours, raw form controls or off-palette colour
// classes outside the field primitives that must render them.
// Phase 7 adds the auth and account screens to the scan.
// Phase 8 adds the owner dashboard and the listing components.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const roots = [
  "src/components/ui",
  "src/components/auth",
  "src/app/login",
  "src/app/signup",
  "src/app/forgot-password",
  "src/app/reset-password",
  "src/app/verify",
  "src/app/apply-agent",
  "src/app/account",
  "src/app/dashboard",
  "src/components/listings",
];
const fieldPrimitives = new Set([
  "Input.tsx",
  "PasswordInput.tsx",
  "OtpInput.tsx",
  "Textarea.tsx",
  "Select.tsx",
  "NumberInput.tsx",
  "Checkbox.tsx",
  "Radio.tsx",
  "Switch.tsx",
  "SegmentedControl.tsx",
  "Chip.tsx",
]);

const banned = [
  { name: "hard-coded hex colour", re: /#[0-9a-fA-F]{3,8}\b/ },
  { name: "off-palette colour class", re: /\b(?:bg|text|border)-(?:white|black|gray|grey|slate|zinc|neutral|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/ },
  { name: "raw form control", re: /<(?:input|select|textarea)\b/ },
];

function filesIn(dir) {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) out.push(...filesIn(path));
    else if (entry.endsWith(".tsx")) out.push(path);
  }
  return out;
}

let failures = 0;

for (const path of roots.flatMap(filesIn)) {
  const file = path.split(/[\\/]/).pop();
  const inKit = path.replace(/\\/g, "/").startsWith("src/components/ui/");
  const text = readFileSync(path, "utf8");
  for (const rule of banned) {
    if (rule.name === "raw form control" && inKit && fieldPrimitives.has(file)) continue;
    const lines = text.split("\n");
    lines.forEach((line, index) => {
      if (!rule.re.test(line)) return;
      // Hidden inputs carry values and file inputs open the photo picker;
      // neither is a text control the user types in.
      if (rule.name === "raw form control" && /<input\b[^>]*type="(?:hidden|file)"/.test(line)) return;
      console.error(`${path}:${index + 1}  ${rule.name}: ${line.trim().slice(0, 120)}`);
      failures += 1;
    });
  }
}

if (failures > 0) {
  console.error(`\nKit check failed with ${failures} problem(s).`);
  process.exit(1);
}
console.log("Kit check passed: no hard-coded colours, no off-palette classes, no raw controls outside field primitives.");
