import type { TicketLinkSettings as TicketLinkSettingsValue } from "@t3tools/contracts";
import { type Msg, msg, useGT, useMessages } from "gt-react";
import { useRef } from "react";

import { Input } from "../ui/input";
import { SettingResetButton, SettingsRow } from "./settingsLayout";
import { useSettingsScope } from "./SettingsScopeContext";
import { useSearchableSetting, type SettingsSearchItemId } from "./settingsSearch";
import {
  useScopedSettings,
  useScopedSettingsMixed,
  useUpdateScopedSettings,
} from "./useScopedSettings";

interface TicketLinkField {
  readonly searchId: SettingsSearchItemId;
  readonly label: string;
  readonly resetLabel: string;
  readonly description: string;
  readonly placeholder: string | Msg;
  readonly format: (settings: TicketLinkSettingsValue) => string;
  readonly patch: (text: string) => Partial<TicketLinkSettingsValue>;
}

const FIELDS: ReadonlyArray<TicketLinkField> = [
  {
    searchId: "ticket-links-linear-workspace",
    label: msg("Linear workspace"),
    resetLabel: msg("Reset Linear workspace to default"),
    description: msg(
      "The workspace in your Linear URLs, as in linear.app/acme/issue/NRX-412. Branch names link Linear issues only when this is set.",
    ),
    placeholder: msg({ context: "example Linear workspace slug" })`acme`,
    format: (settings) => settings.linearWorkspace,
    patch: (text) => ({ linearWorkspace: text }),
  },
  {
    searchId: "ticket-links-linear-teams",
    label: msg("Linear team keys"),
    resetLabel: msg("Reset Linear team keys to default"),
    description: msg(
      "Comma-separated team keys, such as NRX, ENG. A branch like gthomas/nrx-412-retry links NRX-412 only when NRX is listed.",
    ),
    placeholder: msg({ context: "example Linear team keys" })`NRX, ENG`,
    format: (settings) => settings.linearTeamKeys.join(", "),
    patch: (text) => ({
      linearTeamKeys: text
        .split(",")
        .map((key) => key.trim().toUpperCase())
        .filter((key) => key !== ""),
    }),
  },
];

function TicketLinkFieldRow({ field }: { readonly field: TicketLinkField }) {
  const { targets } = useSettingsScope();
  const settings = useScopedSettings();
  const updateSettings = useUpdateScopedSettings();
  const mixed = useScopedSettingsMixed(["ticketLinks"]);
  const edited = useRef(false);
  const current = field.format(settings.ticketLinks);
  const scopeKey = targets.map((target) => target.environmentId).join(",");
  const setting = useSearchableSetting();
  const gt = useGT();
  const m = useMessages();

  return (
    <SettingsRow
      {...setting(field.searchId)}
      description={m(field.description)}
      serverScoped
      settingKeys={["ticketLinks"]}
      resetAction={
        mixed || current !== "" ? (
          <SettingResetButton
            ariaLabel={m(field.resetLabel)}
            onClick={() => updateSettings({ ticketLinks: field.patch("") })}
          />
        ) : null
      }
      control={
        <Input
          key={`${scopeKey}:${mixed}:${current}`}
          aria-label={m(field.label)}
          autoCapitalize="none"
          spellCheck={false}
          placeholder={
            mixed ? gt({ context: "values differ across targets" })`Mixed` : m(field.placeholder)
          }
          defaultValue={mixed ? "" : current}
          onChange={() => {
            edited.current = true;
          }}
          onBlur={(event) => {
            const value = event.target.value.trim();
            if (edited.current && (mixed || value !== current))
              updateSettings({ ticketLinks: field.patch(value) });
            edited.current = false;
          }}
        />
      }
    />
  );
}

export function TicketLinkSettings() {
  return FIELDS.map((field) => <TicketLinkFieldRow key={field.searchId} field={field} />);
}
