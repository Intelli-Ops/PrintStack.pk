import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/ui";
import { requireVendor } from "@/lib/auth/dal";

// Logged-in page: always checks the session and loads fresh data on the server,
// so navigation waits for the server instead of showing a cached copy.
export const instant = false;

export const metadata: Metadata = { title: "Jobs" };

export default async function VendorHomePage() {
  await requireVendor(); // every page checks the session on the server
  return (
    <>
      <PageHeader title="Jobs" description="Print jobs assigned to you by PrintStack." />
      <Card className="text-center">
        <p className="font-semibold text-ink">No jobs yet</p>
        <p className="mt-1 text-sm text-muted">New jobs will appear here once ordering goes live (Module 7).</p>
      </Card>
    </>
  );
}
