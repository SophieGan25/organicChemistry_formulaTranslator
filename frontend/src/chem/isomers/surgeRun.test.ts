import { describe, expect, it } from "vitest";
import { FORMULA_IMPOSSIBLE, FORMULA_TOO_LARGE, isSurgeFormula, runSurge } from "./surgeRun";

const far = () => Date.now() + 10_000;

describe("runSurge (WebAssembly)", () => {
  it("lists every isomer of a small formula and finishes on its own", async () => {
    const r = await runSurge("C4H10", 4, 50, far());
    expect(r.complete).toBe(true);
    expect(r.lines.sort()).toEqual(["CC(C)C", "CCCC"]);
  });

  it("matches the native build counts", async () => {
    expect((await runSurge("C5H10", 4, 50, far())).lines).toHaveLength(10);
    expect((await runSurge("C8H18", 4, 50, far())).lines).toHaveLength(18);
  });

  // C25H52 and not larger: these two tests must also pass on a slow build machine
  it("stops a large formula at the line limit, fast", async () => {
    const t0 = Date.now();
    const r = await runSurge("C25H52", 4, 50, far());
    expect(r.complete).toBe(false);
    expect(r.lines).toHaveLength(50);
    expect(Date.now() - t0).toBeLessThan(3000);
  });

  it("stops at the deadline", async () => {
    const r = await runSurge("C25H52", 4, 1_000_000, Date.now() + 200);
    expect(r.complete).toBe(false);
    expect(r.lines.length).toBeGreaterThan(0);
  });

  it("gives only the unbranched chain at max degree 2", async () => {
    expect((await runSurge("C12H26", 2, 50, far())).lines).toEqual(["CCCCCCCCCCCC"]);
  });

  it("can run again after a stopped run", async () => {
    await runSurge("C20H42", 4, 5, far());
    expect((await runSurge("C4H10", 4, 50, far())).lines).toHaveLength(2);
  });

  it("rejects anything that is not a plain formula", async () => {
    expect(isSurgeFormula("C4H10")).toBe(true);
    expect(isSurgeFormula("C2H5Cl")).toBe(true);
    for (const bad of ["", "-u", "C4H10 -oFILE", "Xx2", "H2O", "c4h10", "Cl2", "HCl"]) expect(isSurgeFormula(bad)).toBe(false);
    await expect(runSurge("-oFILE", 4, 50, far())).rejects.toThrow();
  });

  it("reports formulas that no molecule can have, and formulas that are too large", async () => {
    await expect(runSurge("CH5", 4, 50, far())).rejects.toThrow(FORMULA_IMPOSSIBLE);
    await expect(runSurge("C70H142", 4, 50, far())).rejects.toThrow(FORMULA_TOO_LARGE);
    await expect(runSurge("C64H130", 4, 50, far())).rejects.toThrow(FORMULA_TOO_LARGE); // would crash Surge
  });
});
