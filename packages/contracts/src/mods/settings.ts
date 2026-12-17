import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { TrimmedNonEmptyString, TrimmedString } from "../baseSchemas.ts";

export const ForkClientSettingsFields = Schema.Struct({
  celebrateThreadSettle: Schema.Boolean.pipe(Schema.withDecodingDefault(Effect.succeed(true))),
});

// Paths read on every generation in custom mode, so the rules can live with an agent skill.
export const ForkWritingStyleFields = Schema.Struct({
  commitInstructionsFile: TrimmedString.pipe(Schema.withDecodingDefault(Effect.succeed(""))),
  changeRequestInstructionsFile: TrimmedString.pipe(Schema.withDecodingDefault(Effect.succeed(""))),
});

export const forkLegacyWritingStyleDefaults: typeof ForkWritingStyleFields.Type = {
  commitInstructionsFile: "",
  changeRequestInstructionsFile: "",
};

export const ForkWritingStylePatchFields = Schema.Struct({
  commitInstructionsFile: Schema.optionalKey(TrimmedString),
  changeRequestInstructionsFile: Schema.optionalKey(TrimmedString),
});

export const TicketLinkSettings = Schema.Struct({
  /** The `<slug>` in linear.app/<slug>/issue/NRX-412. Empty turns branch detection off. */
  linearWorkspace: TrimmedString.pipe(Schema.withDecodingDefault(Effect.succeed(""))),
  /** Only these team keys link from a branch name, so `fix-2-bugs` never reads as FIX-2. */
  linearTeamKeys: Schema.Array(TrimmedNonEmptyString).pipe(
    Schema.withDecodingDefault(Effect.succeed([])),
  ),
});
export type TicketLinkSettings = typeof TicketLinkSettings.Type;

export const ForkServerSettingsFields = Schema.Struct({
  ticketLinks: TicketLinkSettings.pipe(
    Schema.withDecodingDefault(Effect.succeed(Schema.decodeSync(TicketLinkSettings)({}))),
  ),
});

export const ForkServerSettingsPatchFields = Schema.Struct({
  ticketLinks: Schema.optionalKey(
    Schema.Struct({
      linearWorkspace: Schema.optionalKey(TrimmedString),
      linearTeamKeys: Schema.optionalKey(Schema.Array(TrimmedNonEmptyString)),
    }),
  ),
});
