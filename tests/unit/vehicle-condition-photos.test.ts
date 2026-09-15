import { describe, expect, it } from "vitest";

import {
  MAX_CONDITION_PHOTOS_PER_VEHICLE,
  vehicleConditionPhotoPath,
  vehicleConditionPhotoPrefix,
  vehicleCoverPath,
} from "@/lib/supabase/storage";

describe("vehicle condition photo storage paths", () => {
  const userId = "user-abc";
  const vehicleId = "veh-123";

  it("keeps cover and condition under the vehicle prefix but separate folders", () => {
    expect(vehicleCoverPath(userId, vehicleId)).toBe(
      "user-abc/vehicles/veh-123/cover",
    );
    expect(vehicleConditionPhotoPrefix(userId, vehicleId)).toBe(
      "user-abc/vehicles/veh-123/condition/",
    );
    expect(vehicleConditionPhotoPath(userId, vehicleId, "shot.jpg")).toBe(
      "user-abc/vehicles/veh-123/condition/shot.jpg",
    );
  });

  it("caps condition photos similarly to job photos", () => {
    expect(MAX_CONDITION_PHOTOS_PER_VEHICLE).toBe(20);
  });
});
