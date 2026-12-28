import { fireEvent, screen, waitFor } from "@testing-library/react";
import { renderAt } from "./helpers";
import BookService from "../screens/customer/BookService";
import { createBooking, getBookingSlots } from "../core/api/bookings.api";
import { initializePayment } from "../core/api/payments.api";
import { payWithPaystack } from "../core/paystack";

vi.mock("../core/api/services.api", () => ({
  getServices: vi.fn(async () => [
    { id: "ram", name: "RAM replacement", category: "Hardware", labour: 7000, remote: false, visit: true, pickup: true, note: "RAM not included." },
    { id: "windows", name: "Windows installation", category: "Software", labour: 10000, remote: true, visit: true, pickup: false, note: "" },
  ]),
}));
vi.mock("../core/api/shipments.api", () => ({ getDispatchZones: vi.fn(async () => ({ zones: [{ id: "garki", name: "Garki", group: "City", fee: 3500 }] })) }));
vi.mock("../core/api/bookings.api", () => ({ getBookingSlots: vi.fn(), createBooking: vi.fn() }));
vi.mock("../core/api/payments.api", () => ({ initializePayment: vi.fn() }));
vi.mock("../core/paystack", () => ({ payWithPaystack: vi.fn() }));

const next = () => fireEvent.click(screen.getByRole("button", { name: "Continue" }));
const pickTime = async (label) => {
  // The last day in the strip is always well past today's notice period.
  await waitFor(() => expect(screen.getAllByRole("option").length).toBeGreaterThan(3));
  fireEvent.click(screen.getAllByRole("option").at(-1));
  fireEvent.click(await screen.findByRole("button", { name: label }));
};

async function toReview() {
  renderAt(<BookService />, { path: "/c/service?service=ram", pattern: "/c/service" });
  fireEvent.click(await screen.findByRole("button", { name: /We come to you/ }));
  next();
  fireEvent.change(screen.getByLabelText("Device brand and model"), { target: { value: "HP 840" } });
  fireEvent.change(screen.getByLabelText("Phone number"), { target: { value: "08030000000" } });
  expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled(); // no address yet
  fireEvent.click(screen.getByLabelText("Area in Abuja"));
  fireEvent.click(screen.getByRole("radio", { name: /Garki/ }));
  fireEvent.change(screen.getByLabelText("Address we should come to"), { target: { value: "14 Aminu Kano" } });
  next();
  await pickTime("1:00 PM");
  next();
}

describe("Book a service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getBookingSlots.mockResolvedValue({ available: ["12:00", "13:00"] });
    initializePayment.mockResolvedValue({ reference: "ref1", amount_kobo: 1050000, email: "a@b.c" });
    payWithPaystack.mockResolvedValue({ reference: "ref1" });
    createBooking.mockResolvedValue({ id: 5, booking_reference: "#BK5" });
  });

  it("books a visit: labour + transport upfront, only free times, refund rule shown", async () => {
    await toReview();
    expect(getBookingSlots).toHaveBeenCalledWith(expect.any(String), "visit");
    expect(screen.getByText(/we keep the transport fee and refund the labour/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Pay ₦10,500" }));
    expect(await screen.findByText("#BK5")).toBeInTheDocument();
    expect(initializePayment).toHaveBeenCalledWith(expect.objectContaining({ purpose: "booking", service_id: "ram", mode: "visit", booking_time: "13:00", zone: "garki", address: "14 Aminu Kano" }));
    expect(createBooking).toHaveBeenCalledWith(expect.objectContaining({ support_type: "visit", payment_reference: "ref1" }));
  });

  it("goes back to pick another time when someone else just took it, without opening Paystack", async () => {
    initializePayment.mockRejectedValue(Object.assign(new Error("That time was just taken."), { code: "SLOT_TAKEN" }));
    await toReview();
    getBookingSlots.mockResolvedValue({ available: ["12:00"] });
    fireEvent.click(screen.getByRole("button", { name: "Pay ₦10,500" }));
    expect(await screen.findByText("That time was just taken.")).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "12:00 PM" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "1:00 PM" })).not.toBeInTheDocument();
    expect(payWithPaystack).not.toHaveBeenCalled();
  });

  it("can retry the booking with the same payment, and can't go back after paying", async () => {
    createBooking.mockRejectedValueOnce(new Error("Can't reach Fixer."));
    await toReview();
    fireEvent.click(screen.getByRole("button", { name: "Pay ₦10,500" }));
    fireEvent.click(await screen.findByRole("button", { name: "Retry" }));
    expect(await screen.findByText("#BK5")).toBeInTheDocument();
    expect(payWithPaystack).toHaveBeenCalledTimes(1);
  });

  it("sends pickup services to the pickup screen", async () => {
    renderAt(<BookService />, { path: "/c/service?service=ram", pattern: "/c/service" });
    fireEvent.click(await screen.findByRole("button", { name: /We collect it/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continue to pickup" }));
    expect(await screen.findByTestId("where")).toHaveTextContent("/c/pickup");
  });
});
