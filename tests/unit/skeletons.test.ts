import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  CustomerDetailPageSkeleton,
  CustomerFormPageSkeleton,
  CustomersListPageSkeleton,
  CustomerVehicleFormPageSkeleton,
  DashboardInicioPageSkeleton,
  PageSkeleton,
  SettingsAjustesPageSkeleton,
  SkeletonBusy,
  SkeletonDetailSection,
  SkeletonFormField,
  SkeletonListRows,
  SkeletonStatStrip,
  SkeletonTitle,
  JobsListPageSkeleton,
  MaintenanceFormPageSkeleton,
  VehicleDetailPageSkeleton,
  VehicleFormPageSkeleton,
  VehiclesListPageSkeleton,
  WorkDetailPageSkeleton,
} from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { copy } from "@/lib/copy";

describe("skeleton primitives", () => {
  it("renders a muted pulse block without rounded chrome", () => {
    const html = renderToStaticMarkup(
      createElement(Skeleton, { className: "h-4 w-20" }),
    );
    expect(html).toContain('data-slot="skeleton"');
    expect(html).toContain("animate-pulse");
    expect(html).toContain("bg-muted");
    expect(html).not.toContain("rounded-md");
    expect(html).not.toContain("rounded-xl");
  });

  it("announces Spanish loading via role=status", () => {
    const html = renderToStaticMarkup(
      createElement(SkeletonBusy, null, createElement(SkeletonTitle)),
    );
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain(`aria-label="${copy.common.loading}"`);
  });

  it("exposes layout blocks for list, form, detail, and stats", () => {
    const list = renderToStaticMarkup(
      createElement(SkeletonListRows, { rows: 2, columns: 2 }),
    );
    const form = renderToStaticMarkup(
      createElement(SkeletonFormField, { multiline: true }),
    );
    const detail = renderToStaticMarkup(
      createElement(SkeletonDetailSection, { rows: 2 }),
    );
    const stats = renderToStaticMarkup(
      createElement(SkeletonStatStrip, { count: 4 }),
    );

    expect(list).toContain("border-b");
    expect(form).toContain("bg-field");
    expect(detail).toContain("tick-frame");
    expect(stats).toContain("tick-frame");
    expect(stats).toContain("sm:grid-cols-4");
  });

  it("PageSkeleton proves the page-level loading pattern", () => {
    const html = renderToStaticMarkup(createElement(PageSkeleton));
    expect(html).toContain('role="status"');
    expect(html).toContain(`aria-label="${copy.common.loading}"`);
    expect(html).toContain("page-frame");
    expect(html).toContain('data-slot="skeleton"');
  });
});

describe("customers module skeletons", () => {
  it("list skeleton approximates toolbar + rows", () => {
    const html = renderToStaticMarkup(createElement(CustomersListPageSkeleton));
    expect(html).toContain('role="status"');
    expect(html).toContain(`aria-label="${copy.common.loading}"`);
    expect(html).toContain("page-frame");
    expect(html).toContain("border-y");
    expect(html).toContain("border-b");
  });

  it("form skeletons use narrow form chrome and field blocks", () => {
    const customer = renderToStaticMarkup(
      createElement(CustomerFormPageSkeleton),
    );
    const vehicle = renderToStaticMarkup(
      createElement(CustomerVehicleFormPageSkeleton),
    );
    expect(customer).toContain("max-w-xl");
    expect(customer).toContain("bg-field");
    expect(vehicle).toContain("max-w-xl");
    expect(vehicle).toContain('role="status"');
  });

  it("detail skeleton shows stats + detail + vehicle list regions", () => {
    const html = renderToStaticMarkup(
      createElement(CustomerDetailPageSkeleton),
    );
    expect(html).toContain("page-frame");
    expect(html).toContain("sm:grid-cols-2");
    expect(html).toContain("tick-frame");
    expect(html).toContain('data-slot="skeleton"');
  });
});

describe("vehicles module skeletons", () => {
  it("list skeleton approximates toolbar + rows", () => {
    const html = renderToStaticMarkup(createElement(VehiclesListPageSkeleton));
    expect(html).toContain('role="status"');
    expect(html).toContain(`aria-label="${copy.common.loading}"`);
    expect(html).toContain("page-frame");
    expect(html).toContain("border-y");
    expect(html).toContain("border-b");
  });

  it("form skeleton uses narrow form chrome and field blocks", () => {
    const html = renderToStaticMarkup(createElement(VehicleFormPageSkeleton));
    expect(html).toContain("max-w-xl");
    expect(html).toContain("bg-field");
    expect(html).toContain('role="status"');
  });

  it("detail skeleton shows stats, cover, and timeline regions", () => {
    const html = renderToStaticMarkup(
      createElement(VehicleDetailPageSkeleton),
    );
    expect(html).toContain("page-frame");
    expect(html).toContain("sm:grid-cols-3");
    expect(html).toContain("sm:col-span-2");
    expect(html).toContain("tick-frame");
    expect(html).toContain('data-slot="skeleton"');
  });
});

describe("maintenance / work module skeletons", () => {
  it("jobs list skeleton approximates title, CTA, header, and rows", () => {
    const html = renderToStaticMarkup(createElement(JobsListPageSkeleton));
    expect(html).toContain('role="status"');
    expect(html).toContain(`aria-label="${copy.common.loading}"`);
    expect(html).toContain("page-frame");
    expect(html).toContain("border-y");
    expect(html).toContain("border-b");
    expect(html).toContain('data-slot="skeleton"');
  });

  it("form skeleton uses narrow form chrome and field blocks", () => {
    const html = renderToStaticMarkup(
      createElement(MaintenanceFormPageSkeleton),
    );
    expect(html).toContain("max-w-xl");
    expect(html).toContain("bg-field");
    expect(html).toContain('role="status"');
    expect(html).toContain(`aria-label="${copy.common.loading}"`);
  });

  it("detail skeleton shows summary, lines, cost, and photo regions", () => {
    const html = renderToStaticMarkup(createElement(WorkDetailPageSkeleton));
    expect(html).toContain("page-frame");
    expect(html).toContain("lg:grid-cols-2");
    expect(html).toContain("aspect-[4/3]");
    expect(html).toContain("tick-frame");
    expect(html).toContain('data-slot="skeleton"');
    expect(html).toContain('role="status"');
  });
});

describe("dashboard (Inicio) skeletons", () => {
  it("approximates quick actions, stats, and recent activity", () => {
    const html = renderToStaticMarkup(
      createElement(DashboardInicioPageSkeleton),
    );
    expect(html).toContain('role="status"');
    expect(html).toContain(`aria-label="${copy.common.loading}"`);
    expect(html).toContain("page-frame");
    expect(html).toContain("sm:grid-cols-3");
    expect(html).toContain("sm:grid-cols-4");
    expect(html).toContain("min-h-28");
    expect(html).toContain("divide-y");
    expect(html).toContain("tick-frame");
    expect(html).toContain('data-slot="skeleton"');
  });
});

describe("settings (Ajustes) skeletons", () => {
  it("approximates title, section nav, and one settings pane", () => {
    const html = renderToStaticMarkup(
      createElement(SettingsAjustesPageSkeleton),
    );
    expect(html).toContain('role="status"');
    expect(html).toContain(`aria-label="${copy.common.loading}"`);
    expect(html).toContain("max-w-5xl");
    expect(html).toContain("md:grid-cols-[13rem_minmax(0,1fr)]");
    expect(html).toContain("bg-foreground");
    expect(html).toContain("sm:grid-cols-2");
    expect(html).toContain("bg-field");
    expect(html).toContain("sm:col-span-2");
    expect(html).toContain('data-slot="skeleton"');
  });
});
