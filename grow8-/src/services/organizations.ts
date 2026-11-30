import { apiRequest } from "./api";

export interface OrganizationProfile {
  organization: {
    organization_id: number;
    name: string;
    organization_type: string;
    description: string | null;
    website: string | null;
    city: string | null;
    updated_at: string;
  };
  counts: {
    total_opportunities: number;
    in_progress_opportunities: number;
    reported_opportunities: number;
    completed_opportunities: number;
  };
  feedback: {
    author_name: string;
    opportunity_title: string;
    rating: number;
    comment: string | null;
    created_at: string;
  }[];
}

export function getOrganizationProfile(organizationId: number): Promise<OrganizationProfile> {
  return apiRequest<OrganizationProfile>(`/organizations/${organizationId}/profile`);
}
