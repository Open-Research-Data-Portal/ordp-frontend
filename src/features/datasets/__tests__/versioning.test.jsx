import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import PidDoiCard from "../components/PidDoiCard";
import CitationCard from "../components/CitationCard";
import ChangeComparisonView from "../components/ChangeComparisonView";
import ReleaseCompareModal from "../components/ReleaseCompareModal";
import * as datasetsApi from "../hooks/datasetsApi";

vi.mock("../hooks/datasetsApi", () => ({
  getDatasetReleases: vi.fn(),
  compareReleases: vi.fn(),
  getReleaseFileDownloadUrl: vi.fn((dsId, relId, fileId) => `/api/datasets/${dsId}/releases/${relId}/files/${fileId}/download/`),
}));

describe("Persistent Identifiers (PidDoiCard)", () => {
  it("renders Concept PID and never displays unregistered DOI as registered", () => {
    const dataset = {
      id: "ds-1",
      ordp_concept_pid: "ordp:aastu.edu.et:ds.sample1",
      doi: null,
      doi_status: "pending",
    };

    render(
      <MemoryRouter>
        <PidDoiCard dataset={dataset} />
      </MemoryRouter>
    );

    // Concept PID displayed
    expect(screen.getByText("ordp:aastu.edu.et:ds.sample1")).toBeInTheDocument();
    expect(screen.getByText("ORDP Internal")).toBeInTheDocument();

    // DOI status shows pending badge, not registered
    expect(screen.getByText("Registration Pending")).toBeInTheDocument();
    expect(screen.getByText(/Registration in progress via DataCite/i)).toBeInTheDocument();
    // Must NOT have a link to doi.org
    expect(screen.queryByRole("link", { name: /10\./i })).toBeNull();
  });

  it("renders registered DOI with external resolver link when registered", () => {
    const dataset = {
      id: "ds-2",
      ordp_concept_pid: "ordp:aastu.edu.et:ds.sample2",
      doi: "10.1234/ordp.sample2",
      doi_status: "registered",
    };

    render(
      <MemoryRouter>
        <PidDoiCard dataset={dataset} />
      </MemoryRouter>
    );

    expect(screen.getByText("10.1234/ordp.sample2")).toBeInTheDocument();
    expect(screen.getByText("Registered")).toBeInTheDocument();
    const link = screen.getByRole("link", { name: /10\.1234\/ordp\.sample2/i });
    expect(link).toHaveAttribute("href", "https://doi.org/10.1234/ordp.sample2");
  });

  it("uses configurable resolver doi_url when provided (e.g. DataCite Test Fabrica)", () => {
    const dataset = {
      id: "ds-fabrica",
      ordp_concept_pid: "ORDP-DS-10001",
      doi: "10.99999/ordp-ds-10001",
      doi_status: "registered",
      doi_url: "https://handle.test.datacite.org/10.99999/ordp-ds-10001",
    };

    render(
      <MemoryRouter>
        <PidDoiCard dataset={dataset} />
      </MemoryRouter>
    );

    const link = screen.getByRole("link", { name: /10\.99999\/ordp-ds-10001/i });
    expect(link).toHaveAttribute(
      "href",
      "https://handle.test.datacite.org/10.99999/ordp-ds-10001"
    );
  });

  it("renders release Version PID and Version DOI when release is provided", () => {
    const dataset = {
      id: "ds-3",
      ordp_concept_pid: "ordp:aastu.edu.et:ds.concept3",
      doi_status: "not_configured",
    };
    const release = {
      id: "rel-1",
      version: "1.2.0",
      ordp_version_pid: "ordp:aastu.edu.et:ds.concept3.v1.2.0",
      doi: "10.1234/ordp.rel1",
      doi_status: "registered",
    };

    render(
      <MemoryRouter>
        <PidDoiCard dataset={dataset} release={release} />
      </MemoryRouter>
    );

    expect(screen.getByText("ordp:aastu.edu.et:ds.concept3.v1.2.0")).toBeInTheDocument();
    expect(screen.getByText("Release Version PID (v1.2.0)")).toBeInTheDocument();
    expect(screen.getByText("10.1234/ordp.rel1")).toBeInTheDocument();
  });
});

describe("Academic Citations (CitationCard)", () => {
  it("formats APA citation with registered DOI", () => {
    const dataset = {
      title: "Soil Composition in Akaki Basin",
      doi: "10.1234/soil.akaki",
      doi_status: "registered",
      metadata: {
        creators: [{ name: "Dr. Abebe Bekele" }],
      },
      published_at: "2026-03-15T10:00:00Z",
    };

    render(<CitationCard dataset={dataset} />);

    expect(screen.getByText(/Dr\. Abebe Bekele/)).toBeInTheDocument();
    expect(screen.getByText(/Soil Composition in Akaki Basin/)).toBeInTheDocument();
    expect(screen.getByText(/https:\/\/doi\.org\/10\.1234\/soil\.akaki/)).toBeInTheDocument();
  });

  it("falls back to ORDP PID if DOI is unregistered", () => {
    const dataset = {
      title: "Urban Traffic Sensor Data",
      ordp_concept_pid: "ordp:aastu.edu.et:ds.traffic",
      doi: null,
      doi_status: "pending",
      published_at: "2026-01-10T10:00:00Z",
      owner: { first_name: "Tadesse", last_name: "Chala" },
    };

    render(<CitationCard dataset={dataset} />);

    expect(screen.getByText(/Tadesse Chala/)).toBeInTheDocument();
    expect(screen.getByText(/https:\/\/ordp\.aastu\.edu\.et\/id\/ordp:aastu\.edu\.et:ds\.traffic/)).toBeInTheDocument();
  });

  it("switches to BibTeX and Harvard formats", () => {
    const dataset = {
      title: "Atmospheric Aerosols",
      ordp_concept_pid: "ordp:aastu.edu.et:ds.aerosol",
      published_at: "2025-05-01T10:00:00Z",
      owner: { first_name: "Sara", last_name: "Girma" },
    };

    render(<CitationCard dataset={dataset} />);

    // Switch to BibTeX
    fireEvent.click(screen.getByRole("button", { name: "BibTeX" }));
    expect(screen.getByText(/@misc{ordp_sara_2025/)).toBeInTheDocument();
    expect(screen.getByText(/howpublished = {\\url{https:\/\/ordp\.aastu\.edu\.et\/id\/ordp:aastu\.edu\.et:ds\.aerosol}}/)).toBeInTheDocument();

    // Switch to Harvard
    fireEvent.click(screen.getByRole("button", { name: "Harvard" }));
    expect(screen.getByText(/Sara Girma, 2025\. Atmospheric Aerosols/)).toBeInTheDocument();
  });
});

describe("Change Comparison (ChangeComparisonView)", () => {
  it("renders metadata diff, file diff, and recommended SemVer classification", () => {
    const metadataDiff = {
      has_changes: true,
      items: [
        {
          path: "description",
          previous: "Initial draft description",
          proposed: "Expanded methodology description with sensor calibration notes",
          change_type: "modified",
        },
        {
          path: "keywords",
          previous: ["soil"],
          proposed: ["soil", "nitrogen"],
          change_type: "modified",
        },
      ],
    };

    const fileDiff = {
      has_changes: true,
      added: [
        {
          filename: "nitrogen_levels.csv",
          file_size: 4096,
          checksum_sha256: "abcdef1234567890abcdef1234567890",
          logical_file_id: "log-1",
        },
      ],
      replaced: [],
      removed: [],
      unchanged: [
        {
          filename: "sensor_raw.csv",
          file_size: 10240,
          logical_file_id: "log-2",
        },
      ],
    };

    const classification = {
      minimum_change_type: "minor",
      reasons: ["New data file 'nitrogen_levels.csv' added backward-compatibly."],
    };

    render(
      <ChangeComparisonView
        metadataDiff={metadataDiff}
        fileDiff={fileDiff}
        classification={classification}
        baseVersion="1.0.0"
        targetVersion="Proposed"
      />
    );

    // SemVer badge
    expect(screen.getByText("minor release recommended")).toBeInTheDocument();
    expect(screen.getByText("New data file 'nitrogen_levels.csv' added backward-compatibly.")).toBeInTheDocument();

    // Metadata changes
    expect(screen.getByText("description")).toBeInTheDocument();
    expect(screen.getByText("Initial draft description")).toBeInTheDocument();
    expect(screen.getByText("Expanded methodology description with sensor calibration notes")).toBeInTheDocument();

    // File changes
    expect(screen.getByText("nitrogen_levels.csv")).toBeInTheDocument();
    expect(screen.getByText("+1 added")).toBeInTheDocument();
  });
});

describe("Release Comparison Modal (ReleaseCompareModal)", () => {
  it("loads releases and renders comparison diff", async () => {
    const releases = [
      { id: "rel-2", version: "1.1.0", published_at: "2026-04-01T00:00:00Z", status: "published" },
      { id: "rel-1", version: "1.0.0", published_at: "2026-03-01T00:00:00Z", status: "published" },
    ];
    datasetsApi.getDatasetReleases.mockResolvedValueOnce(releases);
    datasetsApi.compareReleases.mockResolvedValueOnce({
      base_release: { id: "rel-1", version: "1.0.0" },
      target_release: { id: "rel-2", version: "1.1.0" },
      metadata_diff: {
        has_changes: true,
        items: [{ path: "keywords", previous: ["v1"], proposed: ["v1", "v2"], change_type: "modified" }],
      },
      file_diff: {
        has_changes: false,
        added: [],
        replaced: [],
        removed: [],
        unchanged: [],
      },
    });

    const onClose = vi.fn();
    render(
      <ReleaseCompareModal
        datasetId="ds-test"
        initialBaseId="rel-1"
        initialTargetId="rel-2"
        onClose={onClose}
      />
    );

    await waitFor(() => {
      expect(screen.getByText("Compare Dataset Releases")).toBeInTheDocument();
    });

    await waitFor(() => {
      expect(screen.getByText("keywords")).toBeInTheDocument();
    });
  });
});
