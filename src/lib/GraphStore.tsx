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
import type { Category, GraphData, PersonAttributes } from "./types";
import {
  addConnectedPerson as applyConnectedPerson,
  addRelationship,
  confirmRelationship as applyConfirmation,
  emptyGraph,
  makeId,
  removeRelationship,
  renamePerson,
  setAttributes as applyAttributes,
  setMyCloseness,
  setRelationship,
} from "./store-core";
import {
  canConnectPair,
  canEditProfile,
  canEditRelationship,
} from "./permissions";
import { GraphApiRepository } from "./GraphApiRepository";

export interface GraphStoreValue {
  data: GraphData;
  hydrated: boolean;
  loading: boolean;
  error: string | null;
  claimedPersonId: string | null;
  addConnectedPerson: (name: string, category: Category) => string | null;
  renamePerson: (personId: string, name: string) => void;
  /**
   * Permanently delete the signed-in member's profile. Resolves to an error
   * message, or null on success (the page then leaves for the sign-in screen).
   */
  deleteProfile: (password: string) => Promise<string | null>;
  setAttributes: (personId: string, attributes: PersonAttributes) => void;
  addRelationship: (personAId: string, personBId: string, category: Category) => void;
  /** Set or clear (null) my own private closeness for one of my connections. */
  setMyCloseness: (relationshipId: string, category: Category | null) => void;
  confirmRelationship: (relationshipId: string) => void;
  removeRelationship: (relationshipId: string) => void;
  setRelationship: (aId: string, bId: string, category: Category | null) => void;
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

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  const reload = useCallback(async () => {
    try {
      setError(null);
      const [graph, session] = await Promise.all([
        repository.load(),
        fetch("/api/auth/session", { cache: "no-store" }).then(r => r.json() as Promise<{ personId: string | null }>),
      ]);
      setClaimedPersonId(session.personId);
      dataRef.current = graph;
      setData(graph);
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
    addConnectedPerson: useCallback(
      (name, category) => {
        if (
          !claimedPersonId ||
          !dataRef.current.people.some(
            (person) => person.id === claimedPersonId && person.claimed,
          )
        ) {
          return null;
        }

        const personId = makeId("p");
        const changed = optimistic(
          (current) =>
            applyConnectedPerson(
              current,
              claimedPersonId,
              name,
              category,
              personId,
            ),
          async (next) => {
            const person = next.people.find(
              (candidate) => candidate.id === personId,
            );
            const relationship = next.relationships.find(
              (candidate) =>
                (candidate.personAId === claimedPersonId &&
                  candidate.personBId === personId) ||
                (candidate.personAId === personId &&
                  candidate.personBId === claimedPersonId),
            );
            if (!person || !relationship) {
              throw new Error("Unable to prepare the new connection.");
            }
            await repository.insertConnectedPerson(person, relationship);
          },
        );
        return changed ? personId : null;
      },
      [claimedPersonId, optimistic, repository],
    ),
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
    addRelationship: useCallback(
      (a, b, category) => {
        if (!claimedPersonId || !canConnectPair(claimedPersonId, a, b)) return;
        const proposer = claimedPersonId;
        optimistic(
          (current) => addRelationship(current, a, b, category, proposer),
          async (next) => {
            const relationship = next.relationships.find(
              (candidate) =>
                (candidate.personAId === a && candidate.personBId === b) ||
                (candidate.personAId === b && candidate.personBId === a),
            );
            if (relationship) await repository.insertRelationship(relationship);
          },
        );
      },
      [claimedPersonId, optimistic, repository],
    ),
    setMyCloseness: useCallback(
      (id, category) => {
        const relationship = dataRef.current.relationships.find(
          (candidate) => candidate.id === id,
        );
        if (!relationship || !canEditRelationship(claimedPersonId, relationship)) return;
        optimistic(
          (current) => setMyCloseness(current, id, category),
          () => repository.updateRelationship(id, { closeness: category }),
        );
      },
      [claimedPersonId, optimistic, repository],
    ),
    confirmRelationship: useCallback(
      (id) => {
        if (!claimedPersonId) return;
        optimistic(
          (current) => applyConfirmation(current, id, claimedPersonId),
          () => repository.updateRelationship(id, { confirmed: true }),
        );
      },
      [claimedPersonId, optimistic, repository],
    ),
    removeRelationship: useCallback(
      (id) => {
        const relationship = dataRef.current.relationships.find(
          (candidate) => candidate.id === id,
        );
        if (!relationship || !canEditRelationship(claimedPersonId, relationship)) return;
        optimistic(
          (current) => removeRelationship(current, id),
          () => repository.deleteRelationship(id),
        );
      },
      [claimedPersonId, optimistic, repository],
    ),
    setRelationship: useCallback(
      (a, b, category) => {
        if (!claimedPersonId || !canConnectPair(claimedPersonId, a, b)) return;
        const before = dataRef.current;
        const proposer = claimedPersonId;
        const existing = before.relationships.find(
          (relationship) =>
            (relationship.personAId === a && relationship.personBId === b) ||
            (relationship.personAId === b && relationship.personBId === a),
        );
        optimistic(
          (current) => setRelationship(current, a, b, category, proposer),
          async (next) => {
            if (category === null && existing) {
              await repository.deleteRelationship(existing.id);
            } else if (existing?.mine) {
              await repository.updateRelationship(existing.id, { closeness: category });
            } else if (existing) {
              // Rating a proposal I have not answered yet acknowledges it.
              await repository.updateRelationship(existing.id, { confirmed: true, closeness: category });
            } else {
              const relationship = next.relationships.find(
                (candidate) =>
                  (candidate.personAId === a && candidate.personBId === b) ||
                  (candidate.personAId === b && candidate.personBId === a),
              );
              if (relationship) await repository.insertRelationship(relationship);
            }
          },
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
