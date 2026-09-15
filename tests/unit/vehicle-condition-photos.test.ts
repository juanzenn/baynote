import { describe, expect, it } from "vitest";

import {
  MAX_CONDITION_PHOTOS_PER_VEHICLE,
  vehicleConditionPhotoPath,
  vehicleConditionPhotoPrefix,
  vehicleCoverPath,
} from "@/lib/supabase/storage";

describe("vehicle condition photo storage paths", () => {
  const workshopId = "ws-abc";
  const vehicleId = "veh-123";

  it("keeps cover and condition under the vehicle prefix but separate folders", () => {
    expect(vehicleCoverPath(workshopId, vehicleId)).toBe(
      "ws-abc/vehicles/veh-123/cover",
    );
    expect(vehicleConditionPhotoPrefix(workshopId, vehicleId)).toBe(
      "ws-abc/vehicles/veh-123/condition/",
    );
    expect(vehicleConditionPhotoPath(workshopId, vehicleId, "shot.jpg")).toBe(
      "ws-abc/vehicles/veh-123/condition/shot.jpg",
    );
  });

  it("caps condition photos similarly to job photos", () => {
    expect(MAX_CONDITION_PHOTOS_PER_VEHICLE).toBe(20);
  });
});
