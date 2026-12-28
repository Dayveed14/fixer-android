import { fireEvent, screen, waitFor } from "@testing-library/react";
import { renderAt } from "./helpers";
import AdminPayments from "../screens/admin/AdminPayments";
import { addIncomeEntry, getIncome } from "../core/api/income.api";

vi.mock("../core/api/income.api", () => ({ getIncome: vi.fn(), addIncomeEntry: vi.fn(async () => ({ id: 1 })), removeIncomeEntry: vi.fn() }));

const DATA = {
  month: "2026-12", can_add: true, previous_income: 20000, change_percent: 25,
  totals: { paid: 53000, transport: 6000, returned: 0, calls: 5000, services: 7000, repairs: 35000, received: 0, part: 20000, specialist: 2000, refund: 0, other: 0, income: 25000 },
  lines: [
    { id: "T1", group: "services", date: "2026-12-12", title: "RAM replacement", customer: "Ada Obi", paid: 10000, transport: 3000, returned: 0, income: 7000, note: null, job: { type: "booking", id: 4, reference: "#BK4" } },
    { id: "entry-9", entry_id: 9, group: "part", date: "2026-12-12", title: "8GB RAM", income: -20000, job: null },
  ],
};

describe("admin income", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getIncome.mockResolvedValue(DATA);
  });

  it("opens on income, and adds a part to a job", async () => {
    renderAt(<AdminPayments />, { path: "/a/payments" });
    expect(await screen.findByText("₦25,000")).toBeInTheDocument();
    expect(screen.getByText("Income · 25% more than November")).toBeInTheDocument();
    fireEvent.click(screen.getByText("RAM replacement"));
    fireEvent.click(screen.getByRole("button", { name: "Add a cost for this job" }));
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Amount (₦)"), { target: { value: "20000" } });
    fireEvent.change(screen.getByLabelText("What for?"), { target: { value: "8GB RAM" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(getIncome).toHaveBeenCalledTimes(2));
    expect(addIncomeEntry).toHaveBeenCalledWith(expect.objectContaining({ kind: "part", amount: 20000, job: { type: "booking", id: 4 } }));
  });
});
