"use client";
import { PageHeader } from "@/components/app-shell";
import { CoverageForm, StylesForm, SummaryEditor } from "@/components/profile-forms";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui";

export default function IdentityPage() {
  return (
    <>
      <PageHeader
        title="My Dressing Identity"
        subtitle="Your styles, coverage standards and comfort. Every recommendation in the app is checked against these choices before you see it."
      />
      <div className="space-y-6">
        <Card>
          <CardHeader><CardTitle>Summary</CardTitle><CardDescription>Generated from your choices — edit it and approve it so it’s stored in your profile.</CardDescription></CardHeader>
          <CardContent><SummaryEditor /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Clothing preferences</CardTitle></CardHeader>
          <CardContent><StylesForm /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Coverage & modesty preferences</CardTitle><CardDescription>Only what you select becomes a rule.</CardDescription></CardHeader>
          <CardContent><CoverageForm /></CardContent>
        </Card>
      </div>
    </>
  );
}
