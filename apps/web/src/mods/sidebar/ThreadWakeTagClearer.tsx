import { useAtomValue } from "@effect/atom-react";
import { parseScopedThreadKey, scopedThreadKey } from "@t3tools/client-runtime/environment";
import { type ScopedThreadRef, ThreadTag } from "@t3tools/contracts";
import { Atom } from "effect/reactivity";
import * as Schema from "effect/Schema";
import { useEffect } from "react";

import { documentViewedAtom } from "~/components/chat/ThreadVisitWatermark";
import { environmentThreadShells, threadEnvironment } from "~/state/threads";
import { useAtomCommand } from "~/state/use-atom-command";

import { wakeReasonTags } from "./wakeReason";

// One joined string per thread, so the clearer re-renders only when its wake tags change.
const wakeTagsAtom = Atom.family((key: string) =>
  Atom.make((get) => {
    const ref = parseScopedThreadKey(key);
    if (ref === null) return "";
    return wakeReasonTags(get(environmentThreadShells.threadShellAtom(ref))?.source.tags).join(
      "\n",
    );
  }).pipe(Atom.withLabel(`mod-sidebar:wake-tags:${key}`)),
);

const isThreadTag = Schema.is(ThreadTag);

/** Clears the thread's wake reasons while the user is looking at it, as a visit clears Woke. */
export function ThreadWakeTagClearer(props: { readonly threadRef: ScopedThreadRef }) {
  const { environmentId, threadId } = props.threadRef;
  const joinedTags = useAtomValue(wakeTagsAtom(scopedThreadKey(props.threadRef)));
  const viewed = useAtomValue(documentViewedAtom);
  const setTag = useAtomCommand(threadEnvironment.setTag, { reportFailure: false });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- dispatches tag removals to the server when wake tags appear on a viewed thread
  useEffect(() => {
    if (!viewed || joinedTags === "") return;
    for (const tag of joinedTags.split("\n").filter(isThreadTag)) {
      void setTag({ environmentId, input: { threadId, tag, tagged: false } });
    }
  }, [environmentId, threadId, joinedTags, viewed, setTag]);
  return null;
}
