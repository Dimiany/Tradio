import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { accounts } from "./accounts";
import { readLibrary, saveLibrary } from "./storage";
import { inventoryPatch, snapshot } from "./inventoryPatch";
import type { Library } from "./domain";

type State = { library: Library; revision: number };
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
  const [undo, setUndo] = useState<Library>();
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
        const library = await readLibrary();
        if (live.current) {
          accept({ library, revision: 0 });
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
    const filter = {
      schema: "public",
      table: "inventory_versions",
      filter: "user_id=eq." + owner,
    };
    const channel = client
      .channel("stock:" + owner)
      .on(
        "postgres_changes",
        { ...filter, event: "INSERT" },
        () => void refresh(),
      )
      .on(
        "postgres_changes",
        { ...filter, event: "UPDATE" },
        () => void refresh(),
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") void refresh();
      });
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
      void client.removeChannel(channel);
    };
  }, [owner]);

  async function commit(next: Library, remember = true) {
    if (!state || writing.current || !live.current || state !== current.current)
      return false;
    if (!owner) {
      accept({ library: next, revision: 0 });
      setUndo(remember ? state.library : undefined);
      saveLibrary(next).then(
        () => setProblem(undefined),
        () => setProblem("local"),
      );
      return true;
    }
    if (problem === "offline" || problem === "uncertain") return false;
    const changes = inventoryPatch(state.library, next);
    if (!changes.length) return true;
    writing.current = true;
    setBusy(true);
    try {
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
      accept({ revision: data, library: next });
      setUndo(remember ? state.library : undefined);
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
  function retry() {
    if (!owner && state) {
      saveLibrary(state.library).then(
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
    problem,
    commit,
    retry,
    busy: busy || problem === "offline" || problem === "uncertain",
    saving: busy,
    undo,
    forget: () => setUndo(undefined),
  };
}
