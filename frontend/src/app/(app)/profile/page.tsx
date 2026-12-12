"use client";
import { useState } from "react";
import { PageHeader } from "@/components/app-shell";
import { BeautyForm, BodyForm, FashionForm, PersonalForm } from "@/components/profile-forms";
import { Card, CardContent, Tabs } from "@/components/ui";

const TABS = [
  { value: "personal", label: "Personal" },
  { value: "body", label: "Body & fit" },
  { value: "beauty", label: "Skin & hair" },
  { value: "fashion", label: "Fashion preferences" },
];

export default function ProfilePage() {
  const [tab, setTab] = useState("personal");
  return (
    <>
      <PageHeader title="Personal Profile" subtitle="Everything here is optional and editable. It is private to you." />
      <Tabs tabs={TABS} value={tab} onChange={setTab} />
      <Card className="mt-6">
        <CardContent className="pt-6">
          {tab === "personal" && <PersonalForm />}
          {tab === "body" && <BodyForm />}
          {tab === "beauty" && <BeautyForm />}
          {tab === "fashion" && <FashionForm />}
        </CardContent>
      </Card>
    </>
  );
}
