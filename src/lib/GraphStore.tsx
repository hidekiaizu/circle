"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { GraphData, PersonAttributes } from "./types";
import { emptyGraph, renamePerson, setAttributes as applyAttributes } from "./store-core";
import { canEditProfile } from "./permissions";
import { applyContribution, type Contribution } from "./contribution";
import { GraphApiRepository } from "./GraphApiRepository";

export interface GraphStoreValue {
  data: GraphData;
  hydrated: boolean;
  loading: boolean;
  error: string | null;
  claimedPersonId: string | null;
  contribute: (change: Contribution) => Promise<void>;
  renamePerson: (personId: string, name: string) => void;
  /**
   * Permanently delete the signed-in member's profile. Resolves to an error
   * message, or null on success (the page then leaves for the sign-in screen).
   */
  deleteProfile: (password: string) => Promise<string | null>;
  setAttributes: (personId: string, attributes: PersonAttributes) => void;
  reload: () => Promise<void>;
}

/** Exported so the design preview can supply the same interface from fixtures. */
export const GraphStoreContext = createContext<GraphStoreValue | null>(null);

export function GraphStoreProvider({ children }: { children: React.ReactNode }) {
  const repository = useMemo(() => new GraphApiRepository(), []);
  const [data, setData] = useState<GraphData>(emptyGraph);
  const dataRef = useRef(data);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [claimedPersonId, setClaimedPersonId] = useState<string | null>(null);

  const readVersion = useRef(0);
  const reload = useCallback(async () => {
    const version = ++readVersion.current;
    try {
      const [graph, session] = await Promise.all([
        repository.load(),
        fetch("/api/auth/session", { cache: "no-store" }).then(r => r.json() as Promise<{ personId: string | null }>),
      ]);
      if (version !== readVersion.current) return;
      setError(null);
      setClaimedPersonId(session.personId);
      // The endpoint returns a JSON projection. Skip a render of every open
      // surface when polling delivers the same projection again.
      if (JSON.stringify(graph) !== JSON.stringify(dataRef.current)) {
        dataRef.current = graph;
        setData(graph);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load Circle.");
    } finally {
      setLoading(false);
    }
  }, [repository]);

  useEffect(() => {
    const initialLoad = window.setTimeout(() => {
      void reload();
    }, 0);
    const interval = window.setInterval(() => { void reload(); }, 15_000);
    return () => {
      window.clearTimeout(initialLoad);
      window.clearInterval(interval);
    };
  }, [reload, repository]);

  const optimistic = useCallback(
    (
      transform: (current: GraphData) => GraphData,
      write: (next: GraphData, before: GraphData) => Promise<void>,
    ) => {
      const before = dataRef.current;
      const next = transform(before);
      if (next === before) return false;
      dataRef.current = next;
      setData(next);
      void write(next, before).catch((cause) => {
        setError(cause instanceof Error ? cause.message : "A shared update failed.");
        void reload();
      });
      return true;
    },
    [reload],
  );

  const value: GraphStoreValue = {
    data,
    hydrated: !loading,
    loading,
    error,
    claimedPersonId,
    reload,
    contribute: async (change) => {
      if (!claimedPersonId) throw new Error("Sign in to change a connection.");
      try {
        await repository.contribute(change);
      } catch (cause) {
        void reload();
        throw cause;
      }
      ++readVersion.current;
      const next = applyContribution(dataRef.current, claimedPersonId, change);
      dataRef.current = next;
      setData(next);
    },
    renamePerson: useCallback(
      (id, name) => {
        if (!canEditProfile(claimedPersonId, id)) return;
        optimistic(
          (current) => renamePerson(current, id, name),
          async (next) => {
            const person = next.people.find((candidate) => candidate.id === id);
            if (person) await repository.updatePerson(id, { name: person.name });
          },
        );
      },
      [claimedPersonId, optimistic, repository],
    ),
    deleteProfile: useCallback(
      async (password) => {
        if (!claimedPersonId) return "Please sign in again.";
        try {
          await repository.deletePerson(claimedPersonId, password);
        } catch (cause) {
          return cause instanceof Error ? cause.message : "Could not delete your profile.";
        }
        window.location.replace("/");
        return null;
      },
      [claimedPersonId, repository],
    ),
    setAttributes: useCallback(
      (id, attributes) => {
        if (!canEditProfile(claimedPersonId, id)) return;
        optimistic(
          (current) => applyAttributes(current, id, attributes),
          () => repository.updatePerson(id, attributes),
        );
      },
      [claimedPersonId, optimistic, repository],
    ),
  };

  return <GraphStoreContext.Provider value={value}>{children}</GraphStoreContext.Provider>;
}

export function useGraphStore(): GraphStoreValue {
  const context = useContext(GraphStoreContext);
  if (!context) throw new Error("useGraphStore must be used within a GraphStoreProvider");
  return context;
}
