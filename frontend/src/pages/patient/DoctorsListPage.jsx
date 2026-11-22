import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BadgeCheck, MapPin, Search, Star } from "lucide-react";
import { Badge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent } from "../../components/ui/Card.jsx";
import { EmptyState, PageHeader } from "../../components/ui/StateFeedback.jsx";
import { MOCK_DOCTORS, MOCK_SPECIALIZATIONS } from "../../mocks/mockDoctors.js";

export default function DoctorsListPage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [selectedSpec, setSelectedSpec] = useState("All");

  const verifiedDoctors = useMemo(
    () =>
      MOCK_DOCTORS.filter((doc) => doc.verificationStatus === "VERIFIED").filter((doc) => {
        const matchesSpec = selectedSpec === "All" || doc.specialization === selectedSpec;
        const q = query.trim().toLowerCase();
        const matchesQuery =
          !q ||
          doc.name.toLowerCase().includes(q) ||
          doc.specialization.toLowerCase().includes(q) ||
          doc.hospital.toLowerCase().includes(q);
        return matchesSpec && matchesQuery;
      }),
    [query, selectedSpec]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Find Verified Specialists"
        subtitle="Search doctors by specialization, hospital, or name before booking your consultation."
      />

      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-3">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by doctor name, specialization, or clinic..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>
          <select
            value={selectedSpec}
            onChange={(e) => setSelectedSpec(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
          >
            <option value="All">All Specializations</option>
            {MOCK_SPECIALIZATIONS.map((s) => (
              <option key={s.id} value={s.name}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {verifiedDoctors.length === 0 ? (
        <EmptyState
          title="No matching verified doctors"
          description="Try clearing your search query or selecting General Physician."
          actionLabel="Reset Filters"
          onAction={() => {
            setQuery("");
            setSelectedSpec("All");
          }}
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {verifiedDoctors.map((doc) => (
            <Card key={doc.id} className="flex flex-col justify-between">
              <CardContent className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-base font-semibold text-slate-900">{doc.name}</h3>
                      <BadgeCheck className="h-4 w-4 text-teal-600" title="Admin Verified" />
                    </div>
                    <p className="text-xs font-medium text-teal-700">{doc.specialization}</p>
                    <p className="text-xs text-slate-500">{doc.qualification}</p>
                  </div>
                  <Badge tone="amber">
                    <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                    {doc.rating}
                  </Badge>
                </div>

                <p className="text-xs text-slate-600">{doc.bio}</p>

                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    {doc.hospital}, {doc.city}
                  </span>
                  <span>· {doc.experienceYears} yrs exp</span>
                  <span>· Fee: ₹{doc.fee}</span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {doc.languages.map((lang) => (
                    <Badge key={lang} tone="slate">{lang}</Badge>
                  ))}
                </div>

                <div className="flex gap-2 pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => navigate(`/patient/doctors/${doc.id}`)}
                  >
                    View Profile
                  </Button>
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={() => navigate(`/patient/appointments/book/${doc.id}`)}
                  >
                    Book Slot
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
