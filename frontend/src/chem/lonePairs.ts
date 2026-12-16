const VALENCE_ELECTRONS: Record<string, number> = { N: 5, O: 6, F: 7, Cl: 7, Br: 7, I: 7 };

/** The lone pairs on an atom: its valence electrons that are in no bond, two by two. `bonds`: the sum of its bond orders, with the bonds to hydrogen. */
export const lonePairs = (el: string, charge: number, bonds: number) => (el in VALENCE_ELECTRONS ? Math.max(0, Math.floor((VALENCE_ELECTRONS[el] - charge - bonds) / 2)) : 0);
