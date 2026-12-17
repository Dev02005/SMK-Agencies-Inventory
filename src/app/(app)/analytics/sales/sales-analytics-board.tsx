"use client";

import { ChevronRight, Layers, MapPin, Package, PieChart, ReceiptText, TrendingUp, Users } from "lucide-react";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { SectionCard, StatCard, StatRow } from "@/components/ui/blocks";
import { ButtonLink } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { useDateFilterControl } from "@/components/ui/date-filter";
import { Choices, FilterSection, ListFilterSort } from "@/components/ui/filter-sort";
import { SearchInput } from "@/components/ui/filters";
import type { AnalyticsData, AnalyticsSaleLine, AnalyticsSaleRow } from "@/lib/data";
import { defaultPresets, inDateFilter } from "@/lib/date-filter";
import type { TableData } from "@/lib/export/table";
import { formatDate, formatINR, formatMonth, formatNumber, formatShortDate } from "@/lib/format";
import {
  ChartViewSwitch,
  ProportionList,
  SLICE_COLORS,
  SwitchableChart,
  TrendChart,
  TrendLine,
  TrendPie,
  pieSlices,
  sumBy,
  type BarItem,
  type ChartView,
  type TrendPoint,
} from "../analytics-charts";
import { AnalyticsDownload } from "../analytics-download";

type SourceFilter = "all" | "godown" | "lorry";
type SortBy = "amount" | "mt" | "bills" | "name";

type GroupStats = {
  key: string;
  label: string;
  amount: number;
  mt: number;
  bags: number;
  bills: number;
  billIds: Set<string>;
};

const mtText = (n: number) => `${formatNumber(n, 1)} MT`;

function aggregateRows<T>(
  items: T[],
  keyOf: (item: T) => string,
  labelOf: (item: T) => string,
  billIdOf: (item: T) => string,
  amountOf: (item: T) => number,
  mtOf: (item: T) => number,
  bagsOf: (item: T) => number,
  sortBy: SortBy,
): GroupStats[] {
  const map = new Map<string, GroupStats>();
  for (const item of items) {
    const key = keyOf(item);
    const label = labelOf(item);
    let cur = map.get(key);
    if (!cur) {
      cur = { key, label, amount: 0, mt: 0, bags: 0, bills: 0, billIds: new Set() };
      map.set(key, cur);
    }
    cur.amount += amountOf(item);
    cur.mt += mtOf(item);
    cur.bags += bagsOf(item);
    cur.billIds.add(billIdOf(item));
    cur.bills = cur.billIds.size;
  }
  const rows = [...map.values()].filter((r) => r.amount > 0 || r.bills > 0);
  rows.sort((a, b) => {
    if (sortBy === "mt") return b.mt - a.mt || b.amount - a.amount;
    if (sortBy === "bills") return b.bills - a.bills || b.amount - a.amount;
    if (sortBy === "name") return a.label.localeCompare(b.label);
    return b.amount - a.amount || b.mt - a.mt;
  });
  return rows;
}

function toBarItems(rows: GroupStats[]): BarItem[] {
  return rows.map((r) => ({
    key: r.key,
    label: r.label,
    value: r.amount,
    meta: [
      `${r.bills} ${r.bills === 1 ? "bill" : "bills"}`,
      r.mt > 0 ? mtText(r.mt) : r.bags > 0 ? `${formatNumber(r.bags)} bags` : "",
    ]
      .filter(Boolean)
      .join(" · "),
  }));
}

type LineWithSale = AnalyticsSaleLine & {
  saleId: string;
  date: string;
  area: string;
  region: string;
  partyType: string;
  godown: string;
  kind: "godown" | "lorry";
};

export function SalesAnalyticsBoard({ data }: { data: AnalyticsData }) {
  const { filter } = useDateFilterControl(defaultPresets);
  const boardRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState("");
  const [source, setSource] = useState<SourceFilter>("all");
  const [customerType, setCustomerType] = useState("all");
  const [area, setArea] = useState("all");
  const [region, setRegion] = useState("all");
  const [category, setCategory] = useState("all");
  const [brand, setBrand] = useState("all");
  const [variant, setVariant] = useState("all");
  const [sortBy, setSortBy] = useState<SortBy>("amount");
  const [trendView, setTrendView] = useState<ChartView>("bar");

  // Dynamic facet option lists derived from live ERP sales data.
  const facets = useMemo(() => {
    const allLines = data.sales.flatMap((s) => s.lines);
    const regions = [...new Set(data.sales.map((s) => s.region))].sort((a, b) => a.localeCompare(b));
    const areas = [...new Set(data.sales.filter((s) => region === "all" || s.region === region).map((s) => s.area))].sort((a, b) =>
      a.localeCompare(b),
    );
    const partyTypes = [...new Set(data.sales.map((s) => s.partyType))].sort((a, b) => a.localeCompare(b));

    const categoryMap = new Map<string, string>();
    for (const l of allLines) categoryMap.set(l.category, l.categoryLabel);
    const categories = [...categoryMap.entries()]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label));

    const catLines = category === "all" ? allLines : allLines.filter((l) => l.category === category);
    const brands = [...new Set(catLines.map((l) => l.brand))].sort((a, b) => a.localeCompare(b));

    const brandLines = brand === "all" ? catLines : catLines.filter((l) => l.brand === brand);
    const variants = [...new Set(brandLines.map((l) => l.variant))].sort((a, b) => a.localeCompare(b));

    return {
      regions,
      areas,
      partyTypes,
      categories,
      brands,
      variants,
      allRegions: sumBy(data.sales, (s) => s.region, (s) => s.total),
      allAreas: sumBy(data.sales, (s) => s.area, (s) => s.total),
      allTypes: sumBy(data.sales, (s) => s.partyType, (s) => s.total),
      allCategories: sumBy(allLines, (l) => l.categoryLabel, (l) => l.amount),
      allBrands: sumBy(allLines, (l) => l.brand, (l) => l.amount),
      allVariants: sumBy(allLines, (l) => `${l.brand} · ${l.variant}`, (l) => l.amount),
      allGodowns: sumBy(data.sales, (s) => s.godown, (s) => s.total),
    };
  }, [data.sales, region, category, brand]);

  const effectiveArea = area === "all" || facets.areas.includes(area) ? area : "all";
  const effectiveBrand = brand === "all" || facets.brands.includes(brand) ? brand : "all";
  const effectiveVariant = variant === "all" || facets.variants.includes(variant) ? variant : "all";

  const activeFilters =
    (source !== "all" ? 1 : 0) +
    (customerType !== "all" ? 1 : 0) +
    (effectiveArea !== "all" ? 1 : 0) +
    (region !== "all" ? 1 : 0) +
    (category !== "all" ? 1 : 0) +
    (effectiveBrand !== "all" ? 1 : 0) +
    (effectiveVariant !== "all" ? 1 : 0) +
    (sortBy !== "amount" ? 1 : 0);

  function clearAll() {
    setSource("all");
    setCustomerType("all");
    setArea("all");
    setRegion("all");
    setCategory("all");
    setBrand("all");
    setVariant("all");
    setSortBy("amount");
    setQuery("");
  }

  function pickCategory(next: string) {
    setCategory(next);
    setBrand("all");
    setVariant("all");
  }

  function pickBrand(next: string) {
    setBrand(next);
    setVariant("all");
  }

  // Filter matching sales and matching product lines dynamically.
  const { matchingSales, matchingLines } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const outSales: AnalyticsSaleRow[] = [];
    const outLines: LineWithSale[] = [];

    for (const s of data.sales) {
      if (!inDateFilter(s.date, filter)) continue;
      if (source !== "all" && s.kind !== source) continue;
      if (region !== "all" && s.region !== region) continue;
      if (effectiveArea !== "all" && s.area !== effectiveArea) continue;
      if (customerType !== "all" && s.partyType !== customerType) continue;

      const lineMatches = (l: AnalyticsSaleLine) => {
        if (category !== "all" && l.category !== category) return false;
        if (effectiveBrand !== "all" && l.brand !== effectiveBrand) return false;
        if (effectiveVariant !== "all" && l.variant !== effectiveVariant) return false;
        return true;
      };

      const billText = `${s.partyName} ${s.billNo ?? ""} ${s.area} ${s.region} ${s.partyType} ${s.godown}`.toLowerCase();
      const linesMatchingFacet = s.lines.filter(lineMatches);
      if (linesMatchingFacet.length === 0) continue;

      const finalLines =
        !q || billText.includes(q)
          ? linesMatchingFacet
          : linesMatchingFacet.filter((l) => `${l.productName} ${l.brand} ${l.variant} ${l.categoryLabel}`.toLowerCase().includes(q));

      if (finalLines.length === 0) continue;

      const lineAmount = finalLines.reduce((sum, l) => sum + l.amount, 0);
      const lineMt = finalLines.reduce((sum, l) => sum + l.mt, 0);
      const lineBags = finalLines.reduce((sum, l) => sum + (l.unit === "bag" ? l.qty : 0), 0);
      const lineFiltered =
        category !== "all" || effectiveBrand !== "all" || effectiveVariant !== "all" || (Boolean(q) && !billText.includes(q));

      outSales.push({
        ...s,
        total: lineFiltered ? lineAmount : s.total,
        mt: lineFiltered ? lineMt : s.mt,
        bags: lineFiltered ? lineBags : s.bags,
        lines: finalLines,
      });

      for (const l of finalLines) {
        outLines.push({
          ...l,
          saleId: s.id,
          date: s.date,
          area: s.area,
          region: s.region,
          partyType: s.partyType,
          godown: s.godown,
          kind: s.kind,
        });
      }
    }

    return { matchingSales: outSales, matchingLines: outLines };
  }, [data.sales, filter, source, region, effectiveArea, customerType, category, effectiveBrand, effectiveVariant, query]);

  const metrics = useMemo(() => {
    const totalSales = matchingSales.reduce((sum, s) => sum + s.total, 0);
    const totalMT = matchingSales.reduce((sum, s) => sum + s.mt, 0);
    const totalBags = matchingSales.reduce((sum, s) => sum + s.bags, 0);
    const totalDiscount = matchingSales.reduce((sum, s) => sum + s.discount, 0);
    const avgBill = matchingSales.length > 0 ? Math.round(totalSales / matchingSales.length) : 0;

    const byMonth = filter.kind === "all";
    const trendMap = new Map<string, TrendPoint>();
    for (const s of matchingSales) {
      const k = byMonth ? s.date.slice(0, 7) : s.date.slice(0, 10);
      let row = trendMap.get(k);
      if (!row) {
        row = { key: k, label: byMonth ? formatMonth(k) : formatShortDate(k), sales: 0, spend: 0, receipts: 0 };
        trendMap.set(k, row);
      }
      row.sales += s.total;
    }
    const trend = [...trendMap.values()].sort((a, b) => a.key.localeCompare(b.key));

    const areaGroups = aggregateRows(matchingSales, (s) => s.area, (s) => s.area, (s) => s.id, (s) => s.total, (s) => s.mt, (s) => s.bags, sortBy);
    const regionGroups = aggregateRows(matchingSales, (s) => s.region, (s) => s.region, (s) => s.id, (s) => s.total, (s) => s.mt, (s) => s.bags, sortBy);
    const typeGroups = aggregateRows(matchingSales, (s) => s.partyType, (s) => s.partyType, (s) => s.id, (s) => s.total, (s) => s.mt, (s) => s.bags, sortBy);
    const godownGroups = aggregateRows(matchingSales, (s) => s.godown, (s) => s.godown, (s) => s.id, (s) => s.total, (s) => s.mt, (s) => s.bags, sortBy);
    const categoryGroups = aggregateRows(
      matchingLines,
      (l) => l.categoryLabel,
      (l) => l.categoryLabel,
      (l) => l.saleId,
      (l) => l.amount,
      (l) => l.mt,
      (l) => (l.unit === "bag" ? l.qty : 0),
      sortBy,
    );
    const brandGroups = aggregateRows(
      matchingLines,
      (l) => l.brand,
      (l) => l.brand,
      (l) => l.saleId,
      (l) => l.amount,
      (l) => l.mt,
      (l) => (l.unit === "bag" ? l.qty : 0),
      sortBy,
    );
    const variantGroups = aggregateRows(
      matchingLines,
      (l) => (effectiveBrand === "all" ? `${l.brand} · ${l.variant}` : l.variant),
      (l) => (effectiveBrand === "all" ? `${l.brand} · ${l.variant}` : l.variant),
      (l) => l.saleId,
      (l) => l.amount,
      (l) => l.mt,
      (l) => (l.unit === "bag" ? l.qty : 0),
      sortBy,
    );
    const customerGroups = aggregateRows(
      matchingSales,
      (s) => s.partyId || `name:${s.partyName}`,
      (s) => s.partyName,
      (s) => s.id,
      (s) => s.total,
      (s) => s.mt,
      (s) => s.bags,
      sortBy,
    );

    const customerPartyId = new Map(matchingSales.map((s) => [s.partyId || `name:${s.partyName}`, s.partyId]));
    const topBuyers = toBarItems(customerGroups.slice(0, 8)).map((item) => {
      const pid = customerPartyId.get(item.key);
      return { ...item, href: pid ? `/parties/${pid}` : undefined };
    });

    const pies = {
      areas: pieSlices(sumBy(matchingSales, (s) => s.area, (s) => s.total), facets.allAreas),
      regions: pieSlices(sumBy(matchingSales, (s) => s.region, (s) => s.total), facets.allRegions),
      types: pieSlices(sumBy(matchingSales, (s) => s.partyType, (s) => s.total), facets.allTypes),
      categories: pieSlices(sumBy(matchingLines, (l) => l.categoryLabel, (l) => l.amount), facets.allCategories),
      brands: pieSlices(sumBy(matchingLines, (l) => l.brand, (l) => l.amount), facets.allBrands),
      variants: pieSlices(
        sumBy(matchingLines, (l) => (effectiveBrand === "all" ? `${l.brand} · ${l.variant}` : l.variant), (l) => l.amount),
        facets.allVariants,
      ),
      godowns: pieSlices(sumBy(matchingSales, (s) => s.godown, (s) => s.total), facets.allGodowns),
    };

    return {
      totalSales,
      totalMT,
      totalBags,
      totalDiscount,
      avgBill,
      trend,
      areaGroups,
      regionGroups,
      typeGroups,
      categoryGroups,
      brandGroups,
      variantGroups,
      godownGroups,
      topBuyers,
      customerGroups,
      pies,
    };
  }, [matchingSales, matchingLines, filter.kind, sortBy, effectiveBrand, facets]);

  const sortedBills = useMemo(() => {
    const copy = [...matchingSales];
    if (sortBy === "amount") copy.sort((a, b) => b.total - a.total || b.date.localeCompare(a.date));
    else if (sortBy === "mt") copy.sort((a, b) => b.mt - a.mt || b.total - a.total);
    else if (sortBy === "name") copy.sort((a, b) => a.partyName.localeCompare(b.partyName) || b.date.localeCompare(a.date));
    else copy.sort((a, b) => b.date.localeCompare(a.date) || String(b.billNo ?? "").localeCompare(String(a.billNo ?? ""), undefined, { numeric: true }));
    return copy;
  }, [matchingSales, sortBy]);

  const selectedCatLabel = facets.categories.find((c) => c.value === category)?.label;

  const exportTables = (): TableData[] => {
    const money = (label: string) => ({ label, kind: "inr" as const });
    const groupSheet = (title: string, rows: GroupStats[]): TableData => ({
      title,
      columns: [{ label: "Name" }, { label: "Bills", kind: "number" }, { label: "MT", kind: "number" }, { label: "Bags", kind: "number" }, money("Amount")],
      rows: rows.map((r) => [r.label, r.bills, Math.round(r.mt * 100) / 100, r.bags, r.amount]),
    });
    return [
      groupSheet("Area-wise sales", metrics.areaGroups),
      groupSheet("Customer type-wise sales", metrics.typeGroups),
      groupSheet("Category-wise sales", metrics.categoryGroups),
      groupSheet("Brand-wise sales", metrics.brandGroups),
      groupSheet("Type & variant sales", metrics.variantGroups),
      groupSheet("Region-wise sales", metrics.regionGroups),
      groupSheet("Godown & lorry sales", metrics.godownGroups),
      groupSheet("Customer-wise sales", metrics.customerGroups.slice(0, 25)),
    ];
  };

  return (
    <div ref={boardRef} className="space-y-5">
      {/* Toolbar: Filter & sort button (with Pick a day / From – to), Search, and Download */}
      <div className="surface space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[12px] font-medium text-ink-tertiary">Period</p>
            <p className="text-[15px] font-semibold text-ink">{filter.label}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2" data-export-skip>
            <SearchInput
              value={query}
              onChange={setQuery}
              placeholder="Search buyer, area, brand or type"
              className="w-full sm:w-64"
            />
            <ListFilterSort
              presets={defaultPresets}
              active={activeFilters}
              onClear={clearAll}
              result={`${matchingSales.length} bills · ${formatINR(metrics.totalSales)}`}
            >
              <FilterSection title="Source" changed={source !== "all"}>
                <Choices<SourceFilter>
                  label="Source"
                  value={source}
                  onChange={setSource}
                  options={[
                    { value: "all", label: "All sales" },
                    { value: "godown", label: "Godown sales" },
                    { value: "lorry", label: "Lorry sales" },
                  ]}
                />
              </FilterSection>

              <FilterSection title="Customer type" changed={customerType !== "all"}>
                <Choices
                  label="Customer type"
                  value={customerType}
                  onChange={setCustomerType}
                  options={[{ value: "all", label: "All types" }, ...facets.partyTypes.map((t) => ({ value: t, label: t }))]}
                />
              </FilterSection>

              <FilterSection title="Product category" changed={category !== "all"}>
                <Choices
                  label="Product category"
                  value={category}
                  onChange={pickCategory}
                  options={[{ value: "all", label: "All categories" }, ...facets.categories]}
                />
              </FilterSection>

              {facets.brands.length > 0 && (
                <FilterSection title="Brand" changed={effectiveBrand !== "all"}>
                  <Choices
                    label="Brand"
                    value={effectiveBrand}
                    onChange={pickBrand}
                    options={[{ value: "all", label: "All brands" }, ...facets.brands.map((b) => ({ value: b, label: b }))]}
                  />
                </FilterSection>
              )}

              {facets.variants.length > 0 && (
                <FilterSection title="Type / variant" changed={effectiveVariant !== "all"}>
                  <Choices
                    label="Type or variant"
                    value={effectiveVariant}
                    onChange={setVariant}
                    options={[{ value: "all", label: "All types" }, ...facets.variants.map((v) => ({ value: v, label: v }))]}
                  />
                </FilterSection>
              )}

              {facets.areas.length > 0 && (
                <FilterSection title="Area" changed={effectiveArea !== "all"}>
                  <Choices
                    label="Area"
                    value={effectiveArea}
                    onChange={setArea}
                    options={[{ value: "all", label: "All areas" }, ...facets.areas.map((a) => ({ value: a, label: a }))]}
                  />
                </FilterSection>
              )}

              {facets.regions.length > 1 && (
                <FilterSection title="Region" changed={region !== "all"}>
                  <Choices
                    label="Region"
                    value={region}
                    onChange={setRegion}
                    options={[{ value: "all", label: "All regions" }, ...facets.regions.map((r) => ({ value: r, label: r }))]}
                  />
                </FilterSection>
              )}

              <FilterSection title="Sort by" changed={sortBy !== "amount"}>
                <Choices<SortBy>
                  label="Sort by"
                  value={sortBy}
                  onChange={setSortBy}
                  options={[
                    { value: "amount", label: "Amount (high–low)" },
                    { value: "mt", label: "Quantity MT (high–low)" },
                    { value: "bills", label: "Bills count (high–low)" },
                    { value: "name", label: "Name (A–Z)" },
                  ]}
                />
              </FilterSection>
            </ListFilterSort>

            <AnalyticsDownload target={boardRef} subtitle={`Sales · ${filter.label}`} tables={exportTables} />
          </div>
        </div>

        {/* Dynamic interactive drilldown chips: Category -> Brand -> Type */}
        {facets.categories.length > 0 && (
          <div className="space-y-2 border-t border-hairline pt-3" data-export-skip>
            <div className="no-scrollbar flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[12px] font-medium text-ink-tertiary">Category:</span>
              <button
                type="button"
                onClick={() => pickCategory("all")}
                className={`cursor-pointer rounded-full px-3 py-1 text-[12.5px] font-medium transition-colors ${
                  category === "all" ? "bg-accent text-white" : "bg-card-subtle text-ink-secondary hover:text-ink"
                }`}
              >
                All
              </button>
              {facets.categories.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => pickCategory(c.value)}
                  className={`cursor-pointer rounded-full px-3 py-1 text-[12.5px] font-medium transition-colors ${
                    category === c.value ? "bg-accent text-white" : "bg-card-subtle text-ink-secondary hover:text-ink"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            {facets.brands.length > 0 && (
              <div className="no-scrollbar flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[12px] font-medium text-ink-tertiary">
                  {selectedCatLabel ? `${selectedCatLabel} brand:` : "Brand:"}
                </span>
                <button
                  type="button"
                  onClick={() => pickBrand("all")}
                  className={`cursor-pointer rounded-full px-2.5 py-0.5 text-[12px] font-medium transition-colors ${
                    effectiveBrand === "all" ? "bg-ink text-white" : "border border-hairline bg-card text-ink-secondary hover:text-ink"
                  }`}
                >
                  All brands
                </button>
                {facets.brands.map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => pickBrand(b)}
                    className={`cursor-pointer rounded-full px-2.5 py-0.5 text-[12px] font-medium transition-colors ${
                      effectiveBrand === b ? "bg-ink text-white" : "border border-hairline bg-card text-ink-secondary hover:text-ink"
                    }`}
                  >
                    {b}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Sales KPI Summary */}
      <StatRow>
        <StatCard
          label="Sales billed"
          value={formatINR(metrics.totalSales)}
          hint={`${matchingSales.length} ${matchingSales.length === 1 ? "bill" : "bills"}`}
        />
        <StatCard
          label="Quantity sold"
          value={metrics.totalMT > 0 ? mtText(metrics.totalMT) : `${formatNumber(metrics.totalBags)} bags`}
          hint={metrics.totalBags > 0 ? `${formatNumber(metrics.totalBags)} bags total` : "Across filtered bills"}
        />
        <StatCard label="Average bill" value={formatINR(metrics.avgBill)} hint={filter.label} />
        <StatCard
          label="Discounts"
          value={formatINR(metrics.totalDiscount)}
          tone={metrics.totalDiscount > 0 ? "warning" : undefined}
          hint={`${metrics.areaGroups.length} areas · ${metrics.typeGroups.length} types`}
        />
      </StatRow>

      {/* Dynamic Product / Brand / Type Breakdown */}
      <SectionCard
        title={
          effectiveBrand !== "all"
            ? `${selectedCatLabel ?? "Product"} › ${effectiveBrand} types`
            : selectedCatLabel
              ? `${selectedCatLabel}: brands & types`
              : "Product categories, brands & types"
        }
        icon={Layers}
        iconTone="accent"
        action={
          <div className="flex flex-wrap gap-1.5">
            {selectedCatLabel && <Chip tone="accent">{selectedCatLabel}</Chip>}
            {effectiveBrand !== "all" && <Chip tone="neutral">{effectiveBrand}</Chip>}
          </div>
        }
      >
        <div className="grid gap-8 lg:grid-cols-2">
          <SwitchableChart
            title={category === "all" ? "By category" : `${selectedCatLabel} by brand`}
            slices={category === "all" ? metrics.pies.categories : metrics.pies.brands}
            label={category === "all" ? "Sales by category" : `${selectedCatLabel} by brand`}
            empty="No matching sales in this period."
            defaultView="bar"
            bar={
              <ProportionList
                items={toBarItems(category === "all" ? metrics.categoryGroups : metrics.brandGroups)}
                total={metrics.totalSales}
                barColor="bg-accent"
                empty="No matching sales in this period."
              />
            }
          />

          <SwitchableChart
            title={effectiveBrand !== "all" ? `Types inside ${effectiveBrand}` : `Brands & types (${selectedCatLabel ?? "all categories"})`}
            slices={metrics.pies.variants}
            label="Sales by brand and type"
            empty="No product variants in this selection."
            defaultView="bar"
            bar={
              <ProportionList
                items={toBarItems(metrics.variantGroups)}
                total={metrics.totalSales}
                barColor="bg-[#0d9488]"
                empty="No product variants in this selection."
              />
            }
          />
        </div>
      </SectionCard>

      {/* Area-wise & Customer type-wise Analysis */}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <SectionCard title="Area-wise sales" icon={MapPin} iconTone="sky">
          <SwitchableChart
            title="By area / place"
            slices={metrics.pies.areas}
            label="Area-wise sales"
            empty="No area sales in this period."
            defaultView="bar"
            bar={<ProportionList items={toBarItems(metrics.areaGroups)} total={metrics.totalSales} barColor="bg-accent" empty="No area sales in this period." />}
          />
        </SectionCard>

        <SectionCard title="Customer type-wise sales" icon={Users} iconTone="good">
          <SwitchableChart
            title="Builders, sub-dealers, cash & others"
            slices={metrics.pies.types}
            label="Customer type-wise sales"
            empty="No sales by customer type in this period."
            defaultView="pie"
            bar={<ProportionList items={toBarItems(metrics.typeGroups)} total={metrics.totalSales} barColor="bg-good" empty="No sales in this period." />}
          />
        </SectionCard>
      </div>

      {/* Region-wise & Godown / Lorry Breakdown */}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <SectionCard title="Region-wise sales" icon={PieChart} iconTone="accent">
          <SwitchableChart
            title="By region"
            slices={metrics.pies.regions}
            label="Region-wise sales"
            empty="No region sales in this period."
            defaultView="bar"
            bar={<ProportionList items={toBarItems(metrics.regionGroups)} total={metrics.totalSales} barColor="bg-accent" empty="No region sales in this period." />}
          />
        </SectionCard>

        <SectionCard title="By godown or lorry" icon={Package} iconTone="amber">
          <SwitchableChart
            title="Dispatch point"
            slices={metrics.pies.godowns}
            label="Sales by godown or lorry"
            empty="No sales in this period."
            defaultView="bar"
            bar={<ProportionList items={toBarItems(metrics.godownGroups)} total={metrics.totalSales} barColor="bg-[#e07b0a]" empty="No sales in this period." />}
          />
        </SectionCard>
      </div>

      {/* Trend + Top Buyers */}
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <SectionCard
          title="Sales trend"
          icon={TrendingUp}
          iconTone="sky"
          className="lg:col-span-2"
          action={
            <div className="flex items-center gap-2">
              <Chip>{filter.kind === "all" ? "Monthly" : "Daily"}</Chip>
              <ChartViewSwitch value={trendView} onChange={setTrendView} label="Sales trend" />
            </div>
          }
        >
          {trendView === "bar" ? <TrendChart points={metrics.trend} /> : trendView === "line" ? <TrendLine points={metrics.trend} /> : <TrendPie points={metrics.trend} />}
        </SectionCard>

        <SectionCard
          title="Top customers"
          icon={Users}
          iconTone="accent"
          action={
            <ButtonLink href="/parties" variant="secondary" size="sm" trailingIcon={ChevronRight}>
              Parties
            </ButtonLink>
          }
        >
          <SwitchableChart
            title="Top buyers"
            slices={metrics.topBuyers.map((b, i) => ({ key: b.key, label: b.label, value: b.value, color: SLICE_COLORS[i % SLICE_COLORS.length] }))}
            label="Top customers"
            empty="No matching buyers."
            defaultView="bar"
            bar={<ProportionList items={metrics.topBuyers} total={metrics.totalSales} barColor="bg-accent" empty="No matching buyers." />}
          />
        </SectionCard>
      </div>

      {/* Recent Matching Bills */}
      <SectionCard
        title={`Bills (${sortedBills.length})`}
        icon={ReceiptText}
        iconTone="neutral"
        action={
          <ButtonLink href="/sales" variant="secondary" size="sm" trailingIcon={ChevronRight}>
            All sales
          </ButtonLink>
        }
      >
        {sortedBills.length === 0 ? (
          <p className="py-4 text-center text-[14px] text-ink-secondary">No saved bills match these filters.</p>
        ) : (
          <ul className="divide-y divide-hairline">
            {sortedBills.slice(0, 15).map((s) => {
              const row = (
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-[14.5px] font-medium text-ink">{s.partyName}</span>
                      <Chip tone="neutral">{s.partyType}</Chip>
                      {s.kind === "lorry" && <Chip tone="accent">Lorry</Chip>}
                    </div>
                    <p className="mt-0.5 truncate text-[12.5px] text-ink-secondary">
                      {s.billNo ? `Bill #${s.billNo}` : "Bill"} · {formatDate(s.date)} · {s.area} · {s.godown}
                    </p>
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    <p className="text-[14.5px] font-semibold text-ink">{formatINR(s.total)}</p>
                    <p className="text-[12px] text-ink-tertiary">{s.mt > 0 ? mtText(s.mt) : `${s.bags} bags`}</p>
                  </div>
                </div>
              );
              return (
                <li key={s.id}>
                  {s.kind === "godown" ? (
                    <Link href={`/sales/${s.id}`} className="block rounded-lg px-1 transition-colors hover:bg-card-subtle">
                      {row}
                    </Link>
                  ) : (
                    row
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
