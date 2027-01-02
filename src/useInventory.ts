import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { hasAccounts, errorCode, watchVersions } from "./accounts";
import { readCollectionState, saveCollectionState } from "./storage";
import { fetchInventory, commitInventory } from "./inventory";
import { inventoryPatch } from "./inventoryPatch";
import {
  albums,
  collectionMode,
  type CollectionModes,
  type Library,
  type MissingLibrary,
} from "./domain";

export type CollectionState = {
  library: Library;
  modes: CollectionModes;
  missing: MissingLibrary;
};

type State = CollectionState & { revision: number };
/** A change computed from the latest collection, such as one tile tap. */
export type Edit = (collection: CollectionState) => CollectionState;
type Problem = "offline" | "conflict" | "local" | "uncertain";
export function useInventory(owner: string | undefined) {
  const [state, setState] = useState<State>();
  const [problem, setProblem] = useState<Problem>();
  const [busy, setBusy] = useState(false);
  const [undo, setUndo] = useState<CollectionState>();
  const current = useRef<State | undefined>(undefined);
  const writing = useRef(false);
  const recovering = useRef(false);
  const waiting = useRef(false);
  const live = useRef(false);
  const queue = useRef<{ edit: Edit; resolve: (saved: boolean) => void }[]>([]);
  function accept(next: State) {
    current.current = next;
    setState(next);
  }
  async function refresh() {
    if (writing.current) {
      waiting.current = true;
      return;
    }
    try {
      if (!owner) {
        const collection = await readCollectionState();
        if (live.current) {
          accept({ ...collection, revision: 0 });
          setProblem(undefined);
        }
        return;
      }
      const incoming = await fetchInventory(owner);
      if (!live.current) return;
      if (writing.current) {
        waiting.current = true;
        return;
      }

      if (incoming.revision > (current.current?.revision ?? -1)) {
        setUndo(undefined);
        accept(incoming);
      }
      setProblem((p) => (p === "offline" ? undefined : p));
    } catch {
      if (live.current) setProblem(owner ? "offline" : "local");
    }
  }
  useEffect(() => {
    live.current = true;
    void refresh();
    if (!owner || !hasAccounts)
      return () => {
        live.current = false;
      };
    const stop = watchVersions(
      "inventory_versions",
      owner,
      () => void refresh(),
    );
    const resume = AppState.addEventListener("change", (status) => {
      if (status === "active") void refresh();
    });
    // Also catch dropped notifications. No network activity for guest collections.
    const timer = setInterval(() => {
      if (AppState.currentState === "active") void refresh();
    }, 60000);
    return () => {
      live.current = false;
      clearInterval(timer);
      resume.remove();
      stop();
    };
  }, [owner]);

  /**
   * Writes a whole collection state, or an edit applied to the latest one.
   * A state is refused while another write is pending, as it was computed from
   * an older one. An edit (a tile tap) is queued instead: when the pending
   * write succeeds, queued edits are applied to its result and sent together
   * in one compare-and-swap. After a conflict or an uncertain write they are
   * dropped with it, never replayed.
   */
  async function commitState(
    update: CollectionState | Edit,
    remember = true,
  ): Promise<boolean> {
    if (recovering.current) return false;
    if (typeof update !== "function") {
      if (
        !state ||
        writing.current ||
        !live.current ||
        state !== current.current
      )
        return false;
      return write([() => update], remember);
    }
    if (!live.current || !current.current) return false;
    if (writing.current)
      return new Promise((resolve) =>
        queue.current.push({ edit: update, resolve }),
      );
    return write([update], remember);
  }

  async function write(edits: Edit[], remember: boolean): Promise<boolean> {
    const base = current.current;
    if (!base) return false;
    const previous: CollectionState = {
      library: base.library,
      modes: base.modes,
      missing: base.missing,
    };
    // An edit that no longer applies (a second minus on the last copy) is skipped.
    const next = edits.reduce((collection, edit) => {
      try {
        return edit(collection);
      } catch {
        return collection;
      }
    }, previous);
    // Every edit was skipped: nothing to save, and nothing to undo.
    if (next === previous) return true;
    if (!owner) {
      accept({ ...next, revision: 0 });
      setUndo(remember ? previous : undefined);
      saveCollectionState(next).then(
        () => setProblem(undefined),
        () => setProblem("local"),
      );
      return true;
    }
    if (problem === "offline" || problem === "uncertain") return false;
    const changes = inventoryPatch(base.library, next.library);
    const modeChanges = albums.filter(
      ({ id }) =>
        collectionMode(base.modes, id) !== collectionMode(next.modes, id) ||
        JSON.stringify(base.missing[id] ?? []) !==
          JSON.stringify(next.missing[id] ?? []),
    );
    if (!changes.length && !modeChanges.length) return true;
    writing.current = true;
    setBusy(true);
    let ok = false;
    try {
      // One compare-and-swap for mode, missing list and stock, so another
      // device never reads a duplicates or missing list as a full album.
      const data = await commitInventory(
        owner,
        base.revision,
        changes,
        modeChanges.map(({ id }) => ({
          edition: id,
          mode: collectionMode(next.modes, id),
          missing: [...(next.missing[id] ?? [])],
        })),
      );
      if (live.current) {
        accept({ revision: data, ...next });
        setUndo(remember ? previous : undefined);
        setProblem(undefined);
        ok = true;
      }
    } catch (error) {
      if (!live.current) {
        // Unmounted: nothing to show, and queued taps resolve as unsaved below.
      } else if (errorCode(error) === "PT409") {
        recovering.current = true;
        setProblem("conflict");
        waiting.current = true;
      } else {
        // A lost response may have followed a commit. Never replay it blindly.
        setProblem("uncertain");
      }
    } finally {
      writing.current = false;
      if (!recovering.current) setBusy(false);
    }
    // Taps made during this write: sent next on success, dropped otherwise.
    const queued = queue.current.splice(0);
    if (waiting.current && live.current) {
      waiting.current = false;
      await refresh();
    }
    if (recovering.current) {
      recovering.current = false;
      if (live.current) setBusy(false);
    }
    if (queued.length) {
      const sent =
        ok && live.current
          ? await write(
              queued.map((q) => q.edit),
              remember,
            )
          : false;
      for (const q of queued) q.resolve(sent);
    }
    return ok;
  }
  async function commit(next: Library, remember = true) {
    if (!state) return false;
    return commitState(
      { library: next, modes: state.modes, missing: state.missing },
      remember,
    );
  }
  function retry() {
    if (recovering.current) return;
    if (!owner && state) {
      saveCollectionState(state).then(
        () => setProblem(undefined),
        () => setProblem("local"),
      );
      return;
    }
    if (owner) setBusy(true);
    setProblem(undefined);
    void refresh().finally(() => setBusy(false));
  }
  return {
    library: state?.library,
    modes: state?.modes ?? {},
    missing: state?.missing ?? {},
    commitState,
    problem,
    commit,
    retry,
    busy: busy || problem === "offline" || problem === "uncertain",
    // Tile taps may continue during a save; they queue (see commitState).
    blocked: problem === "offline" || problem === "uncertain",
    saving: busy,
    undo,
    forget: () => setUndo(undefined),
  };
}
