import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { BadgeCheck, MapPin, Search, Star } from "lucide-react";
import { getSpecializations, searchDoctors } from "../../api/doctorsApi.js";
import { Badge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent } from "../../components/ui/Card.jsx";
import { EmptyState, ErrorState, PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { MOCK_DOCTORS, MOCK_SPECIALIZATIONS } from "../../mocks/mockDoctors.js";

export default function DoctorsListPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isPreviewMode } = useAuth();

  const [query, setQuery] = useState("");
  const [selectedSpec, setSelectedSpec] = useState(() => searchParams.get("specialization") || "All");

  const [liveSpecs, setLiveSpecs] = useState([]);
  const [liveDoctors, setLiveDoctors] = useState([]);
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState("");

  useEffect(() => {
    const paramSpec = searchParams.get("specialization");
    if (paramSpec) setSelectedSpec(paramSpec);
  }, [searchParams]);

  const fetchLive = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [specsRes, docsRes] = await Promise.all([
        liveSpecs.length ? Promise.resolve({ specializations: liveSpecs }) : getSpecializations(),
        searchDoctors({ specialization: selectedSpec, search: query }),
      ]);
      if (Array.isArray(specsRes.specializations)) {
        setLiveSpecs(specsRes.specializations);
      }
      setLiveDoctors(docsRes.doctors || []);
    } catch (err) {
      setError(err.message || "Unable to load doctors directory.");
    } finally {
      setLoading(false);
    }
  }, [selectedSpec, query, liveSpecs.length]);

  useEffect(() => {
    if (isPreviewMode) {
      setLoading(false);
      return;
    }
    const timer = setTimeout(() => {
      fetchLive();
    }, 150);
    return () => clearTimeout(timer);
  }, [isPreviewMode, fetchLive]);

  const specializations = isPreviewMode ? MOCK_SPECIALIZATIONS : liveSpecs;

  const verifiedDoctors = useMemo(() => {
    if (!isPreviewMode) return liveDoctors;
    return MOCK_DOCTORS.filter((doc) => doc.verificationStatus === "VERIFIED").filter((doc) => {
      const matchesSpec = selectedSpec === "All" || doc.specialization === selectedSpec;
      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q ||
        doc.name.toLowerCase().includes(q) ||
        doc.specialization.toLowerCase().includes(q) ||
        doc.hospital.toLowerCase().includes(q);
      return matchesSpec && matchesQuery;
    });
  }, [isPreviewMode, liveDoctors, query, selectedSpec]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Find Verified Specialists"
        subtitle="Search admin-verified doctors by specialization, hospital, or name before booking your consultation."
      />

      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-3">
          <div className="relative md:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by doctor name, specialization, hospital, or city..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-teal-500 focus:outline-none"
            />
          </div>
          <select
            value={selectedSpec}
            onChange={(e) => setSelectedSpec(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
          >
            <option value="All">All Specializations</option>
            {specializations.map((s) => (
              <option key={s.id || s._id || s.name} value={s.name}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {!isPreviewMode && error ? (
        <ErrorState title="Could not load verified doctors" message={error} onRetry={fetchLive} />
      ) : loading ? (
        <Card className="p-8 text-center text-sm text-slate-500">Searching verified specialists...</Card>
      ) : verifiedDoctors.length === 0 ? (
        <EmptyState
          title="No matching verified doctors"
          description="Try clearing your search query or switching to All Specializations / General Physician."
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
                  {(doc.languages || []).map((lang) => (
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
