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
      // One compare-and-swap for mode, missing list and stock, so another
      // device never reads a duplicates or missing list as a full album.
      const data = await commitInventory(
        owner,
        state.revision,
        changes,
        modeChanges.map(({ id }) => ({
          edition: id,
          mode: collectionMode(next.modes, id),
          missing: [...(next.missing[id] ?? [])],
        })),
      );
      if (!live.current) return false;
      accept({ revision: data, ...next });
      setUndo(remember ? previous : undefined);
      setProblem(undefined);
      return true;
    } catch (error) {
      if (!live.current) return false;
      if (errorCode(error) === "PT409") {
        setProblem("conflict");
        waiting.current = true;
        return false;
      }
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
