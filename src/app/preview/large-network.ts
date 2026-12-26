import type { GraphData, Person, Relationship } from "@/lib/types";
import { ME, mine, person, SMALL_NETWORK, tie } from "./fixtures";

/**
 * Forty more made-up people around the small network: overlapping friend
 * groups with a few bridges between them, a chain that ends far from the
 * viewer, and a pair nobody else knows. Like the server, it includes only
 * what the viewer may see.
 */

/** id | name */
const PEOPLE = `
marcus|Marcus Bell
freya|Freya Nyström
diego|Diego Salazar
tess|Tess Okonkwo
owen|Owen Gallagher
lina|Lina Petrov
jonah|Jonah Adler
mei|Mei Chen
arjun|Arjun Desai
clara|Clara Hoffmann
dev|Dev Kapoor
nadia|Nadia Rahman
felix|Felix Moreau
grace|Grace Kim
omar|Omar Siddiqui
theo|Theo Lambert
bea|Beatriz Carvalho
rosa|Rosa Delgado
hugo|Hugo Beaumont
simone|Simone Achebe
wren|Wren Callahan
malik|Malik Johnson
ivy|Ivy Zhang
julian|Julian Ferraro
sam-drama|Sam Whitlock
amara|Amara Osei
lucia|Lucía Fernández
kofi|Kofi Mensah
anika|Anika Bose
pablo|Pablo Ruiz
chidi|Chidi Okafor
sana|Sana Malik
elias|Elias Vogt
ingrid|Ingrid Solberg
rafael|Rafael Monteiro
yara|Yara El-Masri
bartholomew|Bartholomew Montgomery-Fitzgerald
quinn|Quinn Harper
nico|Nico Bianchi
`;

/** Each line is one person followed by the people they know. */
const TIES = `
marcus: freya diego tess owen lina jonah mei kai hana arjun rosa kofi
freya: tess mei owen
diego: lina owen lucia pablo
tess: mei jonah
owen: jonah
lina: elle elias
mei: priya grace
arjun: clara dev nadia felix omar tom priya
clara: nadia theo grace ben
dev: felix grace ada omar
nadia: theo omar
felix: omar sam
grace: ada
jonah: omar
bea: rosa hugo simone wren malik ivy leo
rosa: simone malik zoe
hugo: ivy sam-drama wren cole
simone: julian malik amara
wren: ines sana
malik: julian zoe yuki
ivy: sam-drama
julian: yuki cole
amara: lucia kofi anika noor sana
lucia: pablo anika noor
kofi: chidi pablo hana
anika: ben sana
pablo: chidi leo
chidi: elle
sana: ines
elias: ingrid ravi
ingrid: rafael
rafael: yara
yara: bartholomew
quinn: nico
`;

const people: Person[] = PEOPLE.trim().split("\n").map((line) => {
  const [id, name] = line.split("|");
  return person(id, name);
});

const ties: Relationship[] = TIES.trim().split("\n").flatMap((line) => {
  const [from, to] = line.split(": ");
  return to.split(" ").map((other) => tie(from, other));
});

/** Someone who says they know me; I have not answered. */
const request = (id: string): Relationship => ({ ...tie(id, ME), confirmed: false, proposedByPersonId: id });

export const LARGE_NETWORK: GraphData = {
  people: [...SMALL_NETWORK.people, ...people, person("robin", "Robin", false)],
  relationships: [
    ...SMALL_NETWORK.relationships,
    ...ties,
    { ...mine("chidi", 5), mine: { closeness: 5, kinds: ["family"] } },
    { ...mine("felix", 5), mine: { closeness: 5, kinds: ["partner"] } },
    mine("bea", 4), mine("amara", 4), mine("wren", 3), mine("marcus", 2), mine("simone", 1), mine("clara", null),
    // Waiting on them.
    mine("tess", 2, false), mine("robin", 3, false),
    request("pablo"), request("julian"),
  ],
};
