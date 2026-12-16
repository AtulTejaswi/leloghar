// Checks that the design kit stays on-system (UI Improvement Plan, Phase 2).
// Fails on: hard-coded hex colours, raw form controls or off-palette colour
// classes outside the field primitives that must render them.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = "src/components/ui";
const fieldPrimitives = new Set(["Input.tsx", "Textarea.tsx", "Select.tsx", "NumberInput.tsx", "Checkbox.tsx", "Radio.tsx", "Switch.tsx", "SegmentedControl.tsx", "Chip.tsx"]);

const banned = [
  { name: "hard-coded hex colour", re: /#[0-9a-fA-F]{3,8}\b/ },
  { name: "off-palette colour class", re: /\b(?:bg|text|border)-(?:white|black|gray|grey|slate|zinc|neutral|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/ },
  { name: "raw form control", re: /<(?:input|select|textarea)\b/ },
];

let failures = 0;

for (const file of readdirSync(root)) {
  const path = join(root, file);
  if (!statSync(path).isFile() || !file.endsWith(".tsx")) continue;
  const text = readFileSync(path, "utf8");
  for (const rule of banned) {
    if (rule.name === "raw form control" && fieldPrimitives.has(file)) continue;
    const lines = text.split("\n");
    lines.forEach((line, index) => {
      if (rule.re.test(line)) {
        console.error(`${path}:${index + 1}  ${rule.name}: ${line.trim().slice(0, 120)}`);
        failures += 1;
      }
    });
  }
}

if (failures > 0) {
  console.error(`\nKit check failed with ${failures} problem(s).`);
  process.exit(1);
}
console.log("Kit check passed: no hard-coded colours, no off-palette classes, no raw controls outside field primitives.");
