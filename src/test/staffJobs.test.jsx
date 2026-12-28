import { fireEvent, screen, waitFor } from "@testing-library/react";
import { renderAt } from "./helpers";
import AdminMyJobs from "../screens/admin/AdminMyJobs";
import AdminRepairDetail from "../screens/admin/AdminRepairDetail";
import { listMyAppointments, listMyRepairs, takeDeviceIn } from "../core/api/technician.api";
import { getShipment, updateSpecialist } from "../core/api/shipments.api";

vi.mock("../core/session", async (original) => ({ ...(await original()), getStoredUser: () => ({ id: 1, role: "admin", first_name: "David" }) }));
vi.mock("../core/api/technician.api", async (original) => ({
  ...(await original()),
  listMyAppointments: vi.fn(async () => []),
  listMyRepairs: vi.fn(async () => []),
  listMyTickets: vi.fn(async () => []),
  takeDeviceIn: vi.fn(async () => ({})),
}));
vi.mock("../core/api/shipments.api", async (original) => ({ ...(await original()), getShipment: vi.fn(), updateSpecialist: vi.fn(async () => ({})) }));

const repair = { id: 3, reference: "FXR-3", name: "Ada", brand: "HP", device: "Laptop", fault: "No power", status: "repair", technician_id: 1, fee_amount: 3000, events: [] };

describe("admin My jobs", () => {
  it("shows a repair the admin assigned to themselves", async () => {
    listMyRepairs.mockResolvedValue([repair]);
    renderAt(<AdminMyJobs />, { path: "/a/my-jobs" });
    fireEvent.click(await screen.findByText("Ada"));
    expect(screen.getByRole("button", { name: "Mark repaired" })).toBeInTheDocument();
  });

  it("takes a device away from a visit", async () => {
    listMyAppointments.mockResolvedValue([
      { id: 9, booking_reference: "#BK9", support_type: "visit", status: "confirmed", customer_name: "Bola", customer_phone: "08030000000", device: "Dell 5400", issue_summary: "Won't boot", visit_address: "1 Aba St", visit_area: "Garki", service_name: "Diagnosis" },
    ]);
    renderAt(<AdminMyJobs />, { path: "/a/my-jobs" });
    fireEvent.click(await screen.findByText("Bola"));
    expect(screen.getByText(/1 Aba St, Garki, Abuja/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Take device for repair" }));
    fireEvent.click(screen.getByRole("button", { name: "Take device" }));
    await waitFor(() => expect(takeDeviceIn).toHaveBeenCalledWith(9, { device: "Laptop", brand: "Dell 5400", fault: "Won't boot" }));
  });
});

describe("admin repair: specialist", () => {
  it("sends a device to a specialist", async () => {
    getShipment.mockResolvedValue({ ...repair, next_actions: { statuses: [], awaiting_technician: true, can_send_to_specialist: true } });
    renderAt(<AdminRepairDetail />, { path: "/a/repairs/3", pattern: "/a/repairs/:id" });
    expect(await screen.findByText(/This repair is yours/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Send to specialist" }));
    fireEvent.change(screen.getByLabelText("Who has it"), { target: { value: "Emeka, Banex" } });
    fireEvent.click(screen.getByRole("button", { name: "Mark as with specialist" }));
    await waitFor(() => expect(updateSpecialist).toHaveBeenCalledWith(3, { action: "send", name: "Emeka, Banex", cost: null }));
  });
});
