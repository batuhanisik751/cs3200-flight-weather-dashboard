import { describe, expect, it } from "vitest";
import { airlineNames } from "./contract";

describe("airlineNames", () => {
  it("uses the lookup's names without Inc. and the like", () => {
    const names = airlineNames([
      { carrier_code: "AA", carrier_name: "American Airlines Inc." },
      { carrier_code: "WN", carrier_name: "Southwest Airlines Co." },
    ]);
    expect(names.AA).toBe("American Airlines");
    expect(names.WN).toBe("Southwest Airlines");
  });

  it("keeps the built-in name when the lookup only has the code", () => {
    const names = airlineNames([
      { carrier_code: "9E", carrier_name: "9E" },
      { carrier_code: "QX", carrier_name: "QX" },
      { carrier_code: "G4", carrier_name: "Allegiant Air" },
    ]);
    expect(names["9E"]).toBe("Endeavor Air");
    expect(names.QX).toBe("Horizon Air");
    expect(names.G4).toBe("Allegiant Air");
  });
});
