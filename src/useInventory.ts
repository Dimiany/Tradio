import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { accounts, watchVersions } from "./accounts";
import { readCollectionState, saveCollectionState } from "./storage";
import { inventoryPatch, snapshot } from "./inventoryPatch";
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
function deadline() {
  if (typeof AbortSignal.timeout === "function")
    return AbortSignal.timeout(15000);
  const controller = new AbortController();
  setTimeout(() => controller.abort(), 15000);
  return controller.signal;
}
type Problem = "offline" | "conflict" | "local" | "uncertain";
export function useInventory(owner: string | undefined) {
  const [state, setState] = useState<State>();
  const [problem, setProblem] = useState<Problem>();
  const [busy, setBusy] = useState(false);
  const [undo, setUndo] = useState<CollectionState>();
  const current = useRef<State | undefined>(undefined);
  const writing = useRef(false);
  const waiting = useRef(false);
  const live = useRef(false);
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
      const { data, error } = await accounts!
        .rpc("inventory_snapshot")
        .abortSignal(deadline());
      if (error) throw error;
      if (!live.current) return;
      if (writing.current) {
        waiting.current = true;
        return;
      }
      const incoming = snapshot(owner, data);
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
    const client = accounts;
    if (!owner || !client)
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

  async function commitState(next: CollectionState, remember = true) {
    if (!state || writing.current || !live.current || state !== current.current)
      return false;
    const previous: CollectionState = {
      library: state.library,
      modes: state.modes,
      missing: state.missing,
    };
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
    const changes = inventoryPatch(state.library, next.library);
    const modeChanges = albums.filter(
      ({ id }) =>
        collectionMode(state.modes, id) !== collectionMode(next.modes, id) ||
        JSON.stringify(state.missing[id] ?? []) !==
          JSON.stringify(next.missing[id] ?? []),
    );
    if (!changes.length && !modeChanges.length) return true;
    writing.current = true;
    setBusy(true);
    try {
      // Mode first: a duplicates/missing list must never be read as a full
      // album, even if the stock write then needs a retry.
      for (const { id } of modeChanges) {
        const { error } = await accounts!
          .rpc("set_collection_state", {
            p_owner: owner,
            p_edition: id,
            p_mode: collectionMode(next.modes, id),
            p_missing: [...(next.missing[id] ?? [])],
          })
          .abortSignal(deadline());
        if (error) throw error;
      }
      let revision = state.revision;
      if (changes.length) {
        const { data, error } = await accounts!
          .rpc("commit_inventory", {
            p_owner: owner,
            p_revision: state.revision,
            p_changes: changes,
          })
          .abortSignal(deadline());
        if (!live.current) return false;
        if (error?.code === "PT409") {
          setProblem("conflict");
          waiting.current = true;
          return false;
        }
        if (error || data !== state.revision + 1)
          throw Error("Unconfirmed write");
        revision = data;
      }
      accept({ revision, ...next });
      setUndo(remember ? previous : undefined);
      setProblem(undefined);
      return true;
    } catch {
      // A lost response may have followed a commit. Never replay it blindly.
      setProblem("uncertain");
      return false;
    } finally {
      writing.current = false;
      setBusy(false);
      if (waiting.current && live.current) {
        waiting.current = false;
        void refresh();
      }
    }
  }
  async function commit(next: Library, remember = true) {
    if (!state) return false;
    return commitState(
      { library: next, modes: state.modes, missing: state.missing },
      remember,
    );
  }
  function retry() {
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
    saving: busy,
    undo,
    forget: () => setUndo(undefined),
  };
}
