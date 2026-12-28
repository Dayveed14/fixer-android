import { it, expect } from "vitest";
import { cancelWarning } from "./bookingTypes";

const visit = {
  support_type: "visit",
  booking_date: "2026-11-05T00:00:00.000Z",
  booking_time: "11:00:00",
  amount: "11000.00",
  labour_amount: "7000.00",
  transport_fee: "4000.00",
};

it("tells the customer what they'll get back", () => {
  expect(cancelWarning(visit, new Date("2026-11-04T22:59:00Z"))).toContain("full refund of ₦11,000");
  const sameDay = cancelWarning(visit, new Date("2026-11-04T23:01:00Z"));
  expect(sameDay).toContain("labour (₦7,000)");
  expect(sameDay).toContain("keep the transport fee (₦4,000)");
  expect(cancelWarning(visit, new Date("2026-11-05T10:00:00Z"))).toContain("already started");
  expect(cancelWarning({ ...visit, support_type: "voice" })).toBe("Cancel this appointment?");
});
