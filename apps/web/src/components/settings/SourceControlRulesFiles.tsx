import type { ServerSettings } from "@t3tools/contracts";
import { msg, T, useMessages } from "gt-react";

import { Input } from "../ui/input";

type WritingStyle = ServerSettings["sourceControlWritingStyle"];
type RulesFileField = "commitInstructionsFile" | "changeRequestInstructionsFile";

const RULES_FILE_FIELDS: ReadonlyArray<{ field: RulesFileField; label: string }> = [
  { field: "commitInstructionsFile", label: msg("Commit rules file") },
  { field: "changeRequestInstructionsFile", label: msg("Pull request rules file") },
];

export function SourceControlRulesFiles(props: {
  style: WritingStyle;
  onChange: (patch: Partial<Record<RulesFileField, string>>) => void;
}) {
  const m = useMessages();
  return (
    <div className="mt-3 space-y-2">
      <p className="text-xs text-muted-foreground">
        <T>
          Absolute paths on this environment, read on every generation. A file that can't be read
          falls back to the instructions above.
        </T>
      </p>
      {RULES_FILE_FIELDS.map(({ field, label }) => (
        <label key={field} className="flex flex-col gap-1 text-sm">
          <span>{m(label)}</span>
          <Input
            key={props.style[field]}
            size="sm"
            defaultValue={props.style[field]}
            placeholder="~/.claude/skills/my-skill/references/rules.md"
            aria-label={m(label)}
            onBlur={(event) => {
              const value = event.target.value.trim();
              if (value !== props.style[field]) props.onChange({ [field]: value });
            }}
          />
        </label>
      ))}
    </div>
  );
}
