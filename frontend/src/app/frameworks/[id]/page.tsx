"use client";

import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { BlueprintBuilder } from "@/components/builder/BlueprintBuilder";
import { AppShell } from "@/components/layout/AppShell";
import { apiRequest } from "@/lib/api";
import type { BlueprintDetail } from "@/lib/types";

export default function FrameworkDetailPage() {
  const params = useParams<{ id: string }>();
  const { data, isLoading, error } = useQuery({
    queryKey: ["blueprint", params.id],
    queryFn: () => apiRequest<BlueprintDetail>(`/api/blueprints/${params.id}`),
  });

  if (isLoading) {
    return (
      <AppShell breadcrumb="Blueprint">
        <div className="surface-card">Loading blueprint...</div>
      </AppShell>
    );
  }

  if (error || !data) {
    return (
      <AppShell breadcrumb="Blueprint">
        <div className="empty-state">
          <h3>Blueprint unavailable</h3>
          <p>
            This blueprint may be private, removed, or require an accepted invitation from its owner.
          </p>
          <Link href="/frameworks" className="primary-button">
            Back to my frameworks
          </Link>
        </div>
      </AppShell>
    );
  }

  return <BlueprintBuilder initialBlueprint={data} />;
}
