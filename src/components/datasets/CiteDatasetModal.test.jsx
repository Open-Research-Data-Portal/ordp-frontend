// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import CiteDatasetModal from "./CiteDatasetModal";
import * as sharingApi from "../../api/sharing";

vi.mock("../../api/sharing", () => ({
  getDatasetCitation: vi.fn(),
  logCitationExport: vi.fn(),
  getCitationDownloadUrl: vi.fn(
    (id, { format }) => `/api/datasets/${id}/citation/download/?format=${format}`
  ),
}));

describe("CiteDatasetModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });
    sharingApi.logCitationExport.mockResolvedValue({ logged: true });
    sharingApi.getDatasetCitation.mockResolvedValue({
      dataset_id: "ds-1",
      release_id: "rel-1",
      version: "1.0.0",
      title: "AASTU Soil Moisture Dataset",
      identifier: "ordp:10.0001/soil-v1",
      identifier_type: "ordp_pid",
      is_doi_fallback: true,
      url: "https://ordp.aastu.edu.et/id/ordp:10.0001/soil-v1",
      license: {
        key: "CC-BY-4.0",
        name: "Creative Commons Attribution 4.0",
        url: "https://creativecommons.org/licenses/by/4.0/",
        is_restricted: false,
        credit_requirement:
          "Attribution required under Creative Commons Attribution 4.0: Please cite this dataset and credit the creator(s).",
        custom_terms: "Credit AASTU Lab in acknowledgements.",
      },
      formats: {
        apa: "Abebe, T. (2026). AASTU Soil Moisture Dataset (Version 1.0.0) [Data set].",
        ieee: 'T. Abebe, "AASTU Soil Moisture Dataset," Version 1.0.0, 2026.',
        bibtex: "@dataset{abebe2026aastu,\n  title = {AASTU Soil Moisture Dataset}\n}",
        ris: "TY  - DATA\nTI  - AASTU Soil Moisture Dataset\nER  - ",
      },
    });
  });

  it("renders APA, IEEE, BibTeX, RIS tabs, ORDP PID fallback, and license credit info", async () => {
    render(
      <CiteDatasetModal
        dataset={{ id: "ds-1", title: "AASTU Soil Moisture Dataset" }}
        releaseId="rel-1"
        onClose={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/Using ORDP PID fallback/i)).toBeInTheDocument();
    });

    expect(
      screen.getByText(/AASTU Soil Moisture Dataset \(Version 1\.0\.0\)/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Attribution required under Creative Commons Attribution 4\.0/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Credit AASTU Lab in acknowledgements\./i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "BibTeX" }));
    expect(screen.getByText(/@dataset\{abebe2026aastu/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Copy BIBTEX/i }));
    await waitFor(() => {
      expect(sharingApi.logCitationExport).toHaveBeenCalledWith("ds-1", {
        releaseId: "rel-1",
        format: "bibtex",
      });
    });

    fireEvent.click(screen.getByRole("button", { name: "RIS" }));
    expect(screen.getByText(/TY\s+-\s+DATA/i)).toBeInTheDocument();
  });
});
