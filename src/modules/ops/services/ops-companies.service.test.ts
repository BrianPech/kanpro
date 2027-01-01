import { describe, expect, it } from "vitest";
import {
  filterAndSortOpsCompanies,
  normalizeCompanyStatus,
  type OpsCompanyListItem,
} from "./ops-companies.service";

const SAMPLE_COMPANIES: OpsCompanyListItem[] = [
  {
    id: "1",
    name: "Hotel Maya",
    rfc: "HMA010101AAA",
    industry: "Hotelería",
    email: "contacto@hotelmaya.mx",
    logoUrl: null,
    status: "approved",
    plan: "pro",
    activeVacancies: 5,
    createdAt: "2027-01-01T10:00:00Z",
  },
  {
    id: "2",
    name: "Café Mérida",
    rfc: "CME020202BBB",
    industry: "Alimentos",
    email: "hola@cafemerida.mx",
    logoUrl: null,
    status: "pending",
    plan: "basic",
    activeVacancies: 0,
    createdAt: "2027-01-01T12:00:00Z",
  },
  {
    id: "3",
    name: "Constructora Sur",
    rfc: "CSU030303CCC",
    industry: "Construcción",
    email: null,
    logoUrl: null,
    status: "suspended",
    plan: "pro",
    activeVacancies: 2,
    createdAt: "2027-01-01T08:00:00Z",
  },
];

describe("ops-companies.service", () => {
  it("distinguishes suspended companies from rejected and pending ones", () => {
    expect(normalizeCompanyStatus("approved", "suspended")).toBe("suspended");
    expect(normalizeCompanyStatus("approved", "active")).toBe("approved");
    expect(normalizeCompanyStatus("rejected", "active")).toBe("rejected");
    expect(normalizeCompanyStatus(null, "active")).toBe("pending");
  });

  it("filters by query, status, and plan", () => {
    expect(
      filterAndSortOpsCompanies(SAMPLE_COMPANIES, {
        query: "maya",
        status: "approved",
        plan: "pro",
        sort: "newest",
      }).map((c) => c.id)
    ).toEqual(["1"]);

    expect(
      filterAndSortOpsCompanies(SAMPLE_COMPANIES, {
        query: "",
        status: "suspended",
        plan: "all",
        sort: "newest",
      }).map((c) => c.id)
    ).toEqual(["3"]);
  });

  it("sorts by newest, oldest, name, and active vacancies", () => {
    expect(
      filterAndSortOpsCompanies(SAMPLE_COMPANIES, {
        query: "",
        status: "all",
        plan: "all",
        sort: "newest",
      }).map((c) => c.id)
    ).toEqual(["2", "1", "3"]);

    expect(
      filterAndSortOpsCompanies(SAMPLE_COMPANIES, {
        query: "",
        status: "all",
        plan: "all",
        sort: "oldest",
      }).map((c) => c.id)
    ).toEqual(["3", "1", "2"]);

    expect(
      filterAndSortOpsCompanies(SAMPLE_COMPANIES, {
        query: "",
        status: "all",
        plan: "all",
        sort: "name",
      }).map((c) => c.id)
    ).toEqual(["2", "3", "1"]);

    expect(
      filterAndSortOpsCompanies(SAMPLE_COMPANIES, {
        query: "",
        status: "all",
        plan: "all",
        sort: "vacancies",
      }).map((c) => c.id)
    ).toEqual(["1", "3", "2"]);
  });
});
