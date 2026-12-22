/**
 * Your own concept taxonomy (~40). Every platform tag maps onto these, so a
 * LeetCode "Sliding Window" and a Codeforces "two pointers" land in the same family.
 */
/** `key` is the short label shown on the concept keyboard. */
export type ConceptDef = { id: string; key: string; name: string; group: string };

export const CONCEPTS: ConceptDef[] = [
  { id: "hashing", key: "HSH", name: "Arrays & Hashing", group: "Basics" },
  { id: "two-pointers", key: "2P", name: "Two Pointers", group: "Basics" },
  { id: "sliding-window", key: "SW", name: "Sliding Window", group: "Basics" },
  { id: "prefix-sums", key: "PS", name: "Prefix Sums", group: "Basics" },
  { id: "sorting", key: "SRT", name: "Sorting", group: "Basics" },
  { id: "implementation", key: "IMP", name: "Implementation", group: "Basics" },
  { id: "simulation", key: "SIM", name: "Simulation", group: "Basics" },
  { id: "strings", key: "STR", name: "Strings", group: "Basics" },
  { id: "stack", key: "STK", name: "Stack", group: "Data structures" },
  { id: "monotonic-stack", key: "MQ", name: "Monotonic Stack / Queue", group: "Data structures" },
  { id: "linked-list", key: "LL", name: "Linked List", group: "Data structures" },
  { id: "heap", key: "HP", name: "Heap / Priority Queue", group: "Data structures" },
  { id: "trie", key: "TRI", name: "Tries", group: "Data structures" },
  { id: "design", key: "DSD", name: "Data Structure Design", group: "Data structures" },
  { id: "segment-tree", key: "SEG", name: "Segment Tree / BIT", group: "Data structures" },
  { id: "sparse-table", key: "RMQ", name: "Sparse Table / RMQ", group: "Data structures" },
  { id: "binary-search", key: "BS", name: "Binary Search", group: "Search" },
  { id: "backtracking", key: "BT", name: "Backtracking", group: "Search" },
  { id: "brute-force", key: "BF", name: "Brute Force", group: "Search" },
  { id: "trees", key: "TR", name: "Trees", group: "Trees" },
  { id: "trees-advanced", key: "LCA", name: "Trees Advanced (LCA, rerooting)", group: "Trees" },
  { id: "graphs", key: "BFS", name: "Graphs BFS / DFS", group: "Graphs" },
  { id: "union-find", key: "UF", name: "Union-Find", group: "Graphs" },
  { id: "shortest-paths", key: "SP", name: "Shortest Paths", group: "Graphs" },
  { id: "mst", key: "MST", name: "Minimum Spanning Tree", group: "Graphs" },
  { id: "topo-sort", key: "TOP", name: "Topological Sort", group: "Graphs" },
  { id: "flows", key: "FLW", name: "Flows / Matching", group: "Graphs" },
  { id: "dp-1d", key: "DP1", name: "1-D DP", group: "DP" },
  { id: "dp-2d", key: "DP2", name: "2-D DP", group: "DP" },
  { id: "knapsack", key: "KS", name: "Knapsack", group: "DP" },
  { id: "bitmask-dp", key: "BMD", name: "Bitmask DP", group: "DP" },
  { id: "interval-dp", key: "IDP", name: "Interval DP", group: "DP" },
  { id: "greedy", key: "GR", name: "Greedy", group: "Greedy" },
  { id: "intervals", key: "INT", name: "Intervals", group: "Greedy" },
  { id: "constructive", key: "CON", name: "Constructive", group: "Greedy" },
  { id: "math", key: "NT", name: "Math / Number Theory", group: "Math" },
  { id: "combinatorics", key: "CMB", name: "Combinatorics", group: "Math" },
  { id: "bit-manipulation", key: "BIT", name: "Bit Manipulation", group: "Math" },
  { id: "geometry", key: "GEO", name: "Geometry", group: "Math" },
  { id: "probability", key: "PRB", name: "Probability", group: "Math" },
  { id: "matrix", key: "MAT", name: "Matrix", group: "Math" },
  { id: "games", key: "GAM", name: "Games", group: "Math" },
  { id: "interactive", key: "IA", name: "Interactive", group: "Other" },
];

/** Keyboard layout: two staggered rows, each a list of groups. */
export const KEYBOARD_ROWS: string[][] = [
  ["Basics", "Data structures", "Search", "Trees"],
  ["Graphs", "DP", "Greedy", "Math", "Other"],
];

export const CONCEPT_BY_ID = new Map(CONCEPTS.map((c) => [c.id, c]));

/** NeetCode topic → concepts. */
export const NEETCODE_TOPIC_MAP: Record<string, string[]> = {
  "Arrays & Hashing": ["hashing"],
  "Two Pointers": ["two-pointers"],
  "Sliding Window": ["sliding-window"],
  Stack: ["stack"],
  "Binary Search": ["binary-search"],
  "Linked List": ["linked-list"],
  Trees: ["trees"],
  "Heap / Priority Queue": ["heap"],
  Backtracking: ["backtracking"],
  Tries: ["trie"],
  Graphs: ["graphs"],
  "Advanced Graphs": ["shortest-paths"],
  "1-D Dynamic Programming": ["dp-1d"],
  "2-D Dynamic Programming": ["dp-2d"],
  Greedy: ["greedy"],
  Intervals: ["intervals"],
  "Math & Geometry": ["math"],
  "Bit Manipulation": ["bit-manipulation"],
};

/** The patterns you choose from when you name the technique before coding. */
export const NEETCODE_CONCEPTS = [...new Set(Object.values(NEETCODE_TOPIC_MAP).flat())];

/** Tags too broad to count as naming the pattern ("array" fits almost everything). */
const BROAD_TAGS = new Set(["array", "string", "math", "sorting", "simulation"]);

/** Right = the problem's own topic, or a technique the platform also tags it with. */
export function patternIsRight(guess: string, concepts: string[], tags: string[]): boolean {
  return concepts.includes(guess) || conceptsForTags(tags.filter((t) => !BROAD_TAGS.has(t.toLowerCase()))).includes(guess);
}

/** CSES section → concepts. */
export const CSES_SECTION_MAP: Record<string, string[]> = {
  "Introductory Problems": ["implementation"],
  "Sorting and Searching": ["sorting", "binary-search"],
  "Dynamic Programming": ["dp-1d"],
  "Graph Algorithms": ["graphs"],
  "Range Queries": ["segment-tree"],
  "Tree Algorithms": ["trees"],
  Mathematics: ["math"],
  "String Algorithms": ["strings"],
  Geometry: ["geometry"],
  "Advanced Techniques": ["brute-force"],
  "Sliding Window Problems": ["sliding-window"],
  "Interactive Problems": ["interactive"],
  "Bitwise Operations": ["bit-manipulation"],
  "Construction Problems": ["constructive"],
  "Advanced Graph Problems": ["graphs"],
  "Counting Problems": ["combinatorics"],
  "Additional Problems I": ["implementation"],
  "Additional Problems II": ["implementation"],
};

/** CSES progression order for the track (main path). */
export const CSES_TRACK_SECTIONS = [
  "Introductory Problems",
  "Sorting and Searching",
  "Dynamic Programming",
  "Graph Algorithms",
  "Range Queries",
  "Tree Algorithms",
  "Mathematics",
];

/**
 * Platform tag (lower-cased) → concepts. Covers Codeforces tags and LeetCode
 * topic tag names/slugs. Unknown tags are ignored.
 */
export const TAG_MAP: Record<string, string[]> = {
  // Codeforces
  "two pointers": ["two-pointers", "sliding-window"],
  "binary search": ["binary-search"],
  dp: ["dp-1d"],
  greedy: ["greedy"],
  math: ["math"],
  "number theory": ["math"],
  combinatorics: ["combinatorics"],
  probabilities: ["probability"],
  implementation: ["implementation"],
  "brute force": ["brute-force"],
  constructive: ["constructive"],
  "constructive algorithms": ["constructive"],
  sortings: ["sorting"],
  strings: ["strings"],
  hashing: ["strings", "hashing"],
  "data structures": ["segment-tree"],
  dsu: ["union-find"],
  graphs: ["graphs"],
  "dfs and similar": ["graphs"],
  "shortest paths": ["shortest-paths"],
  trees: ["trees"],
  bitmasks: ["bit-manipulation", "bitmask-dp"],
  geometry: ["geometry"],
  games: ["games"],
  matrices: ["matrix"],
  interactive: ["interactive"],
  "graph matchings": ["flows"],
  flows: ["flows"],
  "divide and conquer": ["binary-search"],
  "string suffix structures": ["strings"],
  fft: ["math"],
  "meet-in-the-middle": ["brute-force"],
  "ternary search": ["binary-search"],
  "2-sat": ["graphs"],
  "chinese remainder theorem": ["math"],
  "expression parsing": ["stack"],
  // LeetCode (names and slugs, lower-cased)
  array: ["hashing"],
  "hash table": ["hashing"],
  "hash-table": ["hashing"],
  string: ["strings"],
  "sliding window": ["sliding-window"],
  "sliding-window": ["sliding-window"],
  "two-pointers": ["two-pointers"],
  "binary-search": ["binary-search"],
  "prefix sum": ["prefix-sums"],
  "prefix-sum": ["prefix-sums"],
  sorting: ["sorting"],
  stack: ["stack"],
  "monotonic stack": ["monotonic-stack"],
  "monotonic-stack": ["monotonic-stack"],
  "monotonic queue": ["monotonic-stack"],
  "monotonic-queue": ["monotonic-stack"],
  "linked list": ["linked-list"],
  "linked-list": ["linked-list"],
  "heap (priority queue)": ["heap"],
  "heap-priority-queue": ["heap"],
  trie: ["trie"],
  tree: ["trees"],
  "binary tree": ["trees"],
  "binary-tree": ["trees"],
  "binary search tree": ["trees"],
  "binary-search-tree": ["trees"],
  "depth-first search": ["graphs"],
  "depth-first-search": ["graphs"],
  "breadth-first search": ["graphs"],
  "breadth-first-search": ["graphs"],
  graph: ["graphs"],
  "union find": ["union-find"],
  "union-find": ["union-find"],
  "shortest path": ["shortest-paths"],
  "shortest-path": ["shortest-paths"],
  "minimum spanning tree": ["mst"],
  "minimum-spanning-tree": ["mst"],
  "topological sort": ["topo-sort"],
  "topological-sort": ["topo-sort"],
  backtracking: ["backtracking"],
  "dynamic programming": ["dp-1d"],
  "dynamic-programming": ["dp-1d"],
  memoization: ["dp-1d"],
  "bit manipulation": ["bit-manipulation"],
  "bit-manipulation": ["bit-manipulation"],
  bitmask: ["bitmask-dp"],
  "segment tree": ["segment-tree"],
  "segment-tree": ["segment-tree"],
  "binary indexed tree": ["segment-tree"],
  "binary-indexed-tree": ["segment-tree"],
  design: ["design"],
  "data stream": ["design"],
  "data-stream": ["design"],
  simulation: ["simulation"],
  matrix: ["matrix"],
  "game theory": ["games"],
  "game-theory": ["games"],
  "number-theory": ["math"],
  "rolling hash": ["strings"],
  "string matching": ["strings"],
  "counting": ["combinatorics"],
  "probability and statistics": ["probability"],
  "interval": ["intervals"],
};

export function conceptsForTags(tags: string[]): string[] {
  const out = new Set<string>();
  for (const t of tags) for (const c of TAG_MAP[t.toLowerCase()] ?? []) out.add(c);
  return [...out];
}
