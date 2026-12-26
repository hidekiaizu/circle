import type { GraphData, Person, Relationship } from "@/lib/types";
import { ME, mine, person, SMALL_NETWORK, tie } from "./fixtures";

/**
 * Forty more made-up people around the small network: overlapping friend
 * groups with a few bridges between them, a chain that ends far from the
 * viewer, and a pair nobody else knows. Like the server, it includes only
 * what the viewer may see.
 */

/** id | name | major | year | residence | hometown | clubs */
const PEOPLE = `
marcus|Marcus Bell|Economics|2026|Off campus|Philadelphia, PA|Rowing, Investment Club
freya|Freya Nyström|Biology|2027|Mudge|Stockholm, Sweden|Rowing
diego|Diego Salazar|Economics|2028|Donner|San Antonio, TX|Rowing, Salsa Club
tess|Tess Okonkwo|Biology|2026|Off campus|Atlanta, GA|Rowing, Pre-Med Society
owen|Owen Gallagher|History|2027|Stever|Boston, MA|Rowing
lina|Lina Petrov|Physics|2028|Donner|Chicago, IL|Rowing, Astronomy Club
jonah|Jonah Adler|History|2026|Morewood|Cleveland, OH|Rowing, Debate
mei|Mei Chen|Biology|2027|Mudge|Vancouver, BC|Rowing, Pre-Med Society
arjun|Arjun Desai|Computer Science|2026|Off campus|Fremont, CA|Robotics
clara|Clara Hoffmann|Mechanical Engineering|2027|Stever|Munich, Germany|Robotics, Buggy
dev|Dev Kapoor|Computer Science|2028|Donner|Edison, NJ|Robotics
nadia|Nadia Rahman|Mechanical Engineering|2026|Mudge|Detroit, MI|Robotics, Buggy
felix|Felix Moreau|Computer Science|2027|Morewood|Montréal, QC|Robotics, Chess Club
grace|Grace Kim|Mechanical Engineering|2028|Donner|Los Angeles, CA|Robotics
omar|Omar Siddiqui|Computer Science|2027|Stever|Houston, TX|Robotics, Debate
theo|Theo Lambert|Mechanical Engineering|2026|Off campus|Portland, OR|Buggy
bea|Beatriz Carvalho|Drama|2027|Morewood|Lisbon, Portugal|Theatre, Improv
rosa|Rosa Delgado|Drama|2026|Off campus|Miami, FL|Theatre
hugo|Hugo Beaumont|Drama|2028|Donner|New Orleans, LA|Theatre, Improv
simone|Simone Achebe|Drama|2027|Mudge|Washington, DC|Theatre, A Cappella
wren|Wren Callahan|Design|2027|Stever|Burlington, VT|Theatre
malik|Malik Johnson|Music|2026|Off campus|Baltimore, MD|Theatre, Jazz Band
ivy|Ivy Zhang|Drama|2028|Donner|Irvine, CA|Improv
julian|Julian Ferraro|Music|2027|Morewood|Providence, RI|A Cappella, Jazz Band
sam-drama|Sam Whitlock|Drama|2028|Donner|Nashville, TN|Theatre
amara|Amara Osei|Architecture|2027|Morewood|Accra, Ghana|Dance, African Students Association
lucia|Lucía Fernández|Architecture|2028|Mudge|Madrid, Spain|Dance, Salsa Club
kofi|Kofi Mensah|Economics|2027|Stever|Accra, Ghana|African Students Association, Soccer
anika|Anika Bose|Architecture|2026|Off campus|Kolkata, India|Dance
pablo|Pablo Ruiz|Design|2028|Donner|Mexico City, Mexico|Salsa Club, Soccer
chidi|Chidi Okafor|Physics|2028|Donner|Baltimore, MD|Soccer
sana|Sana Malik|Design|2026|Off campus|Toronto, ON|Dance
elias|Elias Vogt|Physics|Graduate|Off campus|Zürich, Switzerland|Astronomy Club
ingrid|Ingrid Solberg|Physics|Graduate|Off campus|Oslo, Norway|Climbing
rafael|Rafael Monteiro|Biology|Graduate|Off campus|São Paulo, Brazil|Climbing
yara|Yara El-Masri|Biology|Graduate|Off campus|Beirut, Lebanon|
bartholomew|Bartholomew Montgomery-Fitzgerald|History|Graduate|Off campus|Edinburgh, Scotland|Chess Club
quinn|Quinn Harper|Statistics|2028|Mudge|Omaha, NE|
nico|Nico Bianchi|Statistics|2028|Mudge|Milan, Italy|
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
  const [id, name, major, year, residence, hometown, clubs] = line.split("|");
  return {
    ...person(id, name, major, year, residence),
    attributes: { major, year, residence, hometown, clubs: clubs ? clubs.split(", ") : [] },
  };
});

const ties: Relationship[] = TIES.trim().split("\n").flatMap((line) => {
  const [from, to] = line.split(": ");
  return to.split(" ").map((other) => tie(from, other));
});

/** Someone who says they know me; I have not answered. */
const request = (id: string): Relationship => ({ ...tie(id, ME), confirmed: false, proposedByPersonId: id });

export const LARGE_NETWORK: GraphData = {
  people: [...SMALL_NETWORK.people, ...people, person("robin", "Robin", "", "", "", false)],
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
