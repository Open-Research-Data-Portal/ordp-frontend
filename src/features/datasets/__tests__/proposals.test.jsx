import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import ProposalDetailPage from "../pages/ProposalDetailPage";
import * as datasetsApi from "../hooks/datasetsApi";
import * as authContext from "../../../context/useAuth";

vi.mock("../hooks/datasetsApi", () => ({
  getProposalDetail: vi.fn(),
  getProposalComparison: vi.fn(),
  submitDatasetProposal: vi.fn(),
  cancelDatasetProposal: vi.fn(),
  resubmitProposal: vi.fn(),
  rebaseStaleProposal: vi.fn(),
  voteOnProposal: vi.fn(),
  requestProposalChanges: vi.fn(),
  publishProposal: vi.fn(),
  resolveProposalTie: vi.fn(),
}));

vi.mock("../../../context/useAuth", () => ({
  useAuth: vi.fn(),
}));

// Mock layout so we focus on page content
vi.mock("../../../layouts/DashboardAwareLayout", () => ({
  default: ({ children }) => <div data-testid="layout">{children}</div>,
}));

describe("ProposalDetailPage - Tie Break and Stale Workflow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("displays tie alert and allows admin to resolve voting tie with rationale", async () => {
    authContext.useAuth.mockReturnValue({
      user: { id: "admin-1", username: "sysadmin", role: "admin", is_staff: true },
    });

    const proposal = {
      id: "prop-123",
      dataset: "ds-1",
      dataset_title: "Hydrological Data in Awash Basin",
      status: "pending_review",
      base_release_version: "1.0.0",
      is_stale: false,
      votes: [
        { reviewer_name: "Dr. Kebede", vote: "approve", created_at: "2026-11-14T10:00:00Z" },
        { reviewer_name: "Dr. Almaz", vote: "reject", reason: "Missing metadata", created_at: "2026-11-14T11:00:00Z" },
      ],
      created_at: "2026-11-14T09:00:00Z",
    };

    datasetsApi.getProposalDetail.mockResolvedValue(proposal);
    datasetsApi.getProposalComparison.mockResolvedValueOnce({
      metadata_diff: { has_changes: false, items: [] },
      file_diff: { has_changes: false, added: [], replaced: [], removed: [], unchanged: [] },
      classification: { minimum_change_type: "minor" },
    });
    datasetsApi.resolveProposalTie.mockResolvedValueOnce({
      ...proposal,
      status: "approved",
    });

    render(
      <MemoryRouter initialEntries={["/datasets/ds-1/proposals/prop-123"]}>
        <Routes>
          <Route path="/datasets/:id/proposals/:proposalId" element={<ProposalDetailPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Hydrological Data in Awash Basin")).toBeInTheDocument();
    });

    // Verify Tie Alert is shown
    expect(screen.getByText("Voting Tie Reached")).toBeInTheDocument();
    expect(screen.getByText(/Voting has reached a tie \(1 approve, 1 reject\)/i)).toBeInTheDocument();

    // Verify Admin sees "Resolve Tie" button
    const resolveTieBtn = screen.getByRole("button", { name: /Resolve Tie/i });
    expect(resolveTieBtn).toBeInTheDocument();

    // Open Tie Break modal
    fireEvent.click(resolveTieBtn);
    expect(screen.getByText("Resolve Voting Tie")).toBeInTheDocument();
    expect(screen.getByText(/As an administrator, you may resolve this voting deadlock/i)).toBeInTheDocument();

    // Fill in required rationale
    const rationaleInput = screen.getByPlaceholderText(/Explain the administrative justification/i);
    fireEvent.change(rationaleInput, {
      target: { value: "Reviewer concerns have been addressed in complementary report." },
    });

    // Click Record Tie Resolution
    const recordBtn = screen.getByRole("button", { name: /Record Tie Resolution/i });
    fireEvent.click(recordBtn);

    await waitFor(() => {
      expect(datasetsApi.resolveProposalTie).toHaveBeenCalledWith("prop-123", {
        decision: "approved",
        reason: "Reviewer concerns have been addressed in complementary report.",
      });
    });
  });

  it("displays stale proposal warning and triggers rebase for submitter", async () => {
    authContext.useAuth.mockReturnValue({
      user: { id: "user-author", username: "author", role: "researcher" },
    });

    const proposal = {
      id: "prop-456",
      dataset: "ds-2",
      dataset_title: "Addis Ababa Air Quality",
      status: "draft",
      base_release_version: "1.0.0",
      is_stale: true,
      submitted_by: { id: "user-author", username: "author" },
      votes: [],
      created_at: "2026-11-14T09:00:00Z",
    };

    datasetsApi.getProposalDetail.mockResolvedValue(proposal);
    datasetsApi.getProposalComparison.mockResolvedValueOnce(null);
    datasetsApi.rebaseStaleProposal.mockResolvedValueOnce({
      ...proposal,
      is_stale: false,
      base_release_version: "1.1.0",
    });

    render(
      <MemoryRouter initialEntries={["/datasets/ds-2/proposals/prop-456"]}>
        <Routes>
          <Route path="/datasets/:id/proposals/:proposalId" element={<ProposalDetailPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Addis Ababa Air Quality")).toBeInTheDocument();
    });

    // Stale banner
    expect(screen.getByText("Proposal is Stale")).toBeInTheDocument();
    expect(screen.getByText(/A newer dataset release has been published/i)).toBeInTheDocument();

    // Submitter can rebase
    const rebaseBtn = screen.getByRole("button", { name: /Rebase Proposal/i });
    expect(rebaseBtn).toBeInTheDocument();
    fireEvent.click(rebaseBtn);

    await waitFor(() => {
      expect(datasetsApi.rebaseStaleProposal).toHaveBeenCalledWith("prop-456");
    });
  });
});
